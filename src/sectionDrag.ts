import { shallowRef } from 'vue'
import { busy, doc, modal, moveSection, preview } from './store'
import { plain, type Section } from './model'

type Target = { index: number; left: number; top: number; width: number }
export const dragging = shallowRef<{
  id: string; label: string; x: number; y: number; target?: Target
}>()

// One module may occupy many pieces, including on different sheets. Never
// insert into the middle of a module, and ignore the hidden pagination probe.
function destination(area: HTMLElement, selector: string, y: number, from: number): Target | undefined {
  const groups = new Map<string, { first: DOMRect; last: DOMRect }>()
  for (const el of area.querySelectorAll<HTMLElement>(selector)) {
    const id = el.dataset.id!
    const rect = el.getBoundingClientRect()
    const group = groups.get(id)
    if (group) group.last = rect
    else groups.set(id, { first: rect, last: rect })
  }
  let best = Infinity, target: Target | undefined
  for (const [id, { first, last }] of groups) {
    const i = doc.value.sections.findIndex(s => s.id === id)
    const after = y >= (first.top + last.bottom) / 2
    const rect = after ? last : first
    const top = after ? rect.bottom + 2 : rect.top - 2
    const distance = Math.abs(y - top)
    if (distance >= best) continue
    best = distance
    const slot = i + Number(after)
    const index = slot - Number(slot > from)
    target = index === from ? undefined : { index, left: rect.left, width: rect.width, top }
  }
  return target
}

let active = false
export function startDrag(e: PointerEvent, section: Section) {
  if (active || !e.isPrimary || e.button !== 0 || preview.value || busy.value || modal.value) return
  const handle = e.currentTarget as HTMLElement
  const sections = doc.value.sections
  const from = sections.indexOf(section)
  const label = plain(section.title) || '未命名'
  const { pointerId } = e
  let x = e.clientX, y = e.clientY, frame = 0
  const events = new AbortController()
  const options = { signal: events.signal }
  handle.setPointerCapture(pointerId)
  active = true

  function update() {
    cancelAnimationFrame(frame)
    if (!handle.isConnected || sections !== doc.value.sections || sections[from] !== section || preview.value || busy.value || modal.value) return cancel()
    const under = document.elementFromPoint(x, y)
    const list = under?.closest<HTMLElement>('.left .scroll')
    const area = list || under?.closest<HTMLElement>('.viewport')
    let target: Target | undefined
    if (area) {
      const rect = area.getBoundingClientRect()
      const speed = Math.max(0, 48 - (rect.bottom - y)) - Math.max(0, 48 - (y - rect.top))
      const start = area.scrollTop
      if (speed) area.scrollTop += speed * 0.35
      if (area.scrollTop !== start) frame = requestAnimationFrame(update)
      if (!list || under?.closest('.outline-list,.left .scroll > .outline-title')) {
        target = destination(area, list ? '.outline-list .module' : '.sheet .piece', y, from)
      }
    }
    dragging.value = { id: section.id, label, x, y, target }
  }
  function cancel() {
    events.abort()
    cancelAnimationFrame(frame)
    dragging.value = undefined
    active = false
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId)
  }
  handle.addEventListener('pointermove', ev => {
    if (ev.pointerId !== pointerId) return
    x = ev.clientX
    y = ev.clientY
    if (!dragging.value && Math.hypot(x - e.clientX, y - e.clientY) < 5) return
    update()
  }, options)
  handle.addEventListener('pointerup', ev => {
    if (ev.pointerId !== pointerId) return
    if (dragging.value) {
      x = ev.clientX
      y = ev.clientY
      update()
    }
    const to = dragging.value?.target?.index
    cancel()
    if (to !== undefined) moveSection(from, to)
  }, options)
  handle.addEventListener('lostpointercapture', cancel, options)
  handle.addEventListener('pointercancel', cancel, options)
  window.addEventListener('blur', cancel, options)
  window.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      ev.stopImmediatePropagation()
      cancel()
    }
  }, { ...options, capture: true })
}
