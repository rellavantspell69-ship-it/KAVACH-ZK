import {it,expect} from 'vitest'
import {tmpdir} from 'node:os'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {openSwitch} from '../packages/sandbox/switch.ts'
import {relay} from '../packages/sandbox/relay.ts'
import {wtns} from 'snarkjs'

it('proves saved payments, restores registry state and prevents duplicate reports',async()=>{
 const file=join(mkdtempSync(join(tmpdir(),'kavach-merge-')),'ledger.sqlite')
 let s=await openSwitch(file,78)
 const stage=()=>{}
 try{
  const [first,second]=s.snapshot().payments
  const id=first.id
  s.execute({action:'select',id})
  const {inputs}=s.prepare(id)
  for(const change of [{holder:'0'},{root:'0'},{recipient:'0'},{amount:'1'},{path:['0','0']}]){
   await expect(wtns.calculate({...inputs,context:'1',...change},'build/payment_js/payment.wasm',{type:'mem'})).rejects.toThrow()
  }
  const test=await relay(s,id,'prove',stage)
  expect(test.report.publicSignals).toHaveLength(5)
  expect(s.reports()).toHaveLength(0)
  const receipt=await relay(s,id,'submit',stage)
  expect(receipt.gas).toBeGreaterThan(0)
  expect(receipt.duplicateRejected).toBe(true)
  expect(s.snapshot().selected).toBeNull()
  s.close();s=await openSwitch(file,78)
  expect(()=>s.execute({action:'select',id})).toThrow(/Already reported/)
  expect(s.view().payments.find(p=>p.id===id)?.receipt).toBe(receipt.id)
  s.execute({action:'select',id:second.id})
  await relay(s,second.id,'prove',stage)
  await relay(s,second.id,'submit',stage)
  expect(s.reports()).toHaveLength(2)
  expect(JSON.stringify(s.reports())).not.toContain(id)
 }finally{s.close()}
},150000)
