import { ref, computed, watch, nextTick } from 'vue'
import { get, set } from 'idb-keyval'
import { exampleResume } from './example'
import {
  initial,
  item,
  uid,
  schema,
  section,
  plain,
  rich,
  type Resume,
  type Section,
  type Layer,
  type Item,
} from './model'

export const docs = ref<Resume[]>([initial()])
export const current = ref(0)
export const practice = ref<Resume>()
export const doc = computed(() => practice.value ?? docs.value[current.value])
export const selected = ref(doc.value.sections[0].id)
export const active = computed(
  () => doc.value.sections.find((s) => s.id === selected.value) ?? doc.value.sections[0],
)
export const layer = computed(() => doc.value.elements.find((e) => e.id === selected.value))
export const pane = ref<'style' | 'edit'>('style')
export const drawer = ref(''),
  modal = ref(''),
  preview = ref(false),
  busy = ref(false),
  saved = ref('保存在本地'),
  message = ref('')
export const page = ref(0),
  count = ref(1),
  zoom = ref(0),
  scale = ref(1),
  overflow = ref(false)
let timeout = 0
export function toast(text: string) {
  message.value = text
  clearTimeout(timeout)
  timeout = window.setTimeout(() => (message.value = ''), 3200)
}
let flush = 0,
  sequence = 0
let blocked = false
// One-time import from builds that predate the controller. A still-open legacy
// window must not be able to overwrite a change made through the new editor.
const storageKey = 'folio.v2'
let offline = false
let offlineUndo: string | undefined
export function storageReady() {
  return !blocked
}
export async function save() {
  clearTimeout(flush)
  if (blocked) {
    toast('本地存储异常，请先导出备份')
    return
  }
  const n = ++sequence
  try {
    await set(storageKey, JSON.stringify({ docs: docs.value, current: current.value, offlineUndo }))
    if (n === sequence) saved.value = '已保存至本地'
    return true
  } catch {
    saved.value = '保存失败，请备份'
    toast('本地存储不可用，请导出 JSON 备份')
  }
}
const past = ref<string[]>([]),
  future = ref<string[]>([])
export const canUndo = computed(() => past.value.length > 0),
  canRedo = computed(() => future.value.length > 0)
let before = '',
  last = 0,
  restoring = false
const guideKey = 'folio.agent-guide.v1'
export function offerAgentGuide() {
  try {
    if (!localStorage.getItem(guideKey)) modal.value = 'agent-guide'
  } catch { /* storage unavailable; the guide is still available from 连接工具 */ }
}
export function dismissAgentGuide() {
  if (modal.value === 'agent-guide') {
    try { localStorage.setItem(guideKey, 'seen') } catch { /* session only */ }
  }
  modal.value = ''
}
export const practiceBefore = '整理图书清单'
export const practiceAfter = '按主题整理馆藏清单'
export const practiceProgress = ref<{
  read: boolean; applied: boolean; preview?: { from: string; to: string; approved: boolean }
}>({ read: false, applied: false })
let held: { before: string; last: number; past: string[]; future: string[]; selected: string;
  pane: typeof pane.value; page: number; zoom: number; scroll: number } | undefined
