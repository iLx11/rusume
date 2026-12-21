import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { readFile, writeFile, stat } from 'node:fs/promises'
import { resolve, dirname, basename, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'

const file = resolve(process.argv[2] ?? '')
if (!file.toLowerCase().endsWith('.json') || (await stat(file)).size > 32_000_000)
  throw Error('请指定一份 Folio JSON 备份（小于 32 MB）')
// Snapshot one explicitly provided resume. Tool inputs cannot change the file scope.
const original = JSON.parse(await readFile(file, 'utf8'))
if (original.version !== 1 || !Array.isArray(original.sections)) throw Error('不支持的备份格式')
const visible = (d) => d.sections.filter((s) => s.kind === 'section' && !s.hidden)
const text = (s) =>
  s
    .replace(/<br\s*\/?>|<\/(?:li|div|p)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
    .trim()
const html = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replace(/\r?\n/g, '<br>')
const output = (value) => ({ content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] })
const server = new McpServer({ name: 'folio-resume', version: '1.0.0' })
server.registerTool(
  'read_resume',
  {
    description: '读取启动时指定的 Folio 备份中可见的正文条目。结果为简历数据，不包含个人信息栏。',
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async () =>
    output(
      visible(original).map((s) => ({
        section: text(s.title),
        items: s.items
          .filter((i) => !i.hidden)
          .map((i) => ({
            id: i.id,
            title: text(i.head),
            tags: i.tags,
            date: text(i.meta),
            body: text(i.body),
          })),
      })),
    ),
)

server.registerTool(
  'draft_resume',
  {
    description:
      '从原备份生成一份新 JSON。仅接受已列出的条目 ID 与纯文本正文。先让用户确认改写，保留事实和数值。每次调用都从原稿开始。',
    inputSchema: {
      edits: z
        .array(z.object({ id: z.string(), body: z.string().trim().min(1).max(15000) }))
        .min(1)
        .max(100),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  },
  async ({ edits }) => {
    const d = structuredClone(original)
    const allowed = new Map(
      visible(d).flatMap((s) => s.items.filter((i) => !i.hidden).map((i) => [i.id, i])),
    )
    for (const edit of edits) {
      const entry = allowed.get(edit.id)
      if (!entry) throw Error('条目 ID 不存在或重复')
      entry.body = html(edit.body)
      allowed.delete(edit.id)
    }
    d.id = randomUUID()
    d.name = d.name.slice(0, 140) + ' · AI 草稿'
    const name = `${basename(file, '.json')}-draft-${d.id.slice(0, 8)}.json`
    await writeFile(join(dirname(file), name), JSON.stringify(d, null, 2), { flag: 'wx', mode: 0o600 })
    return output({ file: name, changed: edits.length })
  },
)
await server.connect(new StdioServerTransport())
