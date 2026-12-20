import { forms,damageScale,trackWeak } from './combat.js'
export { forms } from './combat.js'
import { organ } from './anatomy.js'
import { PI, min, max, sin, clamp, approach, dist, distance3,
 ray, sphereRay, heading, along } from './space.js'

export const guns=[
 {name:'KESTREL',model:'KR–9',type:'マシンガン',mag:32,interval:.095,damage:43,reload:1.44,recoil:.64,pattern:[.016,6.4,[0,2,3,1,-2,-3,-1,1]],spread:.009,zoom:.69,
  color:'#ffbd64',hint:'中距離向けの自動小銃。短い連射で狙いを保てる。'},
 {name:'LANCER',model:'VX–2',type:'貫通レーザー',mag:6,interval:.58,damage:211,reload:1.88,recoil:.83,pattern:[.034,8,[1,-1]],spread:0,zoom:.55,
  color:'#76f9ff',hint:'一直線に並ぶ標的を貫通する。発光器官への精密射撃に。'},
 {name:'CYCLONE',model:'GA–6',type:'ガトリング',mag:108,interval:.049,damage:33,reload:2.46,recoil:.48,pattern:[.009,5,[-1,-2,-2,1,2,3,2,0]],spread:.032,zoom:.8,
  color:'#ffc86c',hint:'長押しで回転数が上がる六連銃。右ボタンで予備回転。'},
 {name:'SUNBURST',model:'RL–4',type:'ロケット',mag:4,interval:.77,damage:456,reload:2.28,recoil:1.57,pattern:[.071,4.6,[-3,2,3,-2]],spread:.003,zoom:.72,
  color:'#ff8556',hint:'着弾地点の周囲を爆破する。接近時は爆風に注意。'}
]
export function selectWeapon(sim,j){
 const p=sim.p
 if((j===p.gun&&!p.knife)||!guns[j]||j>=sim.s.unlocked)return
 p.knife=false;p.swing=0;p.burst=0;p.gun=j;p.switchTime=.38;p.reload=0;p.delay=.23;p.spool=0;p.showGuns=1.65;p.aim=0
 sim.sound('swap')
}
export function reload(sim){
 const p=sim.p,w=guns[p.gun]
 if(p.guard||p.lower||p.stop||p.knife||p.reload||p.switchTime||p.ammo[p.gun]===w.mag)return
 p.reload=w.reload;p.aim=0
 sim.sound('reload'+p.gun)
}
export function viewDirection(p){return heading(p.yaw+p.kickX,p.pitch+p.kickY)}
export function viewpoint(p){
 return {x:p.x,y:1.625+p.lift-.53*p.crouch+.024*p.moving*sin(p.stride*2),z:p.z}
}
function ejection(sim,d){
 const p=sim.p,src=viewpoint(p)
 sim.emit('case',{src:along(src,d,.53),yaw:p.yaw,v:p.gun===2?1.45:1})
}

export function toggleKnife(sim){
 const p=sim.p
 if(!sim.active||sim.intro||p.swing>0||p.guard||p.lower||p.stop)return
 p.knife=!p.knife;p.switchTime=.24;p.showGuns=0;p.reload=p.autoReload=p.spool=p.aim=0
 p.delay=max(.19,p.delay);p.burst=0
 sim.sound('swap')
}

function contact(sim,a,src,d,depth,pad=0){
 const def=forms[a.kind],o=organ(a,sim.s)
 const body=sphereRay(src,d,a,def.hit+pad,def.half)
 const weak=o&&((src.x-a.x)*(o.x-a.x)+(src.z-a.z)*(o.z-a.z)>0)
 const core=weak?sphereRay(src,d,o,o.r+pad):Infinity
 const t=min(body,core)
 if(t>depth)return null
 // The body ellipsoid is deliberately generous. Its front may cover an exposed eye.
 const exposed=core<=depth
 return {a,t,q:along(src,d,exposed?core:t),weak:exposed?o:null}
}
function melee(sim,dt,input){
 const p=sim.p
 if(!p.lower&&!p.swing&&input.fire&&!p.delay&&!p.switchTime&&!p.guard){
  p.swing=.56;p.delay=.56;p.gouge=0
  sim.sound('slash')
 }
 const before=p.swing
 p.swing=max(0,before-dt)
 if(before<=.42||p.swing>.42)return
 const src=viewpoint(p),d=viewDirection(p),limit=min(2.08,sim.world.trace(src,d))
 const hit=sim.targets().map(a=>contact(sim,a,src,d,limit,.085)).filter(Boolean).sort((a,b)=>a.t-b.t)[0]
 if(!hit)return
 const {a,q,weak}=hit
 if(weak){
  p.gouge=weak.twist
  p.delay=.64;sim.shake(.7)
  if(a.kind!=='b'&&!a.disabled){a.stun=.42;a.wind=a.charge=0;a.lock=null}
 }
 injure(sim,a,weak?176:112,q,weak,d,'knife')
}

