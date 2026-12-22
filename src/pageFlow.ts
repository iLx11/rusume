import type { Block, BodyFragment } from './model'

type Unit = { nodes: Node[]; list?: HTMLOListElement | HTMLUListElement; index?: number }

// Only use authored boundaries. Neither a paragraph's formatting nor a list
// item's contents are split. The page slices are never stored separately.
function bodyFlow(body: HTMLElement, source: string) {
  const units: Unit[] = []
  let inline: Node[] = []
  function flush() {
    if (inline.length) units.push({ nodes: inline })
    inline = []
  }
  for (const node of body.childNodes) {
    if (node instanceof HTMLElement && /^(UL|OL)$/.test(node.tagName)) {
      flush()
      const list = node as HTMLOListElement | HTMLUListElement
      const items = [...list.childNodes].filter(el => el.nodeType === Node.ELEMENT_NODE || el.textContent?.trim())
      if (items.length && items.every(el => (el as Element).tagName === 'LI')) {
        items.forEach((el, index) => units.push({ nodes: [el], list, index }))
      } else units.push({ nodes: [node] })
    } else if (node instanceof HTMLElement && /^(DIV|P|LI)$/.test(node.tagName)) {
      flush()
      units.push({ nodes: [node] })
    } else {
      inline.push(node)
      if (node.nodeName === 'BR') flush()
    }
  }
  flush()
  const counts = [0]
  for (const unit of units) counts.push(counts.at(-1)! + Number(unit.nodes.some(node => node.textContent?.trim())))
  function html(from: number, to: number) {
    const result = document.createElement('div')
    let active: Unit['list'], wrapper: Element = result
    for (let i = from; i < to; i++) {
      const unit = units[i]
      if (unit.list !== active) {
        active = unit.list
        if (active) {
          wrapper = active.cloneNode(false) as Element
          if (active instanceof HTMLOListElement && unit.index) (wrapper as HTMLOListElement).start = active.start + unit.index
          result.append(wrapper)
        } else wrapper = result
      }
      for (const node of unit.nodes) wrapper.append(node.cloneNode(true))
    }
    return result.innerHTML
  }
  const changes = new Map<number, { end: number; html: string }>()
  let expected = source
  function fragment(start: number, end: number, displayed: string): BodyFragment {
    return {
      start, html: displayed,
      isCurrent: current => current === expected,
      write(current, edited) {
        if (current !== expected) return // Never overwrite undo or another editor's changes.
        if (edited === displayed) changes.delete(start)
        else changes.set(start, { end, html: edited === '<br>' ? '' : edited })
        if (!changes.size) return expected = source

        // All fragments of this item share one edit plan. Boundaries remain
        // anchored to the original units even if a fragment adds new bullets.
        const result = document.createElement('div')
        let cursor = 0, previous = 0
        const append = (from: number, to: number, content: string) => {
          if (!content) return
          const part = document.createElement('div')
          part.innerHTML = content
          const left = edge(result, false), right = edge(part, true)
          const before = units[previous - 1], after = units[from]
          if (before?.list && before.list === after?.list && left instanceof Element && right instanceof Element && sameList(left, right, before.list.tagName)) {
            left.append(...right.childNodes)
            right.remove()
          } else if (before?.nodes.at(-1)?.nodeName === 'BR' && left && right &&
            left.nodeName !== 'BR' && !bodyBlock(left) && !bodyBlock(right)) {
            result.append(document.createElement('br'))
          }
          result.append(...part.childNodes)
          previous = to
        }
        for (const [from, change] of [...changes].sort(([a], [b]) => a - b)) {
          append(cursor, from, html(cursor, from))
          append(from, change.end, change.html)
          cursor = change.end
        }
        append(cursor, units.length, html(cursor, units.length))
        return expected = result.innerHTML
      },
    }
  }
  return { length: units.length, html, fragment, hasText: (from: number, to: number) => counts[to] > counts[from] }
}

