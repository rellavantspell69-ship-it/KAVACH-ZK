import {guides,level} from '../../sandbox/guides.mjs'

export async function analyze(ids){
  if(!Array.isArray(ids)||ids.length>guides.length||new Set(ids).size!==ids.length ||
    ids.some(id=>!guides.some(g=>g.id===id))) throw new TypeError('Invalid signals')
  const matches=guides.filter(g=>ids.includes(g.id))
  const result={level:level(ids),priority:matches[0]?.id??null,mode:'rules'}
  if(!matches.length || !process.env.UNSLOTH_API_KEY) return result
  const context=matches.map(({id,title,advice})=>({id,title,advice}))
  try{
    const response=await fetch('http://127.0.0.1:8888/v1/chat/completions',{
      method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(45000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+process.env.UNSLOTH_API_KEY},
      body:JSON.stringify({model:'unsloth/gemma-4-E2B-it-GGUF',temperature:0,max_tokens:96,
        chat_template_kwargs:{enable_thinking:false},
        messages:[{role:'user',content:'Choose the most urgent protective action from these matched payment safety guides. Return only its id, no explanation. '+JSON.stringify(context)}]})
    })
    if(!response.ok)return result
    const priority=(await response.json()).choices[0].message.content.trim().replace(/^["`]|["`]$/g,'')
    if(ids.includes(priority))return {...result,priority,mode:'gemma'}
  }catch{/* Never log input or upstream errors. */}
  return result
}
