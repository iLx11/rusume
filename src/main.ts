import { createApp, nextTick } from 'vue'
import { invoke, isTauri } from '@tauri-apps/api/core'
import '@fontsource-variable/manrope'
import './style.css'
import './paper.css'
import App from './App.vue'
import { start, docs, busy, overflow, offerAgentGuide, toast } from './store'
import { restoreFonts } from './fonts'
import { schema } from './model'
import { controlRequest, runEditor } from './controller'

async function boot() {
  try { localStorage.removeItem('folio.model') } catch { /* unavailable storage */ }
  const mount = async () => {
    const loaded = await restoreFonts().catch(() => false)
    if (!loaded) toast('部分本地字体无法载入，请重新导入')
    createApp(App).mount('#app')
  }
  if (!isTauri()) {
    await start()
    await mount()
    return
  }
  const request = await invoke<unknown>('control_input')
  if (request !== null) {
    const reply = await controlRequest(request, () => start(true))
    return invoke('finish_control', { reply })
  }
  const input = await invoke<string | null>('export_input')
  if (input === null) {
    return runEditor(async () => {
      await start()
      await mount()
      offerAgentGuide()
    })
  }
  docs.value = [schema.parse(JSON.parse(input))]
  busy.value = true
  await mount()
  await nextTick()
  await document.fonts.ready
  await Promise.all(Array.from(document.images, (img) => img.decode()))
  await new Promise((resolve) => setTimeout(resolve, 250))
  await invoke('finish_export', { ready: !overflow.value })
}
boot().catch(async (error) => {
  if (isTauri()) {
    const reply = { ok: false, error: '本地编辑请求失败，请重新读取或检查编辑器是否已就绪' }
    await invoke('finish_control', { reply }).catch(() => {})
    await invoke('finish_export', { ready: false }).catch(() => {})
  }
  document.getElementById('app')!.textContent = '无法打开简历：' + String(error)
})
