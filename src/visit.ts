// Anonymous page sessions for the published park. No account, cookie, persistent
// ID, full URL, referrer path, or free-form text is sent to the counter.
function trackPark() {
  if (location.origin !== 'https://imuxlucas.github.io' || !location.pathname.startsWith('/world/')) return
  const signal = navigator.doNotTrack === '1' || !!(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl
  const preference = 'lucas-world:skip-stats'
  let disabled = signal
  try { disabled ||= localStorage.getItem(preference) === '1' } catch {}
  mountNotice()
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
  function mountNotice() {
    const notice = document.createElement('div')
    // Isolate the notice from both the park and editorial page styles.
    const root = notice.attachShadow({mode: 'open'})
    root.innerHTML = `<style>
      button {font: 13px/1.45 system-ui; color:#5d576c; cursor:pointer; border:none; border-radius:12px; padding:10px 12px; background:#f2f1f6}
      #show {position:fixed; left:10px; bottom:max(6px,env(safe-area-inset-bottom)); z-index:3; background:#ffffffeb; font-size:12px; color:#756e83}
      button:hover {background:#eae8f4}
      dialog {font:14px/1.7 system-ui; color:#423d51; max-width:min(375px,calc(100vw - 80px)); border:0; padding:24px; border-radius:20px; box-shadow:0 12px 60px #27203922}
      dialog::backdrop {background:#29243e45}
      h2 {font-size:18px;margin:0}
      footer {display:flex;gap:10px;justify-content:flex-end}
      #close {color:white;background:#615a72}
    </style>
    <button id="show" type="button" aria-haspopup="dialog">访问统计说明</button>
    <dialog aria-labelledby="stats-title"><h2 id="stats-title">访问统计说明</h2>
      <p>为了解各展区的使用情况，站主会查看临时会话编号、浏览区域、页面状态和时间，以及脱敏 IP、大致城市、设备类别和浏览器名称。应用数据库不保存完整 IP。</p>
      <p>看板仅站主可见，展示最近 60 分钟的访问。过期记录在后续上报时清理。下方设置仅适用于本网站的乐园统计，不影响独立的 Google Ads 标签。</p>
      <p role="status"></p>
      <footer><button type="button" id="toggle"></button><button type="button" id="close">关闭</button></footer>
    </dialog>`
    document.body.append(notice)
    const dialog = root.querySelector('dialog')!
    const toggle = root.querySelector<HTMLButtonElement>('#toggle')!
    const status = root.querySelector<HTMLElement>('[role=status]')!
    function paint(){
      status.textContent = signal ? '已按浏览器的隐私偏好停用乐园统计。' : disabled ? '本浏览器已停用乐园统计。' : ''
      toggle.textContent = disabled ? '启用乐园统计' : '停用乐园统计'
      toggle.hidden = signal
    }
    paint()
    root.querySelector('#show')!.addEventListener('click',()=>dialog.showModal())
    root.querySelector('#close')!.addEventListener('click',()=>dialog.close())
    dialog.addEventListener('keydown',e=>e.stopPropagation())
    toggle.onclick=()=>{
      disabled = !disabled
      paint()
      try {
        if(disabled)localStorage.setItem(preference,'1')
        else localStorage.removeItem(preference)
      } catch { status.textContent='设置仅对当前页面生效。' }
      if(disabled)leave()
      else update()
    }
    window.addEventListener('storage',e=>{
      if(e.key!==preference)return
      disabled = signal || e.newValue==='1'
      paint()
      if(disabled)leave()
      else update()
    })
  }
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
