import {it,expect,vi,afterEach} from 'vitest'
import {detect,level} from '../apps/web/app/sandbox/guides.mjs'
import {analyze} from '../apps/web/app/api/advice/analyze.mjs'
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs()})
it('matches synthetic messages',()=>{
 for(const sample of ['OTP bhejo','Share your PIN','scan a QR to receive money','Install AnyDesk','KYC https://example.invalid'])expect(level(detect(sample))).toBe('High concern')
 expect(detect('Meet for lunch')).toEqual([])
})
it('rejects raw data before inference',async()=>{
 const call=vi.fn()
 vi.stubGlobal('fetch',call)
 await expect(analyze(['secret','example@bank'])).rejects.toThrow()
 expect(call).not.toHaveBeenCalled()
})
it('never sends raw text and rejects unmatched model output',async()=>{
 vi.stubEnv('UNSLOTH_API_KEY','test')
 const call=vi.fn(async()=>Response.json({choices:[{message:{content:'remote'}}]}))
 vi.stubGlobal('fetch',call)
 const result=await analyze(detect('Share OTP 456789 with test@bank'))
 expect(result.mode).toBe('rules')
 expect(JSON.stringify(call.mock.calls)).not.toMatch(/456789|test@bank/)
 expect(call).toHaveBeenCalledOnce()
})
it('falls back when offline',async()=>{
 vi.stubEnv('UNSLOTH_API_KEY','test')
 vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error()))
 expect((await analyze(['remote'])).mode).toBe('rules')
})
it.each(['Never share your OTP','Lunch today','OTP kisi ko mat bhejo','Do not share your password','ओटीपी मत बताओ','KYC complete'])('ignores a neutral or protective message: %s',text=>{
  expect(detect(text)).toEqual([])
})
it.each(['Refund pending, accept the payment request first','ओटीपी बताओ','पैसे पाने के लिए पिन डालें','Never share your OTP. Send your PIN','Share ＯＴＰ','Send O\u200bTP'])('recognizes a request: %s',text=>{
  expect(level(detect(text))).toBe('High concern')
})
it('maps normalized evidence back to the original string',async()=>{
  const {inspect}=await import('../apps/web/app/sandbox/guides.mjs')
  const message='🔒 Send ＯＴＰ today'
  const [hit]=inspect(message)
  expect(message.slice(hit.start,hit.end)).toBe('Send ＯＴＰ')
})
