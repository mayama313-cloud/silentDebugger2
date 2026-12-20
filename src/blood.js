import * as T from 'three'
import { clamp,cos,sin,TAU,seeded,min,max,hypot } from './space.js'

// A single irregular wet print, rotated and scaled per collision.
export function splatter(){
 const c=document.createElement('canvas'),g=c.getContext('2d'),r=seeded(1342)
 c.width=c.height=128
 g.fillStyle='#fff'
 for(let i=0;i<74;i++){
  const a=r()*TAU,d=56*r()**1.42
  g.beginPath()
  g.arc(64+d*cos(a),64+d*sin(a),(1+r()*13)*max(.13,1-d/53),0,TAU)
  g.fill()
 }
 return new T.CanvasTexture(c)
}

const up=new T.Vector3(0,1,0),axis=new T.Vector3(),dummy=new T.Object3D()
const capacity=288
export class Blood{
 constructor(fx){
  this.fx=fx
  this.drops=[]
  const geo=new T.SphereGeometry(1,8,6),v=geo.attributes.position
  for(let i=0;i<v.count;i++){
   const taper=.87-.26*v.getY(i)
   v.setX(i,v.getX(i)*taper);v.setZ(i,v.getZ(i)*taper)
  }
  geo.computeVertexNormals()
  const mat=new T.ShaderMaterial({
   vertexShader:`varying vec3 n;
    void main(){
     mat3 m=mat3(instanceMatrix);
     vec3 scale=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
     n=normalize(normalMatrix*m*(normal/max(scale,vec3(.000001))));
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
   fragmentShader:`varying vec3 n;
    void main(){
     vec3 N=normalize(n);
     float diffuse=max(0.,dot(N,normalize(vec3(-.31,.64,.64))));
     float gloss=pow(max(0.,dot(N,normalize(vec3(-.18,.39,.9)))),24.);
     vec3 wet=mix(vec3(.17,.004,.016),vec3(.79,.046,.038),diffuse);
     gl_FragColor=vec4(wet+vec3(.96,.72,.69)*gloss,1.);
    }`
  })
  const mesh=this.mesh=new T.InstancedMesh(geo,mat,capacity)
  mesh.frustumCulled=false;mesh.count=0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  fx.world.add(mesh)
 }
 burst(pos,power,d={x:0,y:0,z:0}){
  const n=Math.ceil(15*power)
  if(this.drops.length+n>capacity)this.drops.splice(0,this.drops.length+n-capacity)
  const offset=Math.random()*TAU
  for(let i=0;i<n;i++){
   const a=offset+i*2.4,speed=(.72+Math.random()*3.9)*power
   const back=i%4===0?1.2:-1.3
   const vx=speed*cos(a)+back*d.x,vz=speed*sin(a)+back*d.z
   const vy=(Math.random()-.21)*4.74*power+back*d.y
   const size=(.011+Math.random()**2*.039)*min(1.45,power)
   // Horizontal travel is linear. Cache the first wall along it once.
   const h=hypot(vx,vz)||.001
   const wall=this.fx.kit.sim.world.trace(pos,{x:vx/h,y:0,z:vz/h})/h
   this.drops.push({x:pos.x,y:pos.y,z:pos.z,vx,vy,vz,wall,size,age:0,stamp:i<2})
  }
 }
 update(dt){
  const mesh=this.mesh
  mesh.count=0
  this.drops=this.drops.filter(q=>{
   const t=min(dt,max(0,q.wall-q.age))
   q.age+=t;q.x+=t*q.vx;q.z+=t*q.vz;q.y+=t*(q.vy-5.7*t);q.vy-=11.4*t
   if(q.age>=q.wall||q.y<=.033){
    if(q.stamp){
     q.y=max(.033,q.y)
     this.fx.hitMark(q,true,.28+q.size*8)
    }
    return false
   }
   if(q.age>=1.38)return false
   const r=q.size*clamp((1.38-q.age)*5)
   axis.set(q.vx,q.vy,-q.vz)
   dummy.position.set(q.x,q.y,-q.z)
   dummy.scale.set(r,r*(1+min(3.2,axis.length()*.46)),r)
   dummy.quaternion.setFromUnitVectors(up,axis.normalize().negate())
   dummy.updateMatrix()
   mesh.setMatrixAt(mesh.count++,dummy.matrix)
   return true
  })
  mesh.instanceMatrix.needsUpdate=true
 }
 dispose(){this.mesh.dispose();this.mesh.material.dispose();this.mesh.geometry.dispose()}
}
