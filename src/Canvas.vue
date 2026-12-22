<script setup lang="ts">
import { computed, ref, shallowRef, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import {
  Plus,
  Minus,
  Scan,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Lock,
} from 'lucide-vue-next'
import {
  doc,
  scale,
  zoom,
  preview,
  busy,
  selected,
  pick,
  page,
  count,
  overflow,
  go,
  addSection,
} from './store'
import { icons, plain, type Block, type Layer } from './model'
import { family, localFonts } from './fonts'
import { flowPages } from './pageFlow'
import Piece from './Block.vue'
import Editable from './Editable.vue'
const viewport = ref<HTMLElement>(),
  probe = ref<HTMLElement>()
const signature = computed(() => {
  const profile = doc.value.sections.find((s) => s.kind === 'profile' && !s.hidden)?.items[0]
  return profile ? [profile.head, profile.meta].map(plain).filter(Boolean).join('　/　') : ''
})
const style = computed(() => {
  const t = doc.value.style
  return {
    '--tone': t.color,
    '--paper': t.paper,
    '--f': `"${family(t.font)}","Microsoft YaHei",sans-serif`,
    '--name-font': typeof t.font === 'string' ? 'var(--f)' : undefined,
    '--academic-font': t.font === 0 ? undefined : 'var(--f)',
    '--fs': t.size + 'px',
    '--lh': t.line,
    '--hs': t.heading + 'px',
    '--gap': t.gap + 'px',
    '--mx': t.margin + 'px',
    '--my': t.inset + 'px',
  }
})
const blocks = computed(() => {
  const rows: Block[] = []
  for (const s of doc.value.sections.filter((s) => !s.hidden)) {
    const items = s.items.filter((i) => !i.hidden)
    if (s.kind !== 'section' || !items.length) rows.push({ section: s, first: true })
    else items.forEach((item, i) => rows.push({ section: s, item, first: i === 0 }))
  }
  return rows
})
const arranged = shallowRef<Block[][]>([[]])
const pages = computed(() => {
  const result = [...arranged.value]
  while (doc.value.elements.some((e) => e.page >= result.length)) result.push([])
  return result
})
watch(
  pages,
  (p) => {
    count.value = p.length
    page.value = Math.min(page.value, p.length - 1)
  },
  { immediate: true },
)
function layout() {
  if (!probe.value?.offsetWidth) return
  const { inset, gap, compactPages, line, size } = doc.value.style
  // Don't replace a live caret or a selection that the formatting toolbar is using.
  if (compactPages && !preview.value && !busy.value && editingFlow()) return
  // The footer can extend beyond a small page margin. Measure it unscaled.
  const footer = viewport.value?.querySelector<HTMLElement>('.sheet .folio')
  const bottom = footer ? Math.min(1121 - inset, footer.offsetTop - 8) : 1121 - inset
  const result = flowPages(probe.value, blocks.value, { available: bottom - inset, gap, compact: compactPages, lineHeight: size * line })
  overflow.value = result.overflow
  arranged.value = result.pages
}
function editingFlow() {
  const active = document.activeElement
  if (active?.matches('.sheet .description[contenteditable="true"]')) return true
  if (!active?.closest('.toolbar')) return false
  const anchor = getSelection()?.anchorNode
  const el = anchor instanceof Element ? anchor : anchor?.parentElement
  return !!el?.closest('.sheet .description[contenteditable="true"]')
}
function afterEdit(e: FocusEvent) {
  if (e.target instanceof HTMLElement && e.target.closest('.sheet .description, .toolbar')) void nextTick(layout)
}
function fit() {
  if (viewport.value)
    scale.value =
      zoom.value || Math.min(1, (viewport.value.clientWidth - (innerWidth < 640 ? 24 : 66)) / 794)
}
function adjust(by: number) {
  zoom.value = Math.max(0.25, Math.min(2, Math.round((scale.value + by) * 100) / 100))
}
const observer = new ResizeObserver(() => {
  fit()
  layout()
})
onMounted(() => {
  observer.observe(viewport.value!)
  observer.observe(probe.value!)
  document.addEventListener('focusout', afterEdit)
  fit()
  layout()
  document.fonts.ready.then(layout)
})
onBeforeUnmount(() => {
  observer.disconnect()
  document.removeEventListener('focusout', afterEdit)
})
watch(doc, () => {
  const active = document.activeElement
  if (active instanceof HTMLElement && active.matches('.sheet .description[contenteditable="true"]')) active.blur()
  void nextTick(layout)
})
watch([blocks, style, localFonts, preview, busy, () => doc.value.style.numbers, () => doc.value.style.theme, () => doc.value.style.compactPages], () => nextTick(layout), { deep: true })
watch([zoom, preview], () => nextTick(fit))
function scroll() {
  let best = Infinity
  const y = viewport.value!.getBoundingClientRect().top + viewport.value!.clientHeight * 0.35
  viewport.value!.querySelectorAll('.frame').forEach((el, i) => {
    const r = el.getBoundingClientRect()
    const d = Math.max(r.top - y, y - r.bottom, 0)
    if (d < best) {
      page.value = i
      best = d
    }
  })
}
function drag(e: PointerEvent, l: Layer, resize = false) {
  if (preview.value || busy.value) return
  pick(l.id)
  if (
    l.locked ||
    (!resize && (e.target as HTMLElement).isContentEditable && document.activeElement === e.target)
  )
    return
  const { x, y, w, h } = l
  const move = (event: PointerEvent) => {
    const dx = Math.round((event.clientX - e.clientX) / scale.value),
      dy = Math.round((event.clientY - e.clientY) / scale.value)
    if (resize) {
      l.w = Math.min(794 - x, Math.max(12, w + dx))
      l.h = Math.min(1122 - y, Math.max(8, h + dy))
    } else {
      l.x = Math.max(0, Math.min(794 - w, x + dx))
      l.y = Math.max(0, Math.min(1122 - h, y + dy))
    }
  }
  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
}
function layerStyle(l: Layer) {
  return {
    left: l.x + 'px',
    top: l.y + 'px',
    width: l.w + 'px',
    height: l.h + 'px',
    transform: `rotate(${l.rotation}deg)`,
    opacity: l.opacity,
    color: l.color,
    fontSize: l.size + 'px',
    '--radius': l.round + '%',
  }
}
</script>
<template>
  <div class="canvas" :style="style">
    <div ref="probe" :class="['paper', 'probe', doc.style.theme]" inert>
      <Piece v-for="b in blocks" :block="b" :key="b.item?.id || b.section.id" probe />
    </div>
    <div
      class="viewport"
      ref="viewport"
      @scroll="scroll"
      @wheel.ctrl.prevent="adjust($event.deltaY > 0 ? -0.05 : 0.05)"
    >
      <div class="pages" :style="{ width: 794 * scale + 'px' }">
        <div class="frame" v-for="(rows, n) in pages" :key="n" :style="{ height: 1123 * scale + 'px' }">
          <div :class="['sheet', 'paper', doc.style.theme]" :style="{ transform: `scale(${scale})` }">
            <Piece v-for="b in rows" :block="b" :key="`${b.item?.id || b.section.id}:${b.fragment?.start || 0}`" />
            <div
              v-for="l in doc.elements.filter((e) => e.page === n)"
              :key="l.id"
              class="floating"
              :data-id="l.id"
              :style="layerStyle(l)"
              :class="{ picked: selected === l.id }"
              @pointerdown.stop="drag($event, l)"
            >
              <img v-if="l.kind === 'image'" :src="l.src" draggable="false" />
              <Editable v-else-if="l.kind === 'text'" v-model="l.text" :readonly="l.locked" />
              <div v-else-if="l.kind === 'shape'" class="shape" />
              <component v-else :is="icons[l.icon]" class="symbol" />
              <template v-if="selected === l.id && !busy && !preview"
                ><Lock v-if="l.locked" class="handle" /><i
                  v-else
                  class="handle"
                  @pointerdown.stop.prevent="drag($event, l, true)"
              /></template>
            </div>
            <span class="folio" v-if="doc.style.numbers">
              <span v-if="doc.style.theme === 'studio'" class="signature">{{ signature }}</span>
              {{ n + 1 }} / {{ count }}
            </span>
          </div>
        </div>
        <button class="addpage" v-if="!preview" @click="addSection('分页符')"><Plus />添加新页</button>
      </div>
    </div>
    <div class="zoom">
      <button title="上一页" @click="go(page - 1)" :disabled="page === 0"><ChevronLeft /></button
      ><span>{{ page + 1 }} / {{ count }}</span
      ><button title="下一页" @click="go(page + 1)" :disabled="page >= count - 1">
        <ChevronRight /></button
      ><i /> <button title="缩小" @click="adjust(-0.1)"><Minus /></button
      ><button title="原始尺寸" @click="zoom = 1">{{ Math.round(scale * 100) }}%</button
      ><button title="放大" @click="adjust(0.1)"><Plus /></button>
      <button title="适应宽度" @click="zoom = 0"><Scan /></button><i /><button
        :title="preview ? '退出预览' : '全屏预览'"
        @click="preview = !preview"
      >
        <Minimize2 v-if="preview" /><Maximize2 v-else />
      </button>
    </div>
  </div>
</template>
