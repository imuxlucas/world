// Anonymous page sessions for the published park. No account, cookie, persistent
// ID, full URL, referrer path, or free-form text is sent to the counter.
function trackPark() {
  if (location.origin !== 'https://imuxlucas.github.io' || !location.pathname.startsWith('/world/')) return
  const signal = navigator.doNotTrack === '1' || !!(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl
  const preference = 'lucas-world:skip-stats'
  let disabled = signal
  try { disabled ||= localStorage.getItem(preference) === '1' } catch {}
  if (!globalThis.crypto?.randomUUID) return

  const endpoint = 'https://lucas-world-events.lucasqrwang.chatgpt.site/visit'
  let id = '', seq = 0, area = '', hidden = false, suspended = false
  function send(end: boolean) {
    void fetch(endpoint, {
      method: 'POST', mode: 'cors', credentials: 'omit', referrerPolicy: 'origin',
      keepalive: true, cache: 'no-store',
      body: JSON.stringify({id, seq: ++seq, area, hidden, end}),
    }).catch(() => {}) // A blocked counter must never interrupt the experience.
  }
  function leave() {
    if (id) send(true)
    id = ''
    seq = 0
  }
  function update(heartbeat = false) {
    if (suspended || disabled) return
    const film = location.pathname.startsWith('/world/stories/one-step/film/')
    const route = location.hash.match(/^#park\/(o[123])(?:\/(kr[123]))?(\/(?:comparison|archive))?$/)
    if (!film && location.hash && location.hash !== '#park' && !route) return leave()
    const next = film ? 'flight' : route ? route[1] + '/' + (route[2] || 'kr1') + (route[3] || '')
      : document.querySelector('.finder-resource-preview') ? 'dog' : 'park'
    if (id && !heartbeat && next === area && document.hidden === hidden) return
    if (!id) id = crypto.randomUUID()
    area = next
    hidden = document.hidden
    send(false)
  }
  window.addEventListener('storage', e => {
    if (e.key !== preference) return
    disabled = signal || e.newValue === '1'
    if (disabled) leave()
    else update()
  })
  const changed = () => update()
  new MutationObserver(changed).observe(document.body, {childList: true})
  window.addEventListener('hashchange', changed)
  document.addEventListener('visibilitychange', changed)
  window.addEventListener('pagehide', () => { suspended = true; leave() })
  window.addEventListener('pageshow', () => { suspended = false; update() })
  window.setInterval(() => { if (id) update(true) }, 20000)
  update()
}
if (import.meta.env.MODE === 'pages') trackPark()
export {}
