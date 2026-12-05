const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#_+*<>'
const running = new WeakMap()

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

// Letters settle left to right; the ones still moving flash in the accent colour.
export function scramble(
  el,
  text = el.dataset.text ?? el.textContent,
  { duration = 0.7, out = false } = {},
) {
  cancelAnimationFrame(running.get(el))
  el.dataset.text = text
  const chars = [...text]
  const start = performance.now()
  return new Promise((resolve) => {
    const frame = (now) => {
      const t = Math.min(1, (now - start) / (duration * 1000))
      let html = ''
      chars.forEach((ch, i) => {
        const at = (i / Math.max(1, chars.length)) * 0.6
        const phase = out
          ? t < at
            ? 'char'
            : t < at + 0.4
              ? 'noise'
              : 'gone'
          : t > at + 0.4
            ? 'char'
            : 'noise'
        if (phase === 'gone') html += ' '
        else if (ch === ' ' || phase === 'char') html += esc(ch)
        else
          html += `<span class="sc${Math.random() < 0.25 ? ' is-hot' : ''}">${GLYPHS[(Math.random() * GLYPHS.length) | 0]}</span>`
      })
      el.innerHTML = html
      if (t < 1) running.set(el, requestAnimationFrame(frame))
      else {
        el.textContent = out ? '' : text
        resolve()
      }
    }
    running.set(el, requestAnimationFrame(frame))
  })
}
