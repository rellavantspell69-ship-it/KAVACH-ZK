import {spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {ContractFactory,Contract,JsonRpcProvider} from 'ethers'
import {calldata,prove,simulatedBank,verify} from '../packages/sdk/index.ts'

async function run(){
  const web=process.argv.includes('--web')
  const stage=(value:string)=>{if(web)console.log(JSON.stringify({stage:value}))}
  stage('Starting local Anvil')
  const chain = spawn('node_modules/@foundry-rs/anvil-win32-amd64/bin/anvil.exe',
    ['--host','127.0.0.1','--port','0','--color','never'],{stdio:['ignore','pipe','inherit']})
  let rpc:JsonRpcProvider|undefined
  try {
    const port = await new Promise<string>((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Anvil startup timeout')),30000)
      chain.on('error',reject)
      chain.on('exit',()=>reject(Error('Anvil exited')))
      chain.stdout.on('data',data=>{
        const match=String(data).match(/Listening on 127\.0\.0\.1:(\d+)/)
        if(match){clearTimeout(timer); resolve(match[1])}
      })
    })
    rpc=new JsonRpcProvider('http://127.0.0.1:'+port)
    rpc.pollingInterval=100
    const sender=await rpc.getSigner(0)
    const other=await rpc.getSigner(1)
    stage('Creating synthetic bank')
    const bank=await simulatedBank()
    const artifact=JSON.parse(readFileSync('out/Reports.sol/Reports.json','utf8'))
    const deployment=await new ContractFactory(artifact.abi,artifact.bytecode.object,sender).deploy(bank.ax,bank.ay)
    await deployment.waitForDeployment()
    const registry=new Contract(await deployment.getAddress(),artifact.abi,sender)
    const context=await registry.contextFor(sender.address)
    stage('Signing transaction credential')
    const credential=bank.issue(129900n)
    stage('Generating witness and Groth16 proof')
    const start=performance.now()
    const report=await prove(credential,context)
    const proveMs=Math.round(performance.now()-start)
    stage('Verifying public signals')
    const verifyStart=performance.now()
    assert(await verify(report,bank,context))
    const verifyMs=Number((performance.now()-verifyStart).toFixed(2))
    const args=await calldata(report)
    const reject=(call:Promise<unknown>,name:string)=>assert.rejects(call,(e:any)=>
      e.data===registry.interface.getError(name)?.selector)
    const second=new Contract(await deployment.getAddress(),artifact.abi,other)
    await reject(second.report.staticCall(...args),'WrongContext')
    for(const [index,error] of [[2,'UnknownIssuer'],[4,'InvalidProof']] as const){
      const changed=structuredClone(args)
      changed[3][index]=BigInt(changed[3][index])+1n
      await reject(registry.report.staticCall(...changed),error)
    }
    stage('Submitting to the temporary registry')
    const receipt=await (await registry.report(...args)).wait()
    assert.equal(receipt.status,1)
    assert.equal(receipt.logs[0].args.subject,BigInt(credential.subject))
    assert(await registry.used(report.publicSignals[0]))
    await reject(registry.report.staticCall(...args),'Duplicate')
    stage('Checking duplicate rejection')
    const fresh=await prove(credential,await registry.contextFor(other.address))
    await reject(second.report.staticCall(...await calldata(fresh)),'Duplicate')
    if(web) console.log(JSON.stringify({result:{proveMs,verifyMs,gas:Number(receipt.gasUsed),
      bytes:Buffer.byteLength(JSON.stringify(report.proof)),report,tx:receipt.hash,duplicates:2}}))
    else console.log({proveMs,gas:String(receipt.gasUsed),accepted:1,rejected:5})
  } finally {
    rpc?.destroy()
    chain.kill()
  }
}
// SnarkJS leaves worker threads alive after a proof.
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
