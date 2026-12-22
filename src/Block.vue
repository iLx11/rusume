<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { ArrowUpRight, GripVertical, PencilLine } from 'lucide-vue-next'
import { busy, doc, selected, preview, pane, pick, moveSection } from './store'
import { dragging, startDrag } from './sectionDrag'
import { icons, validLink, plain, type Block, type BodyFragment } from './model'
import Editable from './Editable.vue'
import Circuit from './Circuit.vue'
const props = defineProps<{ block: Block; probe?: boolean }>()
const s = computed(() => props.block.section),
  row = computed(() => props.block.item)
const continuation = computed(() => (props.block.fragment?.start ?? 0) > 0)
const piece = ref<HTMLElement>()
const draft = shallowRef<{ fragment: BodyFragment; html: string }>()
const fragmentText = computed(() => draft.value?.fragment === props.block.fragment
  ? draft.value?.html ?? '' : props.block.fragment?.html ?? '')
function blurFragment() {
  const editor = piece.value?.querySelector<HTMLElement>('.flow-edit')
  if (editor === document.activeElement) editor?.blur()
}
function updateFragment(html: string) {
  const fragment = props.block.fragment, item = row.value
  if (!fragment || !item || preview.value || busy.value) return
  const body = fragment.write(item.body, html)
  if (body === undefined) { blurFragment(); return }
  draft.value = { fragment, html }
  item.body = body
}
watch(() => props.block.fragment, () => { draft.value = undefined })
watch(() => row.value?.body, body => {
  if (body !== undefined && props.block.fragment && !props.block.fragment.isCurrent(body)) blurFragment()
})
async function editBody(event: Event) {
  if (props.probe || preview.value || busy.value || !row.value || (event.target as HTMLElement).closest('a')) return
  const id = row.value.id
  pick(s.value.id)
  await nextTick()
  const editor = document.getElementById(`entry-body-${id}`)
  editor?.focus({ preventScroll: true })
  editor?.scrollIntoView({ block: 'nearest' })
}
const canEditFragment = computed(() => !props.probe && !preview.value && !busy.value)
function step(direction: number) {
  const i = doc.value.sections.indexOf(s.value)
  moveSection(i, i + direction)
}
function link(e: MouseEvent) {
  if ((e.target as HTMLElement).closest('a')) {
    e.preventDefault()
    if (preview.value) {
      const url = (e.target as HTMLElement).closest('a')?.href
      if (url && validLink(url)) window.open(url, '_blank', 'noopener')
    }
  }
}
</script>
<template>
  <section
    ref="piece"
    class="piece"
    :data-id="s.id"
    :class="[s.kind, { first: block.first, chosen: !probe && pane === 'edit' && selected === s.id, moving: !probe && dragging?.id === s.id }]"
    @click="link"
    @mousedown="!preview && pick(s.id, false)"
  >
    <button
      v-if="block.first && !probe && !preview && !busy"
      class="paper-grip" :title="`拖动排序：${plain(s.title) || '未命名'}`"
      @pointerdown.stop.prevent="startDrag($event, s)" @click.stop="$event.detail === 0 && pick(s.id)"
      @keydown.alt.up.prevent="step(-1)" @keydown.alt.down.prevent="step(1)"
    ><GripVertical /></button>
    <template v-if="s.kind === 'profile'">
      <img v-if="s.items[0].src" class="portrait" alt="证件照" :src="s.items[0].src" />
      <Circuit v-else-if="doc.style.art" />
      <div class="identity">
        <Editable v-model="s.items[0].head" :readonly="probe" single class="person" data-placeholder="姓名" />
        <Editable v-model="s.items[0].meta" :readonly="probe" single class="role" data-placeholder="求职意向" />
      </div>
      <div class="contacts">
        <a
          v-for="contact in s.items.slice(1).filter((i) => !i.hidden)"
          :key="contact.id"
          :href="validLink(contact.url)"
        >
          <component :is="icons[contact.icon]" /><Editable
            v-model="contact.head"
            :readonly="probe"
            single
          />
        </a>
      </div>
    </template>
    <template v-else>
      <div v-if="block.first && s.showTitle" class="section-title">
        <component :is="icons[s.icon]" /><Editable v-model="s.title" :readonly="probe" single />
      </div>
      <template v-if="row">
        <template v-if="!continuation">
          <img v-if="row.src" :src="row.src" class="entry-image" alt="条目配图" :width="row.imageSize||91" :height="row.imageSize||91" />
          <div class="entry-title" v-if="row.head || row.meta || row.url">
            <Editable v-model="row.head" :readonly="probe" single />
            <a v-if="validLink(row.url)" :href="row.url" :title="row.url"><ArrowUpRight /></a>
            <Editable v-model="row.meta" :readonly="probe" single class="meta" />
          </div>
          <div class="tags" v-if="row.tags">
            <span v-for="(tag, i) in row.tags.split(/[,，]/)" :key="i">{{ tag.trim() }}</span>
          </div>
        </template>
        <template v-if="block.fragment">
          <Editable class="description flow-edit" :model-value="fragmentText" @update:model-value="updateFragment" data-placeholder="点击填写内容" />
          <button v-if="canEditFragment" class="fragment-edit" type="button" title="编辑整条跨页正文" @click.stop="editBody"><PencilLine /></button>
        </template>
        <Editable v-else v-model="row.body" :readonly="probe" class="description" data-placeholder="点击填写内容" />
      </template>
    </template>
  </section>
</template>
