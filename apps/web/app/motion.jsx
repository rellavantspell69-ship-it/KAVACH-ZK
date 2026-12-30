'use client'
import {VectorField} from './kinetics/field'
import {ContinuousLightPath} from './current'
import {memo,useEffect,useRef} from 'react'
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const tau=2*Math.PI
const clamp=x=>Math.min(1,Math.max(0,x))
const glyph=[[3,3],[14,3],[14,15],[25,3],[37,3],[22,20],[37,37],[24,37],[14,25],[14,37],[3,37]]
export function Logo({id}){
 return <svg className="mark" id={id} viewBox="0 0 40 40" aria-hidden="true"><polygon fill="currentColor" points={glyph.join(' ')}/><path d="M9 3V37" stroke="#080808" strokeWidth="2"/></svg>
}
export function ProtocolPreloader(){
 const ref=useRef()
 useEffect(()=>{
  const el=ref.current
  if(reduced()||scrollY>0||location.hash){el.hidden=true;return}
  const svg=el.querySelector('svg'), shape=el.querySelector('polygon'),label=el.querySelector('small'),ring=el.querySelector('circle')
  let progress=0,frame,closed=false
  const advance=n=>{if(closed)return;progress+=n;label.textContent=progress;ring.style.strokeDashoffset=100-progress}
  advance(20)
  const target=document.getElementById('origin')
  function fold(start){
   const box=target.getBoundingClientRect()
   function tick(t){
    const p=clamp((t-start)/810), k=clamp(p*2.4), move=clamp((p-.24)/.76)**2
    el.style.background='rgba(0,0,0,'+(1-Math.sqrt(move))+')'
    label.style.opacity=1-k*2;ring.style.opacity=1-k
    shape.style.opacity=k;shape.style.fillOpacity=k*k
    shape.setAttribute('points',glyph.map(([x,y],i)=>{
     const a=tau*i/glyph.length-2.4
     return [(20+18*Math.cos(a))*(1-k)+x*k,(20+18*Math.sin(a))*(1-k)+y*k]
    }).join(' '))
    svg.style.transform='translate('+((box.x+box.width/2-innerWidth/2)*move)+'px,'+((box.y+box.height/2-innerHeight/2)*move)+'px) scale('+(1-.4*k-(.6-box.width/108)*move)+')'
    if(p<1)frame=requestAnimationFrame(tick)
    else el.hidden=true
   }
   frame=requestAnimationFrame(tick)
  }
  Promise.all([document.fonts.load('48px Anton').then(()=>advance(35)),document.fonts.load('16px "Inter Variable"').then(()=>advance(25)),document.fonts.load('11px "IBM Plex Mono"').then(()=>advance(20))]).then(()=>{if(!closed)fold(performance.now())}).catch(()=>el.hidden=true)
  const timer=setTimeout(()=>{el.hidden=true},1800)
  return ()=>{closed=true;clearTimeout(timer);cancelAnimationFrame(frame)}
 },[])
 return <div ref={ref} className="loader" aria-hidden="true"><svg viewBox="0 0 40 40" stroke="currentColor" strokeWidth=".55" fill="none"><circle cx="20" cy="20" r="18" pathLength="100" strokeDasharray="100" strokeDashoffset="100" transform="rotate(-90 20 20)"/><polygon fill="currentColor"/></svg><small>0</small></div>
}

// No dependency on registry, proof or network state.
export const CinematicScene=memo(function CinematicScene(){
 useEffect(()=>{
  document.documentElement.dataset.cinema='mounted'
  try{sessionStorage.removeItem('kavach:startup-retry')}catch{}
  return ()=>{delete document.documentElement.dataset.cinema}
 },[])
 return <><ProtocolPreloader/><ContinuousLightPath/><VectorField/></>
})

export function useSpring(){
 const ref=useRef()
 useEffect(()=>{
  const el=ref.current
  let x=0,y=0,a=0,b=0,v=0,u=0,raf
  function tick(){
   v=(v+(x-a)*.085)*.77;u=(u+(y-b)*.085)*.77;a+=v;b+=u
   el.firstChild.style.transform='rotateY('+a+'deg) rotateX('+b+'deg)'
   if(Math.abs(x-a)+Math.abs(y-b)+Math.abs(v)+Math.abs(u)>.005)raf=requestAnimationFrame(tick)
   else raf=null
  }
  function move(e){
   if(reduced()||e.pointerType==='touch')return
   const r=el.getBoundingClientRect()
   x=e.type==='pointerleave'?0:((e.clientX-r.x)/r.width-.5)*10
   y=e.type==='pointerleave'?0:((e.clientY-r.y)/r.height-.5)*-5
   if(!raf)raf=requestAnimationFrame(tick)
  }
  el.addEventListener('pointermove',move);el.addEventListener('pointerleave',move)
  return ()=>{cancelAnimationFrame(raf);el.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',move)}
 },[])
 return ref
}
