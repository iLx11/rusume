<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { ArrowRight, Copy, ShieldCheck } from 'lucide-vue-next'
import { beginPractice, dismissAgentGuide } from './store'

const path = ref('')
const error = ref('')
const client = ref<'fields' | 'json' | 'codex'>('fields')
const showPrompt = ref(false)
const promptField = ref<HTMLTextAreaElement>()
const manualField = ref<HTMLTextAreaElement>()
const promptFeedback = ref('')
const manualFeedback = ref('')
const config = computed(() => JSON.stringify({ mcpServers: { folio: { command: path.value, args: ['--mcp'] } } }, null, 2))
const setupPrompt = computed(() => [
  '请帮我把本机的 Folio 简历编辑器接入当前 AI 工具。这是本地 stdio MCP 配置：',
  config.value,
  '如果你支持并有权限修改本机 MCP 设置，请只添加或更新 folio，保留其他配置；需要授权时先问我。不要安装额外软件，也不要读取或修改简历。如果你不能代配，请告诉我具体在哪个设置页面操作、要填什么；如果当前工具不支持本地 MCP，请直接说明。',
  '如需重新加载或重启，请提醒我。配置后请让我回到 Folio 点「打开练习验证」→「复制验证指令」，再把那条指令发给你。请不要把配置完成当成连接成功。',
].join('\n\n'))
const manualText = computed(() => client.value === 'fields' ? path.value : client.value === 'codex'
  ? `codex mcp add folio -- '${path.value.replace(/'/g, "''")}' --mcp`
  : config.value)
const copyLabel = computed(() => ({ fields: '复制程序路径', json: '复制 MCP 配置', codex: '复制 PowerShell 命令' })[client.value])
onMounted(async () => {
  if (!isTauri()) { error.value = '接入与练习仅在桌面版提供。请先打开 Folio.exe。'; return }
  try { path.value = await invoke<string>('mcp_command') }
  catch { error.value = '取不到程序路径。请从固定位置重新打开 Folio.exe。' }
})
async function copySetup() {
  try {
    await navigator.clipboard.writeText(setupPrompt.value)
    promptFeedback.value = '已复制，请粘贴到你的 AI 对话里。'
  } catch {
    showPrompt.value = true
    await nextTick()
    promptField.value?.focus()
    promptField.value?.select()
    promptFeedback.value = '请按 Ctrl+C 手动复制。'
  }
}
async function copyManual() {
  try { await navigator.clipboard.writeText(manualText.value); manualFeedback.value = '已复制' }
  catch {
    manualField.value?.focus()
    manualField.value?.select()
    manualFeedback.value = '请按 Ctrl+C 手动复制'
  }
}
</script>