export function beginPractice() {
  if (practice.value) return
  const draft = initial()
  draft.name = 'Agent 接入练习'
  draft.sections = [draft.sections[0], section('工作经历', [item('图书馆志愿活动', '协助登记借阅记录。')]),
    section('项目经历', [item('馆藏索引 · 虚构示例', `负责${practiceBefore}。`)])]
  draft.sections[0].items[0].head = '虚构示例'
  draft.sections[0].items[0].meta = '仅用于 Agent 接入练习'
  held = { before, last, past: past.value, future: future.value, selected: selected.value,
    pane: pane.value, page: page.value, zoom: zoom.value,
    scroll: document.querySelector('.viewport')?.scrollTop ?? 0 }
  dismissAgentGuide()
  restoring = true
  practiceProgress.value = { read: false, applied: false }
  practice.value = draft
  before = JSON.stringify(draft)
  last = 0
  past.value = []
  future.value = []
  restoring = false
  selected.value = draft.sections[0].id
  pane.value = 'style'
  page.value = 0
  zoom.value = 0
  drawer.value = ''
  document.querySelector('.viewport')?.scrollTo(0, 0)
}
export function endPractice() {
  if (!held || busy.value) return
  const previous = held
  held = undefined
  restoring = true
  practice.value = undefined
  practiceProgress.value = { read: false, applied: false }
  before = previous.before
  last = previous.last
  past.value = previous.past
  future.value = previous.future
  restoring = false
  selected.value = previous.selected
  pane.value = previous.pane
  page.value = previous.page
  zoom.value = previous.zoom
  modal.value = ''
  drawer.value = ''
  preview.value = false
  void nextTick(() => document.querySelector('.viewport')?.scrollTo(0, previous.scroll))
}
function replaceCurrent(next: Resume) {
  if (practice.value) practice.value = next
  else docs.value[current.value] = next
}
export async function start(headless = false) {
  offline = headless
  let fresh = false
  let undo: Resume | undefined
  try {
    const raw = (await get<string>(storageKey)) ?? (await get<string>('folio.v1'))
    fresh = raw === undefined
    if (!fresh) {
      if (!raw) throw Error()
      const obj = JSON.parse(raw)
      const list: Resume[] = obj.docs.map((d: unknown) => schema.parse(d))
      if (!list.length) throw Error()
      docs.value = list
      current.value = list[obj.current] ? obj.current : 0
      if (obj.offlineUndo) undo = schema.parse(JSON.parse(obj.offlineUndo))
    } else docs.value = [exampleResume()]
  } catch {
    blocked = true
    saved.value = '无法读取本地简历'
    toast('读取失败，已暂停自动保存以保护原数据')
  }
  selectDoc(current.value)
  // The very first MCP read must return stable IDs for the next invocation.
  if (headless) {
    if (fresh && !blocked && !(await save())) throw Error('无法保存示例简历')
    return
  }
  if (undo && undo.id === doc.value.id) past.value.push(JSON.stringify(undo))
  watch(
    () => JSON.stringify(doc.value),
    (now) => {
      if (!restoring && before !== now) {
        if (Date.now() - last > 450 || !past.value.length) {
          past.value.push(before)
          while (
            past.value.length > 70 ||
            (past.value.length > 1 && past.value.length * before.length > 30000000)
          )
            past.value.shift()
        }
        last = Date.now()
        future.value = []
      }
      before = now
    },
    { flush: 'sync' },
  )
  watch(
    [docs, current],
    () => {
      clearTimeout(flush)
      saved.value = '保存中…'
      flush = window.setTimeout(save, 200)
    },
    { deep: true },
  )
  window.addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save()
  })
  if (!blocked) await save()
}

