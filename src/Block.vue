<script setup lang="ts">
import { computed } from 'vue'
import { ArrowUpRight, GripVertical } from 'lucide-vue-next'
import { busy, doc, selected, preview, pane, pick, moveSection } from './store'
import { dragging, startDrag } from './sectionDrag'
import { icons, validLink, plain, type Block } from './model'
import Editable from './Editable.vue'
import Circuit from './Circuit.vue'
const props = defineProps<{ block: Block; probe?: boolean }>()
const s = computed(() => props.block.section),
  row = computed(() => props.block.item)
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
        <img v-if="row.src" :src="row.src" class="entry-image" alt="条目配图" :width="row.imageSize||91" :height="row.imageSize||91" />
        <div class="entry-title" v-if="row.head || row.meta || row.url">
          <Editable v-model="row.head" :readonly="probe" single />
          <a v-if="validLink(row.url)" :href="row.url" :title="row.url"><ArrowUpRight /></a>
          <Editable v-model="row.meta" :readonly="probe" single class="meta" />
        </div>
        <div class="tags" v-if="row.tags">
          <span v-for="(tag, i) in row.tags.split(/[,，]/)" :key="i">{{ tag.trim() }}</span>
        </div>
        <Editable v-model="row.body" :readonly="probe" class="description" data-placeholder="点击填写内容" />
      </template>
    </template>
  </section>
</template>
