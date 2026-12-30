import {spawn} from 'node:child_process'
import {resolve} from 'node:path'
export const runtime='nodejs'
let running=false
export async function POST(request){
 const host=request.headers.get('host')
 if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)||request.headers.get('origin')!=='http://'+host||request.headers.get('x-kavach')!=='synthetic')
  return new Response('Local requests only',{status:403})
 let args=['scripts/demo.ts','--web']
 const body=await request.text()
 if(body.length){
  let input
  try{input=JSON.parse(body)}catch{return new Response('Invalid JSON.',{status:400})}
  if(!input||!['prove','submit'].includes(input.action)||typeof input.id!=='string'||!/^TX-[0-9a-f]{32}$/.test(input.id))
   return new Response('Invalid report request.',{status:400})
  args=['scripts/report.ts',input.action,input.id]
 }
 if(running)return new Response('A local proof is already running. Try again when it finishes.',{status:409})
 running=true
 const stream=new ReadableStream({
  start(controller){
   const child=spawn(process.execPath,['--import','tsx',...args],{cwd:resolve(process.cwd(),'../..'),windowsHide:true,stdio:['ignore','pipe','pipe']})
   let errors='',closed=false
   const send=data=>{try{controller.enqueue(data)}catch{}}
   const end=message=>{
    if(closed)return
    closed=true;running=false
    if(message)send(Buffer.from(JSON.stringify({error:message})+'\n'))
    try{controller.close()}catch{}
   }
   child.stdout.on('data',send)
   child.stderr.on('data',data=>{if(args[0]==='scripts/demo.ts')errors=(errors+data).slice(-3000)})
   child.on('error',e=>end(e.message))
   child.on('close',code=>end(code===0?'':errors.split('\n').find(l=>l.includes('Error'))?.slice(0,220)||'Demo exited with status '+code))
  }
 })
 return new Response(stream,{headers:{'Content-Type':'application/x-ndjson','Cache-Control':'no-store'}})
}
