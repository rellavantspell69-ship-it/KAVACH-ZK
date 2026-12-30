'use client'
import {observe,useSurface} from './core'
import {frame,pulse,line,circle,label,lime,ivory,steel,amber,ease} from './optics'

function router(wake,canvas){
 const ids=canvas.dataset.banks.split(',')
 let from,to,phase=0,end=0,failed=false
 const dispose=observe(event=>{
  if(!('from' in event))return
  from=ids.indexOf(event.from);to=ids.indexOf(event.to)
  if(event.type==='transaction.created')phase=0
  failed=event.type==='transaction.failed'
  end=failed?1:event.type==='credential.issued'?3:event.type==='transaction.completed'?2:1
  canvas.dataset.event=event.type
  wake()
 })
 return {dispose,draw({ctx:c,w,h,dt,still}){
  phase=still?end:Math.min(end,phase+dt/560)
  frame(c,w,h)
  const mid=w/2,sy=37,by=h-42
  const bank=i=>mid+(i-1)*w*.355
  const stopped=failed&&phase>=1
  const color=stopped?amber:lime
  const route=(i,t)=>[bank(i)+(mid-bank(i))*ease(t),by+(sy-by)*t]
  for(let i=0;i<ids.length;i++){
   const path=Array.from({length:51},(_,j)=>route(i,j/50))
   line(c,steel+'70',path,1)
   if(i===from)line(c,color+'bc',path.slice(0,1+Math.floor(Math.min(1,phase)*50)),1.3)
   if(i===to&&phase>1)line(c,lime,path.slice(Math.max(0,Math.floor((2-phase)*50))),1.3)
  }
  const node=(x,y,active,switchNode=false)=>{
   const ink=active?color:steel
   if(active)pulse(c,x,y,30,ink)
   const n=switchNode?4:6
   const polygon=r=>Array.from({length:n+1},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n)])
   c.beginPath();for(const [a,b] of polygon(17))c.lineTo(a,b)
   c.fillStyle='#10120d';c.fill()
   line(c,ink,polygon(17),1.4)
   line(c,ink,polygon(11))
   circle(c,x,y,3,ink,2)
  }
  for(let i=0;i<ids.length;i++){
   const active=i===from||(phase>=2&&i===to)
   node(bank(i),by,active)
   label(c,bank(i),h-10,ids[i],active?color:ivory)
  }
  node(mid,sy,phase>=1,true)
  label(c,mid-63,sy+4,'SWITCH',ivory)
  label(c,mid+69,sy+4,!end?'IDLE':stopped?'STOPPED':phase<1?'ROUTING':phase===1?'WAITING':phase<2?'RELAY':phase<3?'SETTLED':'SIGNED',!end?steel:color)
  if(phase>0&&phase<2&&phase!==1){
   const [x,y]=phase<1?route(from,phase):route(to,2-phase)
   pulse(c,x,y,19);circle(c,x,y,2,ivory,3)
  }
  if(phase>2){
   const x=bank(to)+(to===2?-1:1)*33,y=by-9
   const v=ease(phase-2)
   c.save();c.translate(x,y);c.scale(v,v)
   line(c,lime,[[-7,-9],[3,-9],[7,-5],[7,9],[-7,9],[-7,-9]])
   for(let i=0;i<3;i++)line(c,ivory,[[-4,i*4-4],[i===2?0:4,i*4-4]])
   c.restore()
  }
  canvas.dataset.route=phase===3?'signed':stopped?'stopped':end?'active':'idle'
  return phase<end
 }}
}
export function PhotonicRouting({banks}){
 const ref=useSurface(router)
 return <canvas className="photonicRouting" ref={ref} data-banks={Object.keys(banks).join(',')} aria-hidden="true"
  style={{width:'100%',height:'168px',display:'block',border:'1px solid #30312d',borderRadius:14}}/>
}
