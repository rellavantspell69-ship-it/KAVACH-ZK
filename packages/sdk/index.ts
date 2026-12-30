import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { signingEngine, signer } from './sign.ts'
import { groth16 } from 'snarkjs'

export type Credential = Record<'ax'|'ay'|'subject'|'ref'|'amount'|'rx'|'ry'|'s',string>
export type Report = {proof: Record<string,unknown>, publicSignals: string[]}
export const token = () => BigInt('0x'+randomBytes(31).toString('hex'))
const field = 21888242871839275222246405745257275088548364400416034343698204186575808495617n

export async function simulatedBank() {
  const bank=signer(await signingEngine(),randomBytes(32))
  const {ax,ay}=bank
  return {
    ax, ay,
    issue(amount: bigint, subject = token()): Credential {
      if (amount <= 0n || amount >= 2n**64n || subject <= 0n || subject >= field)
        throw new RangeError('Invalid synthetic transaction')
      const ref = token()
      return bank.sign(ref,amount,subject)
    }
  }
}

export async function prove(credential:Credential, context:bigint):Promise<Report> {
  const inputs = {...credential,context:String(context)}
  for (const value of Object.values(inputs))
    if (!/^(0|[1-9][0-9]*)$/.test(value) || BigInt(value)>=field)
      throw new RangeError('Noncanonical input')
  return groth16.fullProve(inputs,'build/transaction_js/transaction.wasm','build/transaction.zkey')
}

export async function verify(report:Report, bank:{ax:string,ay:string}, context:bigint):Promise<boolean> {
  const vk = JSON.parse(readFileSync('build/vk.json','utf8'))
  const v = report.publicSignals
  if (v.length!==6 || v[2]!==bank.ax || v[3]!==bank.ay || v[5]!==String(context)) return false
  try {
    return await groth16.verify(vk,v,report.proof)
  } catch { return false }
}

export async function calldata({proof,publicSignals}:Report) {
  return JSON.parse('['+await groth16.exportSolidityCallData(proof,publicSignals)+']')
}
