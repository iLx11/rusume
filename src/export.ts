import { nextTick } from 'vue'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { doc, busy, toast, modal, readable, overflow } from './store'
import { fontCSS } from './fonts'

async function write(blob: Blob, name: string) {
  if (isTauri())
    return invoke<boolean>('save_export', {
      name,
      bytes: Array.from(new Uint8Array(await blob.arrayBuffer())),
    })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.download = name
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  return true
}
async function raster(ext: string, title: string) {
  const { toBlob, getFontEmbedCSS } = await import('html-to-image')
  const sheets = [...document.querySelectorAll<HTMLElement>('.sheet')]
  // Supplying fontEmbedCSS replaces automatic embedding, including the template's own fonts.
  const fontEmbedCSS = [await getFontEmbedCSS(sheets[0]), await fontCSS(doc.value)].join('\n')
  const pdf = ext === 'pdf' ? await (await import('pdf-lib')).PDFDocument.create() : null
  for (const [index, sheet] of sheets.entries()) {
    const img = await toBlob(sheet, {
      pixelRatio: 2,
      width: 794,
      height: 1123,
      style: { transform: 'none', boxShadow: 'none', outline: 'none' },
      fontEmbedCSS,
      cacheBust: false,
    })
    if (!img) throw Error('图片渲染失败')
    if (pdf) {
      const png = await pdf.embedPng(await img.arrayBuffer())
      const pg = pdf.addPage([595.28, 841.89])
      pg.drawImage(png, { ...pg.getSize() })
    } else if (!(await write(img, title + (sheets.length > 1 ? `-${index + 1}` : '') + '.png')))
      return false
  }
  if (pdf)
    return write(
      new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' }),
      title + '.pdf',
    )
  return true
}
export async function exportFile(ext: string) {
  if (busy.value) return
  if (overflow.value && !['txt', 'json'].includes(ext)) {
    toast('单条内容超出一页，请拆成较短的段落或条目后导出')
    return
  }
  const name = doc.value.name.replace(/[<>:"/\\|?*]/g, '_').trim() || '简历'
  modal.value = ''
  busy.value = true
  try {
    await nextTick()
    await document.fonts.ready
    await Promise.all(
      [...document.querySelectorAll<HTMLImageElement>('.sheet img')].map((i) => i.decode()),
    )
    let ok
    if (ext === 'json' || ext === 'txt')
      ok = await write(
        new Blob([ext === 'json' ? JSON.stringify(doc.value, null, 2) : readable()], {
          type: ext === 'txt' ? 'text/plain' : 'application/json',
        }),
        name + '.' + ext,
      )
    else if (ext === 'print') {
      window.print()
      return
    } else if (ext === 'pdf' && isTauri())
      ok = await invoke<boolean>('save_pdf', { name: name + '.pdf' })
    else ok = await raster(ext, name)
    if (ok) toast('导出完成')
  } catch (e) {
    toast('导出失败：' + String(e))
  } finally {
    busy.value = false
  }
}
