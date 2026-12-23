// Run with node scripts/check-visit.mjs. Never download analytics or post real events.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../public/visit-v3.js',import.meta.url),'utf8')
const snippet = file => readFileSync(new URL('../'+file,import.meta.url),'utf8').match(/<script>\s*(var _hmt[\s\S]+?)<\/script>/)[1].replace(/^ +/gm,'')
const head = snippet('index.html')
assert.equal(head,snippet('stories/one-step/film/index.html'))
const testKey = head.match(/hm\.js\?([a-f0-9]{32})"/)[1]
function setup(opts={}) {
  const src = (opts.noLoader ? '' : head) + '\n;'+source
  const scripts = [], events = {}, visits = [], direct = []
  const output = {style:{}}
  const page = {
    URLSearchParams,performance:{getEntriesByType:()=>[{name:"https://hm.baidu.com/hm.gif?test"}]},clearInterval(){},
    location:{origin:'https://imuxlucas.github.io',pathname:'/world/',hash:'',...opts.url},
    navigator:opts.navigator??{}, localStorage:{getItem:()=>opts.disabled?'1':null},
    document:{
      hidden:false, getElementById:()=>opts.panel, querySelector:()=>null,
      body:{appendChild(){}},getElementsByTagName:()=>[{parentNode:{insertBefore:script=>scripts.push(script)}}],createElement:tag=>tag==="output"?output:{},
      addEventListener:(key,fn)=>{events[key]=fn},
    },
    crypto:opts.noCrypto?undefined:globalThis.crypto, AbortController,
    fetch:async(url,{body,headers,credentials,keepalive})=>{
      assert.equal(credentials,'omit')
      if(url.endsWith('/rpc/park_visit')){
        assert.ok(headers.apikey.startsWith('sb_publishable_'))
        direct.push(JSON.parse(body))
        if(direct.at(-1).p_end)assert.equal(keepalive,true)
        if(opts.failDirect)throw Error('unreachable')
      }else{
        assert.ok(url.endsWith('/visit'))
        assert.equal(headers.apikey,undefined)
        visits.push(JSON.parse(body))
        if(opts.failOriginal)throw Error('unreachable')
      }
      return {status:204}
    },
    setInterval:(fn,delay)=>{events[delay===500?'probe':'tick']=fn},setTimeout:()=>0,clearTimeout(){},
    addEventListener:(key,fn)=>{events[key]=fn},
    MutationObserver:class{observe(){}}
  }
  page.window = page
  runInNewContext(src,page)
  const pages=()=>Array.from(page._hmt||[],item=>Array.from(item))
  return {scripts,events,page,visits,direct,pages,output}
}
const {page,scripts,events,visits,direct,pages}=setup()
assert.equal(scripts[0].src,'https://hm.baidu.com/hm.js?'+testKey)
assert.deepEqual(pages(),[['_setAutoPageview',false],['_trackPageview','/world/']])
events.tick()
page.document.hidden=true
events.visibilitychange()
page.document.hidden=false
events.visibilitychange()
assert.equal(visits.length,4)
assert.equal(pages().length,2)
page.location.hash='#park/o2/kr1/comparison'
events.hashchange()
events.hashchange()
assert.equal(scripts.length,1)
assert.equal(pages().length,3)
assert.deepEqual(pages().at(-1),['_trackPageview','/world/o2/kr1/comparison'])
events.storage({key:'lucas-world:skip-stats',newValue:'1'})
page.location.hash='#park'
events.hashchange()
assert.equal(pages().length,3)
assert.ok(visits.at(-1).end)
assert.deepEqual(direct,visits.map(({id,seq,area,hidden,end})=>({p_id:id,p_seq:seq,p_area:area,p_hidden:hidden,p_end:end})))
for (const failDirect of [false,true]){
  const panel={}
  setup({panel,failDirect,failOriginal:!failDirect})
  await new Promise(resolve=>setImmediate(resolve))
  assert.ok(panel.textContent.includes((failDirect?'原入口':'Supabase')+' 已写入 · HTTP 204'))
  assert.ok(panel.textContent.includes((failDirect?'Supabase':'原入口')+' 未收到回执'))
}
for(const options of [{disabled:true},{navigator:{doNotTrack:'1'}},{navigator:{globalPrivacyControl:true}},{url:{origin:'http://localhost'}}]){
  const r=setup(options)
  assert.equal(r.scripts.length+r.visits.length+r.direct.length,0)
}
for(const options of [{noLoader:true},{url:{pathname:'/world/check/'}},{url:{pathname:'/world/office/'}},{panel:{}},{url:{hash:'#studio'}}])assert.equal(setup(options).scripts.length,0)
assert.equal(setup({noCrypto:true}).scripts.length,1)
assert.deepEqual(setup({url:{pathname:'/world/stories/one-step/film/',hash:'#reel'}}).pages().at(-1),['_trackPageview','/world/stories/one-step/film/'])
const diagnostic=setup({url:{search:'?check=baidu'}})
diagnostic.scripts[0].onload()
diagnostic.events.probe()
assert.match(diagnostic.output.textContent,/已发出百度统计请求/)
console.log('Visit checks passed')
