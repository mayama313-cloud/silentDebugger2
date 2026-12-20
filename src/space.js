export const {PI,sin,cos,atan2,hypot,abs,min,max,sqrt} = Math
export const TAU=2*PI
export const clamp=(x,a=0,b=1)=>min(b,max(a,x))
export const mix=(a,b,t)=>a+(b-a)*t
export const approach=(v,w,rate,dt)=>mix(v,w,1-Math.exp(-rate*dt))
export const dist=(p,q)=>hypot(q.x-p.x,q.z-p.z)
export const distance3=(p,q)=>hypot(q.x-p.x,q.y-p.y,q.z-p.z)
export const ray=(a,b)=>{
 const len=distance3(a,b)||1
 return {x:(b.x-a.x)/len,y:(b.y-a.y)/len,z:(b.z-a.z)/len}
}
export const along=(a,d,t)=>({x:a.x+d.x*t,y:a.y+d.y*t,z:a.z+d.z*t})
export const heading=(yaw,pitch)=>({x:sin(yaw)*cos(pitch),y:sin(pitch),z:cos(yaw)*cos(pitch)})
export function seeded(n) {
 return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
}
export const aabb=(x,z,w,d,h=4.2,source=null,y=0)=>({x,z,w,d,h,y,source,x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2})
export const inside=(o,b,r=0)=>o.x>b.x0-r&&o.x<b.x1+r&&o.z>b.z0-r&&o.z<b.z1+r
export const currentRoom=(stage,p)=>stage.rooms.find(r=>inside(p,r,.001))||stage.rooms[0]

export function wallSections(stage){
 const list=[]
 for(const r of stage.rooms){
  for(const [axis,fixed,lo,hi,yaw] of [
   ['x',r.x0,r.z0,r.z1,PI/2],['x',r.x1,r.z0,r.z1,-PI/2],
   ['z',r.z0,r.x0,r.x1,PI],['z',r.z1,r.x0,r.x1,0]
  ]){
   let start=lo,other=axis==='x'?'z':'x'
   const segment=(a,b)=>{
    if(b-a<.04)return
    let mid=(a+b)/2
    list.push({axis,x:axis==='x'?fixed:mid,z:axis==='z'?fixed:mid,len:b-a,yaw,room:r})
   }
   const doors=stage.doors.filter(d=>d.axis===axis&&d[axis]===fixed&&d[other]>lo&&d[other]<hi)
   for(let d of doors.sort((a,b)=>a[other]-b[other])){
    segment(start,d[other]-d.width/2)
    start=d[other]+d.width/2
   }
   segment(start,hi)
  }
 }
 return list
}

// Slab intersections serve bullets, sight lines, blast occlusion and navigation.
export function intersect(p,v,b,inset=0){
 const ix=1/(v.x||1e-10), iy=1/(v.y||1e-10), iz=1/(v.z||1e-10)
 const ax=(b.x0-inset-p.x)*ix,bx=(b.x1+inset-p.x)*ix
 const az=(b.z0-inset-p.z)*iz,bz=(b.z1+inset-p.z)*iz
 const ay=(b.y-p.y)*iy,by=(b.h-p.y)*iy
 const start=max(0,min(ax,bx),min(ay,by),min(az,bz)),end=min(max(ax,bx),max(ay,by),max(az,bz))
 return end>=start?start:Infinity
}
export function sphereRay(p,d,q,r,height=r) {
 const x=p.x-q.x,y=(p.y-q.y)*r/height,z=p.z-q.z,b=d.y*r/height
 const A=d.x*d.x+b*b+d.z*d.z,B=x*d.x+y*b+z*d.z,C=x*x+y*y+z*z-r*r,H=B*B-A*C
 if(H<0||B>0&&C>0)return Infinity
 return max(0,(-B-sqrt(H))/A)
}

