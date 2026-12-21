import {setupCanvasZoom} from './canvas-zoom.js'
import {setupCreativeTabs} from './review-tabs.js'

const $=s=>document.querySelector(s)

function setupCover(stage){
  const pages=[...stage.querySelectorAll('.cover-page')]
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let index=0,visible=false,paused=false,timer
  function pushUp(previous,current){
    const travel=previous.id==='cover-game'?62:current.id==='cover-game'?50:54
    const ease='cubic-bezier(.4,0,.3,1)'
    const stop='cubic-bezier(.36,0,.46,1)'
    const resting='translateY(0%) scale(1)'
    const outgoing=previous.querySelector('.cover-object')
    const incoming=current.querySelector('.cover-object')
    outgoing.animate([
      {transform:resting,opacity:1},
      {opacity:1,offset:.52},
      {transform:`translateY(-${travel}%) scale(.62)`,opacity:0}
    ],{duration:1040,easing:ease})
    // Start the shell and the subject on the same clock. The shell travels
    // less and both layers settle together, without a swap to a flat image.
    const duration=1300
    incoming.animate([
      {transform:`translateY(${travel}%) scale(.62)`,opacity:0,easing:'cubic-bezier(.44,0,.3,1)'},
      {offset:.12,opacity:0},
      {offset:.38,opacity:1},
      {offset:.73,transform:'translateY(-3.4%) scale(1.023)',opacity:1,easing:stop},
      {transform:resting,opacity:1}
    ],{duration})
    previous.querySelector('.cover-ui').animate([
      {opacity:1,transform:resting},{opacity:0,transform:'translateY(-10%) scale(.97)'}
    ],{duration:400,easing:ease})
    const delay=570
    current.querySelector('.cover-ui').animate([
      {opacity:0,transform:'translateY(12%) scale(.97)',easing:'cubic-bezier(.3,0,.22,1)'},
      {offset:.56,opacity:1,transform:'translateY(-.85%) scale(1)',easing:stop},
      {opacity:1,transform:resting}
    ],{delay,duration:duration-delay,fill:'backwards'})
    // Let the departing card clear the boarding title.
    current.querySelector('.cover-title')?.animate([{opacity:0},{opacity:1}],{
      delay,duration:290,easing:ease,fill:'backwards'
    })
  }
  function advance(){
    const next=(index+1)%pages.length
    const previous=pages[index]
    const current=pages[next]
    if([...current.querySelectorAll('img')].some(img=>!img.complete||!img.naturalWidth))return
    previous.classList.remove('current')
    previous.setAttribute('aria-hidden','true')
    current.classList.add('current')
    current.removeAttribute('aria-hidden')
    stage.setAttribute('aria-describedby',current.id)
    if(!reduced.matches)pushUp(previous,current)
    index=next
  }
  function schedule(){
    clearInterval(timer)
    stage.setAttribute('aria-label',reduced.matches?'查看下一页':paused?'继续封面轮播':'暂停封面轮播')
    if(visible&&!document.hidden&&!paused&&!reduced.matches)timer=setInterval(advance,4000)
  }
  stage.addEventListener('click',()=>{
    if(reduced.matches)return advance()
    paused=!paused
    schedule()
  })
  new IntersectionObserver(([entry])=>{
    visible=entry.intersectionRatio>=.5
    schedule()
  },{threshold:.5}).observe(stage)
  document.addEventListener('visibilitychange',schedule)
  reduced.addEventListener('change',schedule)
}
setupCover($('.cover-home'))

document.querySelectorAll('article figure').forEach(figure=>{
  setupCanvasZoom(figure)
  setupCanvasCursor(figure)
})

