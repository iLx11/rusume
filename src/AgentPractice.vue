<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { CheckCircle2, ChevronDown, ChevronUp, Copy, Download, Plug, X } from 'lucide-vue-next'
import { endPractice, modal, practice, practiceAfter, practiceBefore, practiceProgress } from './store'

const progress = practiceProgress
const open = ref(true)
const manual = ref(false)
const source = ref<HTMLTextAreaElement>()
const feedback = ref('')
const lead = ref<HTMLButtonElement>()
const instruction = computed(() => {
  const token = practice.value?.id
  if (!progress.value.read) return `帮我验证 Folio 是否连通：实际调用 Folio 的 read_resume 工具，参数为 {"practiceId":"${token}"}。只验证这份临时练习，必须保留 practiceId；不要读取正式简历或修改任何内容。如果无法调用或调用失败，请说明原因，不要声称验证成功。`
  if (!progress.value.preview) return `继续 Folio 临时练习（practiceId: ${token}）：用 read_resume（也传 practiceId）获取最新 documentId、revision 和条目 ID。调用 apply_resume_edits，传相同 practiceId 和 dryRun:true。在「馆藏索引 · 虚构示例」条目用 replace_text 把「${practiceBefore}」改成「${practiceAfter}」，并用 move_section 把「项目经历」移到「工作经历」前面。只预览，不保存。`
  if (!progress.value.preview.approved) return '核对上面的两项变更。点击「确认并复制保存指令」后才会提供保存指令。'
  return `我已在 Folio 确认本次临时练习预览。用同一次预览的 documentId、revision、operations 和 practiceId ${token} 调用 apply_resume_edits，此次传 dryRun:false。仅提交刚才的两项修改。若版本冲突，请先停止，不要操作正式简历。`
})
onMounted(() => lead.value?.focus({ preventScroll: true }))
watch(() => [progress.value.read, !!progress.value.preview, progress.value.applied], () => {
  feedback.value = ''
  manual.value = false
})
async function copy(approve = false) {
  if (approve && progress.value.preview) progress.value.preview.approved = true
  try { await navigator.clipboard.writeText(instruction.value); feedback.value = '已复制，请发给同一个 AI' }
  catch {
    manual.value = true
    await nextTick()
    source.value?.focus()
    source.value?.select()
    feedback.value = '请按 Ctrl+C 手动复制'
  }
}
</script>

<template>
  <section class="exercise" aria-label="Agent 接入练习">
    <div class="practice-head">
      <button ref="lead" class="practice-toggle" :aria-expanded="open" @click="open = !open">
        <Plug /><b>临时练习</b><ChevronUp v-if="open"/><ChevronDown v-else/>
      </button>
      <strong v-if="progress.applied" class="indicator"><CheckCircle2 />已验证编辑</strong>
      <strong v-else-if="progress.read" class="indicator"><CheckCircle2 />已连通</strong>
      <button class="outline practice-exit" @click="endPractice"><X />{{ progress.applied ? '完成练习' : '退出练习' }}</button>
    </div>
    <div v-if="open" class="practice-body" aria-live="polite">
      <template v-if="progress.applied">
        <p><b>练习完成。</b>纸面已更新文字和模块顺序。可以用 Ctrl+Z 撤销，或导出练习 PDF。退出会丢弃练习内容并回到原简历。</p>
        <button class="outline" @click="modal = 'export'"><Download />试试导出</button>
      </template>
      <template v-else>
        <p v-if="!progress.read"><b>第 2 步 · 验证连接</b>　点击「复制验证指令」，粘贴给刚才的 AI。这里显示「已连通」就成功，不会读取正式简历。</p>
        <p v-else-if="!progress.preview"><b>连接成功</b>　现在可以退出练习。也可以继续试一次编辑，确认前纸面不会改动。</p>
        <p v-else><b>核对并确认练习修改</b>　预览将把「{{ practiceBefore }}」改为「{{ practiceAfter }}」，并把项目经历移到工作经历前。确认后将新指令发给同一个 AI。</p>
        <div class="practice-buttons">
          <button class="primary" @click="copy(!!progress.preview)"><Copy />{{ progress.preview ? (progress.preview.approved ? '再次复制保存指令' : '确认并复制保存指令') : (progress.read ? '复制预览指令' : '复制验证指令') }}</button>
          <button class="outline" @click="manual = !manual">{{ manual ? '收起指令' : '查看指令' }}</button>
          <span class="copy-feedback">{{ feedback }}</span>
        </div>
        <textarea v-if="manual" ref="source" readonly aria-label="练习指令" :value="instruction" spellcheck="false" />
        <details v-if="!progress.read"><summary>未显示「已连通」？</summary><p>让 AI 实际运行 Folio 的读取工具，光回复「配置好了」不算连通。如果 AI 找不到工具，先重新加载或重启 AI 工具，然后再发验证指令。若移动过 Folio.exe，请从「连接工具」重新复制配置。</p></details>
      </template>
    </div>
  </section>
</template>

<style scoped>
.exercise { flex: none; background: #f5f8ff; border-bottom: 1px solid #d9e3f9; border-left: 3px solid var(--brand); color: var(--text); padding: 7px clamp(9px, 1.5vw, 19px); max-height: 46dvh; overflow: auto; }
.practice-head { display: flex; gap: 8px 13px; align-items: center; flex-wrap: wrap; }
.practice-toggle { color: #253e79; min-height: 33px; padding: 0 5px; }
.practice-toggle svg:last-child { width: 13px; }
.practice-exit { margin-left: auto; min-height: 30px; height: 32px; padding: 0 8px; }
.indicator { color: #126958; display: inline-flex; gap: 5px; align-items: center; font-size: 12px; }
.indicator svg { width: 15px; }
.practice-body { display: grid; gap: 7px; margin: 5px 0 3px; min-width: 0; }
.practice-body > button { justify-self: start; }
.practice-buttons { display: flex; flex-wrap: wrap; gap: 8px; }
.copy-feedback { align-self: center; color: #126958; font-size: 12px; }
p, details { margin: 0; color: var(--text); font-size: 13px; line-height: 1.65; }
p b { color: #182e59; }
details summary { cursor: pointer; color: #294981; }
textarea { width: min(100%, 850px); min-height: 64px; max-height: 17dvh; font-size: 13px; }
</style>
