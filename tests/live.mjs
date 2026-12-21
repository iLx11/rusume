import assert from 'node:assert/strict'

// The second page is a controller only: it must not start another editor or
// initialize a document in IndexedDB while the first page holds the lock.
export async function testLive(page) {
  await page.evaluate(async () => {
    const {doc} = await import('/src/store.ts')
    const {item} = await import('/src/model.ts')
    doc.value.sections[0].items.push(item('private@example.test'))
    doc.value.sections[3].items = [item('测试项目', '<ul><li>完成<b>初版设计</b></li></ul>'), item('次要项目')]
  })
  const peer = await page.context().newPage()
  try {
    await page.evaluate(async () => {
      const {runEditor} = await import('/src/controller.ts')
      await new Promise(resolve => { void runEditor(async () => { setTimeout(resolve, 30) }) })
    })
    await peer.route('**/test-peer', route => route.fulfill({ contentType: 'text/html', body: '<title>control</title>' }))
    await peer.goto(new URL('/test-peer', page.url()).href)
    const rpc = request => peer.evaluate(async req => {
      const {controlRequest} = await import('/src/controller.ts')
      return controlRequest(req, async () => { throw Error('unexpected offline writer') })
    }, request)
    const read = () => rpc({action:'read'})
    const snapshot = await read()
    assert.equal(snapshot.live, true)
    assert.ok(!JSON.stringify(snapshot).includes('private@example.test'))
    const group = snapshot.sections.find(s => s.title === '项目经历')
    const [primary, row] = group.items
    const apply = (operations, dryRun = false) => rpc({action:'apply',documentId:snapshot.documentId,revision:snapshot.revision,operations,dryRun})
    const edits = [
      {op:'remove_item', id:row.id},
      {op:'rename_section', id:group.id,title:'精选作品'},
      {op:'replace_text', id:primary.id,find:'初版设计',replace:'修订稿'},
      {op:'move_section',id:group.id,targetId:snapshot.sections[0].id,position:'before'},
    ]
    const preview = await apply(edits,true)
    assert.equal(preview.dryRun,true)
    assert.equal((await read()).revision,snapshot.revision)
    const profile = await page.evaluate(async () => (await import('/src/store.ts')).doc.value.sections[0].id)
    for (const invalid of [{op:'remove_section',id:profile},{op:'update_item',id:'unknown',title:'不存在'}]) {
      assert.equal((await apply([...edits, invalid])).ok,false)
      assert.equal((await read()).revision,snapshot.revision)
    }
    const result = await apply(edits)
    assert.equal(result.live,true)
    assert.equal(result.applied,4)
    const after = await read()
    assert.deepEqual(after.sections,preview.sections)
    assert.equal(after.revision,result.revision)
    assert.equal((await apply(edits)).ok,false)
    assert.equal(await page.locator('.sheet .entry-title').filter({hasText:'次要项目'}).count(),0)
    assert.equal(await page.locator('.sheet .description li b').first().innerText(),'修订稿')
    assert.equal(await page.locator('.sheet .section-title').first().innerText(),'精选作品')
    await page.locator('[title="撤销"]').first().click()
    assert.equal((await read()).revision,snapshot.revision)
    console.log('Passed: live window transport, preview, privacy, atomic edits, stale guards, one-step undo')
  } finally { await peer.close() }
}
