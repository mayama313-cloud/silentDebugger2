import test from 'node:test'
import assert from 'node:assert/strict'
import { Simulation } from '../src/simulation.js'
import { forms,guardPose,dash } from '../src/combat.js'
import { injure,viewpoint } from '../src/arsenal.js'
import { organ } from '../src/anatomy.js'
import { dist,ray } from '../src/space.js'
import { pilot } from './pilot.mjs'

function arena(kind,range=4){
 const sim=new Simulation(4),def=forms[kind]
 const e={kind,id:sim.nextId(),x:0,z:sim.p.z+range,y:def.height,hp:def.hp,
  source:{x:0,z:6,y:0},age:9,emerge:kind==='b'?6.8:.68,yaw:0,phase:0,wind:0,cool:0,charge:0,stun:0,flash:0,step:0,path:[],repath:0,strafe:1}
 sim.s.enemies.push(e)
 return {sim,e,p:sim.p}
}
function run(sim,n,keys={}){
 for(let i=0;i<n;i++)sim.tick(.01,keys)
}
function hit(sim,e,n,weak=false){
 const q=weak?organ(e,sim.s):e
 injure(sim,e,n,q,weak?{mult:1}:null,ray(viewpoint(sim.p),q),0)
}

test('Guard holsters, locks fire, freezes the world for 50 ticks and recovers smoothly',()=>{
 const {sim,p,e}=arena('h')
 e.cool=2
 sim.parry()
 let prev=0
 for(let i=0;i<14;i++){
  sim.parry();sim.tick(.01,{fire:true})
  assert.ok(guardPose(p)>=prev);prev=guardPose(p)
 }
 assert.equal(prev,1)
 sim.hurt(22,e)
 const frozen=structuredClone(e),clock=sim.s.time
 run(sim,49,{fire:true,z:1})
 assert.ok(p.stop>0)
 run(sim,1,{fire:true,z:1})
 assert.equal(p.stop,0);assert.equal(sim.s.time,clock);assert.deepEqual(e,frozen)
 assert.equal(e.disabled.left,forms.h.stagger)
 for(let i=0;i<16;i++){
  sim.tick(.01,{fire:true})
  assert.ok(guardPose(p)<=prev);prev=guardPose(p)
 }
 assert.equal(p.shots,0)
 hit(sim,e,12)
 assert.equal(e.hp,forms.h.hp-24)
 const other={...e,id:2,disabled:null}
 hit(sim,other,12)
 assert.equal(other.hp,e.hp-12)
 run(sim,3)
 assert.equal(guardPose(p),0);assert.equal(p.shots,1)
 run(sim,220)
 assert.equal(e.disabled?.down,false)
 assert.equal(dist(frozen,e),0);assert.equal(e.wind,0)
 run(sim,2);assert.equal(e.disabled,null)
})

test('One new enemy joins each campaign stage in actual play',()=>{
 for(const [i,kind] of [...'oslmr'].entries()){
  const sim=new Simulation(i),driver=pilot(sim)
  const seen=new Set()
  while(sim.active&&sim.s.time<115&&seen.size<1){
   driver.take(.01)
   for(const e of sim.s.enemies)if('oslmr'.includes(e.kind))seen.add(e.kind)
  }
  assert.deepEqual([...seen],[kind])
  assert.ok(Simulation.valid(sim.snapshot()))
 }
})

test('All five specials hit for their own damage, and eye grows back',()=>{
 for(const [kind,range,damage] of [['o',4,30],['s',2.8,24],['l',9,20],['m',6,18],['r',7,14]]){
  const {sim,p,e}=arena(kind,range)
  run(sim,3);assert.ok(e.lock,kind)
  if(kind==='o'){
   run(sim,78)
   assert.ok(sim.s.missiles.some(m=>m.eye&&m.owner===e.id))
   assert.equal(organ(e,sim.s),null)
   assert.ok(sim.output.some(x=>x.type==='spray'))
  }
  run(sim,145)
  assert.equal(p.hp,100-damage,kind)
  if(kind==='o'){run(sim,34);assert.ok(organ(e,sim.s))}
  if(kind==='r')assert.ok(p.z>3)
  if(kind==='l')assert.ok(sim.output.some(x=>x.name==='bloodRay'))
 }
})

