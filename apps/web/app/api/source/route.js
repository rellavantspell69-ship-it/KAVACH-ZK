import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
const files=['README.md','circuits/payment.circom','contracts/src/PaymentRegistry.sol','packages/sandbox/relay.ts','circuits/transaction.circom','circuits/lib/credential.circom','packages/sdk/index.ts','contracts/src/Reports.sol','scripts/demo.ts','tests/report.test.ts']
export function GET(request){
 const file=new URL(request.url).searchParams.get('file')||files[0]
 if(!files.includes(file))return new Response('Unknown file',{status:404})
 return new Response(readFileSync(resolve(process.cwd(),'../..',file)),{headers:{'Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff'}})
}
