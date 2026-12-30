import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {openSwitch} from '../../../../../packages/sandbox/switch.ts'
import {InputError} from '../../../../../packages/sandbox/types.ts'
export const runtime='nodejs'
export const dynamic='force-dynamic'
let service
async function handle(request){
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
 const host=request.headers.get('host')
 const write=request.method==='POST'
 if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)||request.headers.get('x-kavach')!=='synthetic'||
    (write&&request.headers.get('origin')!=='http://'+host))return reply({error:'Local sandbox only.'},403)
 try{
  const seed=Number(process.env.KAVACH_SEED??42)
  if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw new InputError('Invalid sandbox seed.')
  const dir=resolve(process.cwd(),'../../data')
  mkdirSync(dir,{recursive:true})
  service??=openSwitch(resolve(dir,'sandbox-'+seed+'.sqlite'),seed).catch(e=>{service=undefined;throw e})
  const sandbox=await service
  if(!write)return reply(new URL(request.url).searchParams.get('view')==='lab'?sandbox.lab():sandbox.view())
  if(!request.headers.get('content-type')?.startsWith('application/json')||Number(request.headers.get('content-length'))>2048)
   return reply({error:'Expected a small JSON command.'},400)
  const command=await request.json()
  const result=sandbox.execute(command)
  return reply({result,state:sandbox.view()})
 }catch(e){
  if(e instanceof InputError)return reply({error:e.message},400)
  if(e instanceof SyntaxError)return reply({error:'Invalid JSON.'},400)
  return reply({error:'Sandbox unavailable. Check the local database and retry.'},500)
 }
}
export {handle as GET,handle as POST}
