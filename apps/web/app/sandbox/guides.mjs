export const guides = [
  {id:'secret', title:'Request for a secret', pattern:/\b(?:send|share|tell|enter|give|forward|dictate|read out|batao|bhejo)\b[^.!?;]{0,45}?\b(?:otp|pin|password|cvv|login code|security code)\b|\b(?:otp|pin|password|cvv|code)\b[^.!?;]{0,25}?\b(?:bhejo|batao|share karo|daalo)\b|(?:ओटीपी|पिन|पासवर्ड).{0,20}?(?:बताओ|भेजो|बताएं|भेजें)/iu, advice:'Keep the code private. End the conversation and verify the request independently.'},
  {id:'collect',title:'Payment approval to receive money',pattern:/(?:refund|receive|cashback|paise lene|रिफंड|पैसे पाने)[^.!?;]{0,70}?(?:qr|scan|pin|approve|collect|accept (?:the |this )?(?:payment |debit )?request|स्कैन|पिन)|(?:scan|approve|enter (?:your )?pin|accept (?:this |the )?payment request)[^.!?;]{0,70}?(?:receive|refund|cashback|paise lene)/iu,advice:'Check the direction of payment in your app. Decline unexpected debit requests.'},
  {id:'account',title:'Account verification pressure',pattern:/\b(?:kyc|suspend(?:ed)?|blocked|deactivate|band ho|verify your account)\b|केवाईसी/iu,advice:'Open the official banking app independently to check account notices.'},
  {id:'remote',title:'Remote access',pattern:/anydesk|teamviewer|screen shar\w*|share (?:your )?screen|remote access|control your device|स्क्रीन शेयर/iu,advice:'Decline remote access and stop screen sharing before opening a payment app.'},
  {id:'link',title:'External link',pattern:/(?:https?:\/\/|www\.|bit\.ly\/)[^\s]+/iu,advice:'Avoid following links in unexpected payment messages.'},
  {id:'urgent',title:'Time pressure',pattern:/\b(?:urgent(?:ly)?|immediately|abhi|turant|within \d+ minutes|expires? today)\b|तुरंत/iu,advice:'Pause and verify the request through an independent channel.'}
]

// Keep offsets in the original text, including across Unicode normalization.
function normalize(input) {
  let text=''
  const offsets=[]
  let i=0
  for(const ch of input){
    const value=ch.normalize('NFKC').replace(/\s/g,' ').replace(/[\u200b-\u200d\ufeff]/g,'')
    text+=value
    for(let j=0;j<value.length;j++) offsets.push(i)
    i+=ch.length
  }
  offsets.push(i)
  return {text,offsets}
}

export function inspect(input) {
  const {text,offsets}=normalize(input)
  const found=[]
  for(const guide of guides){
    for(const m of text.matchAll(new RegExp(guide.pattern.source,'giu'))){
      const before=text.slice(0,m.index).split(/[.!?;,]|\b(?:but|instead|then)\b/iu).pop()
      const negated=/(?:\b(?:never|avoid|do not|don['’]t|stop|mat|nahi)\b|मत|नहीं)\s+(?:(?:ever|please|your|कभी)\s+)?$/iu.test(before)
      const internal=/(?:\b(?:mat|never|nahi|do not|don['’]t)\b|मत|नहीं)/iu.test(m[0])
      if(['secret','collect','remote'].includes(guide.id)&&(negated||internal))continue
      if(guide.id==='account'&&/^kyc$/i.test(m[0])&&/^\s+(?:complete[d]?|verified|approved)\b/i.test(text.slice(m.index+3)))continue
      found.push({id:guide.id,start:offsets[m.index],end:offsets[m.index+m[0].length]})
      break
    }
  }
  return found
}
export const detect=input=>inspect(input).map(hit=>hit.id)
export const critical=id=>['remote','secret','collect'].includes(id)
export function level(ids){
  if(ids.some(critical)||ids.includes('account')&&ids.includes('link'))return 'High concern'
  return ids.length?'Review recommended':'No matching signals'
}
