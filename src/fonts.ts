import { shallowRef } from 'vue'
import { createStore, del, entries, set } from 'idb-keyval'
import { fontList, type Resume } from './model'

// Font binaries live outside the resume, its undo history, and the MCP payload.
const library = createStore('folio-fonts', 'fonts')
type FontFile = { name: string; blob: Blob }
type LocalFont = FontFile & { id: string; face: FontFace }
export const localFonts = shallowRef<LocalFont[]>([])
export type FontKey = Resume['style']['font']
export const family = (font: FontKey) => typeof font === 'number' ? fontList[font] : font
export const hasFont = (font: FontKey) => typeof font === 'number' || localFonts.value.some(f => f.id === font)

// Only inspect rich text; photos can add several MB to each resume.
export function inlineFonts(resume: Resume) {
  const ids = new Set<string>()
  function scan(html: string) {
    for (const id of html.match(/FolioFont[a-f0-9]{32}/g) ?? []) ids.add(id)
  }
  for (const section of resume.sections) {
    scan(section.title)
    for (const item of section.items) {
      scan(item.head)
      scan(item.meta)
      scan(item.body)
    }
  }
  for (const layer of resume.elements) if (layer.kind === 'text') scan(layer.text)
  return ids
}

async function load(id: string, file: FontFile) {
  const face = new FontFace(id, await file.blob.arrayBuffer())
  await face.load()
  return { ...file, id, face }
}
function register(font: LocalFont) {
  document.fonts.add(font.face)
  localFonts.value = [...localFonts.value, font]
}
export async function restoreFonts() {
  const files = await entries<string, FontFile>(library)
  let failed = false
  for (const [id, file] of files) {
    try { register(await load(id, file)) }
    catch { failed = true }
  }
  return !failed
}
export async function importFont(file: File) {
  const type = file.name.split('.').pop()?.toLowerCase()
  if (!type || !['ttf','otf','woff','woff2'].includes(type)) throw Error('请选择 TTF、OTF、WOFF 或 WOFF2 字体')
  if (file.size > 32 * 1024 * 1024) throw Error('单个字体不能超过 32 MB')
  const bytes = await file.arrayBuffer()
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const id = 'FolioFont' + Array.from(hash.slice(0, 16), b => b.toString(16).padStart(2, '0')).join('')
  if (hasFont(id)) return id
  const base = file.name.slice(0, -(type.length+1)).trim() || '本地字体'
  const names = new Set(localFonts.value.map(f => f.name))
  let name = base
  for (let n = 2; names.has(name); n++) name = `${base} (${n})`
  const stored = { name, blob: new Blob([bytes], {type:'font/' + type}) }
  const font = await load(id, stored).catch(() => { throw Error('无法读取字体，请检查文件是否完整') })
  await set(id, stored, library).catch(() => { throw Error('无法保存字体，请检查本机存储空间') })
  register(font)
  return id
}
export async function removeFont(id: string) {
  const font = localFonts.value.find(f => f.id === id)
  if (!font) return
  await del(id, library)
  document.fonts.delete(font.face)
  localFonts.value = localFonts.value.filter(f => f.id !== id)
}

// SVG snapshots used for PNG and browser PDF cannot see document.fonts.
export async function fontCSS(resume: Resume) {
  if (!localFonts.value.length) return ''
  const used = inlineFonts(resume)
  if (typeof resume.style.font === 'string') used.add(resume.style.font)
  const rules = []
  for (const {id, blob} of localFonts.value) {
    if (!used.has(id)) continue
    const url = await new Promise<string>((resolve,reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
    rules.push('@font-face{font-family:' + id + ';src:url("' + url + '")}')
  }
  return rules.join('\n')
}
