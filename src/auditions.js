// Sound check only. These actions do not touch ammunition, unlocks or saves.
function burst(gun,n,interval,delay=0){
 const events=[]
 for(let i=0;i<n;i++){
  const t=delay+i*interval
  events.push([t,gun])
  if(gun==='rifle'||i%3===0)events.push([t+.38,'casing',.152,.37])
 }
 return events
}
const shots=[...burst('rifle',1,.1),...burst('rifle',6,.1,.973)]
export const auditions={
 rifle:{title:'マシンガン ／ 通路',room:'hall',events:shots},
 cargo:{title:'マシンガン ／ 貨物庫',room:'cargo',events:shots},
 reload:{title:'マガジン交換',room:'lab',events:[[0,'reload0'],[1.44,'bolt']]},
 step:{title:'足音 ／ 通路 → 金属床',room:'hall',events:Array.from({length:8},(_,i)=>[i*.372,i<4?'step':'stepGrate',.8])},
 vent:{title:'換気口の襲撃',room:'freight',events:[[0,'rattle',.61,-.73],[.88,'vent',.78,-.71],[.95,'snarl',.81,-.68],[1.54,'clatter',.67,-.35],[1.99,'clatter',.79,-.19]]},
 laser:{title:'貫通レーザー',room:'lab',events:[[0,'laser'],[.673,'laser']]},
 chain:{title:'ガトリング',room:'cargo',events:[[0,'spin',.72],...burst('chain',19,.051,.234)]},
 impacts:{title:'命中 ／ KR・VX・GA・RL',room:'hall',events:[0,1,2,3].map(i=>[i*.6,'impact'+i])},
 counter:{title:'パリィ → 弱点刺突',room:'lab',events:[[0,'parry'],[.68,'slash'],[.82,'gouge'],[.82,'pierce',.58]]},
 rocket:{title:'ロケットランチャー',room:'core',events:[[0,'rocket'],[.653,'blast',.78,.185]]}
}

