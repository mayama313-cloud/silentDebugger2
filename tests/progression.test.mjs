import test from 'node:test'
import assert from 'node:assert/strict'
import { Simulation } from '../src/simulation.js'
import { forms,dash } from '../src/combat.js'
import { injure } from '../src/arsenal.js'
import { clearance } from '../src/encounters.js'
import { dist,inside } from '../src/space.js'
import { pilot } from './pilot.mjs'

function step(sim,n,input={}){
 for(let i=0;i<n;i++)sim.tick(.01,input)
}
function empty(index=0){
 const sim=new Simulation(index)
 sim.s.events.forEach((event,i)=>Object.assign(event,{armed:true,finished:true,spawned:sim.stage.breaches[i].pack.length}))
 return sim
}
function add(sim,kind,x,z){
 const def=forms[kind]
 const e={kind,id:sim.nextId(),x,z,y:def.height,hp:def.hp,source:{x,z,y:0},
  age:10,emerge:kind==='b'?6.8:.68,yaw:0,wind:0,charge:0,step:0,phase:0,cool:10,flash:0,
  stun:kind==='b'?0:8,repath:0,path:[],strafe:1}
 sim.s.enemies.push(e)
 return e
}
function kill(sim,e){
 injure(sim,e,50000,e,null,{x:0,y:0,z:1},0)
}
function lift(){
 const sim=empty()
 Object.assign(sim.s,{progress:3,done:{key:true,power:true,gate:true},doors:{gate:1}})
 sim.p.z=35
 return sim
}

test('Exit waits for both collapses, restores midway and credits each death exactly once',()=>{
 const sim=lift(),first=add(sim,'h',1,33),last=add(sim,'c',-1,33)
 sim.interact()
 assert.equal(sim.s.awaiting,'exit')
 assert.equal(sim.remaining.alive,2)
 kill(sim,first);kill(sim,first)
 step(sim,10)
 assert.equal(sim.remaining.alive,1)
 assert.equal(sim.remaining.dying,1)
 kill(sim,last);sim.interact()
 assert.equal(sim.s.kills,2);assert.equal(sim.targets().length,0)
 const restored=Simulation.restore(JSON.parse(JSON.stringify(sim.snapshot())))
 step(restored,47)
 assert.equal(restored.s.status,'active')
 assert.equal(restored.remaining.dying,1)
 step(restored,1)
 assert.equal(restored.s.status,'cleared')
 assert.equal(restored.remaining.total,0)
 step(restored,2)
 assert.equal(restored.output.filter(e=>e.type==='clear').length,1)
 const next=new Simulation(1,restored.carry())
 assert.equal(next.remaining.total,0);assert.equal(next.s.kills,0)
 assert.equal(next.s.totalKills,2)
})

test('No zero-count gap between a pending wave, emerging actors and a second spawn',()=>{
 const sim=lift()
 const event=sim.s.events[4]
 Object.assign(event,{finished:false,spawned:0,armed:false,clock:0})
 sim.interact()
 assert.equal(clearance(sim).pending,2)
 let sawGap=false
 for(let i=0;i<310&&sim.active;i++){
  sim.tick(.01)
  if(event.spawned===1&&!sim.s.enemies.length)sawGap=true
  for(const e of sim.targets())kill(sim,e)
  if(sim.active)assert.ok(clearance(sim).total>0)
 }
 assert.ok(sawGap);assert.equal(sim.s.kills,2)
 assert.equal(sim.s.status,'cleared')
})

test('Room boundary blocks walking, forced movement and dash until death finishes',()=>{
 const sim=empty(),p=sim.p
 Object.assign(p,{x:-2.94,z:12})
 const e=add(sim,'c',1.3,9)
 const next=add(sim,'w',-9,12)
 sim.movePlayer(-.1,0)
 assert.equal(sim.zone.id,'axis')
 sim.blink(-1,0);step(sim,2)
 assert.ok(!p.dashing&&p.x>=-3)
 Object.assign(p,{pull:.1,pullX:-1,pullZ:0})
 step(sim,12)
 assert.equal(sim.zone.id,'axis')
 kill(sim,e);step(sim,35,{x:-1})
 assert.equal(sim.zone.id,'axis')
 step(sim,4,{x:-1})
 assert.equal(sim.zone.id,'lab')
 assert.equal(sim.remaining.target,next)
 assert.equal(sim.remaining.total,1)
})

