import {openSwitch} from '../packages/sandbox/switch.ts'
import {InputError} from '../packages/sandbox/types.ts'
import {relay} from '../packages/sandbox/relay.ts'
const send=(v:object)=>console.log(JSON.stringify(v))
let progress='Opening the sandbox'
async function main(){
 const action=process.argv[2]
 if(action!=='prove'&&action!=='submit')throw Error('Unknown operation')
 const seed=Number(process.env.KAVACH_SEED??42)
 const store=await openSwitch('data/sandbox-'+seed+'.sqlite',seed)
 try{
  const result=await relay(store,process.argv[3],action,stage=>{progress=stage;send({stage})})
  send({result})
 }finally{store.close()}
}
main().then(()=>process.exit(0),e=>{
 send({error:e instanceof InputError?e.message:'Local operation failed after '+progress+'. Check the setup and contract build.'})
 process.exit(1)
})
