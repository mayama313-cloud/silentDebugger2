import { dash,parry,stagger } from './combat.js'
import { stages,signals } from './campaign.js'
import { World, approach, dist, clamp, min, max, sin, cos, atan2, hypot, along, inside, currentRoom } from './space.js'
import { forms, guns, weaponsTick, moveMissiles, reload, selectWeapon, viewpoint, viewDirection } from './arsenal.js'
import { encounters,clearance,finishDeaths,muster } from './encounters.js'

export const saveVersion=5
const pitchLimit=85*Math.PI/180
export const pad=n=>String(n).padStart(2,'0')
export const clock=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60))

export class Simulation{
 constructor(index=0,carry={},snapshot=null){
  this.stage=stages[index]
  this.world=new World(this.stage)
  const [x,z]=this.stage.spawn
  this.s=snapshot?structuredClone(snapshot):{
   version:saveVersion,index,unlocked:clamp(index,1,4),time:0,seed:9147+index,serial:1,progress:0,done:{},doors:{},
   events:this.stage.breaches.map(()=>({armed:false,open:false,clock:0,finished:false,spawned:0})),
   p:{x,z,yaw:0,pitch:-.038,hp:100,lift:0,vy:0,crouch:0,stride:0,step:0,moving:0,
     gun:clamp(carry.gun??0,0,clamp(index,1,4)-1),ammo:guns.map(w=>w.mag),delay:0,switchTime:0,reload:0,autoReload:0,
     recoil:0,kickY:0,kickX:0,aim:0,flash:0,hit:0,kill:0,hurt:0,shake:0,spool:0,rotor:0,
     shots:0,inv:0,critical:false,showGuns:0,damageFrom:0,torch:false,run:0,lean:0,sway:0},
   kills:0,logs:carry.logs?[...carry.logs]:[],totalKills:carry.totalKills||0,totalTime:carry.totalTime||0,
   enemies:[],missiles:[],nests:(this.stage.nests||[]).map(([x,z],i)=>({x,z,y:.97,kind:'n',id:-i-1,hp:forms.n.hp,flash:0})),
   collected:[],defend:0,toast:null,messages:structuredClone(carry.messages||[]),cue:null,saved:0,status:'active'
  }
  this.p=this.s.p
  this.numbers=new Map();this.lastHit={}
  // Upgrade saved encounters in place, retaining the fraction of health left.
  if(!this.s.anatomy){
   if(snapshot)for(const e of this.s.enemies){
    e.hp*=e.kind==='b'?5:3
    if(e.kind==='b')e.age=e.emerge=6.8
   }
   this.s.anatomy=1
   Object.assign(this.p,{blinkCD:0,parryCD:0,guard:0,warp:0,knife:false,swing:0,gouge:0,burst:0,rest:1})
  }
  if(!this.s.duels){
   if(snapshot){
    for(const e of this.s.enemies)if(e.kind==='b')e.hp*=2
    if(this.s.events.length<this.stage.breaches.length)
     this.s.events.push({armed:false,open:false,clock:0,finished:false,spawned:0})
   }
   this.s.duels=1
   delete this.p.counter
   Object.assign(this.p,{lower:0,stop:0,land:0,dashX:0,dashZ:0,warp:0,pull:0,guard:0})
  }
  this.p.dashing??=this.p.warp>0
  // Older saves may already have spawned actors behind a closed bulkhead.
  if(snapshot)for(const v of this.stage.breaches){
   if(!v.requires||this.s.done[v.requires])continue
   const locked=currentRoom(this.stage,v)
   for(const e of this.s.enemies)if(currentRoom(this.stage,e)===locked)e.requires=v.requires
  }
  this.world.setDoors(this.s.doors)
  this.output=[]
  if(!snapshot)this.note('イサナ  ／  艦内通信',this.stage.briefing,6)
 }
 static restore(s){
  if(!Simulation.valid(s))throw Error('保存データを読み込めません')
  return new Simulation(s.index,{},s)
 }
 static valid(s){
  if(!s||s.version!==saveVersion||!Number.isInteger(s.index)||!stages[s.index])return false
  const stage=stages[s.index],p=s.p,finite=Number.isFinite
  const position=q=>finite(q?.x)&&finite(q?.z)
  const point=q=>position(q)&&finite(q?.y)
  if(!s.done||!s.doors||!p||s.status!=='active'||!Number.isInteger(s.progress)||
   s.progress<0||s.progress>=stage.goals.length||
   !stage.goals.every((g,i)=>Boolean(s.done[g.id])===(i<s.progress)))return false
  if(![s.events,s.enemies,s.missiles,s.nests,s.logs,s.collected,s.messages,p.ammo].every(Array.isArray))return false
  const unlocked=clamp(s.index,1,4)+(stage.unlock&&s.done[stage.unlock.after]?1:0)
  if(s.unlocked!==unlocked||!Number.isInteger(p.gun)||p.gun<0||p.gun>=unlocked||p.hp<=0||p.hp>100||
    !position(p)||![p.hp,p.yaw,p.pitch,p.lift,p.vy,p.kickX,p.kickY,p.aim,p.moving,p.stride,p.crouch,
     p.spool,p.shots,p.recoil,p.delay,p.reload,p.step,p.shake,p.autoReload,p.switchTime,p.run,p.sway,p.lean,
     s.time,s.saved,s.kills,s.totalKills,s.totalTime,s.seed,s.defend,s.serial].every(finite)||
    p.ammo.length!==guns.length||!p.ammo.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=guns[i].mag))return false
  if(s.anatomy&&(![p.blinkCD,p.parryCD,p.guard,p.warp,p.swing,p.gouge,p.burst,p.rest].every(finite)||
    typeof p.knife!=='boolean'||!Number.isInteger(p.burst)||p.burst<0))return false
  if(s.duels&&(![p.lower,p.stop,p.land,p.dashX,p.dashZ,p.pull].every(finite)||
    p.warp<0||p.warp>dash.trail||p.stop<0||p.stop>parry.stop||
    p.pull>0&&![p.pullX,p.pullZ].every(finite)))return false
  const legacy=!s.duels&&s.events.length===stage.breaches.length-1
  if((!legacy&&s.events.length!==stage.breaches.length)||s.nests.length!==(stage.nests?.length??0)||
    !s.events.every((v,i)=>finite(v?.clock)&&Number.isInteger(v.spawned)&&v.spawned>=0&&
     v.spawned<=stage.breaches[i].pack.length&&!!v.finished===(v.spawned===stage.breaches[i].pack.length)))return false
  if(p.dashing!==undefined&&(typeof p.dashing!=='boolean'||p.dashing&&Math.abs(hypot(p.dashX,p.dashZ)-1)>.001))return false
  if(s.awaiting&&s.awaiting!==stage.goals[s.progress].id)return false
  if(![...s.enemies,...s.nests].every(e=>!e?.death||e.hp===0&&finite(e.death.duration)&&finite(e.death.left)&&
    e.death.left>0&&e.death.left<=e.death.duration))return false
  if(!s.enemies.every(e=>point(e)&&Object.hasOwn(forms,e.kind)&&e.kind!=='n'&&point(e.source)&&finite(e.hp)&&finite(e.age)&&
    (!e.requires||stage.breaches.some(v=>v.requires===e.requires))&&
    (!e.dive||e.kind==='b'&&finite(e.dive.time)&&!e.disabled&&(!e.dive.safe||position(e.dive.safe))&&(!e.dive.site||position(e.dive.site)))&&(!e.lock||point(e.lock))&&
    (!e.disabled||finite(e.disabled.left)&&finite(e.disabled.duration)&&e.disabled.duration>0)&&
    finite(e.weakTotal??0)&&finite(e.nextDive??0)&&finite(e.regrow??0)&&
    finite(e.emerge)&&finite(e.yaw)&&finite(e.id)&&Array.isArray(e.path)&&e.path.every(position))||
    !s.nests.every(n=>point(n)&&n.kind==='n'&&finite(n.hp))||
    !s.missiles.every(m=>point(m)&&point(m.v)&&finite(m.speed)&&finite(m.life)))return false
  if(!s.messages.every(m=>typeof m?.speaker==='string'&&typeof m?.text==='string'&&finite(m.time)&&finite(m.t))||
    !s.logs.every(i=>Number.isInteger(i)&&i>=0&&i<=s.index)||s.logs.length!==new Set(s.logs).size||
    !s.collected.every(i=>Number.isInteger(i)&&stage.caches[i])||
    (s.reward&&(!stage.unlock||s.reward.gun!==unlocked-1||!finite(s.reward.time))))return false
  for(const d of stage.doors)if(d.lock){
   const progress=s.doors[d.lock]
   if(s.done[d.lock]?(!finite(progress)||progress<0||progress>1):progress!==undefined)return false
  }
  return stage.rooms.some(r=>p.x>=r.x0&&p.x<=r.x1&&p.z>=r.z0&&p.z<=r.z1)
 }
 snapshot(){
  const copy=structuredClone(this.s)
  Object.assign(copy.p,{aim:0,run:0,spool:0,flash:0,shake:0,hurt:0,kickY:0,kickX:0,inv:1.35})
  copy.saved=0
  return copy
 }
 carry(){
  const s=this.s
  return {logs:s.logs,messages:s.messages,gun:s.p.gun,totalKills:s.totalKills+s.kills,totalTime:s.totalTime+s.time}
 }
 nextId(){return this.s.serial++}
 random(){return (this.s.seed=(Math.imul(this.s.seed,1664525)+1013904223)>>>0)/4294967296}
 get goal(){return this.stage.goals[this.s.progress]}
 get zone(){return currentRoom(this.stage,this.p)}
 get intro(){return this.s.enemies.find(e=>e.kind==='b'&&e.age<e.emerge)}
 get active(){return this.s.status==='active'}
 targets(){
  const s=this.s
  const out=s.enemies.filter(e=>e.hp>0&&!e.requires&&!e.dive&&e.age>=e.emerge)
  if(s.done.crane)for(const n of s.nests)if(n.hp>0)out.push(n)
  return out
 }
 get remaining(){return clearance(this,this.zone)}
 get hunt(){
  const local=this.remaining
  if(local.target&&this.blockedRoom===this.zone)return local.target
  if(this.s.awaiting||this.goal.id==='exit'||this.goal.kind==='defend'&&!this.s.defend)
   return local.target||clearance(this).target
  return null
 }
 target(){
  const hunt=this.hunt
  if(hunt)return hunt
  if(this.goal.kind==='nests')return this.s.nests.filter(n=>n.hp>0).sort((a,b)=>dist(this.p,a)-dist(this.p,b))[0]||this.goal
  if(this.goal.kind==='boss')return this.s.enemies.find(e=>e.kind==='b'&&e.hp)||clearance(this).target||this.goal
  return this.goal
 }
 get objective(){
  if(this.s.awaiting){
   const left=clearance(this)
   if(left.total)return '区画を掃討　／　残り '+left.total
  }
  if(this.goal.kind==='nests')return this.goal.name+'  '+this.s.nests.filter(n=>!n.hp).length+' / 3'
  if(this.goal.kind==='defend')return this.goal.name+'  '+Math.ceil(this.s.defend)+' 秒'
  return this.goal.name
 }
 emit(type,data={}){this.output.push({type,...data})}
 sound(name,pos,level=1){
  this.emit('sound',{name,pos:pos?{x:pos.x,y:pos.y??1,z:pos.z}:null,level})
 }
 note(speaker,text,duration=5){
  const msg={speaker,text,t:duration,time:this.s.time,deck:this.stage.deck}
  this.s.messages.push(msg)
  if(this.s.messages.length>64)this.s.messages.shift()
 }
 toast(text,duration=2.4){this.s.toast={text,t:duration}}
 shake(f){this.p.shake=max(this.p.shake,f)}
 blink(x=0,z=0){
  const p=this.p,n=hypot(x,z)||1
  if(p.dashing||p.blinkCD||p.stop||!this.active||this.intro)return
  if(!x&&!z)z=1
  p.dashX=(x*cos(p.yaw)+z*sin(p.yaw))/n
  p.dashZ=(z*cos(p.yaw)-x*sin(p.yaw))/n
  p.dashing=true;p.warp=dash.trail;p.blinkCD=dash.cd
  p.pull=0
  p.vy=max(p.vy,min(dash.up,Math.sqrt(max(0,12.56*(1.26-p.lift)))))
  p.inv=max(.15,p.inv)
  this.sound('blink');this.emit('blink',{pos:along(viewpoint(p),viewDirection(p),1.2)})
 }
 canEnter(q){
  const room=this.zone
  if(currentRoom(this.stage,q)===room)return true
  if(!this.remaining.total){this.blockedRoom=null;return true}
  this.blockedRoom=room
  if(!this.s.toast||this.s.toast.t<=0)this.toast('移動制限　／　この部屋の敵を排除',1.3)
  return false
 }
 movePlayer(x,z){
  const p=this.p,q={x:p.x,z:p.z}
  this.world.move(q,x,z,.44)
  if(this.canEnter(q)){p.x=q.x;p.z=q.z}
 }
 endDash(){
  const p=this.p
  p.dashing=false;p.dashX=p.dashZ=p.warp=0
 }
 dashStep(dt){
  const p=this.p
  // The visual trail fades independently of the locked horizontal velocity.
  p.warp=max(0,p.warp-dt)
  let remaining=dash.speed*dt
  const head=viewpoint(p).y+.2
  while(remaining>0){
   const step=min(.085,remaining)
   const q={x:p.x+step*p.dashX,z:p.z+step*p.dashZ}
   if(!this.world.free(q,.44)||!this.canEnter(q)||this.world.roofs.some(b=>b.y<head&&inside(q,b,.44))||
    this.s.nests.some(e=>e.hp&&dist(q,e)<1)||
    this.s.enemies.some(e=>e.hp&&!e.dive&&e.age>=e.emerge&&dist(q,e)<forms[e.kind].radius+.4&&dist(q,e)<dist(p,e))){
    this.endDash();p.land=.12;break
   }
   p.x=q.x;p.z=q.z;remaining-=step
  }
 }
 parry(){
  const p=this.p
  if(!this.active||this.intro||p.parryCD||p.swing||p.stop||p.lower||p.guard)return
  p.guard=parry.raise+parry.window;p.parryCD=parry.cd
  this.sound('bolt',null,.55)
 }
 hurt(amount,from,hostile=true){
  const p=this.p
  if(!this.active||this.intro||p.stop)return
  const pos=along(viewpoint(p),viewDirection(p),.68)
  if(hostile&&p.guard>0&&p.guard<=parry.window+1e-8){
   const enemy=from.kind?from:this.s.enemies.find(e=>e.id===from.owner)
   stagger(enemy)
   p.guard=0;p.lower=parry.lower;p.stop=parry.stop;p.inv=.47
   this.emit('parry',{pos});this.sound('parry');this.shake(.48)
   return
  }
  if(p.inv>0)return
  p.hp=max(0,p.hp-amount);p.inv=.47;p.hurt=clamp(.18+amount*.022,.22,.62)
  pos.y-=.23
  this.emit('wound',{pos,amount})
  p.damageFrom=atan2(from.x-p.x,from.z-p.z)
  this.sound('wound');this.shake(.95)
  if(!p.hp){
   this.s.status='dead';this.sound('down');this.emit('dead')
  }
 }
 equip(j){
  if(!this.active||this.intro||this.p.stop||this.p.guard||this.p.lower||!guns[j])return
  if(j>=this.s.unlocked){
   this.toast('未入手　／　第'+(j+1)+'ステージで入手可能',1.6)
   this.p.showGuns=1.8
   return
  }
  selectWeapon(this,j);this.p.autoReload=0
 }
 cycle(step){
  this.equip((this.p.gun+step+this.s.unlocked)%this.s.unlocked)
  this.p.showGuns=1.45
 }
 reload(){if(this.active&&!this.intro)reload(this)}
 complete(){
  const s=this.s,g=this.goal
  if(!this.active)return
  const manual=g.kind==='gate'||g.kind==='crane'||g.id==='exit'
  if(g.kind==='defend'&&s.defend>0)return
  if(g.kind==='boss'&&!s.events.some((v,i)=>this.stage.breaches[i].pack.includes('b')&&v.finished))return
  if(manual||['boss','defend','nests'].includes(g.kind)){
   if(g.kind==='gate'||g.id==='exit')muster(this)
   if(clearance(this).total){
    if(!s.awaiting&&manual)this.sound('denied')
    s.awaiting=g.id
    return
   }
   delete s.awaiting
  }
  if(g.id==='exit'){
   s.status='cleared';this.sound('clear');this.emit('clear');return
  }
  s.done[g.id]=true;s.progress++
  if(g.kind==='power'||g.id==='air'){
   this.p.hp=min(100,this.p.hp+28);this.sound('power',g)
   this.toast('給電復旧　／　スーツを修復')
  }
  if(g.kind==='gate'||g.kind==='crane'){
   s.doors[g.id]=0
   this.sound(g.kind==='crane'?'crane':'door',g)
  }
  if(g.id==='start')s.defend=this.stage.defendTime
  if(g.id==='defend')this.sound('power')
  if(this.stage.unlock?.after===g.id){
   const award=this.stage.unlock
   s.unlocked=award.gun+1
   this.equip(award.gun)
   s.reward={gun:award.gun,time:s.time}
   this.p.showGuns=0
   s.toast=null
   this.sound('acquire')
   this.emit('award',{award})
  }
  if(g.speaker){
   this.note(g.speaker,g.text,5.6)
   this.sound(g.id==='escape'?'knock':g.id==='mute'||g.id==='defend'?'interference':'radio',null,.64)
  }
  this.sound('accept')
  this.emit('checkpoint')
 }
 near(){
  const p=this.p,s=this.s
  const inReach=o=>dist(o,p)<2.42
  if(s.awaiting&&inReach(this.goal)&&clearance(this).total)
   return {target:this.goal,action:this.objective,kind:'locked'}
  if(inReach(this.goal)&&!['nests','defend','boss'].includes(this.goal.kind))
   return {target:this.goal,action:this.goal.action,kind:'goal'}
  const log=this.stage.logs.find(inReach)
  if(log)return {target:log,action:'記録を読む「'+log.title+'」',kind:'log'}
  const other=this.stage.goals.find(g=>!s.done[g.id]&&inReach(g)&&!['defend','boss','nests'].includes(g.kind))
  if(other)return {target:other,action:'ロック中　／　'+this.objective,kind:'locked'}
  return null
 }
 interact(){
  if(!this.active||this.intro||this.p.stop||this.p.guard||this.p.lower)return
  const n=this.near()
  if(!n){this.toast('端末や記録に近づいてください',1.3);return}
  if(n.kind==='log'){
   if(!this.s.logs.includes(this.s.index)){
    this.s.logs.push(this.s.index);this.emit('checkpoint')
   }
   this.sound('read')
   this.emit('log',{index:this.s.index})
  }else if(n.kind==='goal')this.complete()
  else{this.sound('denied');this.toast(this.objective,1.55)}
 }
 turn(dx,dy){
  if(!this.active||this.intro)return
  this.p.yaw+=dx;this.p.pitch=clamp(this.p.pitch+dy,-pitchLimit,pitchLimit)
  this.p.sway=clamp(this.p.sway+dx,-.12,.12)
 }
 tick(dt,input={}){
  if(!this.active)return
  const s=this.s,p=this.p
  if(p.stop>0){
   if(input.fire&&p.stop<.15)this.bufferStrike=true
   p.stop=max(0,p.stop-dt)
   return
  }
  s.time+=dt
  for(const [id,v] of this.numbers)if(s.time-v.time>1)this.numbers.delete(id)
  const boss=this.intro
  if(boss){
   boss.age+=dt
   p.flash=p.shake=p.hurt=0
   if(s.cue)s.cue.t=0
   const msg=s.messages.at(-1)
   if(msg)msg.t-=dt
   if(boss.age>=4.7&&!boss.roared){boss.roared=true;this.sound('howl',boss,1.4)}
   if(boss.age>=boss.emerge){p.inv=max(.64,p.inv);boss.cool=1.2}
   return
  }
  if(p.guard>0){
   p.guard=max(0,p.guard-dt)
   if(!p.guard)p.lower=parry.lower
  }else p.lower=max(0,p.lower-dt)
  for(const k of ['land','blinkCD','parryCD','inv','hurt','kill','hit','flash','showGuns','switchTime'])p[k]=max(0,p[k]-dt)
  p.shake*=Math.exp(-dt*7.7);p.sway*=Math.exp(-dt*11)
  if(p.autoReload>0){p.autoReload-=dt;if(p.autoReload<=0)reload(this)}
  s.saved=max(0,s.saved-dt)
  if(s.toast)s.toast.t-=dt
  if(s.cue)s.cue.t-=dt
  let msg=s.messages.at(-1)
  if(msg)msg.t-=dt
  finishDeaths(s,dt)
  for(const id in s.doors)if(s.doors[id]<1)s.doors[id]=min(1,s.doors[id]+dt*(id==='crane'?.42:.92))
  this.world.setDoors(s.doors)
  for(let n of s.nests)n.flash=max(0,n.flash-dt)
  this.move(dt,input)
  if(!msg||msg.t<.15){
   const zone=this.zone.id,tag='heard_'+zone
   if(!s.done[tag]){
    const line=signals[s.index]?.find(text=>text[0]===zone)
    if(line){
     const [,who,words,sound]=line
     this.note(who,words,4.96)
     this.sound(sound,null,sound==='knock'?.76:.67)
     s.done[tag]=true
    }
   }
  }
  this.stage.caches.forEach((c,i)=>{
   if(!s.collected.includes(i)&&dist(c,p)<1.28&&p.hp<100){
    s.collected.push(i);p.hp=min(100,p.hp+46);this.sound('health');this.toast('救急キット　／　体力を回復')
   }
  })
  if(this.bufferStrike&&!p.lower){
   this.bufferStrike=false
   input={...input,fire:true}
  }
  weaponsTick(this,dt,input)
  moveMissiles(this,dt)
  if(!this.active||p.stop)return
  encounters(this,dt)
  if(!this.active)return
  if(this.blockedRoom&&!this.remaining.total)this.blockedRoom=null
  const g=this.goal
  if(g.kind==='nests'&&s.nests.every(n=>!n.hp))this.complete()
  else if(g.kind==='defend'){
   s.defend=max(0,s.defend-dt)
   if(!s.defend)this.complete()
  }else if(g.kind==='boss'&&!s.enemies.some(e=>e.kind==='b'&&e.hp))this.complete()
  else if(s.awaiting&&!clearance(this).total){
   delete s.awaiting
   if(dist(p,g)<2.42)this.complete()
   else this.toast('区画の掃討完了')
  }
 }
 move(dt,input){
  const p=this.p
  const x=input.x||0,z=input.z||0,len=hypot(x,z)
  const sprint=!!(len&&input.run&&!input.aim&&!input.fire&&!input.crouch)
  p.crouch=approach(p.crouch,+!!input.crouch,14,dt)
  p.run=approach(p.run,+sprint,9,dt)
  p.lean=approach(p.lean,x,8,dt)
  p.moving=approach(p.moving,+(len>0),14,dt)
  this.turn((input.yaw||0)*dt*1.86,(input.pitch||0)*dt*1.35)
  if(input.jump&&!p.dashing&&p.lift<=0&&!input.crouch){p.vy=3.94;this.sound('jump')}
  const airborne=p.dashing,height=p.lift
  p.vy=max(-3.24,p.vy-dt*6.28);p.lift+=p.vy*dt
  if(airborne)this.dashStep(p.lift<0?height/-p.vy:dt)
  if(p.lift<=0){
   if(p.vy<-1.9){this.sound('land');p.land=.2}
   p.lift=0;p.vy=0
   if(airborne)this.endDash()
  }
  if(airborne)return
  if(p.pull>0){
   this.movePlayer(p.pullX*dt*7,p.pullZ*dt*7)
   p.pull=max(0,p.pull-dt)
  }
  if(!len)return
  const step=(sprint?6:3.83)*dt*(p.lift>0?.89:1)*(1-p.aim*.46)*(1-p.crouch*.45)
  let ox=p.x,oz=p.z
  this.movePlayer((x*cos(p.yaw)+z*sin(p.yaw))*step/len,(z*cos(p.yaw)-x*sin(p.yaw))*step/len)
  const actual=hypot(p.x-ox,p.z-oz)
  p.stride+=actual*2.45;p.step-=actual
  if(p.step<=0&&actual>0&&p.lift<.01){
   this.sound(['core','freight','cargo','aux','fault'].includes(this.zone.kind)?'stepGrate':'step',null,
    (sprint?1.1:.76)*(1-.6*p.crouch))
   p.step=sprint?1.54:1.32
  }
 }
}
