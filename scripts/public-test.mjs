import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {resolve,sep,extname} from 'node:path'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const root=readFileSync('build/public-path.txt','utf8').trim()
assert.ok(!existsSync(resolve(root,'api')))
const server=createServer((req,res)=>{
 let path=new URL(req.url,'http://localhost').pathname
 if(path==='/sandbox')path+='/'
 if(path.endsWith('/'))path+='index.html'
 const file=resolve(root,'.'+decodeURIComponent(path))
 const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.woff2':'font/woff2','.wasm':'application/wasm','.json':'application/json','.svg':'image/svg+xml'}
 if(!file.startsWith(root+sep)||!existsSync(file)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream')
 res.end(readFileSync(file))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const origin='http://127.0.0.1:'+server.address().port
const b=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome'})
const errors=[]
try{
 for(const width of [1280,390]){
  const c=await b.newContext({viewport:{width,height:840}})
  const p=await c.newPage()
  p.setDefaultTimeout(35000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  c.on('request',r=>{if(r.method()!=='GET'||r.url().includes('/api/')||!r.url().startsWith(origin)&&!r.url().startsWith('blob:'))errors.push('Unexpected request '+r.method())})
  await p.addInitScript(()=>{window.lcp=0;new PerformanceObserver(l=>window.lcp=l.getEntries().at(-1).startTime).observe({type:'largest-contentful-paint',buffered:true})})
  await p.goto(origin)
  await p.waitForSelector('.current[width]')
  await p.waitForTimeout(2900)
  console.log(width,'LCP',await p.evaluate(()=>window.lcp))
  await p.screenshot({path:'build/public-hero-'+width+'.png'})
  await p.locator('header a[href="/sandbox"]').click()
  await p.waitForSelector('#explorer')
  await p.screenshot({path:'build/public-bank-'+width+'.png'})
  await p.getByText('Try example',{exact:true}).click()
  await p.getByRole('button',{name:/Check message/}).click()
  await p.locator('#advice').getByText('High concern').waitFor()
  assert.equal(await p.locator('#advice article').count(),4)
  assert.match(await p.locator('#advice [role=status]').innerText(),/Rules only/)
  await p.getByRole('button',{name:'Clear',exact:true}).click()
  const pay=async value=>{
   await p.getByPlaceholder('0.00').fill(value)
   await p.getByRole('button',{name:'Transfer funds'}).click()
  }
  await pay('2000')
  await p.locator('.feedback').getByText(/Insufficient funds/).waitFor()
  await pay('12.34')
  await p.getByText('View receipt ↓').click()
  await p.getByRole('button',{name:'Verify & view credential'}).click()
  await p.getByText(/Signature verified/).waitFor()
  await p.getByText('Select for anonymous reporting').click()
  await p.getByText('Open selected payment in Proof Lab').click()
  await p.getByText('Generate payment proof',{exact:true}).click()
  await p.getByText('Save session report').waitFor()
  await p.reload()
  await p.locator('.proofFormation').scrollIntoViewIfNeeded()
  await p.waitForSelector('.proofFormation[data-seal="true"]')
  await p.screenshot({path:'build/public-proof-'+width+'.png'})
  await p.getByText('Save session report').click()
  await p.getByText('View receipt',{exact:false}).first().waitFor()
  await p.reload()
  await p.getByText('Tab reports · 1').waitFor()
  const other=await c.newPage()
  await other.goto(origin+'/sandbox/')
  await other.getByText(/0 transactions/).waitFor()
  assert.equal(await other.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  await c.close()
  console.log('Signed, verified, restored, saved and isolated',width)
 }
 assert.deepEqual(errors,[])
}finally{await b.close();server.close()}
