'use client'
import {useEffect,useState,useRef} from 'react'
import {ArrowRight,ArrowUpRight,ArrowDownLeft,Check,Download,Landmark,RefreshCw,ShieldCheck,Plus,MoveRight} from 'lucide-react'
import {PhotonicRouting} from '../kinetics/routing'
import {emit} from '../kinetics/core'
import {Logo} from '../motion'
import '../sections.css'
import '../cinema.css'
import './sandbox.css'
import Analyzer from './Analyzer'

const currency=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'})
const money=n=>currency.format(n/100)
const stamp=t=>new Date(t).toLocaleString('en-GB',{timeZone:'UTC',dateStyle:'medium',timeStyle:'short'})+' UTC'
const short=id=>id.slice(6,9)+' · '+id.slice(-6).toUpperCase()
import {hosted,sandbox as api,sourceURL,resetSession} from '../runtime'
function Nav(){
 return <header><a className="brand" href="/"><Logo/>KAVACH-ZK</a>
 <nav aria-label="Sandbox sections"><a href="#payments">Payment Sandbox</a><a href="#explorer">Transaction Explorer</a><a href="#advice">Intelligence Lab</a><a href="/#lab">ZK Lab</a><a href={sourceURL()} target="_blank" rel="noreferrer">Documentation</a></nav>
 <span className="local"><i/>Synthetic only</span></header>
}
function Receipt({payment:p,entries,credential,selected,busy,send}){
 if(!p)return <div className="panel receipt">Select a transaction to inspect its receipt.</div>
 return <div className="panel receipt" id="receipt">
  <div className="between"><small>Transaction receipt</small><span className={p.reason?'warning':'success'}>{p.status}</span></div>
  <h3>{money(p.amount)}</h3><code>{p.id}</code><p>{stamp(p.at)}</p>
  <div className="posting"><small>From</small><code>{p.sender}</code><small>To</small><code>{p.recipient}</code></div>
  {p.reason?<p className="warning">{p.reason}. No ledger entries or credential were created.</p>:<>
   <small>Ledger postings</small>
   {entries.map(e=><div key={e.account} className="between journal"><span>{e.bank} · {e.delta<0?'Debit':'Credit'}</span><b>{e.delta>0?'+':''}{money(e.delta)}</b></div>)}
   <div className="between journal"><span>Net change</span><b>{money(entries.reduce((s,e)=>s+e.delta,0))}</b></div>
   <button className="btn" disabled={busy} onClick={()=>send({action:'verify',id:p.id})}><ShieldCheck/> {credential?'Verify again':'Verify & view credential'}</button>
   {credential&&<div className="verified">
    <strong><Check size={16}/> Signature verified · {credential.issuer}</strong>
    <p>EdDSA-Poseidon · v{credential.version} · Synthetic issuer</p>
    <details><summary>Inspect signed fields</summary><pre>{JSON.stringify(credential,null,2)}</pre></details>
    <a className="row" download={p.id+'.json'} href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(credential,null,2))}><Download size={15}/> Download credential</a>
    <p>Private synthetic receipt. Keep the downloaded file local.</p>
   </div>}
   {p.receipt?<a href="/#dashboard" className="btn alt">Registry · {p.receipt}</a>:selected?<a className="btn alt" href="/#lab">Open selected payment in Proof Lab <ArrowUpRight/></a>:<button className="btn alt" disabled={busy} onClick={()=>send({action:'select',id:p.id})}>Select for anonymous reporting</button>}
   <p>{p.receipt?'Proof verified. This is a research receipt.':'Review and prove the selected credential before submitting a local report.'}</p>
  </>}
 </div>
}
export default function Sandbox(){
 const [state,save]=useState(null),[busy,lock]=useState(false),[error,fail]=useState(''),[message,notify]=useState('')
 const [bank,choose]=useState('LUM'),[sender,from]=useState(''),[recipient,to]=useState(''),[amount,price]=useState('')
 const [filter,scope]=useState(''),[tx,pick]=useState(''),[credential,show]=useState(null)
 const keys=useRef(new Map()),active=useRef(false)
 function select(id){pick(id);show(null)}
 function inspect(id){
  select(id)
  if(matchMedia('(max-width: 900px)').matches)document.getElementById('receipt')?.scrollIntoView()
 }
 async function send(cmd){
  if(active.current)return
  active.current=true;lock(true);fail('');notify('')
  try{
   if(!cmd){
    const data=await api()
    save(data)
    if(!sender){from(data.accounts[0].id);to(data.accounts[1].id)}
    if(!tx)select(data.selected||data.payments[0]?.id||'')
    return
   }
   const fingerprint=JSON.stringify(cmd)
   if(['transfer','create'].includes(cmd.action)){
    if(!keys.current.has(fingerprint))keys.current.set(fingerprint,crypto.randomUUID())
    cmd.key=keys.current.get(fingerprint)
   }
   const bankOf=id=>state?.accounts.find(a=>a.id===id)?.bank
   const route=cmd.action==='transfer'?{from:bankOf(cmd.sender),to:bankOf(cmd.recipient)}:null
   if(route)emit({type:'transaction.created',...route})
   const {result,state:data}=await api(cmd).catch(error=>{
    if(route)emit({type:'transaction.failed',...route})
    throw error
   })
   keys.current.delete(fingerprint);save(data)
   if(cmd.action==='create'){
    from(result.id);to(data.accounts.find(a=>a.bank!==cmd.bank).id)
    notify('Account created · '+result.id+' · '+money(100000)+' in synthetic funds')
   }else if(cmd.action==='transfer'){
    const p=data.payments.find(t=>t.id===result.id)
    select(p.id);scope('')
    if(p.status==='settled'){
     emit({type:'transaction.completed',...route})
     emit({type:'credential.issued',...route})
    }else emit({type:'transaction.failed',...route})
    if(p.reason)fail('Declined · '+p.reason+'. No balances changed.')
    else {price('');notify(result.replay?'Existing transfer recovered. No additional debit.':'Settled · '+money(p.amount)+' · Signed receipt available in the explorer.')}
   }else if(cmd.action==='verify'){
    if(!result.verified)throw Error('Signature could not be verified.')
    show(result.credential)
   }else notify('Report selection saved. No allegation has been submitted.')
  }catch(e){fail(e.message)}
  finally{active.current=false;lock(false)}
 }
 useEffect(()=>{send()},[])
 const accounts=state?.accounts||[]
 const source=accounts.find(a=>a.id===sender)
 const [limit,more]=useState(10)
 const history=state?.payments.filter(p=>!filter||p.sender===filter||p.recipient===filter)||[]
 const payment=history.find(p=>p.id===tx)||history[0]
 function transfer(e){
  e.preventDefault()
  if(!/^\d{1,7}(\.\d{1,2})?$/.test(amount)){fail('Enter an amount with up to two decimal places.');return}
  const [units,fraction='']=amount.split('.')
  const minor=Number(units)*100+Number(fraction.padEnd(2,'0'))
  if(minor<1||minor>100000000){fail('Use ₹0.01 to ₹10,00,000.00.');return}
  send({action:'transfer',sender,recipient,amount:minor})
 }
 function switchSender(id){
  from(id)
  if(recipient===id)to(sender)
 }
 return <main className="sandbox"><Nav/>
  <section id="payments">
   <div className="between heading"><div><div className="tag">{hosted?'Browser simulation':'Local simulation'}</div><h1>Payment <em>sandbox.</em></h1></div>
   <button className="btn alt" disabled={busy} onClick={()=>send()}><RefreshCw size={16}/>Refresh</button></div>
   <p>Route fictional funds between three simulated banks. No real accounts or payment networks are connected.</p>
   {hosted&&<p className="sessionNote">This tab holds your synthetic ledger. It expires after 30 minutes of inactivity. <button onClick={()=>{if(confirm('Clear this tab’s fictional accounts and reports?'))resetSession()}}>Reset session</button></p>}
   {!state&&<div role="status" className="feedback warning">{error||'Loading local accounts…'}</div>}
   {state&&<>
    <nav className="journey" aria-label="Payment workflow"><a href="#send">01 · Send funds</a><a href="#explorer">02 · Inspect receipt</a><a href="/#lab">03 · Prove payment ↗</a><a href="#advice">Inspect a message ↓</a></nav>
    <div className="bankGrid">{Object.entries(state.banks).map(([id,name])=>{
     const list=accounts.filter(a=>a.bank===id)
     return <article className={'panel '+(source?.bank===id?'active':'')} key={id}>
      <div className="between"><span className="row"><Landmark size={19}/>{name}</span><small>{id}</small></div>
      <h3>{money(list.reduce((n,a)=>n+a.balance,0))}</h3>
      <small>{list.length} account{list.length!==1?'s':''} · combined balance</small>
      <div className="accountList">{list.map(a=><button key={a.id} aria-pressed={sender===a.id} onClick={()=>switchSender(a.id)} className="between"><code>{a.id}</code>{sender===a.id?<Check size={15}/>:<ArrowUpRight size={15}/>}</button>)}</div>
     </article>
    })}</div>
    <div className="payGrid">
     <form className="panel" onSubmit={e=>{e.preventDefault();send({action:'create',bank})}}>
      <h4>New account</h4><p>Each account starts with ₹1,000.00 in test funds and a generated sandbox ID.</p>
      <label>Institution<select value={bank} onChange={e=>choose(e.target.value)}>{Object.entries(state.banks).map(([id,n])=><option key={id} value={id}>{n} · {id}</option>)}</select></label>
      <button className="btn alt" disabled={busy}><Plus/>Create account</button>
     </form>
     <form className="panel" id="send" onSubmit={transfer}>
      <div className="between"><h4>Send funds</h4><small>INR · simulated</small></div>
      <div className="pair"><label>From account<select value={sender} onChange={e=>switchSender(e.target.value)}>{accounts.map(a=><option key={a.id}>{a.id}</option>)}</select></label>
       <MoveRight/><label>To account<select value={recipient} onChange={e=>to(e.target.value)}>{accounts.filter(a=>a.id!==sender).map(a=><option key={a.id}>{a.id}</option>)}</select></label></div>
      <div className="pair bottom"><label>Amount (₹)<input inputMode="decimal" placeholder="0.00" required value={amount} onChange={e=>price(e.target.value)}/></label>
      <div/><button className="btn" disabled={busy||!state.reconciled}>Transfer funds <ArrowRight/></button></div>
      <p>Available balance · {money(source?.balance||0)}</p>
     </form>
    </div>
    <div role="status" className={'feedback '+(error?'warning':'success')}>{busy?'Processing request…':error||message}{!busy&&message.startsWith('Settled')&&<a href="#receipt">View receipt ↓</a>}</div>
    <PhotonicRouting banks={state.banks}/>
    <div className="between line"><span className={state.reconciled?'success':'warning'}>{state.reconciled?'Ledgers reconciled':'Ledger discrepancy · transfers paused'}</span><small>{hosted?'Tab storage':'Dataset seed '+state.seed}</small></div>
   </>}
  </section>
  {state&&<section id="explorer">
   <div className="tag">Synthetic ledger / {state.payments.length} transactions</div><h2>Transaction <em>explorer.</em></h2>
   <div className="exploreGrid"><div>
    <label>Account history<select value={filter} onChange={e=>{scope(e.target.value);more(10);select('')}}><option value="">All institutions</option>{accounts.map(a=><option key={a.id}>{a.id}</option>)}</select></label>
    <div className="historyList">{history.length?history.slice(0,limit).map(p=><button disabled={busy} key={p.id} aria-pressed={p.id===payment?.id} onClick={()=>inspect(p.id)}>
     {filter===p.recipient?<ArrowDownLeft/>:<ArrowUpRight/>}<span>{short(p.sender)} → {short(p.recipient)}<small>{stamp(p.at)}</small></span>
     <span>{money(p.amount)}<small className={p.reason?'warning':''}>{p.status}{state.selected===p.id?' · draft':''}</small></span>
    </button>):<p>This account has no transactions yet.</p>}</div>
    {limit<history.length&&<button className="btn alt" onClick={()=>more(n=>n+10)}>Show more transactions</button>}
    <details><summary>Recent switch events</summary>{state.events.map((e,i)=><p key={i}>{stamp(e.at)} · {e.kind} · {e.ref}</p>)}</details>
   </div>
   <Receipt payment={payment} entries={state.entries.filter(e=>e.payment===payment?.id)} credential={credential?.transaction===payment?.id?credential:null} selected={state.selected===payment?.id} busy={busy} send={send}/>
   </div>
   <div role="status" className={error?'warning':'success'}>{busy?'Processing local request…':error||message}</div>
   <details><summary>Research modules and availability</summary><p><a href="#advice">Intelligence Lab</a> reviews fictional messages. <a href="/#lab">ZK Laboratory ↗</a> proves your selected transfer. <a href="/#dashboard">Report registry ↗</a> tracks submissions. <a href="/#performance">Research Benchmarks ↗</a> displays sandbox measurements once available.</p>
    <p>Planned · Security Laboratory, Transaction Graph, Private Registry, Bank Network and Sharding Simulator.</p></details>
  </section>}
  <Analyzer/>
 </main>
}