// One replacement, one undo step. Do not coalesce it with adjacent keystrokes.
export async function commitControl(next: Resume) {
  const temporary = !!practice.value
  if ((!temporary && blocked) || busy.value || modal.value) throw Error('编辑器正忙或存储不可用，请稍后重试')
  const previous = JSON.stringify(doc.value)
  if (offline) offlineUndo = previous
  last = 0
  replaceCurrent(next)
  last = 0
  if (!next.sections.some(s => s.id === selected.value) && !layer.value) {
    selected.value = next.sections[0].id
    pane.value = 'style'
  }
  if (!temporary && !(await save())) {
    if (doc.value.id === next.id && JSON.stringify(doc.value) === JSON.stringify(next)) {
      if (offline) docs.value[current.value] = JSON.parse(previous)
      else historyMove()
    }
    throw Error('无法保存本次修改，请检查本地存储')
  }
  if (!offline) toast(temporary ? '练习已更新，正式简历未改动' : '简历已更新，Ctrl + Z 可撤销')
}
export function historyMove(redo = false) {
  const to = redo ? future : past,
    other = redo ? past : future
  const json = to.value.pop()
  if (!json) return
  other.value.push(before)
  restoring = true
  replaceCurrent(JSON.parse(json))
  restoring = false
  last = 0
}
export function selectDoc(index: number) {
  if (practice.value) return
  restoring = true
  current.value = index
  before = JSON.stringify(doc.value)
  restoring = false
  past.value = []
  future.value = []
  last = 0
  selected.value = doc.value.sections[0].id
  pane.value = 'style'
  page.value = 0
  modal.value = ''
  drawer.value = ''
  document.querySelector('.viewport')?.scrollTo(0, 0)
}
export function create(data: Resume) {
  if (practice.value) return
  docs.value.push({ ...data, id: uid() })
  selectDoc(docs.value.length - 1)
}
export function dropDoc(index: number) {
  if (practice.value || docs.value.length === 1 || !confirm('永久删除这份本地简历？')) return
  const keep = doc.value.id
  const list = docs.value.filter((_, i) => i !== index)
  restoring = true
  current.value = 0
  docs.value = list
  selectDoc(
    Math.max(
      0,
      list.findIndex((x) => x.id === keep),
    ),
  )
  modal.value = 'files'
}
export function pick(id: string, edit = true) {
  selected.value = id
  if (edit) pane.value = 'edit'
  drawer.value = edit && innerWidth <= 1100 ? 'right' : ''
}
export function locate(id: string) {
  pick(id)
  nextTick(() =>
    document
      .querySelector(`.sheet [data-id="${id}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }),
  )
}
export function addSection(title: string) {
  const s = section(title)
  if (title === '分页符') {
    s.items = []
    s.kind = 'page'
    s.icon = 'FileText'
  }
  doc.value.sections.push(s)
  modal.value = ''
  locate(s.id)
  if (s.kind === 'page') setTimeout(() => go(count.value - 1), 90)
}
export function move<T>(list: T[], from: number, to: number) {
  if (from < 0 || to < 0 || from === to || from >= list.length || to >= list.length) return
  list.splice(to, 0, ...list.splice(from, 1))
}
export function moveSection(from: number, to: number) {
  const sections = doc.value.sections.slice()
  if (!sections[from] || !sections[to] || from === to || preview.value || busy.value || modal.value) return
  move(sections, from, to)
  last = 0
  doc.value.sections = sections
  last = 0
  selected.value = sections[to].id
}
export function removeSection(s: Section) {
  if (s.kind === 'profile' || !confirm('删除此模块及其内容？')) return
  doc.value.sections = doc.value.sections.filter((a) => a.id !== s.id)
  pick(doc.value.sections[0].id, false)
  pane.value = 'style'
}
export function go(index: number) {
  document.querySelectorAll('.frame')[index]?.scrollIntoView({ block: 'start', behavior: 'smooth' })
}
export function addElement(kind: Layer['kind'], src = '', icon: Item['icon'] = 'Star', photo = false) {
  const el: Layer = {
    kind,
    id: uid(),
    page: photo ? 0 : page.value,
    x: photo ? 633 : 240,
    y: photo ? 36 : 190,
    w: photo ? 102 : kind === 'icon' ? 44 : kind === 'text' ? 245 : 185,
    h: photo ? 125 : kind === 'icon' ? 44 : kind === 'text' ? 42 : 110,
    rotation: 0,
    opacity: 1,
    color: kind === 'text' ? '#25334b' : doc.value.style.color,
    text: kind === 'text' ? '双击编辑文字' : '',
    size: 16,
    icon,
    src,
    locked: false,
    round: 0,
  }
  if (photo) doc.value.style.art = false
  doc.value.elements.push(el)
  modal.value = ''
  locate(el.id)
}
export function upload(photo = false, replace?: Layer | Item) {
  const target = doc.value
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/png,image/jpeg,image/webp'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    try {
      const img = await createImageBitmap(file)
      if (doc.value !== target) { img.close(); return }
      const k = Math.min(1, 1500 / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = img.width * k
      c.height = img.height * k
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      img.close()
      const src = c.toDataURL('image/webp', 0.94)
      if (replace) {
        replace.src = src
        if(photo) doc.value.style.art=false
      }
      else {
        addElement('image', src, 'Image', photo)
        if (!photo && layer.value)
          layer.value.h = Math.min(500, Math.max(10, Math.round((185 * c.height) / c.width)))
      }
    } catch {
      toast('无法读取图片，请选择 PNG、JPEG 或 WebP')
    }
  }
  input.click()
}
export function removeLayer() {
  doc.value.elements = doc.value.elements.filter((e) => e.id !== selected.value)
  pick(doc.value.sections[0].id, false)
  pane.value = 'style'
}
export function loadFile() {
  if (practice.value) return
  const target = doc.value
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,.md,.txt'
  input.onchange = async () => {
    const f = input.files?.[0]
    if (!f) return
    try {
      if (f.size > 32000000) throw Error()
      const data = await f.text()
      if (doc.value !== target) return
      if (f.name.endsWith('.json')) create(schema.parse(JSON.parse(data)))
      else {
        const d = initial()
        d.name = f.name.replace(/\.[^.]+$/, '')
        d.sections.length = 1
        for (const part of data.split(/\n\s*\n/).filter(Boolean)) {
          const s = section('导入内容')
          s.showTitle = false
          s.items[0].body = rich(part)
          d.sections.push(s)
        }
        create(schema.parse(d))
      }
      toast('已作为新简历导入')
    } catch {
      toast('无法导入，请选择 Folio 备份或纯文本（最大 32 MB）')
    }
  }
  input.click()
}
export function readable() {
  return (
    doc.value.sections
      .filter((s) => !s.hidden && s.kind !== 'page')
      .map((s) =>
        [
          s.showTitle && s.kind !== 'profile' ? plain(s.title) : '',
          ...s.items
            .filter((i) => !i.hidden)
            .map((i) =>
              [plain(i.head), plain(i.meta), i.url, plain(i.tags), plain(i.body)]
                .filter(Boolean)
                .join('\n'),
            ),
        ]
          .filter(Boolean)
          .join('\n'),
      )
      .join('\n\n') +
    '\n' +
    doc.value.elements
      .filter((e) => e.kind === 'text')
      .map((e) => plain(e.text))
      .join('\n')
  )
}
