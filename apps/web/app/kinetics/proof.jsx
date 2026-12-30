'use client'
import {observe,useSurface} from './core'
import {frame,pulse,line,circle,label,lime,ivory,steel,amber,ease} from './optics'

const steps={
 'proof.reset':0,'credential.selected':1,'witness.started':2,'witness.prepared':2,
 'circuit.executed':3,'proof.started':3,'proof.generated':4,'verification.started':5,
 'proof.verified':6,'report.submitted':7,'proof.rejected':-1,'report.rejected':-1,'report.duplicate':-1
}
function engine(wake,canvas){
 let target=0,position=0
 const dispose=observe(({type})=>{
  if(!(type in steps))return
  target=steps[type]
  if(target<6)canvas.dataset.seal='false'
  if(target<position)position=target
  if(target<0||target===0)position=0
  canvas.dataset.event=type
  wake()
 })
 return {dispose,draw({ctx:c,w,h,q,time,dt,still}){
  const goal=Math.max(0,target)
  position=still?goal:Math.min(goal,position+dt/385)
  const t=still?0:time*.001
  const x=w/2,y=h*.47,r=Math.min(61,w*.153),start=w*.135,end=w-start
  const aligned=ease(position-2),compact=ease(position-3),travel=ease(position-4)
  const verified=target>=6&&position>=6
  canvas.dataset.seal=String(verified)
  frame(c,w,h)
  const accent=target<0?amber:target===0?steel:lime
  const n=[9,15,21][q]
  for(let i=0;i<n;i++){
   const f=i/(n-1)-.5,dy=f*r*1.48
   const sx=start+Math.sin(i*18)*r*.32,sy=y+dy
   const u=ease(position-1-Math.abs(f)*.42)
   c.beginPath();c.moveTo(sx,sy);c.bezierCurveTo(x*.66,sy,x*.69,y+dy*.32,x,y)
   c.strokeStyle=accent+'30';c.lineWidth=.65;c.stroke()
   if(position<2.5){
    const v=1-u
    const a=v**3*sx+3*v*v*u*x*.66+3*v*u*u*x*.69+u**3*x,b=y+dy*(v**3+3*v*v*u+.96*v*u*u)
    c.save();c.translate(a,b);c.rotate(i*.7+t*.22)
    c.fillStyle=position>0?(i%3?lime:ivory):steel
    c.fillRect(-2,-2,4,4)
    c.restore()
   }
  }
  line(c,'#74777080',[[x,y],[end,y]])
  // Nested great circles with variable inclination, projected orthographically.
  for(let i=0;i<6+q*3;i++){
   const a=i*Math.PI/(6+q*3)
   c.beginPath()
   const radius=r*(1-.8*compact)*(1+.035*Math.sin(i+t))
   c.ellipse(x,y,radius,radius*(.18+.72*aligned+.07*Math.cos(i+t)),a+t*(1-aligned)*.43,0,Math.PI*2)
   c.strokeStyle=i%4===0?accent+'ae':accent+'50';c.lineWidth=.85;c.stroke()
  }
  for(let i=0;i<48;i++){
   const a=i*Math.PI/24+t*.14
   const point=d=>[x+Math.cos(a)*d,y+Math.sin(a)*d]
   line(c,i%6?steel+'90':ivory,[point(r+6),point(r+(i%6?8:12))])
  }
  // A moving optical trace stays on the input side until generation ends.
  if(target>0&&position>=2&&position<4){
   const a=t*1.4
   pulse(c,x+Math.cos(a)*r*(1-.8*compact),y+Math.sin(a)*r*(1-.8*compact),9)
  }
  const R=Math.min(28,r*.52)
  circle(c,end,y,R,verified?lime:steel)
  circle(c,end,y,R+5,verified?lime+'88':steel+'44')
  if(compact>0&&!verified){
   const px=x+(end-x)*travel
   pulse(c,px,y,25)
   line(c,ivory,[[px-7,y],[px,y-7],[px+7,y],[px,y+7],[px-7,y]],1.6)
  }
  if(verified){
   pulse(c,end,y,R*1.6,lime)
   c.fillStyle=lime;c.beginPath();c.arc(end,y,R*.84,0,Math.PI*2);c.fill()
   line(c,'#080808',[[end-R*.43,y],[end-R*.1,y+R*.32],[end+R*.46,y-R*.32]],2.5)
  }
  label(c,start,h-12,'INPUT',ivory)
  label(c,x,h-12,position>=4?'PROOF':'GROTH16',accent)
  label(c,end,h-12,verified?'VERIFIED':target<0?'STOPPED':'VERIFIER',verified||target<0?accent:ivory)
  return position<goal||(target>0&&target<6)
 }}
}
export function ProofFormation(){
 const ref=useSurface(engine)
 return <canvas aria-hidden="true" className="proofFormation" ref={ref} style={{display:'block',width:'100%',height:'clamp(164px,19vw,220px)',margin:'18px 0',border:'1px solid #30312d'}}/>
}
