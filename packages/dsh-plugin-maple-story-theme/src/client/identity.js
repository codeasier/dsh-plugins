export const POSITION_KEY = 'dsh.maple-story-theme.pet-positions.v1'
export function readPositions(storage) {
  const result = {}
  try {
    const parsed = JSON.parse(storage?.getItem(POSITION_KEY) ?? '{}')
    for (const key of ['pet', 'm0', 'm1']) {
      const point = parsed[key]
      if (
        Array.isArray(point) &&
        point.length === 2 &&
        point.every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
      )
        result[key] = point
    }
  } catch {
    /* Blocked storage or a damaged position does not affect the outfit. */
  }
  return result
}

/** The response row beside which the assistant portrait stands. The row is
 * the portrait's positioning context, so the portrait stays in the gutter
 * while the reply streams and after it settles. */
const RESPONSE = '[data-chat-flow-kind="assistant-step"][data-chat-group-part="response"]'

/** The assistant portrait beside a reply. `mirrored` flips a sprite whose
 * artwork looks the other way, so the portrait always looks right. */
export function assistantCss(url, mirrored = false) {
  const mirror = url && mirrored ? 'transform:scaleX(-1);' : ''
  return `${RESPONSE}{position:relative;min-height:36px}
 ${RESPONSE}::before{content:${url ? '""' : '"🧙"'};position:absolute;inset-inline-start:0;top:0;width:36px;height:36px;background:${url ? `url("${url}") center/contain no-repeat` : 'none'};font:26px/36px "Apple Color Emoji","Segoe UI Emoji",sans-serif;text-align:center;pointer-events:none;user-select:none;${mirror}}
 @media(max-width:680px){${RESPONSE}::before{width:26px;height:28px;font-size:21px;line-height:28px}}`
}

export function dragHandlers(ref, commit, poke) {
  const end = (event, cancel) => {
    const drag = ref.current
    if (!drag || drag.id !== event.pointerId) return
    const node = event.currentTarget
    node.style.translate = ''
    node.style.animationPlayState = ''
    ref.current = null
    if (!cancel) {
      if (drag.moved) commit(drag.point)
      else poke()
    }
  }
  return {
    onPointerDown(event) {
      if (event.button !== 0 || !event.isPrimary) return
      const node = event.currentTarget
      node.setPointerCapture(event.pointerId)
      node.style.animationPlayState = 'paused'
      const box = node.getBoundingClientRect()
      ref.current = { id: event.pointerId, x: event.clientX, y: event.clientY, box }
    },
    onPointerMove(event) {
      const drag = ref.current
      if (!drag || drag.id !== event.pointerId) return
      const dx = event.clientX - drag.x,
        dy = event.clientY - drag.y
      if (!drag.moved && Math.hypot(dx, dy) < 5) return
      const { left, top, width, height } = drag.box
      const x = Math.max(1, window.innerWidth - width),
        y = Math.max(1, window.innerHeight - height)
      const px = Math.min(x, Math.max(0, left + dx)),
        py = Math.min(y, Math.max(0, top + dy))
      drag.moved = true
      drag.point = [px / x, py / y]
      event.currentTarget.style.translate = `${px - left}px ${py - top}px`
    },
    onPointerUp: (event) => end(event, false),
    onPointerCancel: (event) => end(event, true),
    onLostPointerCapture: (event) => end(event, true),
    onClick(event) {
      if (event.detail === 0) poke()
    },
  }
}
