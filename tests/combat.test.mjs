import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene,Mesh,Vector3,MeshBasicMaterial } from 'three'
import { Simulation } from '../src/simulation.js'
import { organ,anatomy } from '../src/anatomy.js'
import { forms,viewpoint,toggleKnife,weaponsTick } from '../src/arsenal.js'
import { Creatures } from '../src/creatures.js'
import { dist } from '../src/space.js'
import { Controls } from '../src/input.js'
import { pilot } from './pilot.mjs'

function actor(kind,id=1,z=6){
 const def=forms[kind]
 return {kind,id,hp:def.hp,x:0,y:def.height,z,age:8,emerge:kind==='b'?6.8:.68,
  yaw:0,phase:1,wind:0,flash:0,charge:0,cool:1,stun:1,repath:0,path:[],step:0,strafe:1}
}
function aim(sim,q){
 const p=sim.p
 p.yaw=Math.atan2(q.x-p.x,q.z-p.z)-p.kickX
 p.pitch=Math.atan2(q.y-viewpoint(p).y,dist(p,q))-p.kickY
}
function frames(sim,n,input){
 for(let i=0;i<n;i++)sim.tick(.01,input)
}

test('Animated hit spheres match the actual Three.js joints for all creatures',()=>{
 const sim=new Simulation(4),s=sim.s
 assert.deepEqual(['c','w','h','b'].map(k=>forms[k].hp),[264,417,966,22500])
 sim.stage={...sim.stage,breaches:[{pack:Object.keys(anatomy).join('')}]}
 const actors=new Creatures({sim,world:new Scene(),materials:{body:new MeshBasicMaterial()},glow(){},shadow:()=>new Mesh()})
 s.enemies=Object.keys(anatomy).map((k,i)=>actor(k,i+1))
 for(let t of [0,.28,.66,1]){
  s.time=10*t;s.done.enrage=t>.4
  for(const e of s.enemies)Object.assign(e,{phase:t*6,wind:t,yaw:4*t,flash:t*.087,charge:.33*t})
  actors.update(s,s.time,.01)
  for(const e of s.enemies){
   const spec=anatomy[e.kind],q=organ(e,s)
   const bone=actors.pool.get(e.id).root.getObjectByName(spec.joint||spec.body)
   const [x,y,z]=spec.offset
   const v=bone.localToWorld(new Vector3(x,y,-z))
   assert.ok(v.distanceTo(new Vector3(q.x,q.y,-q.z))<1e-6,e.kind)
   assert.ok(Math.abs(bone.getWorldScale(v).x*spec.r-q.r)<1e-6)
  }
 }
 actors.dispose()
})

test('Blink respects closed doors, scenery and cooldown. Low gravity retains control',()=>{
 const sim=new Simulation(),p=sim.p
 const start={...p}
 sim.blink(0,1)
 assert.equal(dist(start,p),0)
 frames(sim,9)
 assert.ok(dist(start,p)>1&&p.lift>0&&p.warp>0&&sim.world.free(p,.44))
 const after={...p}
 sim.blink(1,0)
 assert.equal(dist(after,p),0)
 for(let i=0;i<64;i++){
  Object.assign(p,start,{yaw:i*Math.PI/32})
  sim.blink(0,1)
  for(let step=0;step<48;step++)sim.move(.01,{})
  assert.ok(sim.world.free(p,.44)&&sim.world.clear(start,p,.43))
 }
 Object.assign(p,start)
 sim.tick(.01,{jump:true})
 frames(sim,85,{z:1})
 assert.ok(p.lift>.6&&p.z>start.z+2)
 frames(sim,52)
 assert.equal(p.lift,0)
 const gate=new Simulation(4)
 Object.assign(gate.p,{x:0,z:16})
 gate.blink(0,1);frames(gate,55)
 assert.ok(gate.p.z<17.4)
})

test('Parry blocks one attack, grants a counter and times out on a miss',()=>{
 const sim=new Simulation(),e=actor('c')
 sim.parry();frames(sim,16);sim.hurt(11,e)
 assert.equal(sim.p.hp,100)
 assert.ok(sim.p.stop&&e.disabled&&sim.output.some(x=>x.type==='parry'))
 sim.parry();assert.equal(sim.p.guard,0)
 sim.s.enemies.push(e)
 frames(sim,70)
 aim(sim,organ(e,sim.s));sim.tick(.01,{fire:true})
 assert.equal(sim.numbers.get(e.id).grade,'critical')
 const late=new Simulation()
 late.parry();frames(late,34);late.hurt(22,e)
 assert.equal(late.p.hp,78)
 assert.ok(late.output.some(x=>x.type==='wound'))
})

