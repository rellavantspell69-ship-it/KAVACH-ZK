type Route = {from:string,to:string}
export type Signal =
 | ({type:'transaction.created'|'transaction.completed'|'transaction.failed'|'credential.issued'} & Route)
 | {type:'credential.selected'|'witness.started'|'witness.prepared'|'circuit.executed'|'proof.started'|'proof.generated'|'verification.started'|'proof.verified'|'proof.rejected'|'report.rejected'|'report.submitted'|'report.duplicate'|'registry.updated'|'intelligence.received'|'shard.rebalanced'|'risk.detected'|'proof.reset'}

type Listener=(event:Signal)=>void
const listeners=new Set<Listener>()
export function observe(listener:Listener){
 listeners.add(listener)
 return ()=>{listeners.delete(listener)}
}
// One-way and ephemeral. Never forward an operation object, error text or witness.
export function emit(event:Signal){
 const signal:Signal='from' in event?{type:event.type,from:event.from,to:event.to}:{type:event.type}
 for(const listener of listeners){
  try{listener(Object.freeze(signal))}catch{ /* Visual faults cannot fail a transaction. */ }
 }
}
const progress:Record<string,Exclude<Signal,Route>['type']>={
 'Credential selected':'credential.selected',
 'Preparing witness':'witness.started',
 'Witness prepared':'witness.prepared',
 'Circuit executed':'circuit.executed',
 'Generating proof':'proof.started',
 'Proof generated':'proof.generated',
 'Verifying proof':'verification.started'
}
// Success is emitted by the caller only after the final result arrives.
export function announce(stage:string){
 if(Object.hasOwn(progress,stage))emit({type:progress[stage]})
}

export function quality(width:number,cores:number,frameMs:number){
 if(cores<=2||frameMs>42)return 0
 if(width<760||cores<=6||frameMs>24)return 1
 return 2
}
