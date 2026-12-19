import { PI,min,max,abs,hypot,sin,cos,atan2,clamp,ray,along,dist,distance3,currentRoom } from './space.js'
import { forms,viewpoint } from './arsenal.js'

const entrance=(v)=>{
 let x=v.x,z=v.z
 if(v.side==='left')x+=1.42
 if(v.side==='right')x-=1.42
 return {x,z}
}
function spawn(sim,v,kind){
 const p=sim.p,def=forms[kind],base=entrance(v)
 let target=base
 // Never occupy the player or the solid part of a vent, even on a repeated wave.
 for(let i=0;i<64;i++){
  let t=i*2.4,r=i===0?0:1.2+.092*i
  const q={x:base.x+r*sin(t),z:base.z+r*cos(t)}
  if(dist(p,q)<1.85||!sim.world.free(q,def.radius+.04))continue
  if(sim.s.enemies.some(e=>dist(q,e)<forms[e.kind].radius+def.radius))continue
  if(dist(base,q)>1.3&&!sim.world.clear(base,q,.06))continue
  target=q;break
 }
 if(!sim.world.free(target,def.radius)){
  let n=sim.world.grid(),index=n.nearest(target)
  if(index>=0)target=n.point(index)
 }
 const high=currentRoom(sim.stage,target).h
 let start={...target,y:def.height}
 if(v.side==='ceiling')start.y=high+.17
 if(v.side==='floor')start.y=-def.height*.94
 if(v.side==='left'||v.side==='right'){start.x=v.x;start.y=1.82}
 const e={id:sim.nextId(),...target,y:def.height,kind,hp:def.hp,source:start,
   emerge:['far','rear'].includes(v.side)?.29:kind==='b'?1.39:.68,
   age:0,wind:0,cool:kind==='c'?1.16:1.46,charge:0,stun:0,step:0,phase:0,flash:0,
   strafe:sim.random()>.5?1:-1,path:[],repath:0,yaw:atan2(p.x-target.x,target.z-p.z)}
 sim.s.enemies.push(e)
 sim.sound(kind==='b'?'howl':kind==='w'?'shrill':'snarl',start,kind==='b'?1.25:.89)
}

export function encounters(sim,dt){
 let {s,p,stage}=sim
 stage.breaches.forEach((v,i)=>{
  const trigger=s.events[i],when=v.when
  const loc={x:v.x,z:v.z,y:v.side==='floor'?.09:v.side==='ceiling'?currentRoom(stage,v).h-.19:1.83}
  if(trigger.finished)return
  if(!trigger.armed){
   const met=typeof when==='string'?s.done[when]:hypot(when[0]-p.x,when[1]-p.z)<when[2]
   if(!met)return
   trigger.armed=true;trigger.clock=-v.delay
  }
  trigger.clock+=dt
  if(trigger.clock<0)return
  const duct=v.side!=='rear'&&v.side!=='far'
  if(!trigger.warned){
   trigger.warned=true
   sim.sound(duct?'rattle':'steps',loc,1.13)
   if(!sim.s.cue||sim.s.cue.t<.36||dist(p,loc)<dist(p,sim.s.cue)){
    const dir=v.side==='ceiling'?'天井':v.side==='floor'?'床下':''
    sim.s.cue={dir,x:loc.x,z:loc.z,t:1.65,text:duct?'金属が軋む音':'近づく足音'}
   }
  }
  const rupture=duct?.88:.56
  if(trigger.clock<rupture)return
  if(!trigger.open){
   trigger.open=true
   if(duct){
    sim.emit('vent',{pos:loc,side:v.side})
    sim.shake(.43*clamp(6/max(dist(p,loc),1)))
    sim.sound('vent',loc)
   }
  }
  if(trigger.clock>rupture+.061+trigger.spawned*.69){
   spawn(sim,v,v.pack[trigger.spawned++])
   if(trigger.spawned===v.pack.length)trigger.finished=true
  }
 })
 s.enemies=s.enemies.filter(e=>e.hp>0)
 for(let e of s.enemies)updateActor(sim,e,dt)
}

