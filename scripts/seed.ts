import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
import {openSwitch,fixtures} from '../packages/sandbox/switch.ts'
const seed=Number(process.argv[2]??42)
fixtures(seed)
mkdirSync('data',{recursive:true})
const sandbox=await openSwitch(resolve('data','sandbox-'+seed+'.sqlite'),seed)
const state=sandbox.snapshot()
console.log({seed,accounts:state.accounts.length,payments:state.payments.length,reconciled:state.reconciled})
sandbox.close()
