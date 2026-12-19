import { stages,signals } from './campaign.js'
import { World, approach, dist, clamp, min, max, sin, cos, atan2, hypot, abs, ray, distance3, currentRoom } from './space.js'
import { forms, guns, weaponsTick, moveMissiles, reload, selectWeapon, viewpoint } from './arsenal.js'
import { encounters } from './encounters.js'

export const saveVersion=5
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
  if(s.events.length!==stage.breaches.length||s.nests.length!==(stage.nests?.length??0)||
    !s.events.every((v,i)=>finite(v?.clock)&&Number.isInteger(v.spawned)&&v.spawned>=0&&
     v.spawned<=stage.breaches[i].pack.length&&!!v.finished===(v.spawned===stage.breaches[i].pack.length)))return false
  if(!s.enemies.every(e=>point(e)&&['c','w','h','b'].includes(e.kind)&&point(e.source)&&finite(e.hp)&&finite(e.age)&&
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
 get active(){return this.s.status==='active'}
 targets(){
  const s=this.s
  const out=s.enemies.filter(e=>e.hp>0&&e.age>=e.emerge*.55)
  if(s.done.crane)for(const n of s.nests)if(n.hp>0)out.push(n)
  return out
 }
 target(){
  if(this.goal.kind==='nests')return this.s.nests.filter(n=>n.hp>0).sort((a,b)=>dist(this.p,a)-dist(this.p,b))[0]||this.goal
  if(this.goal.kind==='boss')return this.s.enemies.find(e=>e.kind==='b')||this.goal
  return this.goal
 }
 get objective(){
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
 hurt(amount,from){
  let p=this.p
  if(p.inv>0||!this.active)return
  p.hp=max(0,p.hp-amount);p.inv=.47;p.hurt=.59
  p.damageFrom=atan2(from.x-p.x,from.z-p.z)
  this.sound('wound');this.shake(.95)
  if(!p.hp){
   this.s.status='dead';this.sound('down');this.emit('dead')
  }
 }
 equip(j){
  if(!this.active||!guns[j])return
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
 reload(){if(this.active)reload(this)}
 complete(){
  const s=this.s,g=this.goal
  if(!this.active)return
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
  if(inReach(this.goal)&&!['nests','defend','boss'].includes(this.goal.kind))
   return {target:this.goal,action:this.goal.action,kind:'goal'}
  const log=this.stage.logs.find(inReach)
  if(log)return {target:log,action:'記録を読む「'+log.title+'」',kind:'log'}
  const other=this.stage.goals.find(g=>!s.done[g.id]&&inReach(g)&&!['defend','boss','nests'].includes(g.kind))
  if(other)return {target:other,action:'ロック中　／　'+this.objective,kind:'locked'}
  return null
 }
 interact(){
  if(!this.active)return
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
  if(!this.active)return
  this.p.yaw+=dx;this.p.pitch=clamp(this.p.pitch+dy,-1.41,1.41)
  this.p.sway=clamp(this.p.sway+dx,-.12,.12)
 }
 tick(dt,input={}){
  if(!this.active)return
  const s=this.s,p=this.p
  s.time+=dt
  for(const k of ['inv','hurt','kill','hit','flash','showGuns','switchTime'])p[k]=max(0,p[k]-dt)
  p.shake*=Math.exp(-dt*7.7);p.sway*=Math.exp(-dt*11)
  if(p.autoReload>0){p.autoReload-=dt;if(p.autoReload<=0)reload(this)}
  s.saved=max(0,s.saved-dt)
  if(s.toast)s.toast.t-=dt
  if(s.cue)s.cue.t-=dt
  let msg=s.messages.at(-1)
  if(msg)msg.t-=dt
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
  weaponsTick(this,dt,input)
  moveMissiles(this,dt)
  if(!this.active)return
  encounters(this,dt)
  if(!this.active)return
  if(this.goal.kind==='nests'&&s.nests.every(n=>!n.hp))this.complete()
  if(this.goal.kind==='defend'){
   s.defend=max(0,s.defend-dt)
   if(!s.defend)this.complete()
  }
  if(this.goal.kind==='boss'&&s.events.some((v,i)=>this.stage.breaches[i].pack.includes('b')&&v.finished)&&
    !s.enemies.some(e=>e.kind==='b'&&e.hp>0))this.complete()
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
  if(input.jump&&p.lift<=0&&!input.crouch){p.vy=4.3;this.sound('jump')}
  p.vy-=dt*14.5;p.lift+=p.vy*dt
  if(p.lift<=0){if(p.vy<-3.8)this.sound('land');p.lift=0;p.vy=0}
  if(!len)return
  const step=(sprint?6:3.83)*dt*(1-p.aim*.46)*(1-p.crouch*.45)
  let ox=p.x,oz=p.z
  this.world.move(p,(x*cos(p.yaw)+z*sin(p.yaw))*step/len,(z*cos(p.yaw)-x*sin(p.yaw))*step/len,.44)
  const actual=hypot(p.x-ox,p.z-oz)
  p.stride+=actual*2.45;p.step-=actual
  if(p.step<=0&&actual>0&&p.lift<.01){
   this.sound(['core','freight','cargo','aux','fault'].includes(this.zone.kind)?'stepGrate':'step',null,
    (sprint?1.1:.76)*(1-.6*p.crouch))
   p.step=sprint?1.54:1.32
  }
 }
}
