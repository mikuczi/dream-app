// Fills in how many of the 100 founding places are left, counted from real payments (/api/founding).
// If the count can't be had, the sentence simply stays without a number.
fetch('/api/founding').then(r => r.ok ? r.json() : null).then(f => {
  if (!f || typeof f.left !== 'number') return
  document.querySelectorAll('[data-founding-left]').forEach(el => { el.textContent = String(f.left) })
  document.querySelectorAll('[data-founding]').forEach(el => { el.hidden = false })
}).catch(() => {})
