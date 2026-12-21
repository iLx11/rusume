import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { mkdtemp, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

// Test only the release archive, never the user's daily editor or storage.
const command = resolve('tmp/share-check/Folio.exe')
const bin = await readFile(command)
assert.ok(bin.includes('studio.folio.editor') && !bin.includes('studio.folio.resume'))
const profile = await mkdtemp(resolve('tmp/share-check/profile-'))
const client = new Client({ name:'desktop-check', version:'1' })
const transport = new StdioClientTransport({
  command, args:['--mcp'], env:{ ...process.env, WEBVIEW2_USER_DATA_FOLDER:profile },
})
try {
  await client.connect(transport)
  const tools = (await client.listTools()).tools
  assert.deepEqual(tools.map(t => t.name), ['read_resume','apply_resume_edits'])
  assert.ok(JSON.stringify(tools[1].inputSchema).includes('move_section'))
  assert.ok(tools.every(t => 'practiceId' in t.inputSchema.properties))
  const call = async (name, args = {}, failed = false) => {
    const result = await client.callTool({name, arguments:args})
    if (failed) return assert.equal(result.isError, true)
    if (result.isError) throw Error(result.content[0].text)
    return JSON.parse(result.content[0].text)
  }
  const read = () => call('read_resume')
  const practiceId = crypto.randomUUID()
  const ended = await client.callTool({name:'read_resume',arguments:{practiceId}})
  assert.equal(ended.isError,true)
  assert.match(ended.content[0].text,/未读取或修改正式简历/)
  const first = await read()
  assert.ok(first.live === false && first.sections.length === 5)
  assert.ok(first.sections.every(s => s.items.length === 1 && s.items.every(i => !i.title && !i.body && !i.date && !i.tags)))
  console.log('Passed: standalone MCP, empty first run, visible scope')
  const [summary, work, project] = first.sections
  const change = {
    documentId:first.documentId, revision:first.revision,
    operations:[
      {op:'update_item',id:summary.items[0].id,body:'本地回读测试'},
      {op:'move_section',id:project.id,targetId:work.id,position:'before'},
    ],
  }
  const preview = await call('apply_resume_edits',change)
  assert.equal(preview.dryRun,true)
  assert.equal(preview.sections[1].id,project.id)
  assert.equal((await read()).revision,first.revision)
  const saved = await call('apply_resume_edits',{...change,dryRun:false})
  const after = await read()
  assert.equal(after.revision,saved.revision)
  assert.deepEqual(after.sections,preview.sections)
  await call('apply_resume_edits',{...change,dryRun:false},true)
  console.log('Passed: preview default, persisted edit, reorder, re-read, stale version refusal')
} finally { await client.close() }