// Keep the arrow native. Only its name follows the pointer and fades on idle.
function setupCanvasCursor(figure){
  const frame=figure.querySelector('.canvas-viewport')
  if(!frame)return
  const content=frame.querySelector('.canvas-content')
  const name=document.createElement('span')
  name.className='cursor-name'
  name.setAttribute('aria-hidden','true')
  frame.append(name)
  let timer
  function hide(){
    clearTimeout(timer)
    name.classList.remove('moving')
  }
  content.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||event.buttons||frame.classList.contains('magnified')||
       event.target.closest('[contenteditable]'))return hide()
    const x=event.clientX+(event.clientX+86>innerWidth?-72:21)
    const y=event.clientY+(event.clientY+50>innerHeight?-32:19)
    name.style.transform=`translate3d(${x}px,${y}px,0)`
    name.classList.add('moving')
    clearTimeout(timer)
    timer=setTimeout(hide,2000)
  })
  content.addEventListener('pointerleave',hide)
  content.addEventListener('pointerdown',hide)
  content.addEventListener('pointercancel',hide)
  content.addEventListener('wheel',hide,{passive:true})
}

const dialog=$('dialog')
const chapters=Array.from(document.querySelectorAll('[data-nav]'))
const links=chapters.map(()=>[])
for(const nav of [$('#outline'),$('#list')]){
  let project
  chapters.forEach((node,i)=>{
    const section=node.closest('section')
    const first=section!==project
    project=section
    const link=document.createElement('a')
    link.href='#'+node.id
    if(nav.id==='list'){
      if(first){
        const label=document.createElement('p')
        label.textContent=section.querySelector('.kicker').textContent
        nav.append(label)
      }
      const number=document.createElement('small')
      number.textContent=String(i+1).padStart(2,'0')
      link.append(number)
      link.addEventListener('click',()=>dialog.close())
    }
    if(first&&nav.id==='outline'){
      link.className='project-link'
      link.textContent=section.querySelector('.kicker').textContent
    }else link.append(node.dataset.nav)
    nav.append(link)
    links[i].push(link)
  })
}

// The pile waits for a click. Only the following paragraph cues the choice.
const proposals=$('.proposals')
const decision=$('#shot-7')
const trigger=proposals.querySelector('.proposal-trigger')
let lifted=null
function liftPrint(print){
  if(print===lifted)return
  lifted?.classList.remove('lifted')
  lifted=print
  lifted?.classList.add('lifted')
}
// Only real mouse movement should lift a print, not the shuffle under a stationary pointer.
trigger.addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse'||event.buttons||proposals.dataset.step!=='drafts')return
  liftPrint(event.target.closest('img'))
})
trigger.addEventListener('pointerleave',()=>liftPrint(null))
trigger.addEventListener('pointercancel',()=>liftPrint(null))
function setStories(open){
  liftPrint(null)
  proposals.classList.remove('chosen')
  proposals.dataset.step=open?'stories':'drafts'
  trigger.setAttribute('aria-expanded',String(open))
  trigger.setAttribute('aria-label',open?'回到草图':'展开三个故事')
}
setStories(false)
trigger.hidden=false
trigger.onclick=()=>setStories(proposals.dataset.step==='drafts')

// A second tap reverses the same timeline from the currently visible frame.
function tapScene(stage,returnLabel,duration,draw){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const startLabel=stage.getAttribute('aria-label')
  let time=0,forward=false,frame=0,last=0
  function ease(start,end){
    const t=Math.max(0,Math.min(1,(time-start)/(end-start)))
    return t*t*(3-2*t)
  }
  function tick(now){
    const target=forward?duration:0
    const elapsed=Math.max(0,now-last)
    time=reduced.matches?target:Math.max(0,Math.min(duration,time+elapsed*(forward?1:-1.5)))
    last=now
    draw(ease)
    frame=time===target?0:requestAnimationFrame(tick)
  }
  stage.onclick=()=>{
    forward=!forward
    stage.setAttribute('aria-label',forward?returnLabel:startLabel)
    if(!frame){
      last=performance.now()
      frame=requestAnimationFrame(tick)
    }
  }
}

