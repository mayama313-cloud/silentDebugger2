import { organ } from './anatomy.js'
import { diveRemaining,staggerPose } from './combat.js'
import { sphereRay,min,max,hypot,sin,cos,atan2,clamp,ray,along,dist,distance3,currentRoom } from './space.js'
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
   emerge:kind==='b'?6.8:['far','rear'].includes(v.side)?.29:.68,
   age:0,wind:0,cool:kind==='c'?1.16:1.46,charge:0,stun:0,step:0,phase:0,flash:0,
   strafe:sim.random()>.5?1:-1,path:[],repath:0,yaw:atan2(p.x-target.x,target.z-p.z)}
 if(kind==='b'){
  e.source.y=-2.42
  e.yaw=0
 }
 const tips={
  o:'射眼虫　／　眼が飛び出したら Q で弾く',
  s:'盾骸　／　E で横を抜け、背中の器官を狙う',
  l:'赤線鳥　／　射線から離れるか、懐へ潜れ',
  m:'脈根　／　足元の赤い輪を飛び越える',
  r:'鎖喉　／　鉤を横にかわし、引かれたら E で離脱'
 }
 if(tips[kind])sim.toast(tips[kind],3.25)
 sim.s.enemies.push(e)
 sim.sound(kind==='b'?'birth':kind==='w'?'shrill':'snarl',start,kind==='b'?1.25:.89)
}

function triggered(sim,v){
 const {when}=v
 return typeof when==='string'?sim.s.done[when]:hypot(when[0]-sim.p.x,when[1]-sim.p.z)<when[2]
}

// Count unspawned members separately from actors. A wave can be armed in
// the same tick as an objective changes, before the next encounter update.
export function clearance(sim,room=null){
 const {s,stage,p}=sim
 let pending=0,alive=0,dying=0,target=null
 const here=q=>!room||currentRoom(stage,q)===room
 stage.breaches.forEach((v,i)=>{
  const event=s.events[i]
  if(v.requires&&!s.done[v.requires])return
  if(!event.finished&&(event.armed||triggered(sim,v))&&here(entrance(v)))
   pending+=v.pack.length-event.spawned
 })
 function count(e){
  if((e.requires&&!s.done[e.requires])||!here(e))return
  if(e.death)dying++
  else if(e.hp>0){
   alive++
   if(!target||dist(e,p)<dist(target,p))target=e
  }
 }
 for(const e of s.enemies)count(e)
 if(s.done.crane)for(const n of s.nests)count(n)
 return {pending,alive,dying,target,total:pending+alive+dying}
}

// Reaching a sector gate must not bypass a proximity trigger on a side route.
// Encounters beyond a locked bulkhead retain their original prerequisites.
export function muster(sim){
 sim.stage.breaches.forEach((v,i)=>{
  const event=sim.s.events[i]
  if(event.armed||event.finished||typeof v.when==='string'||v.requires&&!sim.s.done[v.requires])return
  event.armed=true;event.clock=-v.delay
 })
}

export function finishDeaths(s,dt){
 function keep(e){
  if(e.hp>0)return true
  if(!e.death)return false
  e.death.left-=dt
  if(e.death.left>1e-7)return true
  delete e.death
  return false
 }
 s.enemies=s.enemies.filter(keep)
 for(const n of s.nests)keep(n)
}