export class World {
 constructor(stage,navRadius=.48){
  this.navRadius=navRadius
  this.stage=stage
  this.segments=wallSections(stage)
  this.always=[]
  this.barriers=[]
  this.roofs=[]
  for(let r of stage.rooms)this.roofs.push(aabb((r.x0+r.x1)/2,(r.z0+r.z1)/2,r.x1-r.x0,r.z1-r.z0,r.h+.2,null,r.h-.12))
  for(let s of this.segments){
   let x=s.axis==='x'
   this.always.push(aabb(s.x,s.z,x?.56:s.len,x?s.len:.56,s.room.h,s))
  }
  for(let p of stage.props)this.always.push(aabb(p.x,p.z,p.w,p.d,p.h,p))
  for(let g of [...stage.goals,...stage.logs]){
   if(['gate','defend','nests','boss'].includes(g.kind))continue
   let r=g.kind?.72:.48
   this.always.push(aabb(g.x,g.z,2*r,2*r,g.kind==='key'?1.04:1.45,g))
  }
  for(let d of stage.doors){
   const sideways=d.axis==='x',h=d.lock==='crane'?4.08:3.26
   this.roofs.push(aabb(d.x,d.z,sideways?.56:d.width,sideways?d.width:.56,8,d,h))
   if(d.lock)this.barriers.push(aabb(d.x,d.z,sideways?.45:d.width,sideways?d.width:.45,h,d))
  }
  this.setDoors({})
 }
 setDoors(fraction){
  const closed=this.barriers.filter(b=>(fraction[b.source.lock]||0)<.8)
  const key=closed.map(b=>b.source.lock).join('-')
  if(key===this.doorKey)return
  this.doorFractions=fraction
  this.underground?.setDoors(fraction)
  this.doorKey=key
  this.blocks=[...this.always,...closed]
  this.surfaces=[...this.blocks,...this.roofs]
  this.nav=null
 }
 // A separate navigation layer retains the hull and closed bulkheads.
 // Surface collision is never toggled, even if pursuit is interrupted.
 belowDeck(radius){
  if(!this.underground||this.underground.navRadius!==radius){
   const {rooms,doors}=this.stage
   this.underground=new World({rooms,doors,props:[],goals:[],logs:[]},radius)
   this.underground.setDoors(this.doorFractions)
  }
  return this.underground
 }
 surfacePoint(o,radius){
  if(this.free(o,radius))return {x:o.x,z:o.z}
  const below=this.belowDeck(radius)
  for(let ring=1;ring<=32;ring++){
   const r=ring*.2,count=Math.ceil(TAU*r/.24)
   for(let i=0;i<count;i++){
    const a=TAU*i/count,q={x:o.x+r*cos(a),z:o.z+r*sin(a)}
    if(this.free(q,radius)&&below.clear(o,q,radius-.001))return q
   }
  }
  return null
 }
 trace(p,d,margin=0){
  let closest=d.y<0?p.y/-d.y:100
  for(let b of this.surfaces)closest=min(closest,intersect(p,d,b,margin))
  return closest
 }
 clear(p,q,padding=0){
  const a={x:p.x,y:.53,z:p.z},b={x:q.x,y:.53,z:q.z}
  return this.trace(a,ray(a,b),padding)>dist(p,q)-.01
 }
 free(p,r=.45){
  return this.stage.rooms.some(room=>inside(p,room,.01))&&!this.blocks.some(b=>inside(p,b,r))
 }
 move(o,x,z,r){
  // Small fixed simulation steps keep moving bodies on the near side of thin walls.
  o.x+=x;o.z+=z
  for(let i=0;i<2;i++)for(let b of this.blocks){
   if(!inside(o,b,r))continue
   let a=o.x-b.x,c=o.z-b.z,u=b.w/2+r-abs(a),v=b.d/2+r-abs(c)
   if(u<v)o.x+=a<0?-u:u
   else o.z+=c<0?-v:v
  }
 }
 grid(){
  if(this.nav)return this.nav
  const rs=this.stage.rooms
  const x0=min(...rs.map(r=>r.x0))-1,z0=min(...rs.map(r=>r.z0))-1
  const w=Math.ceil((max(...rs.map(r=>r.x1))+1-x0)*2)+1,h=Math.ceil((max(...rs.map(r=>r.z1))+1-z0)*2)+1
  const n=w*h,walk=new Uint8Array(n)
  const point=i=>({x:x0+i%w/2,z:z0+Math.floor(i/w)/2})
  for(let i=0;i<n;i++)walk[i]=+this.free(point(i),this.navRadius)
  const nearest=p=>{
   const ix=Math.round((p.x-x0)*2),iz=Math.round((p.z-z0)*2)
   let ret=-1,score=Infinity
   for(let a=-5;a<=5;a++)for(let b=-5;b<=5;b++){
    const i=(iz+b)*w+ix+a
    if(walk[i]&&dist(point(i),p)<score){ret=i;score=dist(point(i),p)}
   }
   return ret
  }
  return this.nav={w,n,walk,point,nearest,queue:new Int32Array(n),prev:new Int32Array(n)}
 }
 // Find a reachable spot beside a terminal or an enemy, then thin out the path.
 route(from,to,radius=.55){
  const {w,walk,point,nearest,queue,prev}=this.grid()
  const start=nearest(from)
  if(start<0)return []
  prev.fill(-1);prev[start]=start
  let size=1,head=0,finish=-1
  queue[0]=start
  while(head<size){
   const i=queue[head++],q=point(i)
   if(dist(q,to)<=radius){finish=i;break}
   for(const offset of [1,-1,w,-w]){
    let k=i+offset
    if(!walk[k]||prev[k]!==-1)continue
    queue[size++]=k;prev[k]=i
   }
  }
  if(finish===-1)return []
  const out=[]
  for(let k=finish;k!==start;k=prev[k])out.push(point(k))
  out.push(point(start))
  out.reverse()
  const simplified=[out[0]]
  for(let i=0;i<out.length-1;){
   let j=out.length-1
   while(j>i+1&&!this.clear(out[i],out[j],this.navRadius-.03))j--
   simplified.push(out[j]);i=j
  }
  return simplified
 }
}