test('Gate sweeps skipped proximity waves but excludes the encounter beyond it',()=>{
 const sim=empty()
 Object.assign(sim.s,{progress:2,done:{key:true,power:true}})
 sim.p.z=28
 for(const i of [2,5])Object.assign(sim.s.events[i],{armed:false,finished:false,spawned:0})
 sim.interact()
 assert.equal(sim.s.events[2].armed,true)
 assert.equal(sim.s.events[5].armed,false)
 assert.equal(sim.s.doors.gate,undefined)
 step(sim,100)
 kill(sim,sim.targets()[0]);step(sim,35)
 assert.equal(sim.s.doors.gate,undefined)
 step(sim,1)
 assert.equal(sim.s.doors.gate,0)
 assert.equal(clearance(sim).pending,1)
})

test('Boss objective requires the boss, its death animation and all support enemies',()=>{
 const sim=empty(4)
 Object.assign(sim.s,{progress:2,done:{mute:true,gate:true},doors:{gate:1}})
 const boss=add(sim,'b',0,32),escort=add(sim,'w',4,28)
 sim.p.z=24
 kill(sim,boss)
 step(sim,110)
 assert.equal(sim.goal.id,'boss')
 kill(sim,escort)
 step(sim,35);assert.equal(sim.goal.id,'boss')
 step(sim,1);assert.equal(sim.goal.id,'course')
})

test('Every deck finishes with no living, dying or pending actors and all packs spawned',()=>{
 for(let i=0;i<5;i++){
  const sim=new Simulation(i),driver=pilot(sim,{logs:false,sprint:true})
  while(sim.active&&sim.s.time<160)driver.take(.01)
  assert.equal(sim.s.status,'cleared','deck '+i)
  assert.equal(clearance(sim).total,0)
  assert.equal(sim.s.kills,sim.stage.breaches.reduce((n,v)=>n+v.pack.length,0))
 }
})

test('Burrowing travels directly under a bridge console without changing surface collisions',()=>{
 const sim=empty(4),world=sim.world
 const boss=add(sim,'b',1.5,28)
 boss.nextDive=0
 Object.assign(sim.p,{x:9,z:28})
 const desk=world.blocks.find(b=>b.source?.type==='nav'&&b.x>0)
 let under=false
 for(let i=0;i<755;i++){
  sim.tick(.01)
  if(inside(boss,desk)){
   under=true
   assert.ok(boss.dive);assert.ok(!world.free(boss,forms.b.radius))
   assert.equal(boss.z,28)
  }
 }
 assert.ok(under&&!boss.dive)
 assert.ok(dist(sim.p,boss)<1.2&&world.free(boss,forms.b.radius))
 assert.equal(sim.p.hp,80)
 const ground={x:2,z:28}
 for(let i=0;i<80;i++)world.move(ground,.1,0,forms.b.radius)
 assert.ok(ground.x<desk.x0)
})

test('Blocked emergence relocates before the warning, stays fixed and respects bulkheads',()=>{
 const sim=empty(4),world=sim.world,r=forms.b.radius
 const e=add(sim,'b',1.5,28)
 e.nextDive=0
 Object.assign(sim.p,{x:7.1,z:28})
 step(sim,660)
 assert.equal(world.free(e,r),false)
 step(sim,15)
 assert.ok(e.dive.warning&&world.free(e,r))
 const locked={...e}
 sim.p.z+=4;step(sim,80)
 assert.equal(dist(e,locked),0)
 assert.ok(!e.dive&&world.free(e,r))
 const below=world.belowDeck(r),q={x:0,z:20}
 for(let i=0;i<80;i++)below.move(q,0,-.1,r)
 assert.ok(q.z>19)
 world.setDoors({gate:1})
 for(let i=0;i<80;i++)below.move(q,0,-.1,r)
 assert.ok(q.z<18)
 for(let i=0;i<150;i++)below.move(q,.1,0,r)
 assert.ok(q.x<2&&below.free(q,r-.001))
})