test('Blade resolves on contact, twists on an organ and preserves ammunition',()=>{
 for(const kind of Object.keys(anatomy)){
  const sim=new Simulation(),p=sim.p,e=actor(kind,1,p.z+2)
  if(kind==='s')e.yaw=Math.PI
  sim.s.enemies.push(e)
  toggleKnife(sim);frames(sim,25)
  for(let i=0;i<21;i++){
   aim(sim,organ(e,sim.s))
   weaponsTick(sim,.01,{fire:true})
  }
  assert.equal(sim.numbers.get(1).grade,'critical')
  assert.equal(p.gouge,anatomy[kind].twist)
  assert.equal(p.ammo[0],32)
  assert.equal(sim.output.filter(x=>x.name==='gouge').length,1)
 }
 const sim=new Simulation(),p=sim.p,e=actor('h',1,p.z+2)
 sim.s.enemies.push(e);toggleKnife(sim);frames(sim,25)
 aim(sim,{...e,y:1.58})
 for(let i=0;i<30;i++)weaponsTick(sim,.01,{fire:true})
 assert.equal(forms.h.hp-e.hp,112)
 frames(sim,30)
 toggleKnife(sim);assert.equal(p.knife,false)
})

test('Burst accumulation and predictable recovery',()=>{
 const sim=new Simulation(),p=sim.p,e=actor('b')
 sim.s.enemies.push(e)
 for(let i=0;i<31;i++){
  aim(sim,organ(e,sim.s))
  weaponsTick(sim,.01,{fire:true})
 }
 assert.equal(p.shots,4)
 const hit=sim.numbers.get(1)
 assert.equal(hit.total,forms.b.hp-e.hp)
 assert.equal(hit.grade,'weak')
 assert.ok(p.kickY>.016&&p.kickX>0)
 frames(sim,110)
 assert.ok(p.kickY<.001&&!p.burst&&!sim.numbers.size)
})

test('ECHO rises from below deck with combat suspended, including across a save',()=>{
 const sim=new Simulation(4),driver=pilot(sim)
 while(!sim.intro&&sim.active&&sim.s.time<100)driver.take(.01)
 assert.ok(sim.intro&&sim.intro.source.y<0)
 const restored=Simulation.restore(sim.snapshot()),p=restored.p,shots=p.shots
 const start={...p}
 frames(restored,600,{fire:true,z:1})
 assert.ok(restored.intro&&!restored.targets().includes(restored.intro))
 assert.equal(dist(start,p),0)
 assert.equal(shots,p.shots)
 assert.equal(p.hp,start.hp)
 frames(restored,88)
 assert.ok(!restored.intro&&restored.targets().some(e=>e.kind==='b'))
})

test('Combat keys coexist with terminals, torch, gun selection and old saves',()=>{
 const sim=new Simulation(),p=sim.p
 const input=Object.create(Controls.prototype)
 input.app={sim,mode:'play',events(){}}
 input.keys=new Set()
 const press=code=>input.key({code})
 press('KeyW');press('KeyE')
 assert.ok(p.blinkCD>0&&sim.s.progress===0)
 press('KeyQ');press('KeyF');press('KeyT')
 assert.ok(p.guard&&!p.knife&&p.torch)
 frames(sim,51);press('KeyF');assert.ok(p.knife)
 press('Digit1')
 assert.ok(!p.knife)
 Object.assign(p,{x:sim.goal.x,z:sim.goal.z-1.4})
 press('KeyG')
 assert.equal(sim.s.progress,1)
 const snap=sim.snapshot()
 const e=actor('w')
 e.hp=100;e.source={x:0,y:1,z:6}
 snap.enemies=[e]
 delete snap.anatomy
 delete snap.p.knife
 const restored=Simulation.restore(snap)
 assert.equal(restored.s.enemies[0].hp,300)
 assert.equal(Simulation.restore(restored.snapshot()).s.enemies[0].hp,300)
 assert.equal(restored.p.knife,false)
})

test('Enemy projectiles can be parried but self-inflicted blasts cannot',()=>{
 const sim=new Simulation(),p=sim.p
 sim.parry();frames(sim,12)
 sim.s.missiles.push({id:8,x:p.x,y:1.36,z:p.z+.38,v:{x:0,y:0,z:-1},life:1,age:0,speed:8,damage:13})
 sim.tick(.01)
 assert.ok(p.stop&&p.hp===100&&!sim.s.missiles.length)
 const blast=new Simulation()
 blast.parry();frames(blast,12);blast.hurt(10,{x:0,z:3},false)
 assert.equal(blast.p.hp,90)
 assert.equal(blast.p.stop,0)
})
