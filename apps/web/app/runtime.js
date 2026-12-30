export const hosted=process.env.NEXT_PUBLIC_KAVACH_BROWSER==='1'
const source='https://github.com/rellavantspell69-ship-it/KAVACH-ZK'
export function sourceURL(file='README.md'){
 return hosted?source+'/blob/main/'+file:'/api/source?file='+file
}
const storageKey='kavach-synthetic-v2'
let queue=Promise.resolve()
function run(op,cmd,progress){
 const task=queue.then(()=>new Promise((resolve,reject)=>{
  const raw=sessionStorage.getItem(storageKey)
  const saved=raw&&JSON.parse(raw)
  const state=saved&&saved.expires>Date.now()?saved.state:null
  if(!state&&raw)sessionStorage.removeItem(storageKey)
  if(op==='lab'&&!state?.pending){
   return resolve({draft:state?.payments.find(p=>p.id===state.selected)||null,pending:null,receipts:state?.receipts||[]})
  }
  if(!state&&cmd)return reject(Error('Session expired. Refresh the sandbox to start again.'))
  const worker=new Worker('/zk/sandbox.js')
  const finish=(error,value)=>{
   clearTimeout(timer)
   worker.terminate()
   if(error)reject(new Error(error))
   else resolve(value)
  }
  const timer=setTimeout(()=>finish('The operation timed out. Refresh the sandbox and retry.'),120000)
  worker.onerror=()=>finish('The browser worker could not start. Reload and retry.')
  worker.onmessage=({data})=>{
   if(data.stage){progress?.(data.stage);return}
   if(data.error)return finish(data.error)
   try{
    if((state?raw:null)!==sessionStorage.getItem(storageKey))return finish('Session changed. Refresh the sandbox.')
    sessionStorage.setItem(storageKey,JSON.stringify({expires:Date.now()+1800000,state:data.state}))
    finish(null,data.value)
   }catch{finish('Tab storage unavailable. Enable session storage and retry.')}
  }
  worker.postMessage({op,cmd,state})
 }))
 queue=task.catch(()=>{})
 return task
}
export async function sandbox(command){
 if(hosted)return run('sandbox',command)
 const res=await fetch('/api/sandbox',{method:command?'POST':'GET',cache:'no-store',headers:{'X-Kavach':'synthetic','Content-Type':'application/json'},body:command?JSON.stringify(command):undefined})
 const value=await res.json()
 if(!res.ok)throw Error(value.error||'Request failed.')
 return value
}
export async function readLab(){
 if(hosted)return run('lab')
 const res=await fetch('/api/sandbox?view=lab',{headers:{'X-Kavach':'synthetic'},cache:'no-store'})
 const data=await res.json()
 if(!res.ok)throw Error(data.error)
 return data
}
export async function perform(action,id,progress){
 if(hosted)return run(action,{id},progress)
 const response=await fetch('/api/run',{method:'POST',headers:{'X-Kavach':'synthetic','Content-Type':'application/json'},body:JSON.stringify({action,id})})
 if(!response.ok)throw Error(await response.text())
 const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
 let buffer='',result
 for(;;){
  const {value,done}=await reader.read()
  buffer+=value||''
  const lines=buffer.split('\n')
  buffer=lines.pop()
  if(done&&buffer)lines.push(buffer)
  for(const line of lines.filter(Boolean)){
   const event=JSON.parse(line)
   if(event.error)throw Error(event.error)
   if(event.stage)progress(event.stage)
   if(event.result)result=event.result
  }
  if(done)return result
 }
}
export function resetSession(){
 sessionStorage.removeItem(storageKey)
 location.reload()
}
