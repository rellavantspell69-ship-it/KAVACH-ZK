import {useState} from 'react'
import {ArrowUpRight, LockKeyhole, ScanLine, ShieldCheck} from 'lucide-react'
import {hosted} from '../runtime'
import {guides,inspect,level,critical} from './guides.mjs'
import './intelligence.css'

const examples=[
  'Your KYC expires today. Share OTP immediately at https://example.invalid',
  'Refund pending, accept the payment request first.',
  'Bank verification ke liye OTP mujhe bhejo.',
  'पैसे पाने के लिए पिन डालें।',
  'Never share your OTP.'
]

function Seal(){
  return <svg className="labSeal" viewBox="-90 -90 180 180" aria-hidden="true">
    {Array.from({length:36},(_,i)=><ellipse key={i} rx="81" ry="43" transform={'rotate('+i*5+')'}/>)}
    <path d="M0 -31 L26 -21 V-2 Q26 17 0 32 Q-26 17 -26 -2 V-21 Z M-11 0 L-3 9 L14 -10" strokeWidth="2.4"/>
  </svg>
}

export default function Analyzer(){
  const [value,setValue]=useState('')
  const [result,setResult]=useState(null)
  const [busy,setBusy]=useState(false)
  const [active,select]=useState(null)
  const [sample,setSample]=useState(0)
  function change(text){setValue(text);setResult(null);select(null)}
  async function check(){
    const hits=inspect(value)
    const ids=hits.map(h=>h.id)
    const base={hits,ids,mode:'rules'}
    setResult(base)
    select(ids[0])
    if(hosted||!ids.length)return
    setBusy(true)
    try{
      const response=await fetch('/api/advice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(ids),signal:AbortSignal.timeout(45000)})
      if(response.ok)setResult({...base,...await response.json()})
    }catch{/* Browser rules remain available without Studio. */}
    finally{setBusy(false)}
  }
  const current=result?.hits.find(h=>h.id===active)
  const rank=g=>critical(g.id)?0:g.id===result?.priority?1:2
  const matches=guides.filter(g=>result?.ids.includes(g.id)).sort((a,b)=>rank(a)-rank(b))
  const high=result&&level(result.ids)==='High concern'
  return <section id="advice" aria-labelledby="labTitle">
    <div className="labMast"><ScanLine size={18}/>Kavach / Intelligence Lab <span>Synthetic examples only</span></div>
    <h2 id="labTitle">Inspect a payment request</h2>
    <div className="labGrid">
      <div className="labInput">
        <div className="labLine"><label htmlFor="message">Message</label><small>{value.length} / 1500</small></div>
        <textarea id="message" aria-label="Synthetic payment message" spellCheck={false} autoComplete="off" maxLength={1500} disabled={busy} value={value} onChange={e=>change(e.target.value)} placeholder="Paste a fictional message or try an example…"/>
        <div className="labControls">
          <button disabled={busy||!value.trim()} onClick={check}>Check message <ArrowUpRight size={17}/></button>
          <button disabled={busy} onClick={()=>{change(examples[sample]);setSample((sample+1)%examples.length)}}>{sample?'Next example':'Try example'}</button>
          <button disabled={busy} onClick={()=>{change('');setSample(0)}}>Clear</button>
        </div>
        <p className="labPrivacy"><LockKeyhole size={15}/>{hosted?'Your message stays in this tab. Six rules run in your browser.':'Your message stays in this tab. Only matched labels go to the local server.'} No report is filed.</p>
        {current&&<div className="labExcerpt"><small>Selected evidence</small><blockquote>{value.slice(0,current.start)}<mark>{value.slice(current.start,current.end)}</mark>{value.slice(current.end)}</blockquote></div>}
      </div>
      <div className="labResult">
        {!result?<div className="labEmpty"><Seal/><h3>What to look for</h3><p>Check for requests for secret codes, payment approvals, account pressure, remote access, links and urgent deadlines.</p></div>:<>
          <div role="status"><div className="labLine"><h3 className={high?'labHigh':''}>{level(result.ids)}</h3><small>{matches.length} / 6 signals</small></div>
            <p>{busy?'Ranking guidance locally…':result.mode==='gemma'?'Browser rules · Gemma ranked the guidance':'Rules only'} · This check cannot establish fraud or safety.</p>
          </div>
          {matches.map((g,i)=><article key={g.id}>
            <button aria-expanded={active===g.id} onClick={()=>select(active===g.id?null:g.id)}>
              <span>0{i+1}</span><strong>{g.title}</strong><span aria-hidden="true">{active===g.id?'−':'+'}</span>
            </button>
            {active===g.id&&<div><q>{value.slice(current.start,current.end)}</q><p>{g.advice}</p></div>}
          </article>)}
          {!matches.length&&<p className="labNote">The rules may miss unfamiliar wording. Verify unexpected requests through a channel you already trust.</p>}
        </>}
      </div>
    </div>
    <details><summary><ShieldCheck size={18}/> Model research · Separate experiment</summary>
      <p>The Qwen adapter classified 14 of 16 synthetic examples correctly. It missed one suspicious request and flagged one benign message. This small test cannot measure real-world accuracy. The checker above does not use this adapter.</p>
      <a href="https://github.com/rellavantspell69-ship-it/KAVACH-ZK/tree/main/research">View training data and results ↗</a>
    </details>
  </section>
}
