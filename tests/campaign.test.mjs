import test from 'node:test'
import assert from 'node:assert/strict'
import { stages,epilogue } from '../src/campaign.js'
import { Simulation } from '../src/simulation.js'
import { forms,guns,viewpoint } from '../src/arsenal.js'
import { Archive,defaults } from '../src/storage.js'
import { Visibility } from '../src/visibility.js'
import { currentRoom,seeded,heading,along,dist } from '../src/space.js'
import { renderCue } from '../src/foley.js'
import { soundBank } from '../tools/sound-bank.mjs'
import { run } from './pilot.mjs'

const frames=(sim,n,input)=>{for(let i=0;i<n;i++)sim.tick(.01,input)}
test('Every compartment starts empty. An approach warns first, then tears the duct open.',()=>{
 for(let i=0;i<5;i++){
  const sim=new Simulation(i)
  frames(sim,1200)
  assert.equal(sim.s.enemies.length,0)
  assert.ok(!sim.s.events.some(e=>e.armed))
  assert.equal(sim.s.unlocked,[1,1,2,3,4][i])
  const gun=sim.p.gun
  for(let n=sim.s.unlocked;n<4;n++){sim.equip(n);assert.equal(sim.p.gun,gun)}
 }
 const sim=new Simulation()
 frames(sim,70,{z:1})
 assert.ok(sim.s.events[0].warned)
 assert.equal(sim.s.enemies.length,0)
 assert.ok(sim.output.some(e=>e.name==='rattle'&&e.pos.x<0))
 frames(sim,100)
 assert.ok(sim.output.some(e=>e.type==='vent'))
 assert.equal(sim.s.enemies[0].kind,'c')
 assert.ok(sim.s.events[0].open)
 frames(sim,2600)
 assert.equal(sim.s.status,'dead')
 assert.equal(sim.p.hp,0)
})

for(const logs of [true,false])test('Full campaign with '+(logs?'all five records':'no optional records'),()=>{
 let carry={},awards=[],used=new Set()
 for(const [index,stage] of stages.entries()){
  const sim=new Simulation(index,carry)
  assert.ok(Simulation.valid(sim.snapshot()))
  const {events,gunsUsed}=run(sim,{logs,sprint:!logs,onEvent(current,event){
   if(event.type==='award'){
    const w=event.award
    awards.push([index,w.gun,w.after])
    assert.ok(current.s.done[w.after])
    assert.equal(current.p.gun,w.gun)
   }
   if(event.type!=='clear'&&current.active){
    const saved=JSON.parse(JSON.stringify(current.snapshot()))
    assert.equal(Simulation.valid(saved),true,'corrupt save at '+index+' / '+event.type)
    const same=Simulation.restore(saved)
    assert.equal(same.p.gun,current.p.gun)
    assert.equal(same.s.unlocked,current.s.unlocked)
    assert.deepEqual(same.s.done,current.s.done)
    assert.deepEqual(same.s.doors,current.s.doors)
    assert.deepEqual(same.s.events,current.s.events)
   }
  }})
  assert.equal(sim.s.status,'cleared',stage.title+' / '+sim.goal.id)
  assert.equal(sim.s.progress,stage.goals.length-1)
  assert.ok(events.some(([type])=>type==='clear'))
  if(index===2)assert.equal(sim.s.nests.filter(n=>!n.hp).length,3)
  if(index===3){assert.equal(sim.s.defend,0);assert.ok(sim.s.time>stage.defendTime)}
  if(index===4){assert.ok(sim.s.done.enrage);assert.ok(sim.s.done.boss)}
  carry=sim.carry()
  for(const id of gunsUsed)used.add(id)
 }
 assert.deepEqual(awards,[[1,1,'roll'],[2,2,'crane'],[3,3,'a']])
 assert.equal(carry.logs.length,logs?5:0)
 assert.ok(carry.totalKills>40)
 assert.equal(used.size,4)
 assert.notEqual(epilogue(5).at(-1),epilogue(4).at(-1))
})

test('Key credentials and electricity are necessary to enter the first lift',()=>{
 const sim=new Simulation()
 const gate=sim.stage.goals.find(g=>g.id==='gate')
 frames(sim,550,{z:1,run:true})
 assert.ok(dist(sim.p,gate)<2.42)
 assert.equal(sim.near()?.kind,'locked')
 sim.interact()
 assert.equal(sim.s.progress,0)
 assert.equal(sim.world.route(sim.p,sim.stage.goals.at(-1),2).length,0)
 assert.ok(!sim.s.done.gate)
})

