import {spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {Contract,ContractFactory,JsonRpcProvider} from 'ethers'
import {groth16,wtns} from 'snarkjs'
import {calldata,type Report} from '../sdk/index.ts'
import type {openSwitch} from './switch.ts'
import {InputError} from './types.ts'

type Store=Awaited<ReturnType<typeof openSwitch>>
type Progress=(stage:string)=>void
const vk=()=>JSON.parse(readFileSync('build/payment.json','utf8'))
export async function makeProof(inputs:object,stage:Progress){
 const start=performance.now()
 const witness={type:'mem'}
 await wtns.calculate(inputs,'build/payment_js/payment.wasm',witness)
 const witnessMs=Math.round(performance.now()-start)
 stage('Circuit executed')
 stage('Generating proof')
 const proofStart=performance.now()
 const report:Report=await groth16.prove('build/payment.zkey',witness)
 const proveMs=Math.round(performance.now()-proofStart)
 stage('Proof generated')
 return {report,witnessMs,proveMs,bytes:Buffer.byteLength(JSON.stringify(report.proof))}
}

export async function relay(store:Store,id:string,action:'prove'|'submit',stage:Progress){
 const {inputs,subject,nullifier}=store.prepare(id)
 stage('Credential selected')
 if(action==='prove')stage('Preparing witness')
 const prior=store.chain()
 const child=spawn('node_modules/@foundry-rs/anvil-win32-amd64/bin/anvil.exe',
  ['--host','127.0.0.1','--port','0','--color','never'],{windowsHide:true,stdio:['ignore','pipe','ignore']})
 let rpc:JsonRpcProvider|undefined
 try{
  const port=await new Promise<string>((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Anvil startup timeout')),20000)
   child.once('error',reject)
   child.once('exit',()=>reject(Error('Anvil exited')))
   child.stdout.on('data',chunk=>{
    const match=String(chunk).match(/Listening on 127\.0\.0\.1:(\d+)/)
    if(match){clearTimeout(timer);resolve(match[1])}
   })
  })
  rpc=new JsonRpcProvider('http://127.0.0.1:'+port)
  rpc.pollingInterval=100
  const artifact=JSON.parse(readFileSync('out/PaymentRegistry.sol/PaymentRegistry.json','utf8'))
  if(prior&&!await rpc.send('anvil_loadState',[prior.state]))throw Error('Restore failed')
  const account=await rpc.getSigner(0)
  let address=prior?.address
  if(!address){
   const deployed=await new ContractFactory(artifact.abi,artifact.bytecode.object,account).deploy(inputs.root)
   await deployed.waitForDeployment()
   address=await deployed.getAddress()
  }
  const registry=new Contract(address,artifact.abi,account)
  if(String(await registry.root())!==inputs.root)throw new InputError('Registry root mismatch.')
  if(await registry.used(nullifier))throw new InputError('Already reported. This payment has a registry receipt.')
  const context=String(await registry.context())
  let data
  if(action==='prove'){
   stage('Witness prepared')
   data=await makeProof({...inputs,context},stage)
  }else data=store.staged(nullifier)
  if(!data)throw new InputError('Generate a proof for this payment first.')
  const {proof,publicSignals:v}=data.report
  if(v.length!==5||v[0]!==nullifier||v[1]!==subject||v[3]!==inputs.root||v[4]!==context)
   throw new InputError('Proof and selected payment do not match.')
  stage('Verifying proof')
  const key=vk()
  const start=performance.now()
  if(!await groth16.verify(key,v,proof))throw new InputError('Proof rejected.')
  const verifyMs=Number((performance.now()-start).toFixed(2))
  const args=await calldata(data.report)
  if(!await registry.verifyProof(...args))throw new InputError('Local verifier rejected the proof.')
  stage('Proof verified')
  if(action==='prove'){
   const result={...data,verifyMs,address}
   store.stage(nullifier,result)
   return result
  }
  stage('Relaying to Anvil')
  const receipt=await (await registry.submit(...args)).wait()
  if(receipt.status!==1||String(receipt.logs[0]?.args.nullifier)!==nullifier||!await registry.used(nullifier))
   throw Error('Missing registry event')
  // Confirm the same calldata cannot consume the same tag twice without mining another transaction.
  let duplicateRejected=false
  try{await registry.submit.staticCall(...args)}
  catch(e){duplicateRejected=(e as {data?:string}).data===registry.interface.getError('Duplicate')!.selector}
  if(!duplicateRejected)throw Error('Duplicate check failed')
  const result={...data,address,tx:receipt.hash,gas:Number(receipt.gasUsed),at:Date.now(),
    duplicateRejected,id:'R-'+receipt.hash.slice(2,18),status:'Cryptographically verified',review:'Awaiting review'}
  const state=await rpc.send('anvil_dumpState',[])
  if(typeof state!=='string'||state.length<10)throw Error('Snapshot failed')
  store.commitReport(id,nullifier,prior?.version??0,address,state,result)
  stage('Report submitted')
  return result
 }finally{rpc?.destroy();child.kill()}
}