export function weaponsTick(sim,dt,input){
 const p=sim.p,w=guns[p.gun],minigun=p.gun===2
 p.aim=approach(p.aim,input.aim&&!p.guard&&!p.lower&&!p.knife&&!p.reload&&!p.switchTime?1:0,16,dt)
 p.spool=approach(p.spool,!p.guard&&!p.lower&&!p.knife&&minigun&&(input.aim||input.fire)&&!p.reload?1:0,input.fire?5:3.4,dt)
 p.rotor=(p.rotor+p.spool*dt*21)%(2*PI)
 if(p.reload){
  p.reload=max(0,p.reload-dt)
  if(!p.reload){p.ammo[p.gun]=w.mag;sim.sound('bolt')}
 }
 const [rise,recovery,drift]=w.pattern
 p.rest+=dt
 if(p.rest>.32)p.burst=0
 const decay=Math.exp(-dt*recovery*(p.rest<.085?.38:1))
 p.kickY*=decay;p.kickX*=decay
 p.recoil*=Math.exp(-dt*13)
 p.delay=max(0,p.delay-dt)
 if(p.knife)return melee(sim,dt,input)
 if(p.guard||p.lower||p.stop||!input.fire||p.switchTime||p.reload||p.delay||minigun&&p.spool<.48)return
 if(!p.ammo[p.gun]){reload(sim);return}
 const rnd=()=>sim.random()-.5,j=p.gun
 const spread=w.spread*(1-.66*p.aim)*(1+p.moving*.52)*(1-.31*p.crouch)
 const d=heading(p.yaw+p.kickX+rnd()*spread,p.pitch+p.kickY+rnd()*spread)
 const src=viewpoint(p)
 p.ammo[j]--;p.delay=w.interval*(minigun?1.96-p.spool:1)
 p.flash=j===1?.126:j===3?.135:.071;p.recoil=w.recoil
 const scale=(1-.49*p.aim)*(1-.24*p.crouch)
 p.kickY=min(.102,p.kickY+rise*scale)
 p.kickX+=drift[p.burst++%drift.length]*.0026*scale;p.rest=0
 p.shots++;sim.sound(['rifle','laser','chain','rocket'][j])
 sim.shake(w.recoil*(j===3?.83:.29))
 if(j===3){
  sim.s.missiles.push({id:sim.nextId(),friendly:true,...src,v:d,life:3,age:0,speed:25,trail:0})
 }else{
  if(j!==1)ejection(sim,d)
  let depth=sim.world.trace(src,d)
  const hits=[]
  for(let a of sim.targets()){
   const hit=contact(sim,a,src,d,depth,j===1?.04:0)
   if(hit)hits.push(hit)
  }
  hits.sort((a,b)=>a.t-b.t)
  let hit=false
  for(let {a,t,q,weak} of hits){
   hit=true
   injure(sim,a,w.damage,q,weak,d,j)
   if(j!==1){depth=t;break}
  }
  const end=along(src,d,max(.02,depth-.025))
  if(!hit||j===1){
   sim.emit('impact',{pos:end,d,laser:j===1})
   if(j!==2||p.shots%3===0)sim.sound('ricochet',end,.6)
  }
  sim.emit('ray',{j,end,src,d})
 }
 if(p.ammo[j]===0)p.autoReload=p.delay+.05
}

