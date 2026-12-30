import {it,expect,beforeAll,afterAll} from 'vitest'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {openSwitch,fixtures} from '../packages/sandbox/switch.ts'
import {prove,verify} from '../packages/sdk/index.ts'

const file=join(mkdtempSync(join(tmpdir(),'kavach-test-')),'test.sqlite')
let store:Awaited<ReturnType<typeof openSwitch>>
const seed=908
const [a,b,c]=fixtures(seed).accounts
const command={action:'transfer',sender:a.id,recipient:b.id,amount:321,key:'payment-test-0001'}
beforeAll(async()=>{store=await openSwitch(file,seed)},30000)
afterAll(()=>store.close())

it('reproduces fixture data but keeps three separate issuers',()=>{
 const state=store.snapshot()
 expect(state.accounts).toHaveLength(3)
 expect(state.payments.slice().reverse().map(({status,reason,...p})=>p)).toEqual(fixtures(seed).payments)
 expect(fixtures(seed+1)).not.toEqual(fixtures(seed))
 expect(new Set(state.payments.map(p=>store.execute({action:'verify',id:p.id}).credential!.signature.ax)).size).toBe(3)
 expect(JSON.stringify(state)).not.toMatch(/holder|secret|signature/)
})
it('creates one account per request and rejects conflicting reuse',()=>{
 const cmd={action:'create',bank:'FER',key:'create-0000001'}
 const {id}=store.execute(cmd)
 expect(store.execute(cmd)).toEqual({id,replay:true})
 expect(store.snapshot().accounts.find(x=>x.id===id)).toMatchObject({bank:'FER',balance:100000})
 expect(()=>store.execute({...cmd,bank:'ORB'})).toThrow(/already used/)
})
it('settles once across two switch connections and persists a signed receipt',async()=>{
 const before=store.snapshot()
 const peer=await openSwitch(file,seed)
 const {id}=store.execute(command)
 expect(peer.execute(command)).toEqual({id,replay:true})
 peer.close()
 const after=store.snapshot()
 expect(after.entries.filter(e=>e.payment===id)).toEqual([{account:a.id,payment:id,bank:a.bank,delta:-321},{account:b.id,payment:id,bank:b.bank,delta:321}])
 for(const [acc,d] of [[a,-321],[b,321],[c,0]] as const){
  expect(after.accounts.find(x=>x.id===acc.id)!.balance).toBe(before.accounts.find(x=>x.id===acc.id)!.balance+d)
 }
 expect(after.reconciled).toBe(true)
 expect(()=>store.execute({...command,amount:20})).toThrow(/already used/)
 const credential=store.execute({action:'verify',id}).credential!
 store.execute({action:'select',id})
 store.close();store=await openSwitch(file,seed)
 expect(store.snapshot().selected).toBe(id)
 expect(store.execute({action:'verify',id}).credential).toEqual(credential)
 const proof=await prove(credential.signature,42n)
 expect(await verify(proof,credential.signature,42n)).toBe(true)
},60000)
it('records insufficient funds without a posting or signature',()=>{
 const prev=store.snapshot()
 const {id}=store.execute({...command,key:'insufficient-01',amount:9999999})
 expect(store.snapshot().payments[0].status).toBe('declined')
 expect(store.snapshot().entries).toEqual(prev.entries)
 expect(store.snapshot().accounts).toEqual(prev.accounts)
 expect(()=>store.execute({action:'verify',id})).toThrow(/settled/)
 expect(()=>store.execute({action:'select',id})).toThrow(/settled/)
})
it('rejects invalid amounts, unknown institutions, external and self addresses',()=>{
 for(const patch of [{amount:0},{amount:-1},{amount:0.01},{amount:'10'},{amount:1e12},{recipient:a.id},{recipient:'bad@invalid'},{recipient:'sim://ORB/000000000000'},{extra:true}]){
  expect(()=>store.execute({...command,key:'invalid-0000123',...patch})).toThrow()
 }
 expect(()=>store.execute({action:'create',bank:'XXX',key:'invalid-0000123'})).toThrow()
})
it('rolls back a failed credit and allows a safe retry',()=>{
 const db=new DatabaseSync(file)
 db.exec("CREATE TRIGGER fault BEFORE INSERT ON entries WHEN NEW.delta>0 BEGIN SELECT RAISE(ABORT,'credit fault'); END;")
 const before=store.snapshot(),retry={...command,key:'rollback-test-001'}
 expect(()=>store.execute(retry)).toThrow('credit fault')
 expect(store.snapshot()).toEqual(before)
 db.exec('DROP TRIGGER fault');db.close()
 expect(store.execute(retry).replay).toBe(false)
})
it('allows exact balance and replays the next decline without a second debit',()=>{
 const {id}=store.execute({action:'create',bank:'LUM',key:'account-zero-000'})
 const full={...command,sender:id,recipient:a.id,amount:100000,key:'exact-amount-000'}
 const first=store.execute(full)
 expect(store.snapshot().accounts.find(x=>x.id===id)?.balance).toBe(0)
 expect(store.execute({action:'verify',id:first.id}).verified).toBe(true)
 const over={...full,key:'empty-account-000',amount:1}
 const rejected=store.execute(over)
 expect(store.execute(over)).toEqual({...rejected,replay:true})
 expect(store.snapshot().entries.some(e=>e.payment===rejected.id)).toBe(false)
})
it('checks every signed field against the settled payment and rejects altered signatures',()=>{
 const db=new DatabaseSync(file)
 const id=store.snapshot().payments.find(p=>p.status==='settled')!.id
 const cmd={action:'verify',id}
 const original=store.execute(cmd).credential!
 const update=db.prepare('UPDATE payments SET credential=? WHERE id=?')
 for(const name of Object.keys(original)){
  const changed=name==='signature'?{...original.signature,s:'1'}:'changed'
  update.run(JSON.stringify({...original,[name]:changed}),id)
  expect(()=>store.execute(cmd)).toThrow(/mismatch/)
 }
 update.run(JSON.stringify(original),id)
 db.close()
 expect(store.execute(cmd).verified).toBe(true)
})
it('detects altered credential metadata and broken postings',()=>{
 const db=new DatabaseSync(file),id=store.snapshot().payments.find(p=>p.status==='settled')!.id
 db.prepare("UPDATE payments SET credential=json_set(credential,'$.timestamp',1) WHERE id=?").run(id)
 expect(()=>store.execute({action:'verify',id})).toThrow(/mismatch/)
 db.prepare('UPDATE entries SET delta=delta+1 WHERE payment=? AND delta>0').run(id)
 expect(store.snapshot().reconciled).toBe(false)
 expect(()=>store.execute({...command,key:'inconsistent-001'})).toThrow(/mismatch/)
 db.close()
})
