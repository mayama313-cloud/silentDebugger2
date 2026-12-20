// Deterministic input driver. It only looks, moves, changes weapons, interacts and shoots.
// It uses the same route and line-of-sight queries as the map and enemy AI.
import { ray,dist,distance3 } from '../src/space.js'
import { organ } from '../src/anatomy.js'
import { viewpoint } from '../src/arsenal.js'

const collectAt=['power','roll','release','start','course']
export function pilot(sim,options={}){
 const {s,p,world,stage}=sim
 let path=[],last=null,wait=0,delay=0,locked=null
 const log=stage.logs[0]
 const gunsUsed=new Set()
 const take=dt=>{
  const eye=viewpoint(p)
  let key={}
  const collect=!sim.hunt&&options.logs!==false&&!s.logs.includes(s.index)&&sim.goal.id===collectAt[s.index]
  const target=collect?log:sim.target()
  const nearest=sim.targets().filter(o=>world.trace(eye,ray(eye,o))>distance3(eye,o)-.08)
   .sort((a,b)=>dist(a,p)-dist(b,p))[0]
  const at=sim.near()
  let dir=target
  if(nearest&&dist(p,nearest)<26){
   if(locked!==nearest){locked=nearest;delay=options.delay??.2}
   delay-=dt
   const gun=s.unlocked>=4&&dist(nearest,p)<5.7?2:s.unlocked-1
   if(gun!==p.gun&&!p.switchTime)sim.equip(gun)
   if(delay<=0)key={fire:true,aim:true}
   dir=organ(nearest,s)||nearest
  }else if(collect&&at?.kind==='log'||!collect&&at?.kind==='goal'){
   sim.interact()
  }else if(sim.goal.kind!=='defend'||sim.hunt){
   wait-=dt
   if(last!==target||!path.length||wait<=0){
    wait=.64
    path=world.route(p,target,1.69).slice(1)
    last=target
   }
   while(path.length&&dist(path[0],p)<.093)path.shift()
   if(path.length){
    dir=path[0]
    key={z:1,run:!!options.sprint}
   }
  }
  if(dir){
   const yaw=Math.atan2(dir.x-p.x,dir.z-p.z)
   const pitch=dir.y?Math.atan2(dir.y-eye.y,dist(p,dir)):-.035
   sim.turn(yaw-p.yaw-p.kickX,pitch-p.pitch-p.kickY)
  }
  const shots=p.shots
  sim.tick(dt,key)
  if(shots!==p.shots)gunsUsed.add(p.gun)
 }
 return {take,gunsUsed}
}

export function run(sim,options={}){
 const {take,gunsUsed}=pilot(sim,options)
 const {s}=sim
 const events=[],start=s.time
 while(sim.active&&s.time-start<(options.limit||180)){
  take(.01)
  for(let e of sim.output.splice(0)){
   if(['award','dead','log','checkpoint','vent','clear'].includes(e.type)){
    events.push([e.type,+s.time.toFixed(2),s.progress,s.p.hp,s.p.gun])
    options.onEvent?.(sim,e)
   }
  }
 }
 return {events,gunsUsed}
}