function updateActor(sim,e,dt){
 const {p,world,s}=sim,def=forms[e.kind],fly=e.kind==='w',boss=e.kind==='b',heavy=e.kind==='h'
 const rage=boss&&s.done.enrage
 e.age+=dt;e.flash=max(0,e.flash-dt);e.cool-=dt;e.stun=max(0,e.stun-dt);e.repath-=dt
 e.y=def.height+(fly?.17*sin(e.age*2.37):boss?.056*sin(e.age*2.2):0)
 if(e.age<e.emerge)return
 const viewer=viewpoint(p),len=dist(e,p)||.001,dir=ray(e,viewer)
 const canSee=world.trace(e,dir)>distance3(e,viewer)-.17
 const facing=atan2(p.x-e.x,e.z-p.z)
 function turn(to,f){
  const diff=to-e.yaw
  e.yaw+=atan2(sin(diff),cos(diff))*clamp(dt*f)
 }
 if(e.charge>0){
  const velocity=heavy?10.56:7.25
  const ox=e.x,oz=e.z
  world.move(e,sin(e.yaw)*dt*velocity,-cos(e.yaw)*dt*velocity,def.radius)
  e.charge-=dt
  if(len<(heavy?1.81:1.38)&&canSee){
   sim.hurt(def.damage,e);e.charge=0
  }
  if(hypot(e.x-ox,e.z-oz)<.55*dt*velocity||e.charge<=0){
   e.charge=0;e.stun=heavy?.76:.27
   sim.sound(heavy?'slam':'scratch',e,.77)
   if(heavy)sim.shake(.3*clamp(6/len))
  }
 }else if(e.wind>0&&!e.stun){
  if(!heavy||e.wind<.5)turn(facing,8)
  e.wind+=dt/def.wind
  if(e.wind>=1){
   e.wind=0;e.cool=def.cool*(rage?.62:1)
   if(fly||boss){
    const n=boss?rage?7:5:1
    for(let i=0;i<n;i++){
     const a=(i-(n-1)/2)*(rage?.14:.18)
     const v={x:dir.x*cos(a)+dir.z*sin(a),y:dir.y,z:dir.z*cos(a)-dir.x*sin(a)}
     const src=along(e,v,.32)
     s.missiles.push({id:sim.nextId(),...src,friendly:false,v,speed:boss?8.4:6.6,
      age:0,life:4.3,damage:def.damage})
    }
    sim.sound('spit',e,boss?1.32:.9)
   }else{
    e.charge=heavy?.61:.34
    sim.sound(heavy?'howl':'lunge',e,.84)
   }
  }
 }else if(!e.stun){
  if(canSee&&len<def.reach&&e.cool<=0){
   e.wind=.001
   sim.sound(fly||boss?'gather':'growl',e,.77)
  }
  let dx=0,dz=0
  const straight=world.clear(e,p,def.radius-.035)
  if(!straight||!canSee){
   if(e.repath<=0){
    e.path=world.route(e,p,1.06).slice(1);e.repath=.62+sim.random()*.23
   }
   while(e.path.length&&dist(e,e.path[0])<.42)e.path.shift()
   let q=e.path[0]||p,r=dist(e,q)||1
   dx=(q.x-e.x)/r;dz=(q.z-e.z)/r
   turn(atan2(dx,-dz),5.5)
  }else{
   turn(facing,8)
   let advance=len>(fly?7.9:boss?6.51:1.31)?1:fly&&len<3.7?-.73:0
   const side=(fly||boss)?.64*e.strafe*sin(e.age*1.42):.14*sin(e.age*3.6)
   dx=advance*sin(facing)+side*cos(facing);dz=-advance*cos(facing)+side*sin(facing)
  }
  if(e.wind>0){dx*=.25;dz*=.25}
  const f=dt*def.speed*(rage?1.48:1)
  world.move(e,dx*f,dz*f,def.radius)
  const step=hypot(dx,dz)*f
  e.phase+=step*(heavy?4.4:6.35);e.step-=step
  if(!fly&&e.step<=0&&step>.002){
   e.step=heavy||boss?.91:.69
   sim.sound(heavy||boss?'stomp':'clatter',e,.74)
  }
 }
 const r=dist(e,p)||.001,limit=def.radius+.51
 if(r<limit)world.move(e,(e.x-p.x)*(limit-r)/r,(e.z-p.z)*(limit-r)/r,def.radius)
 for(let q of s.enemies)if(q!==e){
  const d=dist(e,q)||.001,minimum=def.radius+forms[q.kind].radius+.2
  if(d<minimum)world.move(e,(e.x-q.x)/d*dt*1.7,(e.z-q.z)/d*dt*1.7,def.radius)
 }
}
