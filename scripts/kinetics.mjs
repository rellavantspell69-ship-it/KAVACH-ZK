import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const origin='http://127.0.0.1:'+Number(process.env.PORT||3002)
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
const mode=process.argv[2]||'field'
async function measure(p,section){
 const ms=await p.evaluate(()=>new Promise(done=>{
  const frames=[]
  function sample(t){
   frames.push(t)
   if(t-frames[0]<1500)requestAnimationFrame(sample)
   else done(frames.slice(1).map((t,i)=>t-frames[i]).sort((a,b)=>a-b))
  }
  requestAnimationFrame(sample)
 }))
 console.log(section,ms.length,'intervals, median / p95 (ms)',...[.5,.95].map(f=>ms[Math.floor(f*ms.length)].toFixed(1)))
}
try{
for(const width of [1280,390]){
 const p=await browser.newPage({viewport:{width,height:width===390?844:800}})
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,150));errors.push(m.text())}})
 await p.goto(origin)
 await p.waitForSelector('.vectorField[width]',{timeout:12000})
 await p.waitForFunction(()=>document.querySelector('.loader').hidden&&getComputedStyle(document.querySelector('.current')).opacity==='1')
 await p.mouse.move(width*.62,350)
 await measure(p,'hero '+width)
 await p.screenshot({path:'build/field-'+width+'.png'})
 await p.locator('#architecture').evaluate(e=>scrollTo(0,e.offsetTop+(e.offsetHeight-innerHeight)/2))
 await p.waitForFunction(()=>document.querySelector('#plateAnchor').style.getPropertyValue('--open')==='1')
 await p.waitForFunction(()=>document.querySelector('#plateAnchor').style.getPropertyValue('--spin')!=='')
 assert.equal(await p.locator('canvas.current').count(),1)
 if(mode!=='field'){
  const data=await (await p.request.get(origin+'/api/sandbox',{headers:{'x-kavach':'synthetic'}})).json()
  assert.equal(data.seed,461381,'Run only on the isolated test seed')
  await p.goto(origin+'/sandbox')
  await p.waitForSelector('#explorer')
  if(mode==='all'){
   const route=p.locator('.photonicRouting')
   await route.scrollIntoViewIfNeeded()
   await p.waitForSelector('[data-route="idle"]')
   for(const [amount,outcome] of [['100000','stopped'],['0.01','signed']]){
    await p.getByPlaceholder('0.00').fill(amount)
    await p.getByRole('button',{name:'Transfer funds'}).click()
    await route.scrollIntoViewIfNeeded()
    await p.waitForSelector('[data-route="'+outcome+'"]')
    assert.match(await p.locator('.feedback').innerText(),outcome==='stopped'?/Insufficient funds/:/Settled/)
    await route.screenshot({path:'build/'+outcome+'-'+width+'.png'})
   }
   console.log('declined and settled',width)
  }
  if(await p.getByText('Select for anonymous reporting').count())await p.getByText('Select for anonymous reporting').click()
  await p.getByText('Open selected payment in Proof Lab').click()
  const proof=p.locator('.proofFormation')
  await proof.scrollIntoViewIfNeeded()
  await proof.waitFor()
  await p.getByRole("button",{name:/Generate payment proof|Submit report/}).waitFor()
  if(await p.getByText('Generate payment proof',{exact:true}).count()){
   await p.getByText('Generate payment proof',{exact:true}).click()
   await proof.scrollIntoViewIfNeeded()
   await p.waitForSelector('.proofFormation[data-event="proof.started"]',{timeout:40000})
   assert.equal(await proof.getAttribute('data-seal'),'false')
   await p.screenshot({path:'build/forming-'+width+'.png'})
  }
  await p.waitForSelector('.proofFormation[data-seal="true"]',{timeout:40000})
  await proof.screenshot({path:'build/seal-'+width+'.png'})
  console.log('verified seal',width)
  if(mode==='all'){
   // A concurrent selection change must invalidate the stale operation.
   const other=data.payments.find(t=>t.status==='settled'&&!t.receipt)
   const changed=await p.request.post(origin+'/api/sandbox',{headers:{origin,'x-kavach':'synthetic'},data:{action:'select',id:other.id}})
   assert.ok(changed.ok())
   await p.getByRole('button',{name:'Submit report'}).click()
   await p.locator('#lab').getByText('Select the payment again.',{exact:true}).waitFor()
   await proof.scrollIntoViewIfNeeded()
   await p.waitForSelector('.proofFormation[data-seal="false"][data-event="report.rejected"]')
   console.log('stale selection rejected',width)
  }
 }
 await p.close()
}
assert.deepEqual(errors,[])
}finally{await browser.close()}
