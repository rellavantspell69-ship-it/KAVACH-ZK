'use client'
import {useEffect,useRef} from 'react'

const clamp=x=>Math.min(1,Math.max(0,x))
const mix=(a,b,t)=>a+(b-a)*t
function easeRange(start,end,value){
 const t=clamp((value-start)/(end-start))
 return t*t*(3-2*t)
}
const cubic=(a,b,c,d,t)=>mix(mix(mix(a,b,t),mix(b,c,t),t),mix(mix(b,c,t),mix(c,d,t),t),t)
function rng(){
 let state=271828
 return ()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
}
function glow(ctx,x,y,r,color,power){
 const g=ctx.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'rgba('+color+','+power+')')
 g.addColorStop(.38,'rgba('+color+','+power*.38+')')
 g.addColorStop(1,'rgba('+color+',0)')
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
}

// Shared Bézier anchors give every filament the same waist and tangent.
function bake(points,width,height,hero){
 const random=rng(),dpr=Math.min(devicePixelRatio,1.55)
 const canvas=document.createElement('canvas')
 canvas.width=width*dpr;canvas.height=height*dpr
 const ctx=canvas.getContext('2d')
 ctx.scale(dpr,dpr);ctx.globalCompositeOperation='lighter'
 const sparks=[]
 const lime='186,245,59',ice='82,195,255',gold='231,255,121'
 for(let i=0;i<points.length-1;i++){
  const [x,y,spread]=points[i],[X,Y,end]=points[i+1]
  const dy=Y-y
  const bundle=hero?1:.80
  const amount=width<700?72:125
  for(let j=0;j<amount;j++){
   const f=(j/amount-.5)*2
   const z=f+.06*(random()-.5)
   const a=x+f*spread,b=X+f*end
   const offset=width*(.032*z+.018*(random()-.5))
   const k=.32+.24*random()
   const bend=hero&&width<=900?width*.16:0
   const c=a+offset+(i===0?bend:-bend),e=b-offset+(i===0?bend:-bend)
   const color=(f>.16&&f<.37)||random()<.06?ice:random()<.46?gold:lime
   const intensity=(1-.68*Math.abs(z))*(.22+random()*.78)*bundle
   
   const path=new Path2D()
   path.moveTo(a,y);path.bezierCurveTo(c,y+dy*k,e,Y-dy*k,b,Y)
   if(j%4===0){
    ctx.lineWidth=width*.027;ctx.strokeStyle='rgba('+color+','+.016*intensity+')';ctx.stroke(path)
    ctx.lineWidth=width*.006;ctx.strokeStyle='rgba('+color+','+.055*intensity+')';ctx.stroke(path)
   }
   ctx.lineWidth=.26+random()**5*1.35
   ctx.strokeStyle='rgba('+color+','+intensity*(j%5===0?.8:.42)+')';ctx.stroke(path)
   for(let q=0;q<24;q++){
    const t=random(),xx=cubic(a,c,e,b,t),yy=cubic(y,y+dy*k,Y-dy*k,Y,t)
    const size=.25+random()**4*1.7
    const jitter=random()**4*width*.08
    ctx.fillStyle='rgba('+color+','+(.15+.72*random())*intensity+')'
    ctx.beginPath();ctx.arc(xx+(random()-.5)*jitter,yy+(random()-.5)*jitter,size,0,Math.PI*2);ctx.fill()
    if(q===0)sparks.push([a,c,e,b,y,y+dy*k,Y-dy*k,Y,random(),color])
   }
  }
  for(let j=0;j<9;j++){
   const t=j/9
   glow(ctx,cubic(x,x,X,X,t),cubic(y,y+dy*.4,Y-dy*.4,Y,t),Math.min(width*.32,420),lime,.055*bundle)
  }
 }
 if(hero){
  const [x,y]=points[1]
  glow(ctx,x,y,width*.29,lime,.22)
  glow(ctx,x,y,width*.105,gold,.51)
  glow(ctx,x,y,width*.032,'255,255,175',.81)
 }
 for(let i=0;i<width*.42;i++){
  const x=random()*width,y=random()*height,r=.4+random()**6*7
  ctx.fillStyle='rgba(208,245,155,'+random()*.13+')';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
 }
 // Soften the boundary where adjacent cached sections meet.
 const edge=ctx.createLinearGradient(0,0,0,height)
 edge.addColorStop(0,'rgba(0,0,0,.6)');edge.addColorStop(.07,'black')
 edge.addColorStop(.93,'black');edge.addColorStop(1,'rgba(0,0,0,.6)')
 ctx.globalCompositeOperation='destination-in';ctx.fillStyle=edge;ctx.fillRect(0,0,width,height)
 return {canvas,sparks}
}