test('Different weapons, reload, penetration, spin-up and explosive splash',()=>{
 const target=(sim,id,x,z)=>({id,kind:'w',x,z,y:1.68,hp:forms.w.hp,age:2,emerge:.5,
   yaw:0,phase:0,wind:0,cool:2,charge:0,stun:1,flash:0,step:0,path:[],repath:0,strafe:1})
 const tryShot=j=>{
  const sim=new Simulation(3,{gun:j})
  sim.p.pitch=0
  const a=target(sim,99,0,6),b=target(sim,100,0,8)
  sim.s.enemies.push(a,b)
  sim.tick(.01,{fire:true})
  return {sim,a,b}
 }
 const rifle=tryShot(0)
 assert.ok(rifle.a.hp<forms.w.hp&&rifle.b.hp===forms.w.hp)
 rifle.sim.reload()
 frames(rifle.sim,155)
 assert.equal(rifle.sim.p.ammo[0],guns[0].mag)
 const laser=tryShot(1)
 assert.equal(laser.a.hp+laser.b.hp,0)
 const gatling=tryShot(2)
 assert.equal(gatling.sim.p.shots,0)
 frames(gatling.sim,88,{fire:true})
 assert.ok(gatling.sim.p.shots>=11)
 const rocket=new Simulation(4,{gun:3})
 rocket.p.pitch=0
 const a=target(rocket,99,0,6),b=target(rocket,100,1.8,6)
 rocket.s.enemies.push(a,b)
 rocket.tick(.01,{fire:true})
 assert.equal(rocket.s.missiles.length,1)
 assert.equal(a.hp,forms.w.hp)
 frames(rocket,24)
 assert.ok(rocket.output.some(e=>e.type==='explosion'))
 assert.equal(a.hp,0);assert.ok(b.hp<forms.w.hp)
})

test('Manual and automatic snapshots are independent and reject malformed state',()=>{
 const memory=new Map()
 const store={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}
 const sim=new Simulation(),saves=new Archive(store)
 saves.save('auto',sim)
 frames(sim,220,{z:1})
 saves.save('manual',sim)
 assert.equal(saves.slot('auto').state.p.z,1.7)
 const other=new Archive(store)
 assert.ok(other.slot('manual').state.enemies.length>0)
 assert.equal(other.slot('manual').state.events[0].open,true)
 const fresh=Simulation.restore(other.slot('manual').state)
 const hp=fresh.p.hp
 fresh.hurt(90,{x:0,z:4})
 assert.equal(fresh.p.hp,hp)
 for(const change of [s=>s.p.gun=2,s=>s.unlocked=4,s=>s.events[0]=null,s=>s.p.yaw=NaN,
  s=>s.messages.push({}),s=>s.index=5,s=>s.done.key=true,s=>s.p.ammo[0]=-1,
  s=>s.progress=1,s=>s.enemies[0].kind='missing',s=>s.missiles.push(null),s=>s.logs=[-1]]){
  const s=sim.snapshot();change(s)
  assert.equal(Simulation.valid(s),false)
 }
 const blocked=new Archive({getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}})
 assert.equal(blocked.save('manual',sim),false)
 assert.ok(blocked.slot('manual'))
 saves.settings.sensitivity=.41;saves.settings.fov=180;saves.saveSettings()
 assert.equal(new Archive(store).settings.sensitivity,.41)
 assert.equal(new Archive(store).settings.fov,defaults.fov)
})

test('PCM: finite, normalised, audible and different for each weapon',async()=>{
 const bank=await soundBank()
 const signatures=new Set()
 for(const name of ['rifle','chain','laser','rocket','blast','howl','knock','rattle','step','stepGrate','vent','stomp','boot']){
  const pcm=renderCue(bank,name)
  let total=0,peak=0
  for(let f of pcm){total+=f*f;peak=Math.max(peak,Math.abs(f))}
  assert.ok(peak<=1&&total>.1,name+' amplitude')
  assert.ok(pcm.length>1600)
  assert.ok(!signatures.has(total),name+' duplicated')
  signatures.add(total)
 }
})

test('Door visibility never excludes a room reached by a visible ray',()=>{
 const random=seeded(2849)
 for(let i=0;i<5;i++){
  const sim=new Simulation(i),v=new Visibility(sim.stage),doors={}
  for(let d of sim.stage.doors)if(d.lock)doors[d.lock]=1
  sim.world.setDoors(doors)
  const grid=sim.world.grid()
  for(let j=0;j<210;j++){
   let eye
   do{eye=grid.point(Math.floor(random()*grid.n))}while(!sim.world.free(eye))
   eye.y=1.61
   const yaw=random()*Math.PI*2
   const camera={rotation:{x:0,y:-yaw,z:0},position:{x:eye.x,z:-eye.z},fov:75,aspect:1.85}
   const visible=v.from(camera,doors)
   for(let k=-8;k<=8;k++){
    const ray=heading(yaw+Math.atan(Math.tan(75*Math.PI/360)*1.85*k/8),0)
    const length=sim.world.trace(eye,ray)
    const point=along(eye,ray,Math.max(.01,length-.13))
    const room=currentRoom(sim.stage,point)
    assert.ok(visible.has(room),[i,room.id,JSON.stringify(eye),yaw,k].join(', '))
   }
  }
 }
})
