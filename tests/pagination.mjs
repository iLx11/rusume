import assert from 'node:assert/strict'
import { PDFDocument } from 'pdf-lib'

export async function testPagination(browser, url, output, errors) {
  const page = await browser.newPage({viewport:{width:1440,height:940}})
  page.on('pageerror', e => errors.push(e))
  page.setDefaultTimeout(5000)
  try {
    await page.goto(url)
    await page.locator('.sheet').first().waitFor()
    const fixture = await page.evaluate(async () => {
      const {initial, section, item} = await import('/src/model.ts')
      const d = initial()
      d.name = '分页排版测试'
      const lines = (label, count) => Array.from({length:count}, (_, i) => `${label} · ${i + 1}`).join('<br>')
      const education = section('教育经历', [item('示例课程', lines('课程', 19))])
      const projects = section('项目经历', [item('项目甲', lines('项目甲正文', 8)), item('项目乙', lines('项目乙正文', 15))])
      projects.breakBefore = true
      const breakPage = {...section('新的一页', []), kind:'page'}
      const summary = section('补充信息', [item('示例备注', '保留明确插入的分页符')])
      d.sections = [d.sections[0], education, projects, breakPage, summary]
      d.style.numbers = true
      delete d.style.compactPages // Older backup lacks this setting.
      return d
    })
    const chooser = page.waitForEvent('filechooser')
    await page.locator('.left .files button:last-child').click()
    await (await chooser).setFiles({name:'pagination.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))})
    const first = page.locator('.sheet').first()
    const compact = page.getByRole('checkbox',{name:'自动紧凑分页',exact:true})
    await first.getByText('示例课程',{exact:true}).waitFor()
    assert.equal(await compact.isChecked(), false)
    assert.equal(await first.getByText('项目甲',{exact:true}).count(),0)
    assert.equal(await page.locator('.sheet').count(),3)
    const oldFoot = await first.locator('.piece').last().evaluate(e => e.offsetTop + e.offsetHeight)
    await compact.check()
    await first.getByText('项目甲',{exact:true}).waitFor()
    assert.equal(await first.getByText('项目甲正文 · 8',{exact:false}).count(),1)
    assert.equal(await first.getByText('项目乙',{exact:true}).count(),0)
    await page.locator('.sheet').nth(1).getByText('项目乙',{exact:true}).waitFor()
    await page.locator('.sheet').nth(2).getByText('保留明确插入的分页符',{exact:true}).waitFor()
    assert.equal(await page.locator('.sheet').count(),3)
    assert.ok(await first.locator('.piece').last().evaluate((el, before) => {
      const end = el.offsetTop + el.offsetHeight
      return end > before + 150 && end <= el.closest('.sheet').querySelector('.folio').offsetTop - 8
    }, oldFoot))
    const checkSettings = () => page.evaluate(async () => {
      const {doc} = await import('/src/store.ts')
      return {compact:doc.value.style.compactPages, sections:JSON.parse(JSON.stringify(doc.value.sections))}
    })
    assert.deepEqual(await checkSettings(), {compact:true,sections:fixture.sections})
    await compact.scrollIntoViewIfNeeded()
    await page.screenshot({path:`${output}/compact-pagination.png`})
    await page.getByRole('button',{name:'撤销',exact:true}).click()
    assert.equal(await compact.isChecked(),false)
    await page.getByRole('button',{name:'重做',exact:true}).click()
    assert.equal(await compact.isChecked(),true)
    await page.keyboard.press('Control+s')
    await page.locator('.saved').filter({hasText:'已保存至本地'}).waitFor()
    await page.reload({waitUntil:'networkidle'})
    assert.equal(await compact.isChecked(),true)
    await first.getByText('项目甲',{exact:true}).waitFor()
    await page.getByRole('button',{name:'预览',exact:true}).click()
    await first.getByText('项目甲',{exact:true}).waitFor()
    assert.equal((await PDFDocument.load(await page.pdf({format:'A4',preferCSSPageSize:true}))).getPageCount(),3)
    await page.getByRole('button',{name:'返回编辑',exact:true}).click()
    await page.locator('.outline-list .module').getByRole('button',{name:'项目经历',exact:true}).click()
    const forced = page.getByRole('checkbox',{name:'另起一页',exact:true})
    assert.equal(await forced.isDisabled(), true)
    assert.equal(await forced.isChecked(), true)
    await page.getByRole('button',{name:'全局样式',exact:true}).click()
    await compact.uncheck()
    await page.locator('.sheet').nth(1).getByText('项目甲',{exact:true}).waitFor()
    assert.equal(await first.getByText('项目甲',{exact:true}).count(),0)
    assert.deepEqual(await checkSettings(), {compact:false,sections:fixture.sections})
  } finally { await page.close() }
  console.log('Passed: legacy manual settings, compact flow, whole entries, explicit markers, undo/redo, persistence, preview and A4 print')
}
