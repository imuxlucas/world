(function () {
  'use strict'
  const endpoint = 'https://jsawqtnmmsxlnxiopqkf.supabase.co/rest/v1/park_trial_events'
  const apikey = 'sb_publishable_JdFymQnoA7XRHarpOH3Tfg_ZTM4U2bh'
  const byId = id => document.getElementById(id)
  const start = byId('start')
  const ua = navigator.userAgent
  const device = /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /iPad/.test(ua) ? 'iPad' : '其他设备'
  const browser = /MicroMessenger/i.test(ua) ? '微信' : /Edg/i.test(ua) ? 'Edge' :
    /Chrome|CriOS/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : '其他浏览器'
  byId('device').textContent = device + ' · ' + browser
  function set(id, text, tone = '') {
    byId(id).textContent = text
    byId(id).className = tone
  }
  function uuid() {
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    bytes[6] = (bytes[6] & 15) | 64
    bytes[8] = (bytes[8] & 63) | 128
    return Array.from(bytes, (b, i) => ([4,6,8,10].includes(i) ? '-' : '') + ('0' + b.toString(16)).slice(-2)).join('')
  }
  async function probe(kind, id) {
    const writing = kind === 'write'
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), 12000)
    try {
      const res = await fetch(endpoint + (writing ? '' : '?select=event_id&limit=0'), {
        credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', cache:'no-store',
        method:writing ? 'POST' : 'GET', signal:ctl.signal,
        headers:writing ? {apikey,'Content-Type':'application/json',Prefer:'return=minimal'} : {apikey},
        body:writing ? JSON.stringify({event_id:id,area:'park'}) : undefined
      })
      if (writing && res.status === 201) {
        set(kind, '已写入 · HTTP 201', 'ok')
        return
      }
      const error = !res.ok ? await res.json().catch(() => ({})) : {}
      if (!writing && [401,403].includes(res.status) && error.code === '42501') {
        set(kind, '已拒绝 · 符合预期', 'ok')
        return
      }
      set(kind, !writing && res.ok ? '意外允许读取，请检查权限' : '未通过 · HTTP ' + res.status, 'bad')
    } catch {
      set(kind, ctl.signal.aborted ? '连接超时 · 未确认' : '网络请求失败 · 未确认', 'bad')
    } finally { clearTimeout(timer) }
  }
  if (!window.fetch || !window.AbortController || !window.crypto || !crypto.getRandomValues) {
    set('start','请更换浏览器后重试')
    return
  }
  start.disabled = false
  start.onclick = async () => {
    if (start.disabled) return
    start.disabled = true
    set('start','测试中…')
    try {
      const id = uuid()
      set('receipt', '测试编号 ' + id.slice(0,8) + ' · ' + new Date().toTimeString().slice(0,8))
      set('write','正在写入…')
      set('read','正在验证…')
      await Promise.all([probe('write',id),probe('read',id)])
    } catch { set('receipt','测试未完成，请重试') }
    finally { start.disabled = false; set('start','再测一次') }
  }
})()
