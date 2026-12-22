import assert from 'node:assert/strict'
import { PDFDocument } from 'pdf-lib'
import { writeFile } from 'node:fs/promises'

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

    const long = await page.evaluate(async () => {
      const {initial, section, item} = await import('/src/model.ts')
      const d = initial()
      d.name = '跨页项目测试'
      d.sections[0].items[0].head = '示例简历'
      Object.assign(d.style, {size:16,heading:17,line:1.75,gap:26,margin:54,inset:54,numbers:true,compactPages:false})
      const intro = section('先前模块', [item('前序信息', Array.from({length:21}, (_, i) => `前序内容 ${i+1}`).join('<br>'))])
      const points = Array.from({length:13}, (_, i) => `<li><b>成果 ${i+1}：</b>保留项目细节和结果。</li>`)
      const body = `<p><strong>项目介绍：</strong>内容应保留在第一页且不遗漏。</p><ol>${points.join('')}</ol><p><a href="https://example.com/portfolio">阅读附录</a></p>`
      const entry = item('长项目', body, '硬件,固件', '2026', 'https://example.com/project')
      const icon = document.createElement('canvas')
      icon.width = icon.height = 70
      const ctx = icon.getContext('2d')
      ctx.fillStyle = '#1b4266'
      ctx.fillRect(0,0,70,70)
      ctx.clearRect(9,9,20,20)
      ctx.clearRect(41,41,20,20)
      entry.src = icon.toDataURL('image/png')
      entry.imageSize = 70
      const projects = section('项目示例', [entry])
      d.sections = [d.sections[0], intro, projects]
      return d
    })
    const upload = page.waitForEvent('filechooser')
    await page.locator('.left .files button:last-child').click()
    await (await upload).setFiles({name:'fragments.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(long))})
    await first.getByText('前序信息',{exact:true}).waitFor()
    assert.equal(await compact.isChecked(),false)
    assert.equal(await first.getByText('长项目',{exact:true}).count(),0)
    const unused = await first.locator('.piece:last-of-type').evaluate(e => e.offsetTop + e.offsetHeight)
    await compact.check()
    await first.getByText('长项目',{exact:true}).waitFor()
    const sheets = page.locator('.sheet')
    const project = sheets.locator(`.piece[data-id="${long.sections[2].id}"]`)
    assert.equal(await sheets.count(),2)
    assert.equal(await project.count(),2)
    assert.equal(await project.locator('.entry-image').count(),1)
    assert.equal(await project.locator('.entry-title').count(),1)
    assert.equal(await project.locator('.section-title').count(),1)
    assert.equal(await project.locator('.tags').count(),1)
    const listed = await project.locator('li').allTextContents()
    assert.deepEqual(listed, Array.from({length:13}, (_, i) => `成果 ${i+1}：保留项目细节和结果。`))
    const numberOnSecondPage = await project.nth(1).locator('ol').evaluate(e => e.start)
    assert.equal(numberOnSecondPage, (await project.first().locator('li').count()) + 1)
    assert.equal(await project.getByRole('link',{name:'阅读附录'}).getAttribute('href'),'https://example.com/portfolio')
    assert.ok(await first.locator('.piece:last-of-type').evaluate((e, before) => e.offsetTop + e.offsetHeight > before + 130, unused))
    const insidePaper = () => sheets.evaluateAll(papers => papers.every(paper => [...paper.querySelectorAll('.piece')].every(piece => piece.offsetTop + piece.offsetHeight <= paper.querySelector('.folio').offsetTop - 7)))
    assert.ok(await insidePaper())
    const oneEntry = long.sections[2].items[0]
    const body = await project.nth(1).locator('.description').innerText()
    assert.match(body, /阅读附录/)
    const pageFirst = project.first().locator('.description')
    const pageSecond = project.nth(1).locator('.description')
    const caretTo = async (part, selector) => {
      await part.locator(selector).click()
      assert.ok(await part.evaluate(el => el === document.activeElement && el.isContentEditable))
      await part.locator(selector).evaluate(el => getSelection().collapse(el, el.childNodes.length))
    }
    await caretTo(pageFirst, 'li:last-child')
    await page.keyboard.insertText('（首页校对）')
    assert.ok(await pageFirst.evaluate(el => el === document.activeElement))
    // Clicking straight into the continuation is another inline edit, even
    // when the first fragment has unsaved pagination changes.
    await caretTo(pageSecond, 'li:first-child')
    await pageSecond.locator('li:first-child').evaluate(el => {
      el.append('（续页校对）')
      el.closest('.editable').dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}))
    })
    assert.doesNotMatch((await checkSettings()).sections[2].items[0].body, /续页校对/)
    await pageSecond.evaluate(el => el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true})))
    assert.ok(await pageSecond.evaluate(el => el === document.activeElement))
    const full = (await checkSettings()).sections[2].items[0].body
    assert.match(full, /首页校对.*续页校对/)
    assert.equal((full.match(/<ol(?:\s|>)/g) || []).length,1)
    assert.equal((full.match(/<li>/g) || []).length,13)
    assert.ok(full.includes('https://example.com/portfolio'))
    await pageSecond.locator('li:first-child b').evaluate(el => getSelection().selectAllChildren(el))
    await page.locator('.toolbar [title="斜体"]').click()
    assert.match((await checkSettings()).sections[2].items[0].body, /<(i|em)>/)
    await page.locator('.zoom button[title="原始尺寸"]').click()
    assert.equal(await project.nth(1).locator('ol').evaluate(e => e.start), (await project.first().locator('li').count()) + 1)
    await page.keyboard.press('Control+s')
    await page.locator('.saved').filter({hasText:'已保存至本地'}).waitFor()
    await page.reload({waitUntil:'networkidle'})
    assert.match((await checkSettings()).sections[2].items[0].body, /首页校对.*续页校对/)
    await project.nth(1).getByRole('button',{name:'编辑整条跨页正文',exact:true}).focus()
    await project.nth(1).getByRole('button',{name:'编辑整条跨页正文',exact:true}).press('Enter')
    const input = page.locator(`#entry-body-${oneEntry.id}`)
    assert.ok(await input.evaluate(el => el === document.activeElement && el.textContent.includes('项目介绍') && el.textContent.includes('成果 13')))
    await input.evaluate(el => { el.lastElementChild.append('（已校对）'); el.dispatchEvent(new Event('input',{bubbles:true})) })
    await project.getByText('（已校对）',{exact:false}).waitFor()
    assert.equal(await project.locator('li').count(),13)
    assert.match((await checkSettings()).sections[2].items[0].body, /项目介绍.*已校对/)
    await page.getByRole('button',{name:'预览',exact:true}).click()
    assert.equal(await project.locator('.fragment-edit').count(),0)
    assert.ok(await insidePaper())
    const pdf = await page.pdf({format:'A4',preferCSSPageSize:true,path:`${output}/flow-pagination.pdf`})
    assert.equal((await PDFDocument.load(pdf)).getPageCount(),2)
    const nativeFixture = await page.evaluate(async () => JSON.stringify((await import('/src/store.ts')).doc.value))
    await writeFile(`${output}/flow-pagination-fixture.json`,nativeFixture)
    await page.getByRole('button',{name:'返回编辑',exact:true}).click()
    // Removing a page fragment's trailing <br> must not glue its last line
    // to the next page's first one. Enter/backspace remain normal paper edits.
    await page.evaluate(async () => {
      const {doc} = await import('/src/store.ts')
      doc.value.sections[1].items[0].body = Array.from({length:19}, (_, i) => `前序内容 ${i+1}`).join('<br>')
      doc.value.sections[2].items[0].body = Array.from({length:20}, (_, i) => `跨页行 ${i+1}`).join('<br>')
    })
    await pageFirst.waitFor()
    assert.equal(await project.count(),2)
    const lines = (await pageFirst.innerText()).trim().split('\n')
    const nextLine = (await pageSecond.innerText()).trim().split('\n')[0]
    await page.waitForTimeout(475) // Keep the fixture setup out of the typing undo group.
    await pageFirst.click()
    assert.ok(await pageFirst.evaluate(el => el === document.activeElement))
    await pageFirst.evaluate(el => getSelection().selectAllChildren(el))
    await page.keyboard.insertText('此页全选替换')
    assert.equal((await checkSettings()).sections[2].items[0].body.startsWith(`此页全选替换<br>${nextLine}`),true)
    assert.equal(nextLine,`跨页行 ${lines.length+1}`)
    await page.keyboard.press('Control+z')
    assert.match((await checkSettings()).sections[2].items[0].body, /^跨页行 1<br>跨页行 2/)
  } finally { await page.close() }
  console.log('Passed: compact flow, inline editing on both pages, formatting, list numbering, hard breaks, undo, full-body edit, persistence and A4 print')
}
