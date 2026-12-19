import { abs,atan2,cos,sin,PI,min,max,inside,currentRoom } from './space.js'

const angle=v=>atan2(sin(v),cos(v))

// Rooms are convex and have vertical walls. A sight line from the eye can enter
// the next room only if it fits through every intervening doorway. Widen each
// opening by its jamb thickness to avoid popping while crossing the threshold.
export class Visibility{
 constructor(stage){
  this.stage=stage
  this.links=new Map(stage.rooms.map(room=>[room,[]]))
  for(const d of stage.doors){
   const [a,b]=stage.rooms.filter(room=>inside(d,room,.001))
   if(!a||!b)throw Error('Door does not connect two rooms: '+d.label)
   const w=d.width*.5+.38
   const data={door:d,x:d.axis==='x'?0:w,z:d.axis==='z'?0:w}
   this.links.get(a).push({...data,to:b})
   this.links.get(b).push({...data,to:a})
  }
 }
 from(camera,doors){
  const p={x:camera.position.x,z:-camera.position.z},here=currentRoom(this.stage,p)
  const yaw=-camera.rotation.y,pitch=abs(camera.rotation.x),fov=camera.fov*PI/360
  const range=atan2(Math.tan(fov)*camera.aspect,cos(pitch)-Math.tan(fov)*sin(pitch))
  const f=min(PI,range+abs(camera.rotation.z)+.23)
  const visible=new Set(),stack=new Set()
  const visit=(room,lo,hi)=>{
   visible.add(room);stack.add(room)
   for(const {door:d,x,z,to} of this.links.get(room)){
    if(stack.has(to)||(d.lock&&!(doors[d.lock]>.001)))continue
    const dx=d.x-p.x,dz=d.z-p.z
    if(Math.hypot(dx,dz)<d.width*.5+.8){visit(to,lo,hi);continue}
    const mid=(lo+hi)*.5
    const center=mid+angle(atan2(dx,dz)-yaw-mid)
    const a=angle(atan2(dx+x,dz+z)-yaw-center)
    const b=angle(atan2(dx-x,dz-z)-yaw-center)
    const lower=max(lo,center+min(a,b)-.067),upper=min(hi,center+max(a,b)+.067)
    if(upper>=lower)visit(to,lower,upper)
   }
   stack.delete(room)
  }
  visit(here,-f,f)
  return visible
 }
}