export function encounters(sim,dt){
 let {s,p,stage}=sim
 stage.breaches.forEach((v,i)=>{
  const trigger=s.events[i]
  const loc={x:v.x,z:v.z,y:v.side==='floor'?.09:v.side==='ceiling'?currentRoom(stage,v).h-.19:1.83}
  if(trigger.finished||v.requires&&!s.done[v.requires])return
  if(!trigger.armed){
   if(!triggered(sim,v))return
   trigger.armed=true;trigger.clock=-v.delay
  }
  trigger.clock+=dt
  if(trigger.clock<0)return
  const duct=!v.pack.includes('b')&&v.side!=='rear'&&v.side!=='far'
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
 for(let e of s.enemies){
  if(p.stop||!sim.active)break
  if(e.requires){
   if(!s.done[e.requires])continue
   delete e.requires
  }
  if(e.hp>0)updateActor(sim,e,dt)
 }
}

function burrow(sim,e,dt,def){
 const {world,p}=sim
 if(!e.dive){
  e.dive={time:0,safe:{x:e.x,z:e.z}};e.wind=0;e.path=[];e.repath=0
  sim.sound('dive',e)
 }
 const dive=e.dive
 dive.time+=dt
 // Descend, track beneath the deck, then leave a fixed escape window.
 const remaining=diveRemaining(e)
 const below=world.belowDeck(def.radius)
 if(dive.time>def.sink&&remaining>def.warning){
  if(e.repath<=0){
   e.path=below.clear(e,p,def.radius-.001)?[]:below.route(e,p,1.45).slice(1)
   e.repath=.28
  }
  while(e.path.length&&dist(e,e.path[0])<.31)e.path.shift()
  // If tracking ends under furniture, glide to the warning site while still hidden.
  const approach=remaining-def.warning
  if(!dive.site&&approach<.35&&!world.free(e,def.radius))
   dive.site=world.surfacePoint(e,def.radius)||dive.safe
  const q=dive.site||e.path[0]||p,r=dist(q,e)
  const step=dive.site?r*min(1,dt/approach):min(dt*5.6,max(0,r-(q===p?.96:0)))
  if(step>0)below.move(e,(q.x-e.x)*step/r,(q.z-e.z)*step/r,def.radius)
  if(world.free(e,def.radius))dive.safe={x:e.x,z:e.z}
  e.yaw=atan2(p.x-e.x,e.z-p.z)
 }
 if(remaining<=def.warning&&!dive.warning){
  // Lock the warning onto the actual emergence site, never inside furniture.
  const site=world.surfacePoint(e,def.radius)||dive.safe
  if(!site)return
  Object.assign(e,site)
  dive.warning=true
  sim.sound('gather',e,1.3)
 }
 if(remaining>1e-7)return
 e.path=[];e.repath=0
 e.dive=null;e.rise=.48;e.cool=1.3;e.nextDive=def.diveInterval
 const pos={x:e.x,y:.23,z:e.z}
 sim.sound('eruption',pos);sim.emit('spray',{pos,power:2});sim.shake(.64)
 if(dist(e,p)<def.diveRadius&&p.lift<.32&&world.clear(e,p))sim.hurt(def.diveDamage,e)
}

// Aim once. Both the visible warning and the actual strike use this line.
export function sightLine(sim,e){
 const src=organ(e,sim.s),d=ray(src,e.lock)
 const depth=min(sim.world.trace(src,d),forms[e.kind].reach)
 return {src,d,depth,end:along(src,d,depth)}
}

function special(sim,e,def,len,canSee){
 const {p,s,world}=sim
 if(e.kind==='m'){
  sim.emit('spray',{pos:e.lock,power:1.36});sim.sound('eruption',e.lock,.69)
  if(dist(e.lock,p)<def.area&&p.lift<.42&&world.clear(e.lock,p))sim.hurt(def.damage,e)
 }else if(e.kind==='s'){
  sim.sound('slam',e)
  const front=((p.x-e.x)*sin(e.yaw)-(p.z-e.z)*cos(e.yaw))/len
  if(canSee&&len<=def.reach&&front>.24&&p.lift<.79)sim.hurt(def.damage,e)
 }else{
  const {src,d,depth,end}=sightLine(sim,e)
  if(e.kind==='o'){
   s.missiles.push({id:sim.nextId(),owner:e.id,eye:true,...src,v:d,speed:10.8,damage:def.damage,age:0,life:1.36})
   sim.emit('spray',{pos:src});sim.sound('gouge',src);e.regrow=1.62
  }else{
   const hook=e.kind==='r',body={x:p.x,y:.96+p.lift-p.crouch*.24,z:p.z}
   const hit=sphereRay(src,d,body,.46,.93-p.crouch*.26)
   sim.emit('lance',{src,end:hit<=depth?along(src,d,hit):end,hook})
   sim.sound(hook?'lunge':'bloodRay',src)
   if(hit<=depth){
    const hp=p.hp
    sim.hurt(def.damage,e)
    if(hook&&hp>p.hp){
     p.pull=min(.49,max(0,(len-1.45)/7))
     p.pullX=(e.x-p.x)/len;p.pullZ=(e.z-p.z)/len
    }
   }
  }
 }
 e.lock=null
}

function updateActor(sim,e,dt){
 const {p,world,s}=sim,def=forms[e.kind],fly=e.kind==='w',boss=e.kind==='b',heavy=e.kind==='h'
 const rage=boss&&s.done.enrage,shield=e.kind==='s',sniper=e.kind==='l'
 if(e.disabled){
  const state=e.disabled
  state.left=max(0,state.left-dt)
  e.flash=max(0,e.flash-dt)
  e.y=def.height*(1-staggerPose(e)*(state.down?.6:.26))
  if(state.left<1e-7)e.disabled=null
  return
 }
 if(e.regrow)e.regrow=max(0,e.regrow-dt)
 if(e.rise)e.rise=max(0,e.rise-dt)
 e.age+=dt;e.flash=max(0,e.flash-dt);e.cool-=dt;e.stun=max(0,e.stun-dt);e.repath-=dt
 e.y=def.height+(fly?.17*sin(e.age*2.37):boss?.056*sin(e.age*2.2):0)
 if(e.age<e.emerge)return
 if(boss){
  e.nextDive=(e.nextDive??3.4)-dt
  if(e.dive||e.nextDive<=0&&!e.wind&&!e.stun){burrow(sim,e,dt,def);return}
 }
 const viewer=viewpoint(p),len=dist(e,p)||.001,dir=ray(e,viewer)
 const canSee=world.trace(e,dir)>distance3(e,viewer)-.17
 const facing=atan2(p.x-e.x,e.z-p.z)
 function turn(to,f){
  const diff=to-e.yaw
  e.yaw+=atan2(sin(diff),cos(diff))*clamp(dt*f)
 }
 if(e.charge>0){
  const velocity=heavy?11.7:8.35
  const ox=e.x,oz=e.z
  world.move(e,sin(e.yaw)*dt*velocity,-cos(e.yaw)*dt*velocity,def.radius)
  e.charge-=dt
  if(len<(heavy?1.81:1.38)&&canSee){
   sim.hurt(def.damage,e);e.charge=0
  }
  if(hypot(e.x-ox,e.z-oz)<.55*dt*velocity||e.charge<=0){
   e.charge=0;e.stun=max(e.stun,heavy?.76:.27)
   sim.sound(heavy?'slam':'scratch',e,.77)
   if(heavy)sim.shake(.3*clamp(6/len))
  }
 }else if(e.wind>0&&!e.stun){
  if(!e.lock&&(!heavy||e.wind<.5))turn(facing,8)
  e.wind+=dt/def.wind
  if(e.wind>=1){
   e.cool=def.cool*(rage?.62:1)
   if(e.lock)special(sim,e,def,len,canSee)
   else if(fly||boss){
    const n=boss?rage?7:5:1
    for(let i=0;i<n;i++){
     const a=(i-(n-1)/2)*(rage?.14:.18)
     const v={x:dir.x*cos(a)+dir.z*sin(a),y:dir.y,z:dir.z*cos(a)-dir.x*sin(a)}
     const src=along(e,v,.32)
     s.missiles.push({id:sim.nextId(),owner:e.id,...src,friendly:false,v,speed:boss?9.3:7.6,
      age:0,life:4.3,damage:def.damage})
    }
    sim.sound('spit',e,boss?1.32:.9)
   }else{
    e.charge=heavy?.61:.34
    sim.sound(heavy?'howl':'lunge',e,.84)
   }
   e.wind=0
  }
 }else if(!e.stun){
  if(canSee&&len<def.reach&&len>=(def.minRange||0)&&e.cool<=0&&(!shield||cos(facing-e.yaw)>.75)){
   if(!fly&&!boss&&!heavy&&e.kind!=='c'){
    e.lock={x:p.x,y:e.kind==='m'?.06:e.kind==='o'?1.12:.72,z:p.z}
    if(!shield)e.yaw=facing
   }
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
   if(!e.lock)turn(facing,shield?1.15:8)
   let advance=len>(fly?7.9:boss?6.51:1.31)?1:fly&&len<3.7?-.73:0
   if(sniper)advance=len<8?-1:len<16?0:1
   if(e.kind==='m'||e.kind==='r')advance=len<def.reach*.62?0:1
   const side=(fly||boss||sniper)?.64*e.strafe*sin(e.age*1.42):.14*sin(e.age*3.6)
   dx=advance*sin(facing)+side*cos(facing);dz=-advance*cos(facing)+side*sin(facing)
  }
  if(e.lock)dx=dz=0
  else if(e.wind>0){dx*=.25;dz*=.25}
  const f=dt*def.speed*(rage?1.48:1)
  world.move(e,dx*f,dz*f,def.radius)
  const step=hypot(dx,dz)*f
  e.phase+=step*(heavy?4.4:6.35);e.step-=step
  if(!fly&&e.step<=0&&step>.002){
   e.step=heavy||boss?.91:.69
   sim.sound(heavy||boss?'stomp':'clatter',e,.74)
  }
 }
 if(e.disabled||p.stop)return
 const r=dist(e,p)||.001,limit=def.radius+.51
 if(r<limit)world.move(e,(e.x-p.x)*(limit-r)/r,(e.z-p.z)*(limit-r)/r,def.radius)
 for(let q of s.enemies)if(q!==e&&!q.dive&&q.hp>0){
  const d=dist(e,q)||.001,minimum=def.radius+forms[q.kind].radius+.2
  if(d<minimum)world.move(e,(e.x-q.x)/d*dt*1.7,(e.z-q.z)/d*dt*1.7,def.radius)
 }
}
