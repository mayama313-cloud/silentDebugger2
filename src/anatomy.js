import { forms,diveRemaining,staggerPose } from './combat.js'
import { Group,Vector3 } from 'three'
import { PI,cos,sin,min,max,mix,clamp } from './space.js'

// Ship-space joint pivots, organ offset, radius, damage and blade twist.
export const anatomy={
 o:{body:'socket',joint:'globe',pivot:[0,.12,-.32],offset:[0,0,-.06],r:.276,mult:2.6,twist:.92},
 s:{body:'bulwark',offset:[0,.21,.66],r:.448,mult:4.8,twist:-1.37},
 l:{body:'spire',offset:[0,.41,-.354],r:.214,mult:3.1,twist:1.19},
 m:{body:'bloom',offset:[0,.484,-.223],r:.264,mult:2.95,twist:-1.15},
 r:{body:'throat',offset:[0,-.24,-.42],r:.263,mult:2.8,twist:1.6},
 c:{body:'breath',joint:'head',pivot:[0,.03,-.427],offset:[0,.124,-.247],r:.192,mult:2.55,twist:-1.2},
 w:{body:'float',offset:[0,.034,-.49],r:.205,mult:2.85,twist:.92},
 h:{body:'heavy',offset:[0,-.177,-.409],r:.242,mult:2.75,twist:1.36},
 b:{body:'float',joint:'heart',pivot:[0,0,-.573],offset:[0,0,-.205],r:.33,mult:2.34,twist:-1.52}
}
export function animate(obj,e,t,rage){
 const {phase:f,side:s}=obj.userData
 const walk=e.phase||0,wind=e.wind||0,cycle=sin(walk+f),hit=e.flash>0?e.flash/.087:0
 const shake=sin(t*6.35+f)
 switch(obj.name){
  case 'socket':obj.rotation.z=.065*sin(walk);obj.position.y=.042*shake;break
  case 'globe':
   obj.position.z=-anatomy.o.pivot[2]+wind*wind*.29
   obj.scale.setScalar(e.regrow?clamp(1-e.regrow/.92):1+.27*wind)
   break
  case 'bulwark':obj.rotation.x=-.28*wind+.08*hit;obj.position.y=.053*sin(walk);break
  case 'spire':obj.rotation.y=.046*shake*(1-wind);obj.rotation.x=-.14*wind;break
  case 'bloom':obj.scale.setScalar(1+.046*shake+.15*wind);break
  case 'throat':obj.rotation.x=-.19*wind;obj.position.y=.054*sin(walk);break
  case 'lash':obj.rotation.y=s*(.17*shake+.53*wind);obj.rotation.x=.2*sin(walk+f);break
  case 'breath':
   obj.position.y=.028*sin(t*4.15)+.032*sin(walk*2)-wind*.155+hit*.087
   obj.rotation.x=wind*.35-hit*.27;obj.rotation.z=.041*sin(walk)
   break
  case 'leg':obj.rotation.y=.281*cycle*s;obj.rotation.z=s*max(0,cos(walk+f))*.212;break
  case 'knee':obj.rotation.z=-s*max(0,cos(walk+f))*.148;break
  case 'head':obj.rotation.y=.126*sin(t*2.6);obj.rotation.x=wind*.36+hit*.372;break
  case 'jaw':obj.rotation.y=-s*(.08+.146*shake+wind*.722);obj.rotation.x=-wind*.375;break
  case 'blade':obj.rotation.z=s*(.116*shake+wind*1.099);obj.rotation.x=e.charge>0?-.55:wind*.35;break
  case 'frond':obj.rotation.z=.328*sin(t*2.68+f);obj.rotation.x=.24*cos(t*1.82+f)+wind*.47;break
  case 'float':obj.rotation.z=.096*sin(t*2.115);obj.rotation.x=.072*sin(t*3.08)+hit*.161;break
  case 'fluke':obj.rotation.y=s*(.341*sin(t*4.86)+wind*.549);obj.rotation.z=.16*s*shake;break
  case 'heavy':obj.position.y=.037*sin(2*walk)-.132*wind+hit*.056;obj.rotation.x=-.341*wind+.226*hit;break
  case 'arm':obj.rotation.x=.299*cycle+.776*wind;obj.rotation.z=.052*s*shake;break
  case 'foot':obj.rotation.x=cycle*.49;break
  case 'heart':obj.scale.setScalar(1+.053*shake+wind*.23+(rage?.15:0));obj.rotation.z=e.kind==='b'?t*1.16:0;break
  case 'crown':obj.rotation.y=s*(.143*shake+.331*wind+(rage?.45:0));obj.rotation.z=.19*cos(t*4+f)+.17*wind*s;break
 }
}

export function place(root,e){
 const k=e.kind==='n'?1:clamp(e.kind==='b'?(e.age-2.2)/(e.emerge-2.2):e.age/e.emerge),f=k*k*(3-2*k)
 const start=e.source||e,leap=e.kind==='c'&&e.charge>0?.296*sin(PI*e.charge/.34):0
 root.position.set(mix(start.x,e.x,f),mix(start.y,e.y,f)+leap,-mix(start.z,e.z,f))
 root.rotation.set((1-f)*.949,e.yaw||0,(1-f)*.381,'YXZ')
 if(e.disabled){
  const k=staggerPose(e),age=e.disabled.duration-e.disabled.left
  root.rotation.z=k*((e.disabled.down?1.39:.36)+sin(age*14)*.74*Math.exp(-2.65*age))
  root.rotation.x=k*(e.disabled.down?-.27:-.44)
 }
 if(e.dive){
  const def=forms[e.kind],u=min(clamp(e.dive.time/def.sink),clamp(diveRemaining(e)/def.surface))
  root.position.y-=u*4.3;root.rotation.x=u*.68
 }
 if(e.rise)root.position.y+=.47*sin(PI*e.rise/.48)
 root.scale.setScalar(.68+.32*f)
 return f
}

// Evaluate the same hierarchy between rendered frames, including head recoil and charge.
const rigs={},point=new Vector3()
export function organ(e,s){
 const spec=anatomy[e.kind]
 if(!spec||e.dive||e.regrow>=.92)return null
 if(!rigs[e.kind]){
  const root=new Group(),body=new Group(),tip=spec.joint?new Group():body
  root.add(body);body.name=spec.body
  if(spec.joint){
   body.add(tip);tip.name=spec.joint
   const [x,y,z]=spec.pivot
   tip.position.set(x,y,-z)
  }
  rigs[e.kind]={root,tip,bones:tip===body?[body]:[body,tip]}
 }
 const {root,tip,bones}=rigs[e.kind]
 place(root,e)
 for(const bone of bones){
  bone.userData.phase=0
  animate(bone,e,s.time+e.id*.41,s.done.enrage)
 }
 const [x,y,z]=spec.offset
 tip.localToWorld(point.set(x,y,-z))
 return {x:point.x,y:point.y,z:-point.z,r:spec.r*root.scale.x*tip.scale.x,mult:spec.mult,twist:spec.twist}
}
