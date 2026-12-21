<script setup lang="ts">
import { dragging, startDrag } from './sectionDrag'
import {
  GripVertical,
  Eye,
  EyeOff,
  Plus,
  Type,
  Image,
  Shapes,
  Smile,
  Files,
  FileUp,
  X,
  Layers,
} from 'lucide-vue-next'
import { icons, plain, type Section } from './model'
import { drawer, doc, modal, practice, selected, locate, moveSection, loadFile, upload, addElement } from './store'
function toggle(s: Section) {
  s.hidden = !s.hidden
  if (!s.hidden && !s.items[0]?.body && s.kind === 'section') locate(s.id)
}
</script>
<template>
  <aside class="left" :class="{ shown: drawer === 'left' }">
    <div class="scroll">
      <div class="outline-title">
        <Layers />简历模块<button class="narrow" @click="drawer = ''" title="收起"><X /></button>
      </div>
      <div class="outline-list">
        <div
          v-for="(s, i) in doc.sections"
          :key="s.id"
          class="module"
          :data-id="s.id"
          :class="{ current: selected === s.id, hidden: s.hidden, moving: dragging?.id === s.id }"
        >
          <span class="grip" title="拖动模块排序" @pointerdown.prevent="startDrag($event, s)"><GripVertical /></span>
          <button
            @click="locate(s.id)"
            @keydown.alt.up.prevent="moveSection(i, i - 1)"
            @keydown.alt.down.prevent="moveSection(i, i + 1)"
          >
            <component :is="icons[s.icon]" /><span>{{ plain(s.title) || '未命名' }}</span>
          </button>
          <button :title="s.hidden ? '显示模块' : '隐藏模块'" @click="toggle(s)">
            <EyeOff v-if="s.hidden" /><Eye v-else />
          </button>
        </div>
        <button class="wide dashed" @click="modal = 'add'"><Plus />添加模块</button>
      </div>
      <div class="insert">
        <div class="outline-title"><Plus />插入元素</div>
        <div class="tools">
          <button @click="addElement('text')"><Type />文本框</button
          ><button @click="upload()"><Image />图片</button>
          <button @click="modal = 'shapes'"><Shapes />形状</button
          ><button @click="modal = 'icons'"><Smile />图标</button>
        </div>
        <div
          v-for="el in doc.elements"
          :key="el.id"
          class="module"
          :class="{ current: selected === el.id }"
        >
          <button @click="locate(el.id)">
            <component :is="icons[el.icon]" /><span>{{
              plain(el.text) ||
              { icon: '图标', shape: '形状', image: '图片', text: '文本框', chip: '插画' }[el.kind]
            }}</span></button
          ><small>P{{ el.page + 1 }}</small>
        </div>
      </div>
    </div>
      <div v-if="!practice" class="files">
      <button @click="modal = 'files'"><Files />我的简历</button
      ><button title="导入备份或文本" @click="loadFile"><FileUp />导入</button>
    </div>
  </aside>
  <div class="drag-overlay" v-if="dragging" aria-hidden="true">
    <div class="drag-label" :style="{ left: dragging.x + 'px', top: dragging.y + 'px' }">
      <GripVertical /><span>{{ dragging.label }}</span>
    </div>
    <div v-if="dragging.target" class="drop-line" :style="{
      top: dragging.target.top + 'px', left: dragging.target.left + 'px', width: dragging.target.width + 'px'
    }" />
  </div>
</template>
