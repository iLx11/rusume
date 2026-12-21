<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { ArrowRight, Copy, ShieldCheck } from 'lucide-vue-next'
import { modal, toast } from './store'

const path = ref('')
const error = ref('')
const config = computed(() => JSON.stringify({ mcpServers: { folio: { command: path.value, args: ['--mcp'] } } }, null, 2))
onMounted(async () => {
  if (!isTauri()) {
    error.value = '仅桌面版 Folio 提供本机 MCP 配置。'
    return
  }
  try { path.value = await invoke<string>('mcp_command') }
  catch { error.value = '无法读取程序路径，请重新打开 Folio。' }
})
async function copy() {
  try {
    await navigator.clipboard.writeText(config.value)
    toast('已复制 MCP 配置')
  } catch { toast('无法访问剪贴板，请手动复制配置') }
}
</script>
<template>
  <div class="connection">
    <button class="outline wide" @click="modal = 'agent-guide'"><ArrowRight />查看接入教程</button>
    <div class="row"><b>本地服务</b><span>stdio</span></div>
    <div v-if="error" role="status">{{ error }}</div>
    <template v-else-if="path">
      <textarea readonly aria-label="MCP 配置" :value="config" @focus="($event.target as HTMLTextAreaElement).select()" />
      <button class="primary wide" @click="copy"><Copy />复制 MCP 配置</button>
    </template>
    <div class="scope"><ShieldCheck />当前简历 · 可见正文读写</div>
    <p>不共享基本信息、图片、隐藏项及浮动元素。正文中的敏感信息可能经外部工具发送至云端。</p>
  </div>
</template>
<style scoped>
.connection { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; color: var(--text) }
.row span { text-align: right; color: var(--muted) }
textarea {
  width: 100%;
  height: 260px;
  max-height: max(130px, 90dvh - 340px);
  padding: 12px;
  background: #f7f9fc;
  font: 13px/1.5 Consolas, monospace;
  overflow-wrap: anywhere;
  resize: none;
}
@supports (field-sizing: content) {
  textarea { field-sizing: content; height: auto; }
}
.scope { display: flex; align-items: center; gap: 7px; border-top: 1px solid var(--border); padding-top: 16px; margin-top: 4px; font-weight: 600 }
.scope svg { color: var(--brand) }
p { margin: -6px 0 0; color: #53627a; font-size: 13px; line-height: 1.7 }
</style>