function setupJourney(stage,boardingPass){
  const pass=stage.querySelector('.journey-pass')
  const stub=stage.querySelector('.journey-stub')
  const poster=stage.querySelector('.journey-poster')
  const card=poster.querySelector('.poster-card')
  const question=stage.querySelector('.journey-question')
  pass.append(boardingPass.cloneNode(true))
  stub.append(boardingPass.cloneNode(true))
  new ResizeObserver(([entry])=>{
    stage.style.setProperty('--journey-scale',entry.contentRect.width/390)
  }).observe(stage)

  // One reversible clock. The poster rises out of the moving edge of the stub.
  const duration=1900
  const smooth='cubic-bezier(.42,0,.18,1)'
  const settle='cubic-bezier(.2,.75,.25,1)'
  const track=(el,frames)=>{
    const animation=el.animate(frames.map(([offset,transform,opacity,easing=smooth])=>({
      offset,transform,opacity,easing
    })),{duration,fill:'both'})
    animation.pause()
    animation.currentTime=0
    return animation
  }
  const tracks=[
    track(pass,[
      [0,'translateY(0) rotate(0deg)',1,smooth],
      [.27,'translateY(-70px) rotate(-4deg)',0],
      [1,'translateY(-70px) rotate(-4deg)',0]
    ]),
    track(stub,[
      [0,'translateY(0) rotate(0deg) scale(1)',1,settle],
      [.09,'translateY(9px) rotate(1deg) scale(1)',1],
      [.39,'translateY(-225px) rotate(-3deg) scale(.96)',1,settle],
      [.54,'translateY(-229px) rotate(-2deg) scale(.96)',1],
      [.88,'translateY(-41px) rotate(0deg) scale(.847)',1],
      [1,'translateY(-41px) rotate(0deg) scale(.847)',0]
    ]),
    track(question,[
      [.25,'translateY(12px)',0,settle],
      [.38,'translateY(0)',1],
      [.51,'translateY(0)',1],
      [.59,'translateY(6px)',0]
    ]),
    track(poster,[
      [0,'translateY(-196px)',0],
      [.50,'translateY(-196px)',0],
      [.54,'translateY(-196px)',1],
      [.88,'translateY(23px)',1],
      [1,'translateY(23px)',1]
    ]),
    track(card,[
      [0,'translateY(390px)',1],
      [.54,'translateY(390px)',1],
      [.88,'translateY(0)',1],
      [1,'translateY(0)',1]
    ])
  ]
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  // Stop with the question fully visible, before the window starts rising.
  const stops=[
    [0,stage.getAttribute('aria-label')],
    [.5*duration,'留下一张票根？点击查看舷窗庆生海报'],
    [duration,'从舷窗庆生海报返回登机牌首页']
  ]
  let step=0,time=0,frame=0
  stage.onclick=()=>{
    cancelAnimationFrame(frame)
    step=(step+1)%stops.length
    const [target,label]=stops[step]
    stage.setAttribute('aria-label',label)
    const from=time,start=performance.now()
    stage.classList.add('in-motion')
    function tick(now){
      const elapsed=Math.max(0,now-start)
      time=reduced.matches?target:target<from
        ?Math.max(target,from-elapsed*1.25)
        :Math.min(target,from+elapsed)
      for(const track of tracks)track.currentTime=time
      if(time===target)stage.classList.remove('in-motion')
      else frame=requestAnimationFrame(tick)
    }
    tick(start)
  }
}
setupJourney($('.journey-stage'),$('.home-evolution .return-pass'))

// Start on the prototype each time this comparison comes into view.
const cakeCycle=$('.cake-cycle')
new IntersectionObserver(([entry])=>{
  cakeCycle.classList.toggle('playing',entry.isIntersecting)
}).observe(cakeCycle)

function setupSummit(button){
  const video=button.querySelector('video')
  let paused=false
  function play(){
    video.play().catch(()=>{}) // The poster remains available until a gesture permits playback.
  }
  button.onclick=()=>{
    paused=!video.paused
    if(paused)video.pause()
    else play()
  }
  video.onplay=()=>button.setAttribute('aria-label','暂停从抵达塔顶到查看排名的完整过程')
  video.onpause=()=>button.setAttribute('aria-label','播放从抵达塔顶到查看排名的完整过程')
  new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)video.pause()
    else if(!paused)play()
  }).observe(button)
}
setupSummit($('.summit-replay'))

