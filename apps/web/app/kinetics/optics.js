export const lime='#C5FF32',ivory='#F0F0E8',steel='#747770',amber='#E6B450'
export const clamp=x=>Math.max(0,Math.min(1,x))
export function ease(x){
 x=clamp(x)
 return x*x*(3-2*x)
}
export function line(c,color,points,width=1){
 c.beginPath()
 for(const [x,y] of points)c.lineTo(x,y)
 c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
export function circle(c,x,y,r,color,width=1){
 c.beginPath();c.arc(x,y,r,0,2*Math.PI)
 c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
export function pulse(c,x,y,r,color=lime){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,color);g.addColorStop(.13,color+'a0');g.addColorStop(1,color+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
export function frame(c,w,h){
 c.clearRect(0,0,w,h)
 c.fillStyle='#080908';c.fillRect(0,0,w,h)
 c.fillStyle='#74777035'
 for(let x=w/2%20;x<w;x+=20)for(let y=h/2%20;y<h;y+=20)c.fillRect(x,y,1,1)
 for(let x=10;x<w-10;x+=10){
  const d=x%50===0?7:3
  line(c,'#74777065',[[x,0],[x,d]])
 }
}
export function label(c,x,y,text,color=steel){
 c.font='10px "IBM Plex Mono",monospace'
 c.textAlign='center';c.fillStyle=color;c.fillText(text,x,y)
}
