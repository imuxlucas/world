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
    URL,URLSearchParams,performance:{getEntriesByType:()=>[{name:"https://hm.baidu.com/hm.gif?test"}]},clearInterval(){},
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
        if(opts.wait)await opts.wait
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
await new Promise(resolve=>setImmediate(resolve))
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
const paths=['o1','o2','o3'].flatMap(o=>[1,2,3].map(n=>o+'/kr'+n))
paths.push('o2/kr1/comparison','o3/kr3/archive','o1/kr2')
let release
const wait=new Promise(resolve=>{release=resolve})
const run=setup({wait})
run.page.location.hash='#park/o1/kr2'
for(const path of paths){
  const event={newURL:'https://imuxlucas.github.io/world/#park/'+path}
  run.events.hashchange(event)
  run.events.hashchange(event)
}
await new Promise(resolve=>setImmediate(resolve))
const expected=['park',...paths]
assert.equal(run.direct.length,1)
assert.deepEqual(run.visits.map(v=>v.area),expected)
release()
await new Promise(resolve=>setImmediate(resolve))
assert.deepEqual(run.direct.map(v=>v.p_area),expected)
assert.deepEqual(run.direct.map(v=>v.p_seq),expected.map((_,i)=>i+1))
assert.deepEqual(run.pages().slice(2).map(v=>v[1]),paths.map(v=>'/world/'+v))
for(const path of paths)assert.equal(setup({url:{hash:'#park/'+path}}).direct[0].p_area,path)
assert.equal(setup({url:{hash:'#park/o3'}}).direct[0].p_area,'o3/kr1')
assert.equal(setup({url:{hash:'#park/o1/kr3/archive'}}).direct[0].p_area,'o1/kr3')
const leaving=setup()
for(const path of paths)leaving.events.hashchange({newURL:'https://imuxlucas.github.io/world/#park/'+path})
leaving.events.pagehide()
assert.deepEqual(leaving.visits.slice(0,-1).map(v=>v.area),expected)
assert.ok(leaving.direct.at(-1).p_end)
console.log('Visit checks passed: nine KRs, subpages, direct links, rapid changes, revisits, independent transports and pagehide')
