export const guides = [
  {id:'secret', title:'Request for a secret', pattern:/\b(?:send|share|tell|enter|give|batao|bhejo)\b.{0,45}\b(?:otp|pin|password|cvv)\b|\b(?:otp|pin|password|cvv)\b.{0,25}\b(?:bhejo|batao|share karo)\b/u, advice:'Keep the code private. End the conversation and verify the request independently.'},
  {id:'collect',title:'Payment approval to receive money',pattern:/(refund|receive|cashback|paise lene).{0,70}(qr|scan|pin|approve|collect)|(scan|approve|enter pin).{0,70}(receive|refund|cashback|paise lene)/u,advice:'Check the direction of payment in your app. Decline unexpected debit requests.'},
  {id:'account',title:'Account verification pressure',pattern:/\b(kyc|suspend|blocked|deactivate|band ho|verify your account)\b/u,advice:'Open the official banking app independently to check account notices.'},
  {id:'remote',title:'Remote access',pattern:/anydesk|teamviewer|screen shar|share (your )?screen|remote access/u,advice:'Decline remote access and stop screen sharing before opening a payment app.'},
  {id:'link',title:'External link',pattern:/https?:\/\/|www\.|bit\.ly\//u,advice:'Avoid following links in unexpected payment messages.'},
  {id:'urgent',title:'Time pressure',pattern:/\b(urgent|immediately|today|abhi|turant|within \d+ minutes)\b/u,advice:'Pause and verify the request through an independent channel.'}
]
export function detect(input){
  const text=input.normalize('NFKC').toLowerCase().replace(/\s+/g,' ')
  return guides.filter(g=>g.pattern.test(text)).map(g=>g.id)
}
export function level(ids){
  if(ids.some(id=>['remote','secret','collect'].includes(id)) || ids.includes('account') && ids.includes('link')) return 'High concern'
  return ids.length?'Review recommended':'No matching signals'
}
