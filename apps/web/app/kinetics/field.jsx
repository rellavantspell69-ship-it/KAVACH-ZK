'use client'
import {useSurface} from './core'

// Seeded lattice gradients with quintic Perlin interpolation.
function gradient(x,y,u,v){
 const n=(Math.imul(x,92837111)^Math.imul(y,689287499))>>>0
 const k=(n^(n>>>13))&7
 return (k&1?-1:1)*(k<4?u:v)+(k&2?-1:1)*.52*(k<4?v:u)
}
const fade=t=>t*t*t*(t*(t*6-15)+10)
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,s=fade(a),t=fade(b)
 return (1-t)*((1-s)*gradient(i,j,a,b)+s*gradient(i+1,j,a-1,b))+
 t*((1-s)*gradient(i,j+1,a,b-1)+s*gradient(i+1,j+1,a-1,b-1))
}
function field(){
 let px=-500,py=-500,scroll=scrollY,seed=143
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const points=[]
 function move(e){px=e.clientX;py=e.clientY}
 function leave(){px=py=-500}
 window.addEventListener('pointermove',move,{passive:true})
 document.addEventListener('pointerleave',leave)
 return {
  dispose(){window.removeEventListener('pointermove',move);document.removeEventListener('pointerleave',leave)},
  draw({ctx,w,h,q,still,time,dt}){
   const count=Math.min([54,112,205][q],Math.ceil(w*h/5200))
   const dy=Math.max(-18,Math.min(18,scrollY-scroll))
   scroll=scrollY
   ctx.clearRect(0,0,w,h)
   const z=still?0:time*.000018,offset=still?0:scroll*.00034
   const angle=(x,y)=>-.62+2.65*noise(x/385+z,y/385+offset-z)
   ctx.lineWidth=.68
   for(let i=0;i<count;i++){
    const p=points[i]??={x:random()*w,y:random()*h,k:random()}
    if(!still){
     const a=angle(p.x,p.y),v=dt*(.011+.019*p.k)
     p.x+=Math.cos(a)*v;p.y+=Math.sin(a)*v-dy*(.12+p.k*.26)
     if(p.x>w+90||p.x< -90||p.y>h+90||p.y< -90){p.x=random()*w;p.y=random()*h}
    }
    let x=p.x,y=p.y
    const n=9+q*5
    ctx.beginPath()
    let headX,headY
    for(let j=0;j<=n;j++){
     const dx=x-px,dy=y-py
     const force=still?0:Math.max(0,1-(dx*dx+dy*dy)/32400)**2
     const aX=x-force*dy*.78,aY=y+force*dx*.78
     if(j===0){headX=aX;headY=aY}
     ctx.lineTo(aX,aY)
     const a=angle(x,y)
     x-=10*Math.cos(a);y-=10*Math.sin(a)
    }
    ctx.strokeStyle='rgba(183,220,110,'+(.055+p.k*.102)+')'
    ctx.stroke()
    ctx.fillStyle='rgba(197,255,50,'+(.12+p.k*.24)+')'
    ctx.fillRect(headX,headY,1.25,1.25)
   }
   return true
  }
 }
}
export function VectorField(){
 const ref=useSurface(field)
 return <canvas ref={ref} aria-hidden="true" className="vectorField" style={{position:'fixed',inset:0,width:'100%',height:'100%',pointerEvents:'none',zIndex:-4}}/>
}
