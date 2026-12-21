// Pan offsets are fractions of the frame, so the same detail stays in view on resize.
const levels=[.5,.75,1,1.25,1.5,2,2.5,3,4]
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))

export function setupCanvasZoom(figure){
  const media=[...figure.children].filter(el=>!el.matches('figcaption,h2,.compare-labels'))
  if(!media.length)return
  const frame=document.createElement('div')
  const content=document.createElement('div')
  const tools=document.createElement('div')
  frame.className='canvas-viewport'
  content.className='canvas-content'
  tools.className='canvas-tools'
  tools.setAttribute('role','group')
  tools.setAttribute('aria-label','画面缩放')
  tools.innerHTML=`
    <button type="button" aria-label="缩小画面" title="缩小（−）">−</button>
    <button type="button" aria-label="还原画面" title="还原至 100%（0）" aria-live="polite">100%</button>
    <button type="button" aria-label="放大画面" title="放大（+）">+</button>`
  const [minus,reset,plus]=tools.children
  media[0].before(frame)
  frame.append(content,tools)
  content.append(...media)

  let scale=1,x=0,y=0
  function move(next,anchorX=.5,anchorY=.5,dx=0,dy=0){
    next=clamp(next,levels[0],levels.at(-1))
    const offset=(old,anchor,delta)=>next<=1?(1-next)/2:
      clamp(anchor-(anchor-old)*next/scale+delta,1-next,0)
    x=offset(x,anchorX,dx)
    y=offset(y,anchorY,dy)
    scale=next
    const transform=`translate(${100*x}%,${100*y}%) scale(${scale})`
    content.style.setProperty('--canvas-transform',scale===1?'none':transform)
    frame.classList.toggle('magnified',scale>1)
    frame.classList.toggle('resized',scale!==1)
    const label=Math.round(scale*100)+'%'
    if(reset.textContent!==label)reset.textContent=label
    minus.disabled=scale===levels[0]
    plus.disabled=scale===levels.at(-1)
  }
  minus.onclick=()=>move(levels.findLast(v=>v<scale)??scale)
  plus.onclick=()=>move(levels.find(v=>v>scale)??scale)
  reset.onclick=()=>move(1)
  frame.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey||event.target.isContentEditable)return
    const {key}=event
    if(key==='+'||key==='=')plus.click()
    else if(key==='-')minus.click()
    else if(key==='0'||key==='Escape')reset.click()
    else if(scale>1&&!event.target.matches('input')&&key.startsWith('Arrow')){
      move(scale,.5,.5,(key==='ArrowLeft')*.1-(key==='ArrowRight')*.1,
        (key==='ArrowUp')*.1-(key==='ArrowDown')*.1)
    }else return
    event.preventDefault()
  })

  // Trackpad pinch arrives as Ctrl + wheel. Plain scroll always moves the article.
  frame.addEventListener('wheel',event=>{
    if(!(event.ctrlKey||event.metaKey)||document.body.classList.contains('copy-editing'))return
    event.preventDefault()
    const rect=frame.getBoundingClientRect()
    const delta=event.deltaY*(event.deltaMode===1?16:1)
    move(scale*Math.exp(-delta*.008),(event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height)
  },{passive:false})

  const pointers=new Map()
  let dragged=false
  function gesture(){
    const [a,b=a]=pointers.values()
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)}
  }
  frame.addEventListener('pointerdown',event=>{
    if(event.button!==0||tools.contains(event.target)||document.body.classList.contains('copy-editing'))return
    if(!pointers.size)dragged=false
    // Keep the comparison handle native, including its keyboard interaction.
    if(event.target.matches('input')||pointers.size>=2)return
    if(scale<=1&&event.pointerType==='mouse')return
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY})
    event.target.setPointerCapture(event.pointerId)
    if(pointers.size===2)dragged=true
  })
  frame.addEventListener('pointermove',event=>{
    if(!pointers.has(event.pointerId))return
    const prev=gesture()
    if(!dragged&&Math.hypot(event.clientX-prev.x,event.clientY-prev.y)<5)return
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY})
    if(pointers.size===1&&scale<=1)return
    dragged=true
    frame.classList.add('panning')
    const now=gesture()
    const rect=frame.getBoundingClientRect()
    const ratio=prev.distance?now.distance/prev.distance:1
    move(scale*ratio,(prev.x-rect.left)/rect.width,(prev.y-rect.top)/rect.height,
      (now.x-prev.x)/rect.width,(now.y-prev.y)/rect.height)
  })
  function release(event){
    pointers.delete(event.pointerId)
    if(!pointers.size)frame.classList.remove('panning')
  }
  frame.addEventListener('lostpointercapture',release)
  frame.addEventListener('pointerup',release)
  frame.addEventListener('pointercancel',release)
  frame.addEventListener('dragstart',event=>event.preventDefault())
  frame.addEventListener('click',event=>{
    if(dragged&&event.detail&&!tools.contains(event.target)){
      event.preventDefault()
      event.stopPropagation()
    }
  },true)
}