test('Eye parry disables its shooter, not nearby actors',()=>{
 const {sim,p,e}=arena('o',4)
 run(sim,91);sim.parry();run(sim,26)
 assert.ok(p.stop>0&&e.disabled)
 assert.equal(p.hp,100)
})

test('Beam requires distance, respects cover and misses a jump or dash',()=>{
 const close=arena('l',3)
 run(close.sim,25);assert.equal(close.e.wind,0)
 for(const mode of ['dash','jump','cover']){
  const {sim,p,e}=arena('l',9)
  run(sim,69)
  assert.ok(e.wind>.5)
  if(mode==='dash')sim.blink(1,0)
  if(mode==='jump')sim.tick(.01,{jump:true})
  if(mode==='cover')sim.world.surfaces.push({x0:-2,x1:2,y:0,h:4,z0:4,z1:5})
  run(sim,65)
  assert.equal(p.hp,100,mode)
  assert.ok(sim.output.some(x=>x.type==='lance'))
 }
})

test('Dash passes beside the shield and strikes its exposed back',()=>{
 const {sim,p,e}=arena('s',2.8)
 p.x=1.45
 run(sim,1)
 const start={...p}
 sim.blink(0,1)
 run(sim,48)
 assert.ok(Math.abs(dist(start,p)-dash.speed*.48)<1e-6&&p.z>e.z&&p.lift>0)
 const q=organ(e,sim.s)
 p.yaw=Math.atan2(q.x-p.x,q.z-p.z)
 p.pitch=Math.atan2(q.y-viewpoint(p).y,dist(p,q))
 sim.tick(.01,{fire:true,aim:true})
 assert.equal(sim.numbers.get(e.id)?.grade,'weak')
 assert.ok(forms.s.hp-e.hp>190)
 const front=arena('s')
 hit(front.sim,front.e,100)
 assert.equal(forms.s.hp-front.e.hp,32)
})

test('Only actual weak damage counts. Down lasts five seconds and never chains',()=>{
 const {sim,e}=arena('b',8)
 hit(sim,e,1200);assert.equal(e.weakTotal||0,0)
 hit(sim,e,4499,true)
 assert.equal(e.weakTotal,4499);assert.ok(!e.disabled)
 hit(sim,e,1,true)
 assert.ok(e.disabled.down);assert.equal(e.weakTotal,0)
 assert.equal(sim.output.filter(x=>x.type==='blood').length,3)
 const before={...e}
 run(sim,200);hit(sim,e,2300,true)
 assert.equal(e.hp,before.hp-4600)
 run(sim,299)
 assert.ok(e.disabled&&e.y>1.6)
 assert.equal(dist(before,e),0)
 assert.equal(e.weakTotal,0);assert.equal(sim.s.missiles.length,0)
 run(sim,1);assert.ok(!e.disabled)
 hit(sim,e,4500,true);assert.equal(e.disabled.duration,5)
})

test('Dive telegraphs, tracks, locks, erupts for 20 and allows three counters',()=>{
 for(const mode of ['hit','parry','jump','dash']){
  const {sim,p,e}=arena('b',10)
  e.nextDive=0
  run(sim,55);assert.ok(e.dive&&!sim.targets().includes(e))
  const start={...e}
  run(sim,625)
  assert.ok(e.dive.warning&&dist(e,p)<1.2&&dist(e,start)>6)
  const target={...e}
  run(sim,32)
  if(mode==='parry'){run(sim,22);sim.parry()}
  if(mode==='jump')sim.tick(.01,{jump:true})
  if(mode==='dash')sim.blink(1,0)
  while(e.dive&&sim.s.time<8)sim.tick(.01)
  assert.ok(!e.dive)
  assert.equal(dist(target,e),0)
  assert.ok(Math.abs(sim.s.time-7.55)<.011)
  assert.equal(p.hp,mode==='hit'?80:100,mode)
  assert.equal(!!e.disabled,mode==='parry')
 }
})

test('A legacy encounter gains the new wave and boss HP only once',()=>{
 const {sim}=arena('b',10)
 const s=sim.snapshot()
 delete s.duels;s.events.pop();s.enemies[0].hp=6400
 const upgraded=Simulation.restore(s)
 assert.equal(upgraded.s.enemies[0].hp,12800)
 assert.equal(Simulation.restore(upgraded.snapshot()).s.enemies[0].hp,12800)
})
