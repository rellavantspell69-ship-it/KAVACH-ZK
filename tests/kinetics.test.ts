import {it,expect} from 'vitest'
import {observe,announce,emit,quality} from '../packages/kinetics/events.ts'
it('isolates observers and never infers proof success from progress',()=>{
 const seen:unknown[]=[]
 const stop=observe(()=>{throw Error('render error')})
 const off=observe(signal=>seen.push(signal))
 announce('Proof generated')
 announce('Proof verified')
 announce('unknown')
 const transfer={type:'transaction.created' as const,from:'A',to:'B',privateField:'omitted'}
 emit(transfer)
 off();stop()
 emit({type:'proof.verified'})
 expect(seen).toEqual([{type:'proof.generated'},{type:'transaction.created',from:'A',to:'B'}])
})
it('reduces geometry with frame pressure and viewport constraints',()=>{
 expect([16,28,48].map(ms=>quality(1440,8,ms))).toEqual([2,1,0])
 expect(quality(390,8,16)).toBe(1)
 expect(quality(1440,2,16)).toBe(0)
})
