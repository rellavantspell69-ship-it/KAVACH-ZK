export function features(text){
 const words=text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}]+/gu)||[]
 const keys=new Set(['bias'])
 words.forEach((word,i)=>{
   keys.add('w:'+word)
   if(i)keys.add('b:'+words[i-1]+' '+word)
 })
 return [...keys]
}
export function predict(keys,weights){
 const z=keys.reduce((sum,key)=>sum+(weights[key]||0),0)
 return 1/(1+Math.exp(-z))
}
