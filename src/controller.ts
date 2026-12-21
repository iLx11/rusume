import type { z } from 'zod'
import { requestSchema } from './control-schema.mjs'
import { item, section, plain, rich, schema, type Resume } from './model'
import { commitControl, doc, practice, practiceProgress, practiceBefore, practiceAfter, storageReady } from './store'

type Request = z.infer<typeof requestSchema>
type Edit = Extract<Request, { action: 'apply' }>
const visible = (d: Resume) => d.sections.filter(s => s.kind === 'section' && !s.hidden)
// The schema reconstructs objects in field order on reload. Object key order
// is not an edit; array order (including the module order) is significant.
const revision = async (resume: Resume) => {
  const raw = JSON.stringify(resume, (_, value) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
    }
    return value
  })
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('')
}

function describe(d: Resume) {
  return visible(d).map(s => ({
    id: s.id, title: plain(s.title),
    items: s.items.filter(i => !i.hidden).map(i => ({
      id: i.id, title: plain(i.head), date: plain(i.meta), tags: plain(i.tags), body: plain(i.body),
    })),
  }))
}

// Only replace a unique match in a text node. Never rewrite hrefs, attributes,
// surrounding formatting or a second, unrelated occurrence of the same words.
function replaceText(body: string, find: string, replace: string) {
  const dom = document.createElement('div')
  dom.innerHTML = body
  const walker = document.createTreeWalker(dom, NodeFilter.SHOW_TEXT)
  let match: Text | undefined
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n as Text
    if (!text.data.includes(find)) continue
    if (match || text.data.indexOf(find) !== text.data.lastIndexOf(find)) throw Error('匹配到多处，请提供更长的原文')
    match = text
  }
  if (!match) throw Error('未找到连续原文，请重新读取该条目')
  match.replaceData(match.data.indexOf(find), find.length, replace)
  return dom.innerHTML
}

function patch(d: Resume, ops: Edit['operations']) {
  for (const op of ops) {
    if (op.op === 'add_section') {
      d.sections.push(section(rich(op.title), [item('', rich(op.body))]))
      continue
    }
    const id = op.op === 'add_item' ? op.sectionId : op.id
    const group = visible(d).find(s => s.id === id || s.items.some(i => !i.hidden && i.id === id))
    if (!group) throw Error('条目不存在或不可编辑')
    if (op.op === 'move_section') {
      const target = visible(d).find(s => s.id === op.targetId)
      if (group.id !== id || !target || target === group) throw Error('请提供两个不同的可见模块 ID')
      d.sections.splice(d.sections.indexOf(group), 1)
      d.sections.splice(d.sections.indexOf(target) + Number(op.position === 'after'), 0, group)
      continue
    }
    if (op.op === 'remove_section' || op.op === 'rename_section' || op.op === 'add_item') {
      if (group.id !== id) throw Error('请提供模块 ID')
      if (op.op === 'remove_section') {
        if (group.items.some(i => i.hidden)) throw Error('不能删除含隐藏条目的模块')
        d.sections.splice(d.sections.indexOf(group), 1)
      } else if (op.op === 'rename_section') group.title = rich(op.title)
      else {
        if (!op.title?.trim() && !op.body?.trim()) throw Error('新条目缺少内容')
        group.items.push(item(rich(op.title ?? ''), rich(op.body ?? ''), op.tags, rich(op.date ?? '')))
      }
      continue
    }
    const row = group.items.find(i => !i.hidden && i.id === id)
    if (!row) throw Error('请提供条目 ID')
    if (op.op === 'remove_item') {
      group.items.splice(group.items.indexOf(row), 1)
      if (!group.items.length) d.sections.splice(d.sections.indexOf(group), 1)
    } else if (op.op === 'replace_text') row.body = replaceText(row.body, op.find, op.replace)
    else {
      if (op.title !== undefined) row.head = rich(op.title)
      if (op.date !== undefined) row.meta = rich(op.date)
      if (op.body !== undefined) row.body = rich(op.body)
      if (op.tags !== undefined) row.tags = op.tags
    }
  }
  const result = schema.safeParse(d)
  if (!result.success) throw Error('修改后内容超出文档限制')
  return result.data
}

