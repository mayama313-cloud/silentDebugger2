import { clamp,min,max,cos,sin } from './space.js'

export const parry={raise:.08,window:.23,lower:.17,stop:.5,mult:2,cd:1.65}
export const dash={trail:.46,speed:19.7,up:2.25,cd:3.4}
export const forms={
 c:{stagger:1.65,name:'ハサミムシ',hp:264,speed:3.16,radius:.47,reach:3.1,height:.68,half:.59,hit:.66,damage:11,cool:1.36,wind:.48},
 w:{stagger:2.25,name:'漂泳体',hp:417,speed:2.14,radius:.48,reach:15,height:1.97,half:.84,hit:.64,damage:13,cool:2.7,wind:.68},
 h:{stagger:2.4,name:'甲殻兵',hp:966,speed:1.83,radius:.63,reach:7.4,height:1.14,half:1.14,hit:.81,damage:22,cool:2.8,wind:.86},
 b:{stagger:2.65,name:'擬声体  ／  ECHO',hp:11250*2,breakRatio:.2,down:5,diveTime:7,sink:.55,warning:.84,surface:.23,diveDamage:20,diveRadius:2.4,diveInterval:11,speed:2.05,radius:1.03,reach:26,height:1.72,half:1.6,hit:1.19,damage:15,cool:2.14,wind:.94},
 o:{stagger:1.95,name:'射眼虫',hp:324,speed:2.76,radius:.47,reach:6.7,height:1.16,half:.84,hit:.54,damage:30,cool:2.94,wind:.77},
 s:{stagger:3.15,name:'盾骸',hp:1470,speed:1.06,radius:.73,reach:3.62,height:1.32,half:1.28,hit:.84,damage:24,cool:2.92,wind:1.04,armor:.32},
 l:{stagger:2.7,name:'赤線鳥',hp:510,speed:2.3,radius:.5,reach:28,minRange:6.4,height:1.74,half:1.06,hit:.62,damage:20,cool:3.25,wind:1.18},
 m:{stagger:2.25,name:'脈根',hp:648,speed:1.48,radius:.57,reach:16,height:.82,half:.79,hit:.79,damage:18,area:2.13,cool:2.6,wind:1.25},
 r:{stagger:2.35,name:'鎖喉',hp:820,speed:2.35,radius:.53,reach:11,height:1.41,half:1.26,hit:.66,damage:14,cool:2.8,wind:.91},
 n:{name:'卵嚢',hp:204,speed:0,radius:.55,height:1,half:1.08,hit:.8}
}

export function diveRemaining(e){
 const def=forms[e.kind]
 return def.diveTime+def.sink-e.dive.time
}

export function guardPose(p){
 const k=clamp(p.guard?1-(p.guard-parry.window)/parry.raise:p.lower/parry.lower)
 return k*k*(3-2*k)
}

export function stagger(e,down=false){
 if(!e||!e.hp||e.dive||e.disabled?.down)return
 const spec=forms[e.kind],duration=down?spec.down:spec.stagger
 if(!duration)return
 e.disabled={left:duration,duration,down}
 e.wind=e.charge=e.stun=0
 e.lock=null
 e.cool=max(e.cool,.55)
}

export function staggerPose(e){
 const state=e.disabled
 if(!state)return 0
 const {duration,left,down}=state
 const k=clamp(min((duration-left)/(down?.81:.28),left/(down?.83:.32)))
 return k*k*(3-2*k)
}

export function trackWeak(sim,e,damage){
 const spec=forms[e.kind]
 if(!spec.breakRatio||e.disabled?.down||!e.hp)return
 e.weakTotal=(e.weakTotal||0)+damage
 if(e.weakTotal>=spec.hp*spec.breakRatio){
  e.weakTotal=0
  stagger(e,true)
  sim.shake(.89);sim.sound('collapse',e)
 }
}

export function damageScale(e,source){
 const armor=forms[e.kind].armor
 const front=armor&&((source.x-e.x)*sin(e.yaw)-(source.z-e.z)*cos(e.yaw)>0)
 return (front?armor:1)*(e.disabled?parry.mult:1)
}
