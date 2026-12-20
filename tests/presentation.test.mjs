// Exercise real Three.js transforms, particle buffers and effect lifetimes in
// Node. Only texture painting is stubbed. Pixel output requires the browser run.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Simulation } from '../src/simulation.js'
import { Effects } from '../src/effects.js'
import { WeaponView } from '../src/weapon-view.js'
import { Creatures } from '../src/creatures.js'
import { forms,stagger } from '../src/combat.js'
import { injure } from '../src/arsenal.js'
import { releaseGeometry,dropTemplates } from '../src/mesh.js'

function setup(t){
 const original=globalThis.document
 const ctx=new Proxy({},{get:()=>()=>ctx})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const sim=new Simulation(4),world=new T.Scene()
 const mat=new T.MeshBasicMaterial()
 const kit={sim,world,camera:new T.PerspectiveCamera(),settings:{shake:1,flicker:true},
  localMaterials:[],atlas:{text:()=>[0,0,1,1],stripe:()=>[0,0,1,1]},
  materials:{hand:mat,body:mat,uniforms:{hotspots:{value:[0,1,2].map(()=>new T.Vector4())},
   colors:{value:[0,1,2].map(()=>new T.Color())}}},glow:()=>new T.Sprite(),shadow:()=>new T.Mesh()}
 t.after(()=>{
  if(original===undefined)delete globalThis.document
  else globalThis.document=original
  releaseGeometry(world);mat.dispose();dropTemplates()
  for(const m of kit.localMaterials)m.dispose()
 })
 return kit
}

test('All four gun rigs lower before the guard and return without a pose jump',t=>{
 const kit=setup(t),{sim}=kit,p=sim.p,view=new WeaponView(kit)
 for(let j=0;j<4;j++){
  p.parryCD=0;p.gun=j
  const gun=view.groups[j].root
  view.pose(p,0,.01)
  const y=gun.position.y
  sim.parry()
  let prev=y
  for(let i=0;i<51;i++){
   sim.tick(.01)
   view.pose(p,sim.s.time,.01)
   assert.ok(Math.abs(gun.position.y-prev)<.16)
   if(i===3)assert.ok(gun.position.y<y-.32&&gun.visible)
   if(i>=7&&i<31)assert.ok(!gun.visible&&view.blade.visible)
   prev=gun.position.y
  }
  assert.ok(gun.visible&&!view.blade.visible&&Math.abs(prev-y)<.016)
 }
 view.dispose()
})

test('Weak strikes emit more liquid, prints reach surfaces and buffers stay bounded',t=>{
 const kit=setup(t),{sim}=kit,fx=new Effects(kit)
 const pos={x:0,y:.8,z:4},e={...pos,kind:'h',hp:966,id:2,age:2,emerge:1}
 function strike(weak){
  injure(sim,e,43,pos,weak,{x:0,y:0,z:1},0)
  const event=sim.output.splice(0).find(v=>v.type==='blood')
  assert.ok(event);fx.event(event)
 }
 strike(null)
 const count=fx.blood.drops.length
 strike({mult:2})
 assert.ok(count>0&&fx.blood.drops.length>2*count)
 assert.ok(!fx.motes.some(q=>q.type==='shard'))
 for(let i=0;i<64;i++)fx.blood.burst({x:0,y:.022,z:4},1)
 fx.update(sim.s,0,.01)
 assert.ok(fx.blood.mesh.count<=288&&fx.blood.mesh.count>0)
 assert.ok(fx.scars.length>0&&fx.scars.length<=48)
 for(let i=0;i<15;i++)fx.update(sim.s,0,.1)
 assert.equal(fx.blood.mesh.count,0)
 fx.dispose()
})

test('Boss disappears beneath its tracking pool, erupts and folds into a down pose',t=>{
 const kit=setup(t),{sim}=kit,fx=new Effects(kit),actors=new Creatures(kit)
 const e={kind:'b',id:sim.nextId(),x:0,y:forms.b.height,z:12,hp:forms.b.hp,
  wind:0,age:10,emerge:6.8,phase:0,flash:0,cool:0,stun:0,nextDive:0,charge:0,repath:0,
  step:0,path:[],yaw:0,strafe:1}
 sim.s.enemies.push(e)
 for(let i=0;i<760;i++){
  sim.tick(.01)
  if(i%5!==0)continue
  actors.update(sim.s,sim.s.time,.05);fx.update(sim.s,sim.s.time,.05)
  if(i>=60&&i<715){
   assert.equal(fx.pool.position.x,e.x);assert.equal(fx.pool.position.z,-e.z)
   assert.equal(actors.pool.get(e.id).root.visible,false)
  }
  if(i===710)assert.ok(fx.mound.visible&&fx.mound.scale.y>.16)
 }
 assert.equal(fx.pool,null)
 assert.ok(actors.pool.get(e.id).root.visible)
 stagger(e,true)
 for(let i=0;i<120;i++)sim.tick(.01)
 actors.update(sim.s,sim.s.time,.01)
 const root=actors.pool.get(e.id).root
 assert.ok(root.rotation.z>1&&root.position.y<1)
 actors.dispose();fx.dispose()
})

test('A lethal hit keeps the collapsing model visible until the room can unlock',t=>{
 const kit=setup(t),{sim}=kit,actors=new Creatures(kit)
 const e={kind:'c',id:sim.nextId(),x:0,y:forms.c.height,z:4,hp:264,age:2,emerge:.68,
  yaw:0,phase:0,wind:0,charge:0,flash:0}
 sim.s.enemies.push(e)
 injure(sim,e,500,e,null,{x:0,y:0,z:1},0)
 for(let i=0;i<18;i++)sim.tick(.01)
 actors.update(sim.s,sim.s.time,.01)
 const root=actors.pool.get(e.id).root
 assert.ok(root.visible&&root.rotation.z>.5&&root.position.y<forms.c.height)
 assert.equal(sim.remaining.dying,1)
 for(let i=0;i<18;i++)sim.tick(.01)
 actors.update(sim.s,sim.s.time,.01)
 assert.equal(actors.pool.size,0);assert.equal(sim.remaining.total,0)
 actors.dispose()
})