function edge(root: HTMLElement, first: boolean) {
  const nodes = Array.from(root.childNodes)
  return (first ? nodes : nodes.reverse()).find(n => n.nodeType === Node.ELEMENT_NODE || n.textContent?.trim())
}
const bodyBlock = (node: Node) => /^(P|DIV|OL|UL|LI)$/.test(node.nodeName)
function sameList(a: Element, b: Element, tag: string) {
  const attrs = (el: Element) => [...el.attributes].filter(attr => attr.name !== 'start').map(attr => `${attr.name}=${attr.value}`).sort().join(';')
  return a.tagName === tag && b.tagName === tag && attrs(a) === attrs(b)
}

export function flowPages(probe: HTMLElement, blocks: Block[], config: {
  available: number; gap: number; compact: boolean; lineHeight: number
}) {
  const { available, gap, compact, lineHeight } = config
  const result: Block[][] = [[]]
  let used = 0, overflow = false
  function nextPage() {
    result.push([])
    used = 0
  }
  const spacing = (b: Block) => result.at(-1)!.length ? (b.first ? gap : gap * 0.65) : 0
  function place(b: Block, h: number) {
    const y = used + spacing(b)
    used = y + h
    result.at(-1)!.push(b)
  }
  let gauge: HTMLElement | undefined
  const rows = Array.from(probe.children)
  try {
    for (const [i, block] of blocks.entries()) {
      if (block.section.kind === 'page') {
        nextPage() // A separately inserted page break is always explicit.
        continue
      }
      const row = rows[i] as HTMLElement
      if (!row) continue
      const height = row.getBoundingClientRect().height
      const body = row.querySelector<HTMLElement>('.description')
      if (!compact && block.first && block.section.breakBefore && result.at(-1)!.length) nextPage()
      if (used + spacing(block) + height <= available) {
        place(block, height)
        continue
      }
      const flow = compact && block.item && body ? bodyFlow(body, block.item.body) : undefined
      if (!flow || flow.length < 2 || !flow.hasText(0, flow.length)) {
        if (result.at(-1)!.length) nextPage()
        overflow ||= height > available
        place(block, height)
        continue
      }
      if (!gauge) {
        gauge = probe.cloneNode(false) as HTMLElement
        probe.after(gauge)
      }
      // Measure in the same unscaled font and width as the visible document.
      const sample = row.cloneNode(true) as HTMLElement
      gauge.replaceChildren(sample)
      const text = sample.querySelector<HTMLElement>('.description')!
      text.removeAttribute('data-placeholder')
      const measure = (html: string) => {
        text.innerHTML = html
        return sample.getBoundingClientRect().height
      }
      let from = 0
      while (from < flow.length) {
        const fragment: Block = from ? { ...block, first: false } : block
        const whole = from ? flow.html(from, flow.length) : ''
        const wholeHeight = from ? measure(whole) : height
        const room = available - used - spacing(fragment)
        if (wholeHeight <= room) {
          place(from ? { ...fragment, fragment: flow.fragment(from, flow.length, whole) } : block, wholeHeight)
          break
        }
        const hasPrevious = result.at(-1)!.length > 0
        // Don't open a new section at the foot unless it has room for real text.
        const minBody = hasPrevious ? lineHeight * 1.6 : 0
        const chrome = measure('')
        if (room > chrome + minBody) {
          let lo = from + 1, hi = flow.length - 1, end = from
          while (lo <= hi) {
            const mid = (lo + hi) >> 1
            if (measure(flow.html(from, mid)) <= room) { end = mid; lo = mid + 1 }
            else hi = mid - 1
          }
          // If trailing blank lines were the only remainder, don't manufacture a blank page.
          if (end > from && flow.hasText(from, end) && flow.hasText(end, flow.length)) {
            const html = flow.html(from, end)
            const h = measure(html)
            if (text.getBoundingClientRect().height >= minBody) {
              place({ ...fragment, fragment: flow.fragment(from, end, html) }, h)
              from = end
              if (sample.classList.contains('first')) sample.classList.remove('first')
              sample.querySelectorAll('.section-title, .entry-title, .tags, .entry-image').forEach(el => el.remove())
              nextPage()
              continue
            }
          }
        }
        if (hasPrevious) {
          nextPage()
          continue
        }
        overflow = true // An indivisible part is taller than a full page.
        place(from ? { ...fragment, fragment: flow.fragment(from, flow.length, whole) } : block, wholeHeight)
        break
      }
    }
    return { pages: result, overflow }
  } finally {
    gauge?.remove()
  }
}
