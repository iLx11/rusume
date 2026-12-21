<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  X,
  FilePlus2,
  Trash2,
  Copy,
  Printer,
  FileText,
  FileJson,
  Image,
  FileDown,
  FileUp,
  Plus,
  Check,
  ChevronRight,
  Square,
  Circle,
  Minus,
  RectangleHorizontal,
} from 'lucide-vue-next'
import {
  modal,
  dismissAgentGuide,
  docs,
  doc,
  current,
  addSection,
  create,
  selectDoc,
  dropDoc,
  loadFile,
  addElement,
  layer,
} from './store'
import { initial, icons, presets } from './model'
import { exportFile } from './export'
import Templates from './Templates.vue'
import Connect from './Connect.vue'
import AgentGuide from './AgentGuide.vue'
const closeButton = ref<HTMLButtonElement>()
const dialog = ref<HTMLElement>()
const opener = document.activeElement
onMounted(() => closeButton.value?.focus({ preventScroll: true }))
watch(modal, async (value) => {
  if (!value) return
  await nextTick()
  if (dialog.value) dialog.value.scrollTop = 0
  closeButton.value?.focus({ preventScroll: true })
})
onUnmounted(() => {
  if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
})
const titles: Record<string, string> = {
  templates: '简历模板',
  add: '添加模块',
  files: '我的简历',
  icons: '插入图标',
  shapes: '插入形状',
  export: '导出简历',
  connect: '连接工具 · MCP',
  'agent-guide': 'AI 工具接入教程',
}
const types = [
  ['pdf', 'PDF 文档', FileDown],
  ['png', '高清图片 · PNG', Image],
  ['json', '可编辑备份 · JSON', FileJson],
  ['txt', '纯文本 · TXT', FileText],
  ['print', '打印 / 另存为 PDF', Printer],
] as const
function shape(n: number) {
  addElement('shape')
  if (layer.value)
    Object.assign(
      layer.value,
      [{ w: 120, h: 120 }, { round: 50, w: 120, h: 120 }, { round: 7 }, { h: 4, w: 280 }][n],
    )
}
</script>
<template>
  <div class="veil" @click.self="dismissAgentGuide">
    <div ref="dialog" class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title" :data-dialog="modal">
      <header>
        <span id="dialog-title">{{ titles[modal] }}</span>
        <button ref="closeButton" title="关闭" @click="dismissAgentGuide"><X /></button>
      </header>
      <Templates v-if="modal === 'templates'" full />
      <Connect v-if="modal === 'connect'" />
      <AgentGuide v-if="modal === 'agent-guide'" />
      <div v-if="modal === 'add'" class="options">
        <button v-for="(ico, title) in presets" @click="addSection(title)">
          <component :is="icons[ico]" />{{ title }}</button
        ><button @click="addSection('分页符')"><Plus />分页符</button>
      </div>
      <div class="icons" v-if="modal === 'icons'">
        <button v-for="(ico, k) in icons" :title="k" @click="addElement('icon', '', k)">
          <component :is="ico" />
        </button>
      </div>
      <div class="options" v-if="modal === 'shapes'">
        <button v-for="(ico, i) in [Square, Circle, RectangleHorizontal, Minus]" @click="shape(i)">
          <component :is="ico" />{{ ['正方形', '圆形', '矩形', '直线'][i] }}
        </button>
      </div>
      <div class="list" v-if="modal === 'export'">
        <button v-for="[ext, label, ico] in types" @click="exportFile(ext)">
          <component :is="ico" />{{ label }}<ChevronRight />
        </button>
      </div>
      <template v-if="modal === 'files'">
        <div class="row">
          <button class="primary" @click="create(initial())"><FilePlus2 />新建</button>
          <button class="outline" @click="loadFile"><FileUp />导入</button>
        </div>
        <div class="file" v-for="(d, i) in docs" :key="d.id">
          <button @click="selectDoc(i)">
            <FileText /><span>{{ d.name }}</span
            ><Check v-if="i === current" /></button
          ><button
            title="创建副本"
            @click="create({ ...JSON.parse(JSON.stringify(d)), name: d.name + ' 副本' })"
          >
            <Copy /></button
          ><button title="删除简历" :disabled="docs.length === 1" @click="dropDoc(i)"><Trash2 /></button>
        </div>
      </template>
    </div>
  </div>
</template>
