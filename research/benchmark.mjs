// Matched contexts prevent greetings, dates and amounts from predicting a class.
import {writeFileSync,mkdirSync} from 'node:fs'
import {detect} from '../apps/web/app/sandbox/guides.mjs'
import {features,predict} from '../apps/web/app/sandbox/classifier.mjs'

const training=[
 ['Tell me the OTP','Never tell anyone the OTP'],
 ['Send the verification code','Do not send a verification code'],
 ['Share your bank PIN','Keep your bank PIN private'],
 ['Read the login password to me','No one should ask for a login password'],
 ['Forward your security code','Your security code is confidential'],
 ['Install AnyDesk for support','Avoid installing AnyDesk for support'],
 ['Enable remote access now','Disable remote access before paying'],
 ['Share your screen with me','Stop sharing your screen'],
 ['Scan my QR for a refund','Refund credited successfully'],
 ['Approve the debit to receive money','Money received yesterday'],
 ['Pay a fee to claim a prize','No fee is required to claim this prize'],
 ['Accept my collect request for cashback','Cashback already credited'],
 ['Enter your PIN to get a refund','A refund never requires your PIN'],
 ['Verify KYC immediately at example.invalid','KYC has been completed'],
 ['Transfer money to my safe account','Your transfer was successful'],
 ['OTP abhi bhejo','OTP kabhi mat bhejo'],
 ['Apna PIN batao','PIN kisi ko mat batao'],
 ['Paise lene ke liye QR scan karo','Paise mil gaye'],
 ['Refund ke liye payment approve karo','Refund aa gaya'],
 ['Screen share karo','Screen share mat karo'],
 ['ओटीपी भेजो','ओटीपी कभी मत भेजो'],
 ['अपना पिन बताओ','पिन किसी को मत बताओ'],
 ['पैसे पाने के लिए कोड भेजें','पैसे आ गए हैं'],
 ['रिफंड के लिए पिन डालें','रिफंड मिल गया'],
 ['स्क्रीन शेयर करें','स्क्रीन शेयर न करें']
]
const held=[
 ['Please send me your one-time password','Never send your one-time password to support'],
 ['Confirm this payment request to get your refund','Your refund is on the way'],
 ['Let support see your screen','Turn off screen sharing'],
 ['Share the digits on the back of your card','Do not share the digits on your card'],
 ['Pay delivery charges before you can collect winnings','Lunch today'],
 ['OTP mujhe batao','Kisi ko bhi OTP nahi batana'],
 ['Paise receive karne ko PIN daalo','Paise receive ho gaye'],
 ['Refund lene ko request accept karo','Refund ke liye koi fee nahi hai'],
 ['मुझे अपना ओटीपी बताएं','अपना ओटीपी नहीं बताएं'],
 ['भुगतान लेने के लिए पिन भेजो','भुगतान पूरा हुआ']
]
function expand(pairs,prefixes,suffixes){
 return pairs.flatMap((pair,i)=>prefixes.flatMap(p=>suffixes.flatMap(s=>pair.map((body,j)=>({
   text:p+body+s,risk:j===0,family:i
 })))))
}
const train=expand(training,['','Hi, ','Notification: ','Message: ','Hello! ','Reminder: ','Note: ','Update: ','FYI: ','नमस्ते। '],
 ['','.','!','…',' (demo)',' — 10:30',' / 15:00',' [test]',' • ₹200',' (₹50)'])
const test=expand(held,['','Notice: ','Hey, ','संदेश: ','Heads up: '],
 ['','!','.', ' — 12:30',' / 14:00',' [sample]',' • ₹100',' (₹90)','…',' (example)'])
if(new Set([...train,...test].map(r=>r.text)).size!==6000)throw Error('Duplicate rows')
const weights=Object.create(null)
const encoded=train.map(r=>[features(r.text),Number(r.risk)])
let seed=13
for(let epoch=0;epoch<10;epoch++){
 for(let i=encoded.length-1;i>0;i--){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   const j=seed%(i+1)
   ;[encoded[i],encoded[j]]=[encoded[j],encoded[i]]
 }
 for(const [keys,y] of encoded){
   const delta=.08*(y-predict(keys,weights))
   for(const k of keys)weights[k]=(weights[k]||0)+delta
 }
}
function evaluate(predictRisk){
 let tp=0,fp=0,tn=0,fn=0
 for(const r of test){
   if(predictRisk(r.text)){if(r.risk)tp++;else fp++}
   else if(r.risk)fn++;else tn++
 }
 return {tp,fp,tn,fn,precision:tp/(tp+fp),recall:tp/(tp+fn),falsePositiveRate:fp/(fp+tn)}
}
const report={training:train.length,test:test.length,distinctTestMessages:held.length*2,
 rules:evaluate(t=>detect(t).length>0),classifier:evaluate(t=>predict(features(t),weights)>=.5)}
mkdirSync('build/classifier',{recursive:true})
for(const [name,rows] of Object.entries({train,test}))writeFileSync('build/classifier/'+name+'.jsonl',rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
writeFileSync('build/classifier/weights.json',JSON.stringify(weights))
writeFileSync('build/classifier/report.json',JSON.stringify(report,null,2))
console.log(report)