function setupComparison(stage){
  const slider=stage.querySelector('input')
  const viewport=stage.closest('.canvas-viewport')
  let pointerPercent=0
  function updateOwner(){
    viewport.classList.toggle('business-side',pointerPercent<slider.valueAsNumber)
  }
  function updateSplit(){
    stage.style.setProperty('--split',slider.value+'%')
    updateOwner()
    const before=Math.round(slider.valueAsNumber)
    slider.setAttribute('aria-valuetext',`产品 Demo ${before}%，最终方案 ${100-before}%`)
  }
  slider.addEventListener('input',updateSplit)
  updateSplit()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  // Preview the divider on mouse movement only, without drawing a second cursor.
  let manual=false,visited=false,frame=0
  function stopPreview(){
    if(!frame)return
    cancelAnimationFrame(frame)
    frame=0
    if(!manual){slider.value=50;updateSplit()}
  }
  function takeOver(){
    manual=true
    stopPreview()
  }
  slider.addEventListener('pointerdown',takeOver)
  slider.addEventListener('input',takeOver)
  stage.addEventListener('pointerleave',()=>{visited=false;stopPreview()})
  stage.addEventListener('wheel',stopPreview,{passive:true})
  stage.addEventListener('pointermove',event=>{
    const rect=stage.getBoundingClientRect()
    pointerPercent=(event.clientX-rect.left)/rect.width*100
    updateOwner()
    if(visited||manual||event.pointerType!=='mouse'||event.buttons||reduced.matches)return
    visited=true
    if(slider.valueAsNumber!==50||stage.closest('.resized'))return
    const start=performance.now()
    function tick(now){
      const t=Math.min(1,Math.max(0,(now-start-200)/1550))
      slider.value=50-20*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t)
      updateSplit()
      frame=t<1?requestAnimationFrame(tick):0
    }
    frame=requestAnimationFrame(tick)
  })
}
setupComparison($('.compare-stage'))

// Screenshot centres use 1440 × 810 coordinates. Measure the live tabs in that
// same space so mixed aspect ratios and canvas zoom don't shift the endpoints.
setupCreativeTabs($('.review-tabs'))
function reviewCovers(stage,view){
  if(view===1){
    const frame=stage.getBoundingClientRect()
    const unit=1440/frame.width
    return [...stage.parentElement.querySelectorAll('.creative-strip img')].map(image=>{
      const rect=image.getBoundingClientRect()
      return {left:(rect.left-frame.left)*unit,top:(rect.top-frame.top)*unit,
        width:rect.width*unit,height:rect.height*unit,image}
    })
  }
  const centers=view===0?[[133,437],[817,437],[133,680],[817,680]]:
    [[518,389],[711,554],[588,571],[498,468],[995,581],[589,422]]
  const width=view===0?108:40.5,height=width*16/9
  return centers.map(([x,y])=>({left:x-width/2,top:y-height/2,width,height}))
}
function moveCovers(stage,images,from,to,finish){
  const layer=document.createElement('span')
  layer.className='review-motion'
  layer.setAttribute('aria-hidden','true')
  const source=reviewCovers(stage,from),targets=reviewCovers(stage,to)
  const outgoing=images[from].cloneNode()
  outgoing.loading='eager'
  stage.append(outgoing,layer)
  outgoing.animate([{opacity:1},{opacity:0}],{duration:130,fill:'forwards'})
  source.forEach(({left,top,width,height,image},i)=>{
    const target=targets[i]
    if(!target)return
    const tile=document.createElement('span')
    const thumb=image||target.image
    const cover=(thumb||images[from]).cloneNode()
    cover.loading='eager'
    tile.style.cssText=`left:${left/14.4}%;top:${top/8.1}%;width:${width/14.4}%;height:${height/8.1}%`
    cover.style.cssText=thumb?'height:100%;object-fit:cover':
      `width:${144000/width}%;left:${-100*left/width}%;top:${-100*top/height}%`
    tile.append(cover)
    layer.append(tile)
    const dx=(target.left-left)/14.4,dy=(target.top-top)/14.4
    tile.animate([{transform:'none',width:width/14.4+'%',height:height/8.1+'%'},
      {transform:`translate(${dx}cqw,${dy}cqw)`,width:target.width/14.4+'%',height:target.height/8.1+'%'}],
      {duration:490,delay:55+i*15,easing:'cubic-bezier(.45,0,.2,1)',fill:'both'})
  })
  const fade=layer.animate([{opacity:0},{opacity:1,offset:.18},{opacity:1,offset:.72},{opacity:0}],680)
  fade.onfinish=()=>{outgoing.remove();layer.remove();finish()}
}

