import { PI, min, max, sin, cos, abs, hypot, clamp, approach, dist, distance3,
 ray, sphereRay, heading, along } from './space.js'

export const guns=[
 {name:'KESTREL',model:'KR–9',type:'マシンガン',mag:32,interval:.095,damage:31,reload:1.44,recoil:.64,spread:.009,zoom:.69,
  color:'#ffbd64',hint:'中距離向けの自動小銃。短い連射で狙いを保てる。'},
 {name:'LANCER',model:'VX–2',type:'貫通レーザー',mag:6,interval:.58,damage:148,reload:1.88,recoil:.83,spread:0,zoom:.55,
  color:'#76f9ff',hint:'一直線に並ぶ標的を貫通する。発光器官への精密射撃に。'},
 {name:'CYCLONE',model:'GA–6',type:'ガトリング',mag:108,interval:.049,damage:22,reload:2.46,recoil:.48,spread:.032,zoom:.8,
  color:'#ffc86c',hint:'長押しで回転数が上がる六連銃。右ボタンで予備回転。'},
 {name:'SUNBURST',model:'RL–4',type:'ロケット',mag:4,interval:.77,damage:296,reload:2.28,recoil:1.57,spread:.003,zoom:.72,
  color:'#ff8556',hint:'着弾地点の周囲を爆破する。接近時は爆風に注意。'}
]
export const forms={
 c:{name:'ハサミムシ',hp:88,speed:2.51,radius:.47,reach:2.4,height:.68,half:.59,hit:.66,damage:11,cool:1.36,wind:.48},
 w:{name:'漂泳体',hp:139,speed:1.68,radius:.48,reach:12,height:1.97,half:.84,hit:.64,damage:13,cool:2.7,wind:.68},
 h:{name:'甲殻兵',hp:322,speed:1.46,radius:.63,reach:6.3,height:1.14,half:1.14,hit:.81,damage:22,cool:2.8,wind:.86},
 b:{name:'擬声体  ／  ECHO',hp:2250,speed:1.76,radius:1.03,reach:22,height:1.72,half:1.6,hit:1.19,damage:15,cool:2.14,wind:.94},
 n:{name:'卵嚢',hp:204,speed:0,radius:.55,height:1,half:1.08,hit:.8}
}

export function selectWeapon(sim,j){
 const p=sim.p
 if(j===p.gun||!guns[j]||j>=sim.s.unlocked)return
 p.gun=j;p.switchTime=.38;p.reload=0;p.delay=.23;p.spool=0;p.showGuns=1.65;p.aim=0
 sim.sound('swap')
}
export function reload(sim){
 const p=sim.p,w=guns[p.gun]
 if(p.reload||p.switchTime||p.ammo[p.gun]===w.mag)return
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

export function weaponsTick(sim,dt,input){
 const p=sim.p,w=guns[p.gun],minigun=p.gun===2
 p.aim=approach(p.aim,input.aim&&!p.reload&&!p.switchTime?1:0,16,dt)
 p.spool=approach(p.spool,minigun&&(input.aim||input.fire)&&!p.reload?1:0,input.fire?5:3.4,dt)
 p.rotor=(p.rotor+p.spool*dt*21)%(2*PI)
 if(p.reload){
  p.reload=max(0,p.reload-dt)
  if(!p.reload){p.ammo[p.gun]=w.mag;sim.sound('bolt')}
 }
 p.kickY*=Math.exp(-dt*12);p.kickX*=Math.exp(-dt*15)
 p.recoil*=Math.exp(-dt*13)
 p.delay=max(0,p.delay-dt)
 if(!input.fire||p.switchTime||p.reload||p.delay||minigun&&p.spool<.48)return
 if(!p.ammo[p.gun]){reload(sim);return}
 const rnd=()=>sim.random()-.5,j=p.gun
 const spread=w.spread*(1-.66*p.aim)*(1+p.moving*.52)*(1-.31*p.crouch)
 const d=heading(p.yaw+p.kickX+rnd()*spread,p.pitch+p.kickY+rnd()*spread)
 const src=viewpoint(p)
 p.ammo[j]--;p.delay=w.interval*(minigun?1.96-p.spool:1)
 p.flash=j===1?.126:j===3?.135:.071;p.recoil=w.recoil
 p.kickY=min(.043,p.kickY+w.recoil*(.023+.009*rnd())*(1-.61*p.aim))
 p.kickX+=w.recoil*rnd()*.021
 p.shots++;sim.sound(['rifle','laser','chain','rocket'][j])
 sim.shake(w.recoil*(j===3?.83:.29))
 if(j===3){
  sim.s.missiles.push({id:sim.nextId(),friendly:true,...src,v:d,life:3,age:0,speed:25,trail:0})
 }else{
  if(j!==1)ejection(sim,d)
  let depth=sim.world.trace(src,d)
  const hits=[]
  for(let a of sim.targets()){
   let def=forms[a.kind]
   const t=sphereRay(src,d,a,def.hit+(j===1?.085:0),def.half)
   if(t>depth)continue
   let q=along(src,d,t)
   let crit=a.kind==='b'?abs(q.y-a.y)<.54:a.kind!=='n'&&q.y-a.y>def.half*.27
   hits.push({a,t,q,crit})
  }
  hits.sort((a,b)=>a.t-b.t)
  let hit=false
  for(let {a,t,q,crit} of hits){
   hit=true
   injure(sim,a,Math.round(w.damage*(crit?1.62:1)),q,crit,d)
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

export function injure(sim,a,damage,pos,crit=false,d={x:0,y:0,z:1}){
 if(a.hp<=0)return
 a.hp=max(0,a.hp-damage)
 a.flash=.087
 sim.p.hit=.155;sim.p.critical=crit
 sim.emit('blood',{pos,d,crit})
 if(a.hp){
  if(sim.p.shots%2===0||crit)sim.sound('hit',pos,.64)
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
 if(a.kind!=='n')sim.s.kills++
 if(a.kind==='b'){
  sim.s.missiles=sim.s.missiles.filter(b=>b.friendly)
  sim.emit('explosion',{pos:{x:a.x,y:a.y,z:a.z},big:true})
 }
}

function explode(sim,pos){
 sim.sound('blast',pos,1.35);sim.shake(clamp(7/(dist(pos,sim.p)+.5),.28,1.55))
 sim.emit('explosion',{pos,big:false})
 for(let a of sim.targets()){
  let r=distance3(pos,a)
  if(r>5.75||sim.world.trace(pos,ray(pos,a))<r-.34)continue
  injure(sim,a,Math.round(guns[3].damage*clamp(1.29-r/4.85,.16,1)),a,false,ray(pos,a))
 }
 const viewer=viewpoint(sim.p),r=distance3(pos,viewer)
 if(r<3.6&&sim.world.trace(pos,ray(pos,viewer))>r-.1)
  sim.hurt(Math.ceil(26*(1-r/3.6)),pos)
}
export function moveMissiles(sim,dt){
 const p=sim.p
 for(let m of sim.s.missiles){
  m.age+=dt;m.life-=dt
  let length=m.speed*dt,stop=sim.world.trace(m,m.v,.016)
  if(m.friendly){
   for(let o of sim.targets()){
    const def=forms[o.kind]
    stop=min(stop,sphereRay(m,m.v,o,def.hit+.08,def.half))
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
   if(m.friendly)explode(sim,along(pos,m.v,-min(.2,m.age*m.speed*.5)))
   else{sim.emit('splash',{pos});sim.sound('acid',pos,.58)}
  }
 }
 sim.s.missiles=sim.s.missiles.filter(m=>m.life>0)
}
