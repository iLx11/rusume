import { chromium } from 'playwright-core'
import { PDFDocument } from 'pdf-lib'
import { createServer } from 'vite'
import { mkdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { testLive } from './live.mjs'
import { testDialogs } from './dialogs.mjs'
import { testEditor } from './editor.mjs'
import { testFonts } from './fonts.mjs'
import { testGuide } from './guide.mjs'
import { testPagination } from './pagination.mjs'

const server = await createServer({ server: { host: '127.0.0.1', port: 0 } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const output = 'tmp/test'
  await mkdir('tmp', { recursive: true })
  await mkdir(`${output}/pdf`, { recursive: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } })
  const page = await context.newPage()
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e)
  })
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle' })
  const q = (s) => page.locator(s),
    click = (s) => q(s).first().click(),
    wait = (ms) => page.waitForTimeout(ms)
  const text = (t) => page.getByText(t, { exact: true }).first().click()
  const download = async (label, path) => {
    await click('.exportbtn')
    const file = page.waitForEvent('download', { timeout: 12000 })
    await text(label)
    await (await file).saveAs(path)
    await page.waitForSelector('.busy', { state: 'detached' })
  }
  const name = q('.sheet .person').first()
  assert.equal(await name.innerText(), '')
  assert.equal(await q('.copilot').count(), 0)
  assert.equal(await q('.sheet').count(), 1)
  await testDialogs(page)
  await page.screenshot({ path: `${output}/Folio.png` })
  const pdf = await page.pdf({
    path: `${output}/pdf/blank.pdf`,
    format: 'A4',
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true,
  })
  assert.equal((await PDFDocument.load(pdf)).getPageCount(), 1)
  await download('可编辑备份 · JSON', `${output}/blank.json`)
  const data = JSON.parse(await readFile(`${output}/blank.json`, 'utf8'))
  assert.deepEqual(data.elements, [])
  assert.deepEqual(data.sections.map(s => s.title), ['基本信息','个人简介','工作经历','项目经历','专业技能','教育经历'])
  assert.ok(data.sections.every(s => !s.hidden && s.items.length === 1 && s.items.every(i => !i.head && !i.meta && !i.body && !i.tags && !i.src && !i.url)))
  await download('高清图片 · PNG', `${output}/blank.png`)
  await download('PDF 文档', 'tmp/web.pdf')
  assert.equal((await PDFDocument.load(await readFile('tmp/web.pdf'))).getPageCount(), 1)
  console.log('Passed: initial layout, A4 print, JSON/PNG/PDF downloads')
  await testLive(page)
  const order = () => q('.outline-list .module button span').allTextContents()
  const original = await order()
  const drag = async (source, target, cancel = false) => {
    const a = await source.boundingBox(), b = await target.boundingBox()
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
    await page.mouse.down()
    await page.mouse.move(b.x + b.width / 2, b.y + b.height * (a.y < b.y ? .85 : .15), {steps: 10})
    await q('.drop-line').waitFor()
    if (cancel) await page.keyboard.press('Escape')
    await page.mouse.up()
    assert.equal(await q('.drag-overlay').count(), 0)
  }
  const grips = q('.outline-list .grip'), blocks = q('.sheet .piece.first')
  await drag(grips.nth(1), grips.nth(3))
  assert.deepEqual(await order(), ['基本信息','工作经历','项目经历','个人简介','专业技能','教育经历'])
  await click('[title="撤销"]')
  assert.deepEqual(await order(), original)
  await drag(blocks.nth(3).locator('.paper-grip'), blocks.nth(1), true)
  assert.deepEqual(await order(), original)
  await drag(blocks.nth(3).locator('.paper-grip'), blocks.nth(1))
  assert.equal((await order())[1], '项目经历')
  assert.equal(await q('.sheet .section-title').first().innerText(), '项目经历')
  await wait(350)
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal((await order())[1], '项目经历')
  await q('.outline-list .module button:first-of-type').nth(1).press('Alt+ArrowDown')
  await q('.outline-list .module button:first-of-type').nth(2).press('Alt+ArrowDown')
  assert.deepEqual(await order(), original)
  await click('.previewbtn')
  assert.equal(await q('.paper-grip').count(), 0)
  await text('返回编辑')
  await page.emulateMedia({media:'print'})
  assert.equal(await q('.sheet .paper-grip:visible').count(),0)
  await page.emulateMedia({media:null})
  console.log('Passed: outline and paper drag, cancellation, persistence, keyboard, preview and print')
  await name.fill('张岚')
  await wait(400)
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal(await name.innerText(), '张岚')
  await name.fill('图文测试')
  await click('[title="撤销"]')
  assert.equal(await name.innerText(), '张岚')
  await click('[title="重做"]')
  assert.equal(await name.innerText(), '图文测试')
  await click('.left .module:nth-child(6) button:last-child')
  assert.equal(await q('.sheet').getByText('教育经历').count(), 0)
  await click('.left .module:nth-child(6) button:last-child')
  await text('全局样式')
  for (const theme of ['沉稳商务', '清新雅致', '学术经典', '创意排版', '暖调简历', '黑白打印', '工程履历', '简约科技']) {
    await text('全部模板')
    await click(`.full [title="${theme}"]`)
    await wait(80)
    assert.equal(await q('.templates:not(.full) button.on').getAttribute('title'), theme)
    assert.ok((await q('.sheet').first().innerText()).includes('项目经历'))
  }
  await text('文本框')
  await q('.sheet .floating .editable').fill('验证批注')
  assert.equal(await q('.sheet .floating').innerText(), '验证批注')
  await text('删除元素')
  await text('添加新页')
  await wait(280)
  assert.equal(await q('.sheet').count(), 2)
  const multi = await page.pdf({ format: 'A4', preferCSSPageSize: true })
  assert.equal((await PDFDocument.load(multi)).getPageCount(), 2)
  await click('.outline-list .module:nth-child(7) button:first-of-type')
  await q('.outline-list .module:nth-child(7) button:first-of-type').press('Alt+ArrowUp')
  await q('.sheet').nth(1).locator('.description').fill('测试第二页')
  assert.equal((await PDFDocument.load(await page.pdf({ format:'A4', preferCSSPageSize:true }))).getPageCount(), 2)
  console.log('Passed: persistence, undo/redo, sections, eight themes, text layer and pagination')
  const upload = page.waitForEvent('filechooser')
  await click('.left .files button:last-child')
  await (await upload).setFiles(`${output}/blank.json`)
  await wait(350)
  assert.equal(await name.innerText(), '')
  await click('.top .connect')
  await q('.connection').waitFor()
  await page.keyboard.press('Escape')
  await text('添加模块')
  await click('.options button:last-child')
  await wait(200)
  assert.equal(await q('.sheet').count(), 2)
  await q('.viewport').evaluate(el => el.scrollTo({top:0,behavior:'instant'}))
  for (const width of [1280, 1024, 390]) {
    await page.setViewportSize({ width, height: 800 })
    await wait(150)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    if (width === 390) await page.screenshot({path:'tmp/test/mobile.png'})
  }
  const editor = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  editor.setDefaultTimeout(4500)
  editor.on('pageerror', e => errors.push(e))
  await editor.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle' })
  await testEditor(editor)
  const fonts = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  fonts.setDefaultTimeout(5000)
  fonts.on('pageerror', e => errors.push(e))
  await fonts.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle' })
  await testFonts(fonts)
  await testGuide(browser, server.resolvedUrls.local[0], output, errors)
  await testPagination(browser, server.resolvedUrls.local[0], output, errors)
  assert.deepEqual(errors, [])
  console.log('Passed: JSON restore, external tools dialog, responsive views')
} finally {
  await browser.close()
  await server.close()
}
