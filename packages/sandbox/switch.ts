import {DatabaseSync} from 'node:sqlite'
import {createHash,randomBytes} from 'node:crypto'
import {signingEngine} from '../sdk/sign.ts'
import {institution,freshHolder} from './bank.ts'
import {paymentInput,paymentTag} from './membership.ts'
import {banks,parse,InputError,type Account,type Bank,type Payment,type Signed,type Snapshot} from './types.ts'

const schema=`
 PRAGMA busy_timeout=5000;
 PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS settings(seed INTEGER PRIMARY KEY,selected TEXT) STRICT;
 CREATE TABLE IF NOT EXISTS registry(version INTEGER PRIMARY KEY, address TEXT NOT NULL,state TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS reports(tag TEXT PRIMARY KEY,receipt TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS prepared(tag TEXT PRIMARY KEY,proof TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS banks(id TEXT PRIMARY KEY,secret BLOB UNIQUE NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,bank TEXT NOT NULL REFERENCES banks,opening INTEGER NOT NULL CHECK(opening>=0),holder TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS payments(id TEXT PRIMARY KEY,sender TEXT NOT NULL REFERENCES accounts,recipient TEXT NOT NULL REFERENCES accounts,
   amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 100000000),at INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('settled','declined')),
   reason TEXT,credential TEXT,CHECK(sender<>recipient),CHECK((status='settled')=(credential IS NOT NULL))) STRICT;
 CREATE TABLE IF NOT EXISTS entries(payment TEXT NOT NULL REFERENCES payments,account TEXT NOT NULL REFERENCES accounts,
   bank TEXT NOT NULL REFERENCES banks,delta INTEGER NOT NULL CHECK(delta<>0),PRIMARY KEY(payment,account)) STRICT;
 CREATE INDEX IF NOT EXISTS by_account ON entries(account);
 CREATE TABLE IF NOT EXISTS requests(key TEXT PRIMARY KEY,body TEXT NOT NULL,ref TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS events(kind TEXT NOT NULL,ref TEXT NOT NULL,at INTEGER NOT NULL) STRICT;
 CREATE VIEW IF NOT EXISTS balances AS SELECT a.id,a.bank,a.opening,a.opening+coalesce(sum(e.delta),0) AS balance
   FROM accounts a LEFT JOIN entries e ON e.account=a.id GROUP BY a.id;
 CREATE TRIGGER IF NOT EXISTS no_overdraft BEFORE INSERT ON entries
 WHEN NEW.delta<0 AND (SELECT balance FROM balances WHERE id=NEW.account)+NEW.delta<0
 BEGIN SELECT RAISE(ABORT,'Overdraft'); END;
`
const paymentFields='id,sender,recipient,amount,at,status,reason'
const ids=Object.keys(banks) as Bank[]
const hex=(n:number)=>randomBytes(n).toString('hex')
export function fixtures(seed:number){
 if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw new InputError('Use an unsigned 32-bit seed.')
 const derive=(label:string)=>createHash('sha256').update('sandbox-v1/'+seed+'/'+label).digest('hex')
 const accounts=ids.map(bank=>({id:'sim://'+bank+'/'+derive(bank).slice(0,12),bank,opening:100000+parseInt(derive(bank).slice(12,16),16)}))
 const payments=accounts.map((a,i)=>({id:'TX-'+derive('tx'+i).slice(0,32),sender:a.id,recipient:accounts[(i+1)%3].id,
   amount:100+parseInt(derive('amount'+i).slice(0,4),16)%20000,at:1735689600000+i*60000}))
 return {accounts,payments}
}

