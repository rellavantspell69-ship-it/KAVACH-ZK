import {hosted} from '../runtime'
import {useState} from 'react'
import {guides,detect,level} from './guides.mjs'

export default function Analyzer(){
 const [value,setValue]=useState('')
 const [result,setResult]=useState(null)
 const [busy,setBusy]=useState(false)
 function change(text){setValue(text);setResult(null)}
 async function check(){
   const ids=detect(value)
   const base={ids,mode:'rules'}
   setResult(base)
   if(hosted||!ids.length)return
   setBusy(true)
   try{
     const response=await fetch('/api/advice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(ids),signal:AbortSignal.timeout(48000)})
     if(response.ok)setResult({...base,...await response.json()})
   }catch{/* Keep local guidance visible. */}
   finally{setBusy(false)}
 }
 const matches=guides.filter(g=>result?.ids.includes(g.id))
 const rank=g=>['secret','remote','collect'].includes(g.id)?0:g.id===result?.priority?1:2
 return <section id="advice">
  <div className="tag">{hosted?'Browser rules':'Local intelligence'} · Synthetic examples only</div>
  <h2>Check a <em>message.</em></h2>
  <p>{hosted?'This demo checks six patterns in your browser.':'Only warning labels go to local AI.'} Your text stays in this tab. No report is filed.</p>
  <textarea aria-label="Synthetic payment message" maxLength={1500} disabled={busy} value={value} onChange={e=>change(e.target.value)} placeholder="Paste a fictional payment request…" />
  <div className="actions">
    <button disabled={busy||!value.trim()} onClick={check}>Check message ↗</button>
    <button disabled={busy} onClick={()=>change('Your KYC expires today. Share OTP immediately at https://example.invalid')}>Try example</button>
    <button disabled={busy} onClick={()=>change('')}>Clear</button>
  </div>
  <div role="status">
   {result&&<><h3>{level(result.ids)}</h3>
    <p>{busy?'Checking local guidance…':result.mode==='gemma'?'Local Gemma selection · Critical warnings pinned':'Rules only'} · This check cannot establish fraud or safety.</p>
    {matches.sort((a,b)=>rank(a)-rank(b)).map(g=><article key={g.id}><strong>{g.title}</strong><p>{g.advice}</p><small>Kavach research guide · {g.id}</small></article>)}
   </>}
  </div>
  <details><summary>Model research · Separate experiment</summary>
    <p>A Qwen adapter classified 14 of 16 synthetic examples correctly. It missed one suspicious request and flagged one benign message. This small test does not measure real-world accuracy. The adapter does not run in this checker.</p>
    <a href="https://github.com/rellavantspell69-ship-it/KAVACH-ZK/tree/main/research">View training data and results ↗</a>
  </details>
 </section>
}
