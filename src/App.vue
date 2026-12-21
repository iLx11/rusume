<script setup lang="ts">
import { onMounted, onUnmounted, ref, nextTick, watch } from 'vue'
import {
  Pencil,
  CloudCheck,
  Undo2,
  Redo2,
  Plug,
  Eye,
  Download,
  ChevronDown,
  ArrowLeft,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  List,
  ListOrdered,
  Link,
  RemoveFormatting,
  PanelLeft,
  Settings2,
  Highlighter,
} from 'lucide-vue-next'
import {
  doc,
  practice,
  dismissAgentGuide,
  modal,
  drawer,
  preview,
  saved,
  toast,
  message,
  busy,
  historyMove,
  canUndo,
  canRedo,
  layer,
  removeLayer,
  save,
  overflow,
} from './store'
import { fontList, validLink } from './model'
import { family, hasFont, importFont, inlineFonts, type FontKey } from './fonts'
import FontSelect from './FontSelect.vue'
import Canvas from './Canvas.vue'
import Inspector from './Inspector.vue'
import Outline from './Outline.vue'
import Dialogs from './Dialogs.vue'
import AgentPractice from './AgentPractice.vue'
const renaming = ref(false),
  name = ref<HTMLInputElement>(),
  color = ref('#263550')
const tools = [
  ['bold', '加粗', Bold],
  ['italic', '斜体', Italic],
  ['underline', '下划线', Underline],
  ['strikeThrough', '删除线', Strikethrough],
  ['justifyLeft', '左对齐', AlignLeft],
  ['justifyCenter', '居中', AlignCenter],
  ['justifyRight', '右对齐', AlignRight],
  ['insertUnorderedList', '无序列表', List],
  ['insertOrderedList', '有序列表', ListOrdered],
  ['createLink', '链接', Link],
  ['removeFormat', '清除格式', RemoveFormatting],
] as const
const pressed = ref<string[]>([])
const selectionFont = ref<FontKey>()
let range: Range | undefined
watch([doc, preview], () => {
  range = undefined
  selectionFont.value = undefined
  pressed.value = []
})
function capture() {
  const sel = getSelection()
  if (!sel?.rangeCount) return
  const el = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement
  if (!(el as HTMLElement)?.closest('.editable[contenteditable=true]')) return
  range = sel.getRangeAt(0).cloneRange()
  selectionFont.value = undefined
  if (!range.collapsed) {
    const name = document.queryCommandValue('fontName').split(',')[0].trim().replace(/["']/g, '')
    const index = fontList.indexOf(name)
    if (index !== -1) selectionFont.value = index
    else if (/^FolioFont[a-f0-9]{32}$/.test(name)) selectionFont.value = name
  }
  pressed.value = tools.filter((t) => document.queryCommandState(t[0])).map((t) => t[0])
}
function format(cmd: string, value = '') {
  if (!range?.startContainer.isConnected) {
    toast('请先在简历中选中文字')
    return
  }
  const sel = getSelection()!
  sel.removeAllRanges()
  sel.addRange(range)
  if (cmd === 'createLink') {
    const url = prompt('链接地址（留空取消链接）', 'https://')
    if (url === null) return
    if (!url) cmd = 'unlink'
    else if (!validLink(url)) {
      toast('链接需以 https://、mailto: 或 tel: 开头')
      return
    } else value = url
  }
  document.execCommand(cmd, false, value)
  capture()
}
function setFont(font: FontKey) {
  if (range && !range.collapsed && range.startContainer.isConnected) format('fontName', family(font))
  else doc.value.style.font = font
}
const fontFile = ref<HTMLInputElement>()
const importing = ref(false)
let fontSelection: Range | undefined
function chooseFont(toolbar = false) {
  if (importing.value) return
  fontSelection = toolbar && range && !range.collapsed && range.startContainer.isConnected
    ? range.cloneRange() : undefined
  fontFile.value?.click()
}
async function addFont(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || importing.value) return
  const target = doc.value
  const selection = fontSelection
  const text = selection?.toString()
  const missing = [...inlineFonts(target)].filter(id => !hasFont(id))
  importing.value = true
  try {
    const id = await importFont(file)
    if (doc.value !== target || busy.value || preview.value || modal.value ||
        (selection && (!selection.startContainer.isConnected || !text || selection.toString() !== text))) {
      toast('字体已加入本地字体库，未更改简历')
      return
    }
    if (!selection && missing.includes(id) && target.style.font !== id) {
      toast('已恢复缺失的局部字体')
      return
    }
    if (selection) {
      range = selection
      format('fontName', id)
    } else target.style.font = id
    await nextTick()
    if (await save()) toast(selection ? '字体已应用到选中文字' : '已应用全局字体')
  } catch (error) {
    toast(error instanceof Error ? error.message : '无法导入字体')
  } finally {
    fontSelection = undefined
    importing.value = false
  }
}
function key(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    if (modal.value) dismissAgentGuide()
    else if (drawer.value) drawer.value = ''
    else preview.value = false
    return
  }
  if (modal.value || busy.value) return
  if (e.metaKey || e.ctrlKey) {
    const k = e.key.toLowerCase()
    if (k === 's') {
      e.preventDefault()
      if (practice.value) toast('练习不自动保存，可手动导出')
      else save().then(() => toast(saved.value))
    }
    if (['z', 'y'].includes(k) && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault()
      historyMove(k === 'y' || e.shiftKey)
    }
  }
  if (
    e.key === 'Delete' &&
    layer.value &&
    !preview.value &&
    !(e.target as HTMLElement)?.closest('input,textarea,[contenteditable=true]')
  )
    removeLayer()
}
function rename() {
  renaming.value = true
  nextTick(() => name.value?.select())
}
function checkDrawer() {
  if (innerWidth > (drawer.value === 'left' ? 870 : 1100)) drawer.value = ''
}
onMounted(() => {
  window.addEventListener('resize', checkDrawer)
  document.addEventListener('selectionchange', capture)
  window.addEventListener('keydown', key)
})
onUnmounted(() => {
  window.removeEventListener('resize', checkDrawer)
  document.removeEventListener('selectionchange', capture)
  window.removeEventListener('keydown', key)
})
</script>
<template>
  <div class="workspace" :class="{ preview, busy, 'practice-mode': practice }">
    <header class="top" :inert="!!modal || !!drawer">
      <button class="brand" :disabled="!!practice" @click="modal = 'files'" title="我的简历">
        <img src="/folio.svg" alt="" />Folio
      </button>
      <i class="divider" />
      <input
        v-if="renaming"
        ref="name"
        maxlength="80"
        v-model="doc.name"
        @keydown.enter="name?.blur()"
        @blur="
          renaming = false;
          doc.name = doc.name.trim() || '未命名简历'
        "
      />
      <button class="docname" v-else :disabled="!!practice" @click="rename">
        <span>{{ doc.name }}</span
        ><Pencil v-if="!practice" />
      </button>
      <button v-if="!practice" class="saved" title="立即保存" @click="save().then(() => toast(saved))">
        <CloudCheck />{{ saved }}
      </button>
      <div class="spacer" />
      <template v-if="!preview">
        <button class="square history" title="撤销" :disabled="!canUndo" @click="historyMove()">
          <Undo2 /></button
        ><button class="square history" title="重做" :disabled="!canRedo" @click="historyMove(true)">
          <Redo2 /></button
        ><i class="divider history" />
          <button v-if="!practice" class="connect" title="连接工具 · MCP" @click="modal = 'connect'">
          <Plug /><span>连接工具</span>
        </button>
      </template>
      <button
        class="outline previewbtn"
        title="预览"
        @click="
          preview = !preview;
          drawer = ''
        "
        v-if="!preview"
      >
        <Eye /><span>预览</span>
      </button>
      <button class="outline" v-else @click="preview = false"><ArrowLeft />返回编辑</button>
      <button class="primary exportbtn" title="导出简历" @click="modal = 'export'">
        <Download /><span>导出简历</span><ChevronDown />
      </button>
    </header>
    <AgentPractice v-if="practice" :inert="!!modal || !!drawer || busy" />
    <div class="body-grid" :inert="!!modal">
      <div class="scrim" v-if="drawer && !preview" @click="drawer = ''" />
      <Outline v-if="!preview" />
      <main>
        <div class="toolbar" v-if="!preview">
          <button title="简历模块" class="compact square" @click="drawer = 'left'"><PanelLeft /></button>
          <div class="toolbar-scroll">
            <FontSelect title="字体" :model-value="selectionFont ?? doc.style.font" :disabled="importing"
              @update:model-value="setFont" @import="chooseFont(true)" />
            <select title="正文字号" v-model.number="doc.style.size">
              <option v-for="n in 10" :value="n + 10">{{ n + 10 }}</option>
            </select>
            <template v-for="([cmd, title, ico], idx) in tools" :key="cmd">
              <template v-if="idx === 4">
                <label class="ink" title="文字颜色" :style="{ '--ink': color }"
                  >A<input type="color" v-model="color" @change="format('foreColor', color)"
                /></label>
                <button
                  class="square"
                  title="高亮"
                  @mousedown.prevent
                  @click="format('hiliteColor', '#fff098')"
                >
                  <Highlighter />
                </button>
              </template>
              <i v-if="[0, 4, 7, 9].includes(idx)" class="divider" />
              <button
                class="square"
                :class="{ on: pressed.includes(cmd) }"
                :title="title"
                @mousedown.prevent
                @click="format(cmd)"
              >
                <component :is="ico" />
              </button>
            </template>
          </div>
          <button title="样式设置" class="narrow square" @click="drawer = 'right'"><Settings2 /></button>
        </div>
        <div class="error alert" v-if="overflow">当前条目高度超出一页，请拆分条目或缩小字号。</div>
        <Canvas />
      </main>
      <Inspector v-if="!preview" :importing="importing" @import-font="chooseFont()" />
    </div>
    <input ref="fontFile" type="file" hidden accept=".ttf,.otf,.woff,.woff2" @change="addFont" />
    <Dialogs v-if="modal" />
    <div v-if="message || busy" class="toast" role="status">{{ busy ? '正在导出…' : message }}</div>
  </div>
</template>
