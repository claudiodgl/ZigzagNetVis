// util.js -- shared helpers.

// Sanitize a category label into a CSS-class-safe token (matches how the
// reference frontend builds ".label<cat>", ".componente<id>" style classes).
export function safe(label) {
  return String(label).replace(/[^a-zA-Z0-9_]/g, "_");
}

export function makeTooltip(el) {
  return {
    show(html, e) { el.innerHTML = html; el.hidden = false; this.move(e); },
    move(e) { el.style.left = e.clientX + "px"; el.style.top = e.clientY + "px"; },
    hide() { el.hidden = true; },
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
