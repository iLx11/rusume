import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readFile, writeFile, unlink, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { requestSchema } from '../src/control-schema.mjs'

const app = fileURLToPath(new URL('../output/Folio.exe', import.meta.url))
const exec = promisify(execFile)

// All clients use the same local editor. Neither the tool call nor resume
// content can select an executable or supply a command line or file path.
export async function control(request) {
  const parsed = requestSchema.safeParse(request)
  if (!parsed.success) throw Error('请提供有效的简历操作和当前版本号')
  const dir = await mkdtemp(join(tmpdir(), 'folio-control-'))
  const input = join(dir, 'command.json'), reply = join(dir, 'command.reply')
  try {
    await writeFile(input, JSON.stringify(parsed.data), { flag: 'wx', mode: 0o600 })
    await exec(app, ['--folio-control', input], { windowsHide: true, timeout: 25000 })
    const result = JSON.parse(await readFile(reply, 'utf8'))
    if (!result.ok) throw Error(result.error || '简历操作失败')
    return result
  } finally {
    for (const path of [input, reply]) await unlink(path).catch(() => {})
    await rmdir(dir).catch(() => {})
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    let request = { action: 'read' }
    if (process.argv[2] === '--stdin') {
      process.stdin.setEncoding('utf8')
      let raw = ''
      for await (const chunk of process.stdin) raw += chunk
      request = JSON.parse(raw.replace(/^\uFEFF/, ''))
    }
    console.log(JSON.stringify(await control(request), null, 2))
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  }
}