export function injure(sim,a,base,pos,weak,d,weapon){
 if(a.hp<=0||a.dive||sim.p.stop||a.age<a.emerge)return
 const p=sim.p,crit=!!a.disabled||!!weak&&weapon==='knife'
 const damage=min(a.hp,Math.round(base*(weak?.mult||1)*damageScale(a,p)))
 a.hp-=damage;a.flash=.087
 if(weak)trackWeak(sim,a,damage)
 p.hit=.155;p.critical=crit||!!weak
 const grade=crit?'critical':weak?'weak':'normal'
 const old=sim.numbers.get(a.id),now=sim.s.time
 sim.numbers.set(a.id,{pos:{x:pos.x,y:pos.y,z:pos.z},grade,time:now,
  total:damage+(old&&now-old.time<.76?old.total:0)})
 sim.emit('blood',{pos:{x:pos.x,y:pos.y,z:pos.z},d,crit,weak:!!weak,weapon})
 const cue=weapon==='knife'?weak?'gouge':'cut':'impact'+weapon
 if(now-(sim.lastHit[cue]??-1)>.042){
  sim.sound(cue,pos,weapon===2?.55:.88)
  if(weak)sim.sound('pierce',null,.58)
  sim.lastHit[cue]=now
 }
 if(a.hp){
  if(a.kind==='b'&&a.hp<forms.b.hp*.49&&!sim.s.done.enrage){
   sim.s.done.enrage=true;sim.sound('howl',a,1.3)
   sim.note('保全回線','発光器官が開いた。一気に叩く！',3)
  }
  return
 }
 const big=a.kind==='h'||a.kind==='b'||a.kind==='n'
 sim.p.kill=.29;sim.p.hit=.26
 sim.sound(big?'rupture':'break',a)
 sim.shake((big?1:.53)*clamp(5/max(1,dist(sim.p,a)),.16,1))
 sim.emit('death',{pos:{x:a.x,y:a.y,z:a.z},kind:a.kind,yaw:a.yaw,id:a.id})
 // A lethal hit is credited once. The actor remains until its collapse ends.
 const duration=a.kind==='b'?1.05:big?.58:.36
 a.death={left:duration,duration}
 a.lock=null
 if(a.kind!=='n')sim.s.kills++
 if(a.kind==='b'){
  sim.s.missiles=sim.s.missiles.filter(b=>b.friendly)
  sim.emit('explosion',{pos:{x:a.x,y:a.y,z:a.z},big:true})
 }
}

function explode(sim,pos,direct){
 sim.sound('blast',pos,1.35);sim.shake(clamp(7/(dist(pos,sim.p)+.5),.28,1.55))
 sim.emit('explosion',{pos,big:false})
 for(let a of sim.targets()){
  let r=distance3(pos,a)
  if(r>5.75||sim.world.trace(pos,ray(pos,a))<r-.34)continue
  const hit=direct?.a===a?direct:null
  injure(sim,a,guns[3].damage*(hit?1:clamp(1.29-r/4.85,.16,1)),hit?.q||a,hit?.weak,ray(pos,a),3)
 }
 const viewer=viewpoint(sim.p),r=distance3(pos,viewer)
 if(r<3.6&&sim.world.trace(pos,ray(pos,viewer))>r-.1)
  sim.hurt(Math.ceil(26*(1-r/3.6)),pos,false)
}
export function moveMissiles(sim,dt){
 const p=sim.p
 for(let m of sim.s.missiles){
  if(p.stop)break
  m.age+=dt;m.life-=dt
  let length=m.speed*dt,stop=sim.world.trace(m,m.v,.016)
  let direct
  if(m.friendly){
   for(let o of sim.targets()){
    const hit=contact(sim,o,m,m.v,stop,.08)
    if(hit){direct=hit;stop=hit.t}
   }
   m.trail-=dt
   if(m.trail<=0){m.trail=.024;sim.emit('trail',{pos:{x:m.x,y:m.y,z:m.z}})}
  }else{
   const t=sphereRay(m,m.v,{x:p.x,y:.96+p.lift-p.crouch*.24,z:p.z},.43,.93-p.crouch*.26)
   if(t<=length&&t<stop){sim.hurt(m.damage,m);stop=t}
  }
  const pos=along(m,m.v,min(length,max(0,stop-.044)))
  Object.assign(m,pos)
  if(stop<=length||m.life<=0){
   m.life=0
   if(m.friendly)explode(sim,along(pos,m.v,-min(.2,m.age*m.speed*.5)),stop<=length?direct:null)
   else if(m.eye){sim.emit('spray',{pos});sim.sound('cut',pos)}
   else{sim.emit('splash',{pos});sim.sound('acid',pos,.58)}
  }
 }
 sim.s.missiles=sim.s.missiles.filter(m=>m.life>0)
}
