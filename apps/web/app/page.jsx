'use client'
import {hosted,sourceURL} from './runtime'
import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,ArrowDown,ArrowRight,ArrowLeft,Pause,Play,Landmark,FileKey2,Fingerprint,Box,ShieldCheck,Database,Menu,X,ChevronsLeftRight,ScanLine,Activity,Code2} from 'lucide-react'
import {Logo,CinematicScene,useSpring} from './motion'
import samples from './samples.json'
import './sections.css'
import './cinema.css'
import './bridge.css'
import {useLedger,Registry,PaymentLab} from './bridge'

const flow=[
 [Landmark,'Synthetic Bank','Assign a private reference to a synthetic payment.'],
 [FileKey2,'Signed Credential','Sign the transaction digest with EdDSA-Poseidon.'],
 [Fingerprint,'Private Witness','Keep the amount, reference and signature private.'],
 [Box,'ZK Proof','Generate a Groth16 proof and six public signals.'],
 [ShieldCheck,'Verification','Check the proof against the trusted issuer and context.'],
 [Database,'Report Registry','Record the allegation and consume the nullifier.']
]
const stages=[
 ['Credential','The bank signs a Poseidon digest of a synthetic payment. The signature stays with the holder.','EdDSA-Poseidon'],
 ['Commitment','A private digest binds the reference, amount and subject to the signature. This digest stays inside the circuit.','Poseidon · 4 inputs'],
 ['Witness','The holder supplies the reference, amount and three signature components to the circuit.','5 private inputs'],
 ['Proof','Groth16 proves that the private inputs satisfy the transaction circuit.','BN254 · Groth16'],
 ['Verification','The verifier checks the proof. The registry separately checks the issuer, sender context and nullifier.','6 public signals']
]
const labStages=[stages[0],stages[2],['Circuit constraints','The circuit checks the signature, the 64-bit amount range and the derivation of both outputs.','5,120 constraints'],['Merkle membership','A Merkle path can prove inclusion in a set of approved issuers. Phase 1 uses one fixed issuer and skips this step.','Concept only · skipped'],stages[3],stages[4],['Nullifier','The contract records the issuer-bound transaction tag once. The demo tests a replay and a fresh proof for the same credential.','Registry · duplicate check']]
const pad=n=>String(n).padStart(2,'0')
const short=s=>s.slice(0,8)+'…'+s.slice(-5)
function Action({children,href='#dashboard',alt=false,icon:Icon=ArrowUpRight}){
 return <a className={'btn'+(alt?' alt':'')} href={href}>{children}<Icon size={18}/></a>
}
function Header(){
 const [open,set]=useState(false)
 return <header id="overview" onKeyDown={e=>{if(e.key==='Escape')set(false)}}>
  <a className="brand" href="#overview"><Logo id="origin"/>KAVACH-ZK</a>
  <nav className={open?'show':''} onClick={()=>set(false)} aria-label="Main"><a href="#dashboard">Registry</a><a href="#architecture">Protocol</a><a href="#lab">Proof Lab</a><a href="#performance">Benchmarks</a><a href="/sandbox/#advice">Intelligence Lab</a></nav>
  <div className="row navActions"><span className="local"><i/>{hosted?'Browser demo':'Local sandbox'}</span><Action href="/sandbox">Open Sandbox</Action></div><button className="menu" aria-label="Menu" aria-expanded={open} onClick={()=>set(!open)}>{open?<X/>:<Menu/>}</button>
 </header>
}
function GlassWorkflowWindow({ledger}){
 const [preview,set]=useState(0),[paused,pause]=useState(false),ref=useSpring()
 // Saved drafts must not stop the illustrative workflow.
 const [inspect,showSandbox]=useState(false)
 const live=ledger.step>=0&&(inspect||ledger.busy)&&!paused
 const past=ledger.receipts.length?ledger.receipts.slice(0,2):samples.slice(-2).reverse()
 const step=live?ledger.step:preview
 const sequence=['Credential selected','Witness prepared','Circuit executed','Proof generated','Proof verified',hosted?'Report saved':'Report submitted']
 useEffect(()=>{if(matchMedia("(prefers-reduced-motion: reduce)").matches)pause(true)},[])
 useEffect(()=>{
  if(paused||live)return
  let visible=false
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting})
  observer.observe(ref.current)
  const timer=setInterval(()=>{if(visible&&!document.hidden)set(v=>(v+1)%6)},3100)
  return ()=>{observer.disconnect();clearInterval(timer)}
 },[paused,live])
 function choose(i){showSandbox(false);pause(true);set((i+6)%6)}
 return <div ref={ref} className="glass" id="glass"><div className="window">
  <div className="bar between">
   <div className="row"><span className="dots"><i/><i/><i/></span><b>Transaction flow</b></div>
   <div className="row">{ledger.step<0?<span className="local"><i/>Illustrative</span>:<button className="local" disabled={ledger.busy} aria-label={live?'Sandbox · Show illustrative workflow':'Illustrative · Show sandbox progress'} aria-pressed={live} onClick={()=>{showSandbox(!live);pause(false)}}><i/>{live?"Sandbox":"Illustrative"}</button>}<button className="control" aria-label={paused?'Play workflow':'Pause workflow'} onClick={()=>{showSandbox(false);pause(!paused)}}>{paused?<Play size={14}/>:<Pause size={14}/>}</button></div>
  </div>
  <div className="board">
   <svg viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden="true">
    {['M 118 94 C 200 94 200 61 300 61','M300 61 C395 61 388 112 492 112','M492 112 C575 112 575 228 492 228','M492 228 C400 228 402 190 300 190','M300 190 C212 190 196 231 108 231'].map((d,i)=><g key={i} className={i<step?'traced':i===step&&(!live||ledger.busy)?'flowing':''}><path d={d}/><path className="packet" pathLength="100" d={d}/></g>)}
   </svg>
   {flow.map(([Icon,name],i)=><button id={'node'+i} key={name} aria-pressed={step===i} className={'node '+(step===i?'on':i<step?'done':'')} onClick={()=>choose(i)} style={{left:[18,50,82,82,50,18][i]+'%',top:[31,20,37,76,63,77][i]+'%'}}><Icon/><span>{live?['Credential','Witness','Circuit','ZK Proof','Verification','Registry'][i]:name}<small>{live?(step>=i?'Complete':'Pending'):['Issue reference','EdDSA signature','5 private inputs','Groth16','6 public signals','Nullifier'][i]}</small></span></button>)}
  </div>
  <div className="explain row"><span>{pad(step+1)} / 06</span><p>{live?sequence[step]:flow[step][2]}</p><div className="row"><button aria-label="Previous stage" onClick={()=>choose(step-1)}><ArrowLeft size={16}/></button><button aria-label="Next stage" onClick={()=>choose(step+1)}><ArrowRight size={16}/></button></div></div>
  <div className="history"><div className="between"><span>{ledger.receipts.length?(hosted?'Tab reports':'Submitted reports'):'Phase I runs'}</span><span>Verification</span></div>{past.map(r=><div className="row" key={r.tx}><i/>{short(r.tx)}<span>Synthetic transfer</span><b>{r.verifyMs} ms</b></div>)}</div>
 </div></div>
}
function Hero({ledger}){
 return <section className="hero">
  <div className="intro"><div className="tag"><i/>Zero-knowledge protocol</div>
   <h1><span>Verify the </span><span>transaction. </span><em>Not the person.</em></h1>
   <p>Prove a bank signed a payment without revealing your identity, account or amount. Try it with fictional transactions.</p>
   <div className="actions"><Action href="/sandbox">Open Sandbox</Action><Action alt href="#architecture" icon={ArrowDown}>Explore Architecture</Action></div>
  </div>
  <GlassWorkflowWindow ledger={ledger}/>
  <div className="heroFoot micro"><a className="row" href="#architecture"><ArrowDown size={16}/>Scroll to explore</a><i/><span>Groth16 <em> / </em> BN254 <em> / </em> Poseidon</span></div>
 </section>
}
function Diagram({index}){
 if(index===3)return <svg viewBox="0 0 200 200" fill="none" stroke="currentColor" aria-hidden="true">
 {[1,2,4,8].map((n,l)=>Array.from({length:n},(_,i)=>{
  const x=(i+.5)*200/n,y=32+l*45
  return <g key={l+'-'+i}>{l>0&&<path d={'M'+x+' '+y+'L'+((Math.floor(i/2)+.5)*400/n)+' '+(y-45)} opacity={i===0?1:.3}/>}<circle cx={x} cy={y} r="7" fill={i===0?'currentColor':'#10110f'}/></g>
 }))}</svg>
 if(index===2)return <svg viewBox="0 0 200 200" stroke="currentColor" fill="none" aria-hidden="true">{Array.from({length:64},(_,i)=><rect key={i} x={16+i%8*22} y={16+Math.floor(i/8)*22} width="14" height="14" fill={(i*i+3*i)%7<3?'currentColor':'none'} opacity={i%3===0?1:.55}/>)}</svg>
 const n=index===3?3:index+3
 const pts=Array.from({length:n},(_,i)=>[100+68*Math.cos(i/n*6.283),100+68*Math.sin(i/n*6.283)].map(v=>Number(v.toFixed(6))))
 return <svg viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth=".8" aria-hidden="true">
 {Array.from({length:4},(_,i)=><circle key={i} cx="100" cy="100" r={25+i*21} opacity=".35" strokeDasharray={i%2?'2 4':'1 0'}/>)}
 {pts.map(([x,y],i)=><g key={i}><path d={'M100 100 L'+x+' '+y+' L'+pts[(i+2)%n]}/><circle cx={x} cy={y} r="4" fill="currentColor"/></g>)}
 <circle cx="100" cy="100" r="10" fill="#10120a"/></svg>
}
function MechanicalLogo(){
 const [layer,set]=useState(0)
 const [paused,pause]=useState(false)
 return <section id="architecture"><div className="pinned split">
  <div><div className="tag">01 / Architecture</div><h2>Inside the<br/><em>protocol.</em></h2>
   <div className="choices">{stages.map(([name],i)=><button aria-pressed={i===layer} key={name} onClick={()=>{
    set(i)
    const section=document.getElementById('architecture')
    const span=section.offsetHeight-innerHeight
    if(span>innerHeight*.6&&Math.abs(scrollY-section.offsetTop-span/2)>span*.09&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
      window.scrollTo({top:section.offsetTop+(section.offsetHeight-innerHeight)/2,behavior:'smooth'})
   }}><small>{pad(i+1)}</small>{name}<ArrowRight size={16}/></button>)}</div>
   <p key={layer}>{stages[layer][1]}</p>
  </div>
  <div className="rotor">
   <div className="assembly" id="plateAnchor" data-paused={paused}>{stages.map(([name],i)=><div key={name} className={'plate '+(i===layer?'selected':'')} style={{'--i':i,'--depth':5-i}}><Diagram index={[0,1,2,4,5][i]}/><small>{name}</small></div>)}<div className="cover"><Logo/></div></div>
   <button className="control spinControl" aria-label={paused?'Resume rotation':'Pause rotation'} onClick={()=>pause(!paused)}>{paused?<Play size={15}/>:<Pause size={15}/>}</button>
  </div>
 </div></section>
}
function ScrollFocusSection({id,anchor,tag,title,children}){
 return <section id={id} className="block" data-focus=""><div className="tag" id={anchor}>{tag}</div><h2>{title}</h2>{children}</section>
}
function ProtocolDashboard({records,ledger}){
 const latest=records.at(-1)
 return <ScrollFocusSection id="dashboard" anchor="dashAnchor" tag="02 / Protocol dashboard" title={<>Report registry</>}>
  <Registry ledger={ledger}/><div className="panel dashboard"><div className="between row"><strong>Phase I demo runs</strong><span className="micro"><Activity size={16}/> Recorded · Local Anvil</span></div>
  <div className="stats">{[['Reports recorded',records.length],['Duplicates rejected',records.reduce((sum,r)=>sum+r.duplicates,0)],['Bank sessions',records.length],['Last verification',latest.verifyMs+' ms']].map(([name,v])=><div key={name}><small>{name}</small><b>{v}</b></div>)}</div>
  <div className="tableWrap" tabIndex={0} role="region" aria-label="Recorded synthetic transactions"><table><thead><tr>{['Session','Transaction hash','Bank activity','Proof','Registry review','Verify time'].map(s=><th key={s}>{s}</th>)}</tr></thead>
  <tbody>{records.slice(-5).reverse().map((r,i)=><tr key={r.tx}><td>{pad(records.length-i)}</td><td><code>{short(r.tx)}</code></td><td>Credential issued</td><td><em>Verified</em></td><td>Unreviewed</td><td>{r.verifyMs} ms</td></tr>)}</tbody></table></div>
  <div className="between note"><p>Each sample uses a fresh local registry. Verification checks the credential. Each allegation still requires review.</p><Action href="#lab">Generate a Proof</Action></div></div>
 </ScrollFocusSection>
}
function PrivacyComparison({sample,ledger}){
 const payment=ledger.pending||ledger.receipts[0]
 if(payment)sample=payment
 const names=payment?['Nullifier','Recipient','Binding','Issuer root','Context']:['Nullifier','Binding','Issuer X','Issuer Y','Subject','Context']
 const [pos,set]=useState(47)
 return <ScrollFocusSection id="privacy" anchor="privacyAnchor" tag="03 / Disclosure" title={<>What stays private?</>}>
 <div className="comparison panel" style={{'--pos':pos+'%'}}>
  <div className="between"><strong>Traditional disclosure</strong><strong><em>Zero-knowledge proof</em></strong></div>
  <div className="compareGrid">
   <div className="private" style={{transform:"scale("+Math.min(1,pos/40)+")",opacity:Math.min(1,pos/30)}}>{[['Identity','Demo payer'],['UPI ID','demo@synthetic'],['Amount','₹1,299.00'],['Reference','SYN-01624'],['Signature','Bank credential']].map(([k,v])=><div key={k}><small>{k}</small><span>{v}</span></div>)}</div>
   <div className="commit" style={{transform:'scale('+(1-pos/125)+')'}}><Diagram index={5}/></div>
   <div className="public"><div><small>Groth16 proof</small><code>{sample.bytes} B JSON</code></div>{names.map((k,i)=><div key={k}><small>{k}</small><code>{short(sample.report.publicSignals[i])}</code></div>)}</div>
  </div>
  <div className="handle" aria-hidden="true"><ChevronsLeftRight/></div><input type="range" min="0" max="100" value={pos} aria-label="Traditional disclosure percentage" onChange={e=>set(+e.target.value)}/>
 </div>
 <div className="between note"><p>{payment?'Phase II · Public signals from the latest verified payment. Private fields shown here are illustrations.':'Phase I · Illustrative private fields and a recorded six-signal proof. Payment proofs use five signals.'}</p><p>The verifier sees a proof and {names.length} public signals. A valid signature alone cannot establish fraud.</p></div>
 </ScrollFocusSection>
}
function ProofLaboratory({records,run,busy,status,error,ledger}){
 const [index,set]=useState(0)
 const steps=ledger.draft||ledger.receipts.length?[
 stages[0],['Witness',hosted?'Your browser prepares the synthetic signature and membership path.':'The local simulator prepares the bank signature, payment fields, holder secret and membership path.',hosted?'Browser witness':'Server-side witness'],
 ['Circuit constraints','The circuit reconstructs a settled version 2 payment and checks the bank signature and holder binding.','7,759 constraints'],
 ['Merkle membership','The issuer key and bank identifier must belong to the three-bank issuer tree.','Poseidon · depth 2'],stages[3],
 ['Verification',hosted?'SnarkJS verifies the Groth16 proof in this tab. No on-chain submission occurs.':'SnarkJS and the generated Solidity verifier check the proof. The contract requires the configured issuer root and relay context.','5 public signals'],
 ['Nullifier',hosted?'One report per payment in this session. Resetting the tab clears its history.':'The registry consumes one tag per bank and transaction, across relayer sessions.',hosted?'Session registry':'Persistent local registry']]:labStages
 const [name,text,out]=steps[index]
 return <ScrollFocusSection id="lab" anchor="labAnchor" tag="04 / Interactive laboratory" title={<>Prove a payment</>}>
  <PaymentLab ledger={ledger} disabled={busy}/><div className="lab split"><div className="choices">{steps.map(([s],i)=><button key={s} aria-pressed={i===index} onClick={()=>set(i)}><small>{pad(i+1)}</small>{s}{i===3&&steps===labStages&&<small>Concept</small>}<ArrowRight size={16}/></button>)}</div>
  <div className="panel labArt"><Diagram index={index}/><div><small>{out}</small><h3>{name}</h3><p>{text}</p></div></div></div>
  {hosted?<div className="run row"><Action href="/sandbox">Open Sandbox</Action><p>Phase I samples are recorded examples. Generate a fresh Phase II proof with a synthetic payment.</p></div>:<div className="run row"><button className="btn" disabled={busy||ledger.busy} onClick={run}><ScanLine size={18}/>{busy?'Running demo…':'Run Phase I demo'}</button><p role="status" className={error?'error':''}>{error||status||'Independent example using a fresh credential and temporary registry.'}</p></div>}
  <details><summary>Inspect latest Phase I proof and public signals · Sample {pad(records.length)}</summary><pre>{JSON.stringify(records.at(-1).report,null,2)}</pre></details>
 </ScrollFocusSection>
}
function PerformanceMeter({records,sandbox}){
 const [size,set]=useState(null)
 const n=Math.min(size??records.length,records.length),data=records.slice(-n)
 const metrics=[['proveMs','Proof generation','ms'],['verifyMs','Verification','ms'],['gas','Report gas','gas'],['bytes','Proof JSON','B']].filter(([key])=>data.every(r=>Number.isFinite(r[key])))
 const peak=Object.fromEntries(metrics.map(([key])=>[key,records.reduce((n,r)=>Math.max(n,r[key]||0),1)]))
 const mean=key=>+(data.reduce((s,r)=>s+r[key],0)/n).toFixed(2)
 return <ScrollFocusSection id="performance" anchor="meterAnchor" tag="05 / Measured performance" title={<>Verification performance</>}>
 <div className="meter panel"><div className="between"><strong>{sandbox?"Sandbox":"Phase I demo"} · Latest {n} of {records.length} samples</strong><small>{n} synthetic transaction{n>1?'s':''}</small></div>
 <div className="ruler"><input type="range" min={1} max={records.length} value={n} aria-label="Benchmark sample size" onChange={e=>set(+e.target.value)}/></div>
 <div className="stats">{metrics.map(([key,label,unit])=><div key={key}><small>{label}</small><b>{mean(key)} <small>{unit}</small></b><div className="chart">{data.map(r=><i key={r.tx} title={r[key]+' '+unit} style={{height:r[key]/peak[key]*100+'%'}}/>)}</div></div>)}</div>
 <p>{hosted&&sandbox?'Browser measurements for this tab. No transaction gas is incurred.':'Averages for the selected synthetic runs. Verification is measured off-chain. Gas covers the accepted report.'} Bars use a separate zero-based scale per metric.</p></div>
 </ScrollFocusSection>
}
function FinalProtocolSeal(){
 const dialog=useRef()
 return <footer><div id="seal"><Logo/><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" stroke="currentColor" strokeWidth="1" fill="none" pathLength="100" strokeDasharray="100"/></svg></div>
 <h2>Proof of payment.<br/><em>Identity withheld.</em></h2>
 <div className="actions"><Action href="/sandbox">Open Sandbox</Action><Action href="#lab" alt icon={ScanLine}>Generate a Proof</Action></div>
 <div className="links row"><a href={sourceURL()} target="_blank" rel="noreferrer">Read the Protocol ↗</a><button onClick={()=>dialog.current.showModal()}>Explore the Source Code ↗</button></div>
 <dialog ref={dialog}><div className="between"><strong>Protocol source</strong><button aria-label="Close" onClick={()=>dialog.current.close()}><X/></button></div>{['circuits/payment.circom','contracts/src/PaymentRegistry.sol','packages/sandbox/relay.ts','circuits/transaction.circom','circuits/lib/credential.circom','packages/sdk/index.ts','contracts/src/Reports.sol','scripts/demo.ts','tests/report.test.ts'].map(file=><a className="row" target="_blank" rel="noreferrer" href={sourceURL(file)} key={file}><Code2 size={17}/>{file}</a>)}</dialog></footer>
}
export default function Page(){
 const ledger=useLedger()
 const [records,save]=useState(samples),[busy,start]=useState(false),[status,update]=useState(''),[error,fail]=useState('')
 async function run(){
  start(true);fail('');update('Starting local demo…')
  try{
   const response=await fetch('/api/run',{method:'POST',headers:{'X-Kavach':'synthetic'}})
   if(!response.ok)throw Error(await response.text())
   const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
   let buffer='',result
   while(true){
    const {value,done}=await reader.read();if(done)break
    const lines=(buffer+value).split('\n');buffer=lines.pop()
    for(const line of lines.filter(Boolean)){
     const msg=JSON.parse(line)
     if(msg.error)throw Error(msg.error)
     if(msg.stage)update(msg.stage+'…')
     if(msg.result)result=msg.result
    }
   }
   if(!result)throw Error('The demo ended without a proof.')
   save(prev=>[...prev,result]);update('Proof verified in '+result.verifyMs+' ms. Report recorded locally. Both duplicate attempts were rejected.')
  }catch(e){fail(e.message)}finally{start(false)}
 }
 return <main><CinematicScene/><Header/><Hero ledger={ledger}/><MechanicalLogo/><ProtocolDashboard records={records} ledger={ledger}/><PrivacyComparison ledger={ledger} sample={records.at(-1)}/><ProofLaboratory {...{records,run,busy,status,error,ledger}}/><PerformanceMeter records={ledger.receipts.length?ledger.receipts.slice().reverse():records} sandbox={!!ledger.receipts.length}/><FinalProtocolSeal/></main>
}