export function ContinuousLightPath(){
 const ref=useRef()
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas.getContext('2d'),main=canvas.parentElement
  const byId=id=>document.getElementById(id)
  const pin=byId('architecture'),seal=byId('seal'),hero=main.querySelector('.hero'),glass=byId('glass')
  const blocks=['dashboard','privacy','lab','performance'].map(byId)
  const media=matchMedia('(prefers-reduced-motion: reduce)')
  let w,h,scale,tiles=[],frame,last=-100,dirty=true,resizeFrame
  const assembly=byId('plateAnchor')
  const plates=[...assembly.querySelectorAll('.plate')]
  let target=0,phase,previous,previousPhase,warmup,angle=0
  function movePlates(time,still){
   // Follow native scrolling at display refresh rate, independently of the canvas.
   const dt=Math.min(50,time-(previous??time))
   previous=time
   if(still||phase===undefined||Math.abs(target-phase)<.0001)phase=target
   else phase=mix(phase,target,1-Math.exp(-dt/88))
   const travel=Math.min(phase,1-phase)
   const speed=easeRange(.12,.35,travel)
   if(!still && speed>0 && assembly.dataset.paused!=='true'){
    angle=(angle+dt*.012*speed)%360
    assembly.style.setProperty('--spin',angle+'deg')
   }
   if(phase===previousPhase)return
   previousPhase=phase
   assembly.style.setProperty('--phase',phase)
   assembly.style.setProperty('--open',easeRange(0,.34,travel))
   assembly.style.setProperty('--fold',easeRange(.035,.235,travel))
   plates.forEach((plate,index)=>{
    const lag=index*.012
    plate.style.setProperty('--spread',easeRange(.068+lag,.35+lag,travel))
   })
  }
  function measure(){
   w=main.clientWidth;h=innerHeight;scale=Math.min(1.5,devicePixelRatio)
   canvas.width=w*scale;canvas.height=h*scale
   const mobile=w<=900
   const waist=mobile?glass.offsetTop+hero.offsetTop-18:hero.offsetHeight*.5+hero.offsetTop
   const start=hero.offsetTop+hero.offsetHeight
   const middle=pin.offsetTop+pin.offsetHeight/2
   const end=seal.getBoundingClientRect().top+scrollY+55
   const stops=[[w*(mobile?1.09:.76),-160,w*.16],[w*(mobile?.73:.448),waist,w*.006],[w*(mobile?.2:.79),start,w*.13],
    [w*(mobile?.5:.72),middle,w*.015],[w*.09,blocks[0].offsetTop+150,w*.115],
    [w*.94,blocks[1].offsetTop+180,w*.08],[w*.085,blocks[2].offsetTop+130,w*.05],
    [w*.94,blocks[3].offsetTop+200,w*.12],[w*.5,end,1]]
   tiles=[]
   for(let i=0;i<stops.length-1;){
    const count=i===0?2:1
    const top=stops[i][1],bottom=stops[i+count][1]
    tiles.push({top,bottom,pts:stops.slice(i,i+count+1).map(([x,y,r])=>[x,y-top,r]),hero:i===0})
    i+=count
   }
   schedule()
  }
  function render(time){
   frame=0
   const still=media.matches,y=scrollY
   if(!still&&!document.hidden)frame=requestAnimationFrame(render)
   if(dirty){
    const span=pin.offsetHeight-h
    target=(still || span<=0 || h<540) ? 0.5 : clamp(-pin.getBoundingClientRect().top/span)
   }
   movePlates(time,still)
   if(!dirty&&time-last<33)return
   last=time
   if(dirty){
    seal.style.setProperty('--seal',still?1:clamp((h*.9-seal.getBoundingClientRect().top)/(h*.38)))
    hero.style.setProperty('--exit',still?0:clamp(y/hero.offsetHeight))
    for(const block of blocks){
     const r=block.getBoundingClientRect()
     block.style.setProperty('--focus',still?1:clamp((h-r.top)/(.51*h)))
    }
    dirty=false
   }
   ctx.setTransform(scale,0,0,scale,0,0)
   ctx.clearRect(0,0,w,h)
   if(!warmup&&window.requestIdleCallback){
    const next=tiles.find(t=>!t.art&&t.top>y+h&&t.top<y+2*h)
    if(next)warmup=requestIdleCallback(()=>{
     warmup=0
     if(tiles.includes(next)&&!next.art)next.art=bake(next.pts,w,next.bottom-next.top,next.hero)
    })
   }
   for(const tile of tiles){
    const top=tile.top-y,bottom=tile.bottom-y
    if(top>h||bottom<0){if(top>h*2||bottom<-h)tile.art=null;continue}
    if(!tile.art)tile.art=bake(tile.pts,w,tile.bottom-tile.top,tile.hero)
    ctx.globalAlpha=tile.hero?1:.88
    ctx.drawImage(tile.art.canvas,0,top,w,bottom-top+1)
    ctx.globalAlpha=1
    if(still)continue
    ctx.globalCompositeOperation='lighter'
    for(const [a,b,c,d,e,f,g,k,seed,col] of tile.art.sparks){
     const t=(seed+time*.000062*(1+seed)+y*.00021)%1
     const x=cubic(a,b,c,d,t),v=top+cubic(e,f,g,k,t)
     if(v<0||v>h)continue
     const bright=.3+.7*seed
     glow(ctx,x,v,3+seed*6,col,bright*.45)
     ctx.fillStyle='rgba('+col+','+bright+')';ctx.fillRect(x-1,v-1,1+seed,1+seed)
    }
    ctx.globalCompositeOperation='source-over'
   }
  }
  function schedule(){dirty=true;if(!frame)frame=requestAnimationFrame(render)}
  function resize(){cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(measure)}
  const ro=new ResizeObserver(resize)
  ro.observe(main);ro.observe(glass)
  canvas.addEventListener('contextrestored',resize)
  addEventListener('pageshow',resize)
  measure()
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',resize)
  media.addEventListener('change',schedule);document.addEventListener('visibilitychange',schedule)
  return ()=>{canvas.removeEventListener('contextrestored',resize);removeEventListener('pageshow',resize);if(warmup)cancelIdleCallback(warmup);ro.disconnect();cancelAnimationFrame(frame);cancelAnimationFrame(resizeFrame);removeEventListener('scroll',schedule);removeEventListener('resize',resize);media.removeEventListener('change',schedule);document.removeEventListener('visibilitychange',schedule)}
 },[])
 return <canvas ref={ref} className="current" aria-hidden="true"/>
}