test('Blink maintains launch speed past trail fade, ignores steering, resets on landing',()=>{
 const sim=empty(),p=sim.p
 sim.blink(0,1)
 let frames=0
 while(p.dashing&&frames<120){
  const z=p.z
  sim.tick(.01,{yaw:1,x:-1,z:-1,crouch:true,aim:true,jump:true})
  if(p.lift>0)assert.ok(Math.abs(p.z-z-dash.speed*.01)<1e-7)
  assert.equal(p.x,0)
  frames++
 }
 assert.ok(frames>65&&frames<80)
 assert.equal(p.lift,0);assert.equal(p.dashZ,0);assert.equal(p.dashing,false)
 const end={...p}
 step(sim,15)
 assert.equal(dist(end,p),0)
 step(sim,1,{z:1})
 assert.ok(dist(end,p)>0&&dist(end,p)<.05)
})

test('Airborne blink survives save/load and is stopped by a wall',()=>{
 const sim=empty()
 step(sim,21,{jump:true})
 sim.blink(0,1);step(sim,50)
 assert.equal(sim.p.warp,0);assert.ok(sim.p.dashing)
 const restored=Simulation.restore(sim.snapshot()),z=restored.p.z
 step(restored,5)
 assert.ok(Math.abs(restored.p.z-z-.05*dash.speed)<1e-6)
 const wall=empty()
 wall.blink(1,0);step(wall,25)
 assert.ok(wall.p.lift>0&&!wall.p.dashing&&wall.p.x<2.3)
 assert.equal(wall.p.dashX,0)
})

test('Defense timer expiration alone never advances a wave with surviving enemies',()=>{
 const sim=empty(3)
 Object.assign(sim.s,{progress:3,done:{a:true,b:true,start:true},defend:.01})
 const e=add(sim,'c',0,18)
 step(sim,3)
 assert.equal(sim.s.defend,0)
 assert.equal(sim.goal.id,'defend')
 kill(sim,e)
 step(sim,35);assert.equal(sim.goal.id,'defend')
 step(sim,1);assert.equal(sim.goal.id,'gate')
})

test('An old save containing an enemy beyond the closed crane can still open it',()=>{
 const previous=empty(2)
 add(previous,'h',23,25)
 const sim=Simulation.restore(previous.snapshot())
 assert.equal(clearance(sim).total,0)
 sim.complete()
 assert.ok(sim.s.done.crane)
 step(sim,1)
 assert.ok(sim.targets().some(e=>e.kind==='h'))
})

test('Underground pursuit follows a moving player, resumes from a save and leaves the hull intact',()=>{
 const sim=empty(4),e=add(sim,'b',1.5,28)
 Object.assign(sim.s,{progress:2,done:{mute:true,gate:true},doors:{gate:1}})
 e.nextDive=0
 Object.assign(sim.p,{x:9,z:28})
 step(sim,124)
 assert.ok(!sim.world.free(e,forms.b.radius))
 const restored=Simulation.restore(sim.snapshot()),boss=restored.s.enemies[0]
 restored.p.z=33
 step(restored,250)
 assert.ok(boss.dive&&dist(boss,restored.p)<1.1)
 assert.ok(restored.world.free(boss,forms.b.radius))
 boss.dive=null;boss.nextDive=10
 const below=restored.world.belowDeck(forms.b.radius)
 assert.ok(below.free({x:5.34,z:28},forms.b.radius))
 assert.ok(!restored.world.free({x:5.34,z:28},forms.b.radius))
})
