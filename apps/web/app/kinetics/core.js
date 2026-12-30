'use client'
import {useEffect,useRef} from 'react'
import {quality} from '../../../../packages/kinetics/events'
export {observe,emit,announce} from '../../../../packages/kinetics/events'

// Each renderer owns only local drawing state. Static frames wake on demand.
export function useSurface(create){
 const ref=useRef(null)
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas.getContext('2d')
  if(!ctx)return
  const media=matchMedia('(prefers-reduced-motion: reduce)')
  let visible=false,frame=0,last=0,drawn=0,avg=16,time=0,dirty=true,disposed=false
  function wake(){
   dirty=true
   if(visible&&!document.hidden&&!frame&&!disposed)frame=requestAnimationFrame(tick)
  }
  const renderer=create(wake,canvas)
  function tick(now){
   frame=0
   if(!visible||document.hidden||disposed)return
   if(last&&now-last<250)avg+=.045*(now-last-avg)
   last=now
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   const still=media.matches,q=quality(w,navigator.hardwareConcurrency||4,avg)
   if(!dirty&&now-drawn<[64,40,32][q]){frame=requestAnimationFrame(tick);return}
   const dt=drawn?Math.min(80,now-drawn):0
   if(!still)time+=dt
   drawn=now
   const ratio=Math.min(devicePixelRatio,1.5)
   const width=Math.round(w*ratio),height=Math.round(h*ratio)
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
   ctx.setTransform(ratio,0,0,ratio,0,0)
   dirty=false
   const loop=renderer.draw({ctx,w,h,q,still,time,dt})
   if(loop&&!still)frame=requestAnimationFrame(tick)
   else last=drawn=0
  }
  function sync(){
   cancelAnimationFrame(frame);frame=last=drawn=0
   wake()
  }
  const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()})
  const ro=new ResizeObserver(wake)
  io.observe(canvas);ro.observe(canvas)
  media.addEventListener('change',sync)
  document.addEventListener('visibilitychange',sync)
  canvas.addEventListener('contextrestored',sync)
  return ()=>{
   disposed=true;cancelAnimationFrame(frame);io.disconnect();ro.disconnect()
   media.removeEventListener('change',sync)
   document.removeEventListener('visibilitychange',sync)
   canvas.removeEventListener('contextrestored',sync)
   renderer.dispose?.()
  }
 },[create])
 return ref
}
