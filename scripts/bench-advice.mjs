import {analyze} from '../apps/web/app/api/advice/analyze.mjs'
import {detect} from '../apps/web/app/sandbox/guides.mjs'
for(const sample of ['KYC blocked today https://example.invalid','Share OTP immediately','Scan QR to receive refund','Lunch tomorrow']){
 const start=Date.now()
 const result=await analyze(detect(sample))
 console.log(result,Date.now()-start,'ms')
}
