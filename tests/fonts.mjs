import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PDFDocument } from 'pdf-lib'

export async function testFonts(page) {
  const global = page.locator('.format select')
  const toolbar = page.locator('.toolbar [title=字体]')
  const body = page.locator('.sheet .description').first()
  const local = global.locator('optgroup option')
  const status = text => page.getByRole('status').filter({ hasText: text }).waitFor()
  const file = {
    name: '样例字体.woff2', mimeType: 'font/woff2',
    buffer: await readFile('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2'),
  }
  const choose = async (input, source) => {
    const chooser = page.waitForEvent('filechooser')
    if (source) await source.selectOption('import')
    else await page.getByRole('button', { name: '导入字体' }).click()
    await (await chooser).setFiles(input)
  }
  const download = async (name, ext) => {
    await page.locator('.exportbtn').click()
    const result = page.waitForEvent('download', {timeout: 15000})
    await page.getByText(name, {exact:true}).click()
    const target = `tmp/test/font-export.${ext}`
    await (await result).saveAs(target)
    await page.locator('.busy').waitFor({state:'detached'})
    return readFile(target)
  }
  await body.fill('Folio 12345 WWW iii 中文示例')
  await page.getByText('全局样式',{exact:true}).click()
  await choose({...file, name:'not.txt'})
  await status('请选择 TTF')
  await choose({...file, buffer:Buffer.from('not a font')})
  await status('无法读取字体')
  assert.equal(await global.inputValue(), '0')
  assert.equal(await local.count(), 0)
  await choose(file)
  await status('已应用全局字体')
  const id = await global.inputValue()
  assert.match(id, /^FolioFont[a-f0-9]{32}$/)
  assert.equal(await toolbar.inputValue(), id)
  assert.equal(await local.innerText(), '样例字体')
  const loaded = () => page.evaluate(id => [...document.fonts].some(f => f.family === id && f.status === 'loaded'), id)
  assert.ok(await loaded())
  const family = el => el.evaluate(node => getComputedStyle(node).fontFamily)
  for (const selector of ['.sheet .person','.probe .description','.sheet .section-title']) {
    assert.ok((await family(page.locator(selector).first())).includes(id))
  }
  await global.selectOption('6')
  await choose({...file, name:'rename.WOFF2'}, global)
  await page.waitForFunction(id => document.querySelector('.format select').value === id, id)
  assert.equal(await local.count(), 1)
  await page.keyboard.press('Control+s')
  await page.locator('.saved').filter({hasText:'已保存至本地'}).waitFor()
  await page.reload({waitUntil:'networkidle'})
  assert.equal(await global.inputValue(), id)
  assert.ok(await loaded())
  for (const width of [1440, 900, 390]) {
    await page.setViewportSize({width, height:800})
    if (width <= 1100) await page.locator('.toolbar .narrow').click()
    const actions = page.locator('.font-actions')
    await actions.scrollIntoViewIfNeeded()
    assert.ok(await actions.evaluate(el => el.scrollWidth <= el.clientWidth &&
      [...el.children].every(btn => btn.clientHeight >= 28 && btn.scrollWidth <= btn.clientWidth)))
    await page.screenshot({path:`tmp/test/fonts-${width}.png`})
    if (width <= 1100) await page.keyboard.press('Escape')
  }
  await page.setViewportSize({width:1440,height:960})
  await global.selectOption('6')
  const original = await download('高清图片 · PNG','original.png')
  await body.focus()
  await page.keyboard.press('Control+a')
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await choose(file, toolbar)
  await status('已应用到选中文字')
  assert.equal(await global.inputValue(), '6')
  assert.ok((await body.innerHTML()).includes(id))
  assert.equal(await toolbar.inputValue(), id)
  const backup = (await download('可编辑备份 · JSON', 'json')).toString()
  assert.equal(JSON.parse(backup).style.font,6)
  assert.ok(backup.includes(id) && !backup.includes('样例字体') && !backup.includes('data:font'))
  await page.reload({waitUntil:'networkidle'})
  assert.ok((await body.innerHTML()).includes(id))
  assert.notDeepEqual(await download('高清图片 · PNG','png'), original)
  const pdf = await download('PDF 文档','pdf')
  assert.equal((await PDFDocument.load(pdf)).getPageCount(), 1)
  await page.pdf({path:'tmp/test/font-print.pdf',preferCSSPageSize:true,printBackground:true})
  await global.selectOption(id)
  await page.getByText('移除字体').click()
  await status('仍在使用')
  assert.equal(await local.count(), 1)
  await body.focus()
  await page.keyboard.press('Control+a')
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await page.locator('.toolbar button[title=清除格式]').click()
  assert.ok(!(await body.innerHTML()).includes(id))
  await page.getByText('全局样式',{exact:true}).click()
  page.once('dialog', dialog => dialog.accept())
  await page.getByText('移除字体').click()
  await local.waitFor({state:'detached'})
  assert.equal(await global.inputValue(), '0')
  assert.ok(!await loaded())
  await page.locator('.brand').click()
  await chooseBackup(page, backup)
  await page.getByText(/局部字体缺失/).waitFor()
  await choose(file)
  await status('已恢复缺失的局部字体')
  assert.equal(await global.inputValue(), '6')
  assert.ok(await loaded())
  assert.equal(await page.locator('.font-setting .error').count(), 0)
  console.log('Passed: font import, invalid files, deduplication, selection, persistence, preview, PNG/PDF, backup recovery and removal')
}

async function chooseBackup(page, backup) {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('dialog').getByText('导入', {exact:true}).click()
  await (await chooser).setFiles({ name:'restore.json', mimeType:'application/json', buffer:Buffer.from(backup) })
}