function setupReview(stage,views){
  const images=stage.querySelectorAll('img')
  const clips=stage.querySelectorAll('video')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let index=0,turn=0,active=null
  function showStill(){
    images.forEach((image,i)=>image.classList.toggle('current',i===index))
  }
  stage.onclick=()=>{
    const id=++turn
    const from=index,clip=clips[from]
    const motion=stage.querySelector('.review-motion')
    if(motion){
      motion.previousElementSibling.remove()
      motion.remove()
    }
    // The two zoom clips have equal lengths and mirrored frames.
    const reversing=views.length===2 && active
    const offset=reversing ? active.duration-active.currentTime : 0
    active?.pause()
    index=(index+1)%views.length
    const [view,label]=views[index]
    stage.setAttribute('aria-label',label)
    const finish=()=>{
      if(turn!==id)return
      clips.forEach(video=>video.hidden=true)
      active=null
      showStill()
      stage.dataset.view=view
    }
    if(reduced.matches)return finish()
    if(!clip){
      moveCovers(stage,images,from,index,finish)
      showStill()
      return
    }
    if(!Number.isFinite(offset)||offset>=clip.duration)return finish()
    active=clip
    clip.currentTime=offset
    clip.onended=clip.onerror=finish
    clip.play().then(()=>{
      if(turn!==id||active!==clip)return
      clips.forEach(video=>video.hidden=video!==clip)
      showStill()
    }).catch(finish)
  }
}
setupReview($('.review .review-stage'),[
  ['cards','卡片平铺，点击切换到顶部 Tab'],
  ['tabs','顶部 Tab，点击切换到双指标象限图'],
  ['chart','双指标象限图，点击回到卡片平铺']
])
setupReview($('.zoom-stage'),[
  ['overview','象限图全局，点击放大行业均值附近的两个圆点'],
  ['detail','清洁剂和短剧素材已展开，点击返回象限图全局']
])

function setupTracking(stage){
  const dot=stage.querySelector('.tracking-dot')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const sprayLabel=stage.getAttribute('aria-label')
  let flight
  stage.onclick=()=>{
    flight?.cancel()
    const kit=stage.dataset.view==='spray'
    const view=kit?'kit':'spray'
    stage.dataset.view=view
    stage.setAttribute('aria-label',kit?'已选中清洁套装，点击切回清洁喷瓶的投放指标':sprayLabel)
    const land=()=>{
      stage.dataset.detail=view
    }
    if(reduced.matches)return land()
    // Thumbnail centres and the preview centre in the 1440 × 810 capture.
    const [x,y,lift]=kit?[589,422,88]:[485,705,124]
    const arc=Array.from({length:25},(_,i)=>{
      const t=i/24
      return {
        left:(x+(1126-x)*t)/1440*100+'%',
        top:(y+(421-y)*t-4*lift*t*(1-t))/810*100+'%',
        opacity:Math.min(1,12*t,12*(1-t))
      }
    })
    flight=dot.animate(arc,{duration:kit?520:620,easing:'cubic-bezier(.32,0,.35,1)'})
    flight.onfinish=land
  }
}
setupTracking($('.tracking-stage'))

// Mirror the opening line, including unsaved edits.
const question=$('#intro .question')
const echo=$('#reflection .question')
function echoQuestion(){echo.innerText=question.innerText.trim()}
echoQuestion()
new MutationObserver(echoQuestion).observe(question,{childList:true,characterData:true,subtree:true})

