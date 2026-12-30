import {analyze} from './analyze.mjs'
let busy=false
export async function POST(request){
  const host=request.headers.get('host')
  if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)||request.headers.get('origin')!=='http://'+host||
    request.headers.get('content-type')!=='application/json')return new Response(null,{status:403})
  if(busy)return new Response(null,{status:429})
  busy=true
  try{
    const size=Number(request.headers.get('content-length'))
    if(!size||size>180)return new Response(null,{status:413})
    const data=await request.json()
    return Response.json(await analyze(data),{headers:{'Cache-Control':'no-store'}})
  }catch{return new Response(null,{status:400})}
  finally{busy=false}
}
