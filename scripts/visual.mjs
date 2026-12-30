import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {PNG} from 'pngjs'


mkdirSync('build',{recursive:true})
const origin='http://localhost:3001'
const browser=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome'})
const errors=[]
async function open(width=1280,height=800,reducedMotion='no-preference'){
 const p=await browser.newPage({viewport:{width,height},reducedMotion})
 p.setDefaultTimeout(12000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto(origin)
 await p.waitForSelector('html[data-cinema] canvas.current[width]')
 await p.evaluate(()=>document.fonts.ready)
 return p
}
async function painted(p){
 await p.waitForFunction(()=>{
  const c=document.querySelector('canvas.current')
  if(!c||getComputedStyle(c).pointerEvents!=='none'||getComputedStyle(c).opacity<.95)return false
  const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  let lit=0
  for(let i=1;i<pixels.length;i+=64)if(pixels[i]>120&&pixels[i+2]>55)lit++
  return lit>40
 })
}
try{
 const p=await open()
 await p.waitForSelector('.loader[hidden] polygon[points]',{state:'attached'})
 assert.match(await p.locator('.loader svg').getAttribute('style'),/translate/)
 await painted(p)
 assert.equal(await p.locator('h1').count(),1)
 await p.waitForSelector('canvas.vectorField[width]')
 assert.equal(await p.locator('.vectorField').evaluate(e=>getComputedStyle(e).pointerEvents),'none')
 await p.locator('#glass').hover({position:{x:60,y:50}})
 await p.waitForFunction(()=>document.querySelector('.window').style.transform.includes('rotateY'))
 const active=await p.locator('.node.on').getAttribute('id')
 await p.waitForFunction(id=>document.querySelector('.node.on').id!==id,active)
 await p.waitForSelector('.flowing .packet',{state:'attached'})
 if(await p.locator('[aria-label*="Show sandbox progress"]').count()){
  await p.getByLabel('Show sandbox progress').click()
  assert.equal(await p.getByLabel('Show illustrative workflow').innerText(),'Sandbox')
  await p.getByLabel('Show illustrative workflow').click()
 }
 // Confirm the canvas continues drawing after the CSS reveal finishes.
 const particleFrame=()=>p.locator('canvas.current').evaluate(c=>{
  const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  let brightness=0
  for(let i=1;i<pixels.length;i+=16)brightness+=pixels[i]
  return brightness
 })
 const first=await particleFrame()
 await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))))
 assert.notEqual(await particleFrame(),first)
 await p.screenshot({path:'build/hero.png'})
 await p.locator('nav a[href="#architecture"]').click()
 await p.locator('#architecture .choices button').nth(1).click()
 await p.waitForFunction(()=>parseFloat(document.querySelector('#plateAnchor').style.getPropertyValue('--spin'))>1)
 await p.waitForFunction(()=>document.querySelector('#plateAnchor').style.getPropertyValue('--open')==='1')
 await painted(p)
 await p.screenshot({path:'build/architecture.png'})
 for(const id of ['dashboard','privacy','lab','performance']){
  await p.locator('#'+id).evaluate(e=>e.scrollIntoView())
  await p.waitForFunction(id=>document.getElementById(id).style.getPropertyValue('--focus')==='1',id)
  await painted(p)
 }
 await p.evaluate(()=>scrollTo(0,document.body.scrollHeight))
 await p.waitForFunction(()=>document.querySelector('#seal').style.getPropertyValue('--seal')==='1')
 console.log('Passed ring, glass, animated workflow, rotor, light stream, reveals and seal')
 await p.locator('header a[href="/sandbox"]').click()
 await p.waitForSelector('.sandbox #explorer')
 await p.waitForSelector('.sandbox #explorer .tag')
 assert.equal(await p.locator('.current').count(),0)
 await p.locator('a.brand').click()
 await painted(p)
 assert.equal(await p.locator('canvas.current').count(),1)
 await p.close()
 console.log('Passed sandbox navigation and scene remount')
 const still=await open(1280,800,'reduce')
 await painted(still)
 assert.equal(await still.locator('.loader').isVisible(),false)
 assert.equal(await still.locator('.spinControl').isVisible(),false)
 // Stable rendered crop from af99363. Omit live ledger text and moving sparks.
 const clip={x:510,y:140,width:120,height:490}
 const expected=PNG.sync.read(readFileSync('tests/visual/phase1-light.png'))
 const actual=PNG.sync.read(await still.screenshot({clip}))
 let difference=0
 for(let i=0;i<expected.data.length;i++)difference+=Math.abs(expected.data[i]-actual.data[i])
 const mean=difference/expected.data.length
 console.log('Phase I light snapshot mean channel difference',mean)
 assert.ok(mean<6)
 const field=()=>still.locator('.vectorField').evaluate(c=>c.toDataURL())
 const before=await field()
 await still.mouse.move(200,220)
 assert.ok(before===await field(),'Reduced motion must keep the field static')
 await still.close()
 const mobile=await open(390,844)
 await painted(mobile)
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await mobile.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished)))
 await mobile.screenshot({path:'build/mobile.png'})
 await mobile.getByLabel('Menu',{exact:true}).click()
 await mobile.locator('nav a[href="#lab"]').click()
 await mobile.waitForFunction(()=>document.querySelector('#lab').style.getPropertyValue('--focus')==='1')
 await painted(mobile)
 await mobile.close()
 assert.deepEqual(errors,[])
 console.log('Passed reduced motion, mobile navigation and console checks')
 // An intentionally failed first boot must recover without another user action.
 const retry=await browser.newPage()
 let visits=0,blocked=0
 await retry.route('**/*',route=>{
  const req=route.request()
  if(req.isNavigationRequest())visits++
  if(visits===1&&req.resourceType()==='script'){blocked++;return route.abort()}
  return route.continue()
 })
 await retry.goto(origin)
 await retry.waitForSelector('html[data-cinema] canvas.current[width]',{timeout:15000})
 assert.ok(blocked>0)
 assert.equal(visits,2)
 await painted(retry)
 console.log('Passed startup recovery after blocked scripts')
}finally{await browser.close()}