function setupClosing(stage){
  const chart=stage.querySelector('.last-selection')
  const birthday=stage.querySelector('.birthday')
  const spark=stage.querySelector('.spark')
  for(const img of stage.querySelectorAll('img')){
    const fallback=()=>{stage.hidden=true}
    img.addEventListener('error',fallback,{once:true})
    if(img.complete&&!img.naturalWidth)fallback()
  }
  tapScene(stage,'点击八周年蜡烛，回到投放象限图',1750,ease=>{
    const release=ease(60,650),travel=ease(330,1000),reveal=ease(820,1450)
    chart.style.opacity=1-release
    chart.style.transform='scale('+(1+.24*release)+')'
    // Move from the orange point (426,607) to the flame (720,317).
    spark.style.opacity=ease(0,90)*(1-ease(1050,1400))
    spark.style.transform='translate(-50%,-50%) translate('+(20.417*travel)+'cqw,'+(-20.139*travel)+'cqw) scale('+(1+2.4*release)+')'
    spark.style.backgroundColor='rgb(255 '+(149+47*travel)+' '+(76*travel)+')'
    spark.style.boxShadow='0 0 .6cqw .14cqw rgb(255 188 76 / '+(.68*release)+')'
    birthday.style.opacity=reveal
    birthday.style.transform='scale('+(1+.22*(1-reveal))+')'
    echo.style.setProperty('--highlight',ease(1220,1750))
  })
}
setupClosing($('.closing-stage'))

// Only the closest flight guide plays, even on tall screens.
function imageGuide(node,sequence){
  const image=node.querySelector('picture img')
  const start=image.src
  return {node,play:active=>{image.src=active?sequence:start}}
}
const guides=[
  imageGuide($('#flight-guide'),new URL('./media/loops/flight.webp',import.meta.url).href),
  imageGuide($('#launch-guide'),new URL('./media/loops/launch.webp',import.meta.url).href)
]
let guideBounds=[],activeGuide=-1
function updateGuides(){
  const middle=scrollY+innerHeight/2
  const offsets=guideBounds.map(({center})=>Math.abs(center-middle))
  const nearest=offsets.indexOf(Math.min(...offsets))
  // Start when 68% is visible. Keep playing through small scroll reversals.
  const ready=offsets[nearest]<=innerHeight/2-.18*guideBounds[nearest].height
  const next=ready?nearest:-1
  if(next===activeGuide)return
  if(!ready && activeGuide>=0 && offsets[activeGuide]<(innerHeight+guideBounds[activeGuide].height)/2)return
  guides[activeGuide]?.play(false)
  guides[next]?.play(true)
  activeGuide=next
}

let positions=[],decisionAt=0,chapter=-1,pending=false
function measure(){
  guideBounds=guides.map(({node})=>{
    const {top,height}=node.getBoundingClientRect()
    return {center:top+scrollY+height/2,height}
  })
  decisionAt=decision.getBoundingClientRect().top+scrollY-innerHeight*.6
  positions=chapters.map(node=>node.getBoundingClientRect().top+scrollY-parseFloat(getComputedStyle(node).scrollMarginTop))
  update()
}
function update(){
  pending=false
  updateGuides()
  const bottom=scrollY+innerHeight>=document.documentElement.scrollHeight-2
  const next=bottom?chapters.length-1:Math.max(0,positions.findLastIndex(top=>top<=scrollY+4))
  if(next!==chapter){
    links[chapter]?.forEach(link=>link.removeAttribute('aria-current'))
    links[next].forEach(link=>link.setAttribute('aria-current','location'))
    chapter=next
  }
  document.body.classList.toggle('reading',scrollY>=positions[0]-1)
}
window.addEventListener('scroll',()=>{
  if(proposals.dataset.step==='stories')proposals.classList.toggle('chosen',scrollY>=decisionAt)
  if(!pending){pending=true;requestAnimationFrame(update)}
},{passive:true})
window.addEventListener('resize',measure)
new ResizeObserver(measure).observe($('article'))
measure()

$('#index').onclick=()=>{
  dialog.showModal()
  $('#list [aria-current]')?.scrollIntoView({block:'nearest'})
}
$('#dismiss').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
