// The first-party session uses a per-page ID. Never pass it to Baidu.
(function trackPark() {
  'use strict'
  if (location.origin !== 'https://imuxlucas.github.io' || !location.pathname.startsWith('/world/')) return
  const panel = document.getElementById('visit-check')
  function status(message) {
    if (panel) panel.textContent = message
  }
  const signal = navigator.doNotTrack === '1' || !!navigator.globalPrivacyControl
  const preference = 'lucas-world:skip-stats'
  let disabled = signal
  try { disabled = disabled || localStorage.getItem(preference) === '1' } catch {}
  if (disabled) status(signal ? '浏览器已启用防跟踪信号，本次未发送' : '这个浏览器已停用统计，本次未发送')
  // The opt-in test URL shows browser delivery only, not server processing.
  function checkBaidu(script) {
    if (new URLSearchParams(location.search).get('check') !== 'baidu') return
    const output = document.createElement('output')
    output.style.cssText = 'position:fixed;top:12px;left:5%;width:90%;box-sizing:border-box;padding:14px 18px;background:#302d43;color:white;border-radius:14px;z-index:2147483647;font:15px/1.6 system-ui;pointer-events:none'
    document.body.appendChild(output)
    output.textContent = '正在加载百度统计…'
    script.onerror = () => { output.textContent = '百度统计脚本加载失败' }
    script.onload = () => {
      output.textContent = '百度脚本已返回，正在检查上报请求…'
      let attempts = 0
      const timer = setInterval(() => {
        const sent = typeof performance.getEntriesByType === 'function' &&
          performance.getEntriesByType('resource').some(r => /^https:\/\/hm\.baidu\.com\/hm\.gif(?:\?|$)/.test(r.name))
        if (sent || ++attempts >= 20) {
          clearInterval(timer)
          output.textContent = sent ? '已发出百度统计请求，入库以百度报表为准' : '未观察到百度统计请求，请核对后台'
        }
      }, 500)
    }
  }
  let baiduStarted = false
  let baiduArea = ''
  function reportPage(next) {
    if (disabled || next === baiduArea || typeof window.loadParkTongji !== 'function') return
    // Keep the diagnostic and dashboard paths out of the site's analytics.
    if (panel || !/^\/world\/(?:stories\/one-step\/film\/)?(?:index\.html)?$/.test(location.pathname)) return
    baiduArea = next
    try {
      const queue = window._hmt = window._hmt || []
      if (!baiduStarted) queue.push(['_setAutoPageview', false])
      const path = next === 'park' ? '/world/' : next === 'flight' ? '/world/stories/one-step/film/' : '/world/' + next
      queue.push(['_trackPageview', path])
      if (!baiduStarted) {
        baiduStarted = true
        checkBaidu(window.loadParkTongji())
      }
    } catch { /* A blocked analytics script must not interrupt the park. */ }
  }
  const canReportLive = !!(window.crypto && crypto.getRandomValues && window.fetch)
  if (!canReportLive) {
    status('当前浏览器缺少必需的接口，未发送')
  }
  function makeId() {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    bytes[6] = (bytes[6] & 15) | 64
    bytes[8] = (bytes[8] & 63) | 128
    return Array.from(bytes, (n, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + ('0' + n.toString(16)).slice(-2)).join('')
  }

  const rpc = 'https://jsawqtnmmsxlnxiopqkf.supabase.co/rest/v1/rpc/park_visit'
  const apikey = 'sb_publishable_JdFymQnoA7XRHarpOH3Tfg_ZTM4U2bh'
  const endpoint = 'https://lucas-world-events.lucasqrwang.chatgpt.site/visit'
  let id = '', seq = 0, area = '', hidden = false, suspended = false
  let receipts = {}
  function diagnostic(name, value) {
    if (!panel) return
    receipts[name] = value
    status(['Supabase', '原入口'].map(key => key + ' ' + (receipts[key] || '连接中…')).join(' ｜ '))
  }
  // Keep rapid KR changes ordered on each connection. A slow or blocked
  // endpoint must never hold up deliveries to the other one.
  const lanes = { Supabase: [], 原入口: [] }
  function enqueue(name, job, flush) {
    const queue = lanes[name]
    if (flush) {
      // JS may be suspended immediately after pagehide. Dispatch all unsent
      // transitions now with keepalive instead of waiting for acknowledgements.
      for (const pending of queue.splice(1)) pending()
      job()
      return
    }
    queue.push(job)
    if (queue.length !== 1) return
    async function drain() {
      while (queue.length) {
        try { await queue[0]() } catch { /* Reporting cannot block navigation. */ }
        queue.shift()
      }
    }
    void drain()
  }
  function send(end) {
    const number = ++seq
    const original = JSON.stringify({ id, seq:number, area, hidden, end })
    const direct = JSON.stringify({ p_id:id, p_seq:number, p_area:area, p_hidden:hidden, p_end:end })
    const current = id
    const latest = () => id === current && number === seq && !end && !disabled && !suspended
    function attempt(name,retry) {
      if (retry && !latest()) return
      const controller = window.AbortController ? new AbortController() : null
      const timer = controller && setTimeout(() => controller.abort(), 9000)
      const options = {method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'origin',
        redirect:'error', headers:name==='Supabase' ? {apikey,'Content-Type':'application/json'} : {'Content-Type':'text/plain;charset=UTF-8'},
        body:name==='Supabase' ? direct : original}
      if (controller) options.signal = controller.signal
      options.keepalive = true
      function fail(code) {
        if (!latest()) return
        const again = retry < 2 && (!code || code >= 500)
        diagnostic(name,(code ? 'HTTP ' + code : navigator.onLine === false ? '设备离线' : '未收到回执') +
          (again ? '，正在重试…' : ''))
        if (again) setTimeout(() => attempt(name,retry + 1), retry ? 3500 : 1200)
      }
      return fetch(name==='Supabase' ? rpc : endpoint,options).then(res => {
        clearTimeout(timer)
        if (res.status !== 204) return fail(res.status)
        if (!latest()) return
        diagnostic(name,'已写入 · HTTP 204')
      }).catch(() => { clearTimeout(timer); fail(0) })
    }
    if (!end && !receipts.Supabase) diagnostic('Supabase','连接中…')
    for (const name of Object.keys(lanes)) {
      enqueue(name, () => attempt(name,0), end || hidden)
    }
  }
  function leave() {
    if (id) send(true)
    id = ''
    seq = 0
    receipts = {}
  }
  function update(heartbeat, hash = location.hash) {
    if (suspended || disabled) return
    const film = location.pathname.startsWith('/world/stories/one-step/film/')
    const route = hash.match(/^#park\/(o[123])(?:\/(kr[123]))?(\/(?:comparison|archive))?$/)
    if (!film && hash && hash !== '#park' && !route) {
      baiduArea = ''
      status('当前页面不在乐园统计范围内')
      return leave()
    }
    // Match readOkrRoute: the first KR opens by default. Only two KRs
    // have a second page. Invalid suffixes render the ordinary KR.
    const kr = route && route[1] + '/' + (route[2] || 'kr1')
    const variant = route && route[2] &&
      ((kr === 'o2/kr1' && route[3] === '/comparison') || (kr === 'o3/kr3' && route[3] === '/archive'))
    const next = film ? 'flight' : kr ? kr + (variant ? route[3] : '')
      : document.querySelector('.finder-resource-preview') ? 'dog' : 'park'
    reportPage(next)
    if (!canReportLive) return
    if (id && !heartbeat && next === area && document.hidden === hidden) return
    if (!id) id = makeId()
    area = next
    hidden = document.hidden
    send(false)
  }
  window.addEventListener('storage', e => {
    if (e.key !== preference) return
    disabled = signal || e.newValue === '1'
    if (disabled) { leave(); status('当前浏览器已停用统计') }
    else update()
  })
  const changed = () => update(false)
  new MutationObserver(() => {
    if (!location.hash || location.hash === '#park') changed()
  }).observe(document.body, {childList:true})
  // Several hashchange events can be waiting in the same turn. Read each
  // destination from its event, not just the final location.hash.
  window.addEventListener('hashchange', event => update(false,
    event && event.newURL ? new URL(event.newURL).hash : location.hash))
  document.addEventListener('visibilitychange',changed)
  window.addEventListener('pagehide', () => { suspended = true; leave() })
  window.addEventListener('pageshow', () => { suspended = false; update() })
  window.addEventListener('online', () => update(true))
  window.setInterval(() => { if (id) update(true) },20000)
  update()
})()