export async function openSwitch(path:string,seed=42){
 const ed=await signingEngine()
 const db=new DatabaseSync(path)
 function atomic<T>(fn:()=>T):T{
  db.exec('BEGIN IMMEDIATE')
  try{const result=fn();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 const run=(sql:string,...args:(string|number|null|Buffer)[])=>db.prepare(sql).run(...args)
 const event=(kind:string,ref:string,at:number)=>run('INSERT INTO events VALUES(?,?,?)',kind,ref,at)
 const issuers=new Map<Bank,ReturnType<typeof institution>>()
 const account=(id:string)=>{
  const row=db.prepare('SELECT * FROM balances WHERE id=?').get(id) as Account|undefined
  if(!row)throw new InputError('Account not found in this sandbox.')
  return row
 }
 const holder=(id:string)=>String(db.prepare('SELECT holder FROM accounts WHERE id=?').get(id)!.holder)
 const create=(id:string,bank:Bank,opening:number,at:number)=>{
  run('INSERT INTO accounts VALUES(?,?,?,?)',id,bank,opening,freshHolder())
  event('account.created',id,at)
 }
 function reconcile(){
  const anomaly=db.prepare(`SELECT 1 FROM payments p LEFT JOIN entries e ON e.payment=p.id
    LEFT JOIN accounts a ON a.id=e.account GROUP BY p.id
    HAVING count(e.account)<>CASE WHEN p.status='settled' THEN 2 ELSE 0 END
      OR sum(e.delta)<>0 OR sum(CASE WHEN e.bank=a.bank AND
        ((e.account=p.sender AND e.delta=-p.amount) OR (e.account=p.recipient AND e.delta=p.amount))
        THEN 1 ELSE 0 END)<>count(e.account) LIMIT 1`).get()
  return !anomaly&&!db.prepare('SELECT 1 FROM balances WHERE balance<0 LIMIT 1').get()
 }
 function settle(t:Pick<Payment,'id'|'sender'|'recipient'|'amount'|'at'>){
  const from=account(t.sender),to=account(t.recipient)
  const ok=from.balance>=t.amount
  const p:Payment={...t,status:ok?'settled':'declined',reason:ok?null:'Insufficient funds'}
  const bank=issuers.get(from.bank)!
  let credential=null
  if(ok){
   const secret=holder(from.id)
   const signed=bank.issue(p,secret)
   if(!bank.verify(p,secret,signed))throw Error('Credential validation failed')
   credential=JSON.stringify(signed)
  }
  run('INSERT INTO payments VALUES(?,?,?,?,?,?,?,?)',p.id,p.sender,p.recipient,p.amount,p.at,p.status,p.reason,credential)
  if(ok){
   run('INSERT INTO entries VALUES(?,?,?,?)',p.id,from.id,from.bank,-p.amount)
   run('INSERT INTO entries VALUES(?,?,?,?)',p.id,to.id,to.bank,p.amount)
  }
  event('transfer.'+p.status,p.id,p.at)
  if(ok)event('credential.issued',p.id,p.at)
 }
 try{
  db.exec(schema)
  atomic(()=>{
   const saved=db.prepare('SELECT seed FROM settings').get()
   if(!saved){
    const data=fixtures(seed)
    run('INSERT INTO settings(seed) VALUES(?)',seed)
    for(const id of ids)run('INSERT INTO banks VALUES(?,?)',id,randomBytes(32))
    for(const a of data.accounts)create(a.id,a.bank,a.opening,1735689500000)
   }else if(saved.seed!==seed)throw new InputError('Seed mismatch. Choose a fresh database.')
   for(const id of ids){
    const key=db.prepare('SELECT secret FROM banks WHERE id=?').get(id)!.secret as Uint8Array
    issuers.set(id,institution(ed,id,Buffer.from(key)))
   }
   if(!saved)for(const p of fixtures(seed).payments)settle(p)
   if(!reconcile())throw Error('Ledger mismatch')
  })
 }catch(e){db.close();throw e}

 function snapshot():Snapshot{
  return atomic(()=>({
   seed,banks,selected:db.prepare('SELECT selected FROM settings').get()!.selected as string|null,
   accounts:db.prepare('SELECT * FROM balances ORDER BY id').all() as Account[],
   payments:db.prepare('SELECT '+paymentFields+' FROM payments ORDER BY rowid DESC').all() as Payment[],
   entries:db.prepare('SELECT * FROM entries ORDER BY rowid').all() as Snapshot['entries'],
   reconciled:reconcile(),events:db.prepare('SELECT * FROM events ORDER BY rowid DESC LIMIT 30').all() as Snapshot['events']
  }))
 }
 function execute(raw:unknown):{id:string,credential?:Signed,verified?:boolean,replay?:boolean}{
  const cmd=parse(raw)
  return atomic(()=>{
   if(cmd.action==='select'||cmd.action==='verify'){
    const row=db.prepare('SELECT * FROM payments WHERE id=?').get(cmd.id)
    if(!row||row.status!=='settled')throw new InputError('Select a settled payment.')
    const credential=JSON.parse(String(row.credential)) as Signed
    const bank=issuers.get(account(String(row.sender)).bank)!
    if(!bank.verify(row as Payment,holder(String(row.sender)),credential))throw new InputError('Signature or receipt mismatch.')
    if(cmd.action==='select'){
     if(db.prepare('SELECT 1 FROM reports WHERE tag=?').get(paymentTag(ed,credential.issuer,cmd.id)))
      throw new InputError('Already reported. See the registry receipt.')
     run('UPDATE settings SET selected=?',cmd.id)
     event('report.selected',cmd.id,Date.now())
     return {id:cmd.id}
    }
    return {id:cmd.id,credential,verified:true}
   }
   const body=JSON.stringify(cmd)
   const old=db.prepare('SELECT * FROM requests WHERE key=?').get(cmd.key)
   if(old){
    if(old.body!==body)throw new InputError('Request key already used for different details.')
    return {id:String(old.ref),replay:true}
   }
   const id=cmd.action==='create'?'sim://'+cmd.bank+'/'+hex(6):'TX-'+hex(16)
   if(cmd.action==='create')create(id,cmd.bank,100000,Date.now())
   else settle({id,at:Date.now(),sender:cmd.sender,recipient:cmd.recipient,amount:cmd.amount})
   if(!reconcile())throw Error('Ledger mismatch')
   run('INSERT INTO requests VALUES(?,?,?)',cmd.key,body,id)
   return {id,replay:false}
  })
 }
 // Server-only. Never serialize the input object into an HTTP response.
 function prepare(id:string){
  const credential=execute({action:'verify',id}).credential!
  if(db.prepare('SELECT selected FROM settings').get()?.selected!==id)throw new InputError('Select the payment again.')
  const p=db.prepare('SELECT '+paymentFields+' FROM payments WHERE id=?').get(id) as Payment
  return paymentInput(ed,ids.map(k=>issuers.get(k)!.publicKey),p,holder(p.sender),credential)
 }
 function reports(){
  return db.prepare('SELECT receipt FROM reports ORDER BY rowid DESC').all().map(r=>JSON.parse(String(r.receipt)))
 }
 function chain(){
  return db.prepare('SELECT * FROM registry').get() as {version:number,address:string,state:string}|undefined
 }
 function commitReport(id:string,tag:string,version:number,address:string,state:string,receipt:object){
  atomic(()=>{
   if(db.prepare('SELECT selected FROM settings').get()?.selected!==id)throw new InputError('Selection changed.')
   if((chain()?.version??0)!==version)throw new InputError('Registry changed. Retry submission.')
   run('INSERT INTO reports VALUES(?,?)',tag,JSON.stringify(receipt))
   run('DELETE FROM prepared WHERE tag=?',tag)
   run('DELETE FROM registry WHERE version=?',version)
   run('INSERT INTO registry VALUES(?,?,?)',version+1,address,state)
   run('UPDATE settings SET selected=NULL')
  })
 }
 function staged(tag:string){
  const saved=db.prepare('SELECT proof FROM prepared WHERE tag=?').get(tag)
  return saved?JSON.parse(String(saved.proof)):null
 }
 function stage(tag:string,data:object){
  run('INSERT OR REPLACE INTO prepared VALUES(?,?)',tag,JSON.stringify(data))
 }
 function view(){
  const data=snapshot()
  const byTag=new Map(reports().map(r=>[r.report.publicSignals[0],r.id]))
  return {...data,payments:data.payments.map(p=>({...p,receipt:byTag.size?byTag.get(paymentTag(ed,p.sender.slice(6,9),p.id)):undefined}))}
 }
 function lab(){
  const selected=db.prepare('SELECT selected FROM settings').get()?.selected
  const receipts=reports()
  if(!selected)return {receipts,draft:null,pending:null}
  const id=String(selected)
  const {nullifier}=prepare(id)
  const draft=db.prepare('SELECT '+paymentFields+' FROM payments WHERE id=?').get(id)
  return {receipts,draft,pending:staged(nullifier)}
 }
 return {snapshot,execute,prepare,reports,chain,commitReport,staged,stage,view,lab,close:()=>db.close()}
}
