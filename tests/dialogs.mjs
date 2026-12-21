import assert from 'node:assert/strict'

// Check the actual layout and hit targets, not just the existence of a dialog.
export async function testDialogs(page) {
  const q = (s) => page.locator(s)
  const click = (s) => q(s).click()
  const modal = q('[role=dialog]')
  const close = async () => {
    await page.keyboard.press('Escape')
    await modal.waitFor({state:'detached'})
  }
  const check = async (title, count) => {
    await page.getByRole('dialog', {name:title, exact:true}).waitFor()
    assert.equal(await modal.locator('button').count(), count + 1, title)
    const failures = await modal.evaluate(el => {
      const errors = []
      const box = el.getBoundingClientRect()
      const header = el.querySelector('header').getBoundingClientRect()
      if (box.top < 0 || box.bottom > innerHeight || box.left < 0 || box.right > innerWidth ||
        el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) errors.push('window bounds')
      if (header.height > 76 || header.width < box.width - 58) errors.push('header bounds')
      if (!el.contains(document.activeElement)) errors.push('focus')
      for (const btn of el.querySelectorAll('button')) {
        const r = btn.getBoundingClientRect()
        if (r.width < 28 || r.height < 28 || r.top < box.top || r.bottom > box.bottom ||
          r.left < box.left || r.right > box.right || btn.scrollWidth > btn.clientWidth + 1 ||
          !btn.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2)) ||
          (!btn.closest('header') && r.top < header.bottom - 1)) errors.push(btn.title || btn.innerText)
      }
      return errors
    })
    assert.deepEqual(failures, [], title + ' ' + page.viewportSize().width)
  }
  const original = page.viewportSize()
  const path = 'D:/Applications/办公软件/Folio 简历工坊/Folio.exe'.replaceAll('/', String.fromCharCode(92))
  await click('.top .connect')
  assert.match(await modal.innerText(), /仅桌面版/)
  await close()
  // Simulate the one desktop command here. Never read or write the OS clipboard.
  await page.evaluate(command => {
    window.isTauri = true
    window.__TAURI_INTERNALS__ = {invoke: async cmd => {
      if (cmd !== 'mcp_command') throw Error(cmd)
      return command
    }}
    Object.defineProperty(navigator, 'clipboard', {configurable:true, value:{
      writeText: async value => { window.testCopy = value },
    }})
  }, path)
  try {
    for (const [width,height] of [[1440,930],[1152,720],[900,620],[768,800],[390,760],[320,640]]) {
      await page.setViewportSize({width,height})
      const left = async () => { if (width <= 870) await click('.toolbar .compact') }
      const right = async () => { if (width <= 1100) await click('.toolbar .narrow') }
      await click('.top .connect')
      await modal.locator('textarea').waitFor()
      await check('连接工具 · MCP',2)
      assert.ok(await modal.locator('textarea').evaluate(el => el.clientHeight >= 180 && el.clientWidth >= 240 && el.scrollWidth <= el.clientWidth))
      await click('.connection button.primary')
      assert.deepEqual(JSON.parse(await page.evaluate(() => window.testCopy)), {mcpServers:{folio:{command:path,args:['--mcp']}}})
      await click('.dialog header button')
      await click('.exportbtn')
      await check('导出简历',5)
      await page.mouse.click(3,3)
      await modal.waitFor({state:'detached'})
      await click('.brand')
      await check('我的简历',5)
      assert.equal(await q('.dialog .primary').evaluate(el => getComputedStyle(el).color),'rgb(255, 255, 255)')
      await close()
      await left()
      for (const [selector,title,count] of [ ['.dashed','添加模块',15], ['.tools button:nth-child(3)','插入形状',4], ['.tools button:last-child','插入图标',35] ]) {
        await click(selector)
        await check(title,count)
        if (title === '插入图标') {
          assert.equal(await q('.dialog .icons').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 6)
        }
        await close()
      }
      if (width <= 870) await page.keyboard.press('Escape')
      await right()
      await click('.right .group:first-child .label button')
      await check('简历模板',8)
      assert.ok(await q('.full .sample').first().evaluate(el => el.offsetWidth > 60))
      await close()
      if (width <= 1100) await page.keyboard.press('Escape')
    }
    // When vertical space runs out the content scrolls, not the close button.
    await page.setViewportSize({width:740,height:320})
    await click('.top .connect')
    await modal.locator('textarea').waitFor()
    await modal.evaluate(el => { el.scrollTop = el.scrollHeight })
    assert.ok(await modal.evaluate(el => el.scrollTop > 0 && el.querySelector('header').getBoundingClientRect().top >= 0))
    await click('.dialog header button')
    await click('.toolbar .compact')
    await page.setViewportSize(original)
    await q('.scrim').waitFor({state:'detached'})
  } finally {
    await page.evaluate(() => {
      delete navigator.clipboard
      delete window.testCopy
      delete window.__TAURI_INTERNALS__
      delete window.isTauri
    })
    await page.setViewportSize(original)
  }
  console.log('Passed: 7 dialogs x 6 viewports, short window, keyboard, hit targets, drawer stacking, MCP copy')
}