<template>
  <div class="setup">
    <div class="setup-intro">
      <h2>两步连接你的 AI 工具</h2>
      <p>用支持本地连接的 AI 工具，无需在 Folio 注册或填写密钥。</p>
    </div>
    <p v-if="error" class="guide-note" role="status">{{ error }}</p>
    <ol v-else-if="path" class="steps">
      <li>
        <span class="step-number" aria-hidden="true">1</span>
        <div class="step-content">
          <h3>把配置说明发给 AI</h3>
          <p>复制后粘贴到你的 AI 对话里。有权限的 AI 可以帮你配置；否则按它给出的步骤操作。</p>
          <div class="copyline">
            <button class="primary" @click="copySetup"><Copy />复制给 AI</button>
            <button class="outline" aria-controls="agent-setup-prompt" :aria-expanded="showPrompt" @click="showPrompt = !showPrompt">{{ showPrompt ? '收起文本' : '查看文本' }}</button>
          </div>
          <p v-if="promptFeedback" role="status" class="feedback">{{ promptFeedback }}</p>
          <textarea v-show="showPrompt" id="agent-setup-prompt" ref="promptField" class="prompt-text" readonly aria-label="发给 AI 的配置说明" :value="setupPrompt" spellcheck="false" />
        </div>
      </li>
      <li>
        <span class="step-number" aria-hidden="true">2</span>
        <div class="step-content">
          <h3>用一份练习简历验证</h3>
          <p>配置后，打开练习，把「复制验证指令」发给同一个 AI。Folio 显示<strong>「已连通」</strong>就成功，不会动你的正式简历。</p>
          <button class="outline" @click="beginPractice">打开练习验证<ArrowRight /></button>
        </div>
      </li>
    </ol>
    <p v-else class="guide-note" role="status">正在读取本地程序路径…</p>
    <div class="guide-help">
      <details v-if="path">
        <summary>手动配置（AI 不能代配时）</summary>
        <div class="setup-method">
          <label>配置方式
            <select v-model="client" @change="manualFeedback = ''">
              <option value="fields">在设置中填写命令</option>
              <option value="json">粘贴 JSON 配置</option>
              <option value="codex">Codex CLI（PowerShell）</option>
            </select>
          </label>
          <p v-if="client === 'fields'">在 AI 工具的 MCP 设置中添加本地服务。名称填 <code>folio</code>，类型选 <code>stdio</code>，下方路径填入「命令」，参数单独填一项 <code>--mcp</code>。</p>
          <p v-else-if="client === 'json'">把下方配置中的 <code>folio</code> 合并到工具已有的 <code>mcpServers</code>。不要覆盖其他服务。</p>
          <p v-else>把下面一行粘贴到 PowerShell 执行。可用 <code>codex mcp list</code> 检查列表中是否有 <code>folio</code>。</p>
          <textarea ref="manualField" readonly :class="{ json: client === 'json' }" :aria-label="copyLabel.slice(2)" :value="manualText"
            @focus="($event.target as HTMLTextAreaElement).select()" spellcheck="false" />
          <div class="copyline">
            <button class="outline" @click="copyManual"><Copy />{{ copyLabel }}</button>
            <span role="status" class="feedback">{{ manualFeedback }}</span>
          </div>
          <p>保存后让 AI 工具重新加载服务（必要时重启 AI 工具），保持 Folio 打开，再进行练习验证。</p>
        </div>
      </details>
      <details>
        <summary>连不上？隐私与排查</summary>
        <p>普通网页聊天不能直接配置本机工具。请使用支持本地 stdio MCP 的 AI 工具。若移动过 Folio.exe，请重新复制配置，更新命令路径。</p>
        <p><ShieldCheck />配置说明只包含程序路径和启动参数。验证只读取虚构的练习简历。正式使用时，外部工具可读取当前简历的可见正文，不包括个人信息栏、照片和隐藏内容；外部工具可能把正文发送至云端，请只连接可信工具。移除 AI 工具中的 <code>folio</code> 服务即可断开。</p>
      </details>
    </div>
    <div class="guide-actions">
      <button class="outline" @click="dismissAgentGuide">暂不接入</button>
    </div>
  </div>
</template>

<style scoped>
.setup { display: grid; gap: 13px; min-width: 0; color: var(--text); }
.setup-intro { border-left: 3px solid var(--brand); padding: 1px 0 1px 12px; }
h2 { margin: 0 0 4px; color: #18223a; font-size: clamp(19px, 4vw, 24px); }
h3 { margin: 0; color: #182e59; font-size: 15px; }
p { margin: 0; font-size: 13px; line-height: 1.6; overflow-wrap: anywhere; }
.steps { list-style: none; margin: 0; padding: 0; border: 1px solid var(--border); border-radius: 9px; }
.steps li { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: 10px; padding: 12px; }
.steps li + li { border-top: 1px solid var(--border); }
.step-number { display: grid; place-items: center; width: 25px; height: 25px; background: #edf3ff; color: #20469a; border-radius: 50%; font-size: 13px; font-weight: 700; }
.step-content { display: grid; justify-items: start; min-width: 0; gap: 6px; }
.step-content strong { color: #126958; }
.setup-method { display: grid; gap: 8px; min-width: 0; margin-top: 8px; }
.setup-method label { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; font-weight: 650; }
.setup-method label select { flex: 1 1 13rem; min-height: 34px; }
.copyline { display: flex; align-items: center; flex-wrap: wrap; gap: 5px 8px; }
.feedback { color: #126958; font-size: 12px; }
textarea { display: block; width: 100%; height: 54px; resize: vertical; background: #f7f9fc; font: 13px/1.5 Consolas, monospace; overflow-wrap: anywhere; }
textarea.json, textarea.prompt-text { height: 132px; }
code { font-family: Consolas, monospace; color: #20469a; }
.guide-help { display: grid; gap: 8px; }
summary { cursor: pointer; color: var(--text); font-size: 13px; font-weight: 650; }
details > p { margin-top: 7px; }
details svg { color: var(--brand); width: 14px; }
.guide-actions { display: flex; justify-content: end; }
.guide-note { color: var(--muted); }
@media (max-width: 420px) {
  .steps li { padding: 10px; gap: 8px; }
  .copyline button { padding-inline: 8px; }
}
</style>
