import {it,expect,beforeAll} from 'vitest'
import {prove,verify,simulatedBank,type Credential,type Report} from '../packages/sdk/index.ts'

let credential:Credential, report:Report
beforeAll(async()=>{
  const bank = await simulatedBank()
  credential = bank.issue(10990n)
  report = await prove(credential,42n)
},90000)

it('accepts a valid bank proof and publishes only the six expected fields',async()=>{
  expect(await verify(report,credential,42n)).toBe(true)
  expect(report.publicSignals).toHaveLength(6)
  expect(report.publicSignals.slice(2)).toEqual([credential.ax,credential.ay,credential.subject,'42'])
  for(const secret of [credential.ref,credential.amount,credential.rx,credential.ry,credential.s])
    expect(report.publicSignals).not.toContain(secret)
},30000)

it.each(['amount','ref','subject','s'] as const)('rejects a changed %s in the witness', async key=>{
  await expect(prove({...credential,[key]:String(BigInt(credential[key])+1n)},42n)).rejects.toThrow()
},30000)

it('rejects untrusted issuers and altered public values',async()=>{
  expect(await verify(report,{...credential,ax:'0'},42n)).toBe(false)
  for(const i of [0,1,4,5]){
    const v = [...report.publicSignals]
    v[i] = String(BigInt(v[i])+1n)
    expect(await verify({...report,publicSignals:v},credential,BigInt(v[5]))).toBe(false)
  }
},30000)

it('keeps the duplicate key stable across fresh proofs and contexts',async()=>{
  const next = await prove(credential,43n)
  expect(next.publicSignals[0]).toBe(report.publicSignals[0])
  expect(next.publicSignals[1]).not.toBe(report.publicSignals[1])
},90000)