let writing = false
export async function handleControl(input: unknown) {
  if (writing) throw Error('上一笔修改正在保存，请稍后重新读取')
  const parsed = requestSchema.safeParse(input)
  if (!parsed.success) throw Error('无效的简历操作或缺少版本号')
  const req = parsed.data
  const exercise = practice.value?.id
  if (req.practiceId !== exercise) throw Error(exercise
    ? '当前是教程练习，请复制软件中的本次练习指令（含 practiceId）'
    : '这次练习未打开或已结束，未读取或修改正式简历')
  if (!exercise && !storageReady()) throw Error('无法读取本地简历，已停止操作')
  const raw = JSON.stringify(doc.value)
  const snapshot: Resume = JSON.parse(raw)
  const version = await revision(snapshot)
  if (req.action === 'read') {
    if (exercise && exercise !== practice.value?.id) throw Error('练习已结束，请重新开始')
    if (exercise) practiceProgress.value.read = true
    return { documentId: snapshot.id, revision: version, sections: describe(snapshot), ...(exercise ? { practice: true } : {}) }
  }
  if (req.documentId !== snapshot.id || req.revision !== version) throw Error('简历已切换或内容已更新，请重新读取后再修改')
  if (exercise) {
    const project = visible(snapshot).find(s => s.title === '项目经历')
    const work = visible(snapshot).find(s => s.title === '工作经历')
    const replace = req.operations.find(o => o.op === 'replace_text')
    const move = req.operations.find(o => o.op === 'move_section')
    if (req.operations.length !== 2 || !replace || !move || !project || !work ||
      replace.id !== project.items[0]?.id || replace.find !== practiceBefore || replace.replace !== practiceAfter ||
      move.id !== project.id || move.targetId !== work.id || move.position !== 'before') {
      throw Error('请使用软件中的练习指令，只改指定文字并移动项目经历')
    }
  }
  const next = patch(snapshot, req.operations)
  const newVersion = await revision(next)
  if (newVersion === version) throw Error('没有内容发生变化')
  if (writing || raw !== JSON.stringify(doc.value)) throw Error('检测到同时编辑，请重新读取')
  if (req.dryRun !== false) {
    if (exercise) {
      const prior = practiceProgress.value.preview
      if (prior?.from !== version || prior?.to !== newVersion)
        practiceProgress.value.preview = { from: version, to: newVersion, approved: false }
    }
    return { dryRun: true, documentId: next.id, revision: version, sections: describe(next) }
  }
  if (exercise) {
    const approval = practiceProgress.value.preview
    if (!approval?.approved || approval.from !== version || approval.to !== newVersion)
      throw Error('请先预览，再在 Folio 练习栏中确认本次修改')
  }
  writing = true
  try {
    await commitControl(next)
    if (exercise && practice.value?.id === exercise) practiceProgress.value.applied = true
    return { documentId: next.id, revision: newVersion, applied: req.operations.length }
  } finally { writing = false }
}

const channelName = 'folio.editor.v2'
async function dispatch(input: unknown, live: boolean) {
  try { return { ok: true, live, ...await handleControl(input) } }
  catch (e) { return { ok: false, live, error: e instanceof Error ? e.message : '操作失败' } }
}

// A single writer owns this app origin. If the editor is running, route edits
// to that window (including its unsaved state). Never fall back on timeout.
export async function controlRequest(input: unknown, load: () => Promise<void>) {
  return navigator.locks.request(channelName, { ifAvailable: true }, async lock => {
    if (lock) {
      const parsed = requestSchema.safeParse(input)
      if (parsed.success && parsed.data.practiceId)
        return { ok: false, live: false, error: '练习窗口未打开，未读取或修改正式简历' }
      await load()
      return dispatch(input, false)
    }
    const channel = new BroadcastChannel(channelName)
    const id = crypto.randomUUID()
    try {
      return await new Promise<unknown>((resolve, reject) => {
        const timeout = setTimeout(() => reject(Error('编辑器未响应，请先重新读取')), 8000)
        channel.onmessage = ({ data }) => {
          if (data?.id === id && data?.reply) {
            clearTimeout(timeout)
            resolve(data.reply)
          }
        }
        channel.postMessage({ id, input, expires: Date.now() + 7500 })
      })
    } finally { channel.close() }
  })
}

export function runEditor(start: () => Promise<void>) {
  return navigator.locks.request(channelName, { ifAvailable: true }, async lock => {
    if (!lock) throw Error('已有一个简历编辑器在运行，请使用原窗口')
    await start()
    const channel = new BroadcastChannel(channelName)
    channel.onmessage = async ({ data }) => {
      if (!data?.input || !data.id || !(data.expires > Date.now())) return
      channel.postMessage({ id: data.id, reply: await dispatch(data.input, true) })
    }
    await new Promise<void>(resolve => window.addEventListener('pagehide', () => resolve(), { once: true }))
    channel.close()
  })
}
