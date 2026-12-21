import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { readFile, copyFile, mkdir, unlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const dir = resolve('tmp/mcp')
await mkdir(dir, { recursive: true })
const src = resolve(dir, 'source.json')
await copyFile(process.argv[2] || 'tmp/test/blank.json', src)
const original = await readFile(src, 'utf8')
const client = new Client({ name: 'folio-tests', version: '1' })
await client.connect(
  new StdioClientTransport({ command: process.execPath, args: [resolve('tools/folio-mcp.mjs'), src] }),
)
try {
  const read = await client.callTool({ name: 'read_resume', arguments: {} })
  assert.ok(!read.content[0].text.includes('基本信息'))
  assert.ok(read.content[0].text.includes('教育经历'))
  const id = JSON.parse(read.content[0].text)[0].items[0].id
  const edit = async (id) =>
    client.callTool({ name: 'draft_resume', arguments: { edits: [{ id, body: '验证 <b>测试</b>' }] } })
  assert.equal((await edit('unknown')).isError, true)
  const out = await edit(id)
  const path = resolve(dir, JSON.parse(out.content[0].text).file)
  assert.ok((await readFile(path, 'utf8')).includes('&lt;b&gt;'))
  assert.equal(original, await readFile(src, 'utf8'))
  await unlink(path)
  console.log('Passed: MCP round trip, contact exclusion, immutable source, escaped text')
} finally {
  await client.close()
}
