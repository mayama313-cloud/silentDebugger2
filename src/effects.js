import * as T from 'three'
import { PI,TAU,sin,cos,min,max,hypot,clamp,along,dist,ray,intersect,abs,seeded } from './space.js'
import { casing,plume } from './pyro.js'
import { point,xyz } from './mesh.js'

const Y=new T.Vector3(0,1,0),dummy=new T.Object3D(),tmp=new T.Vector3(),tone=new T.Color()
const rand=()=>Math.random()-.5
const basic=(c,opts={})=>new T.MeshBasicMaterial({color:c,...opts})
const texMat=(map,c,a)=>new T.SpriteMaterial({map,color:c,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:a})

function vaporTexture(){
 const c=document.createElement('canvas')
 c.width=c.height=128
 const g=c.getContext('2d'),r=seeded(119)
 for(let i=0;i<82;i++){
  const a=r()*TAU,d=r()*47,x=64+cos(a)*d,y=64+sin(a)*d,b=r()*12+11
  const grad=g.createRadialGradient(x,y,0,x,y,b)
  grad.addColorStop(0,'rgba(255,255,255,.47)');grad.addColorStop(1,'rgba(255,255,255,0)')
  g.fillStyle=grad;g.fillRect(0,0,128,128)
 }
 return new T.CanvasTexture(c)
}

function debrisMeshes(root){
 const meshes={}
 function make(type,geo,mat,n){
  const mesh=new T.InstancedMesh(geo,mat,n)
  mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(mesh);meshes[type]=mesh
 }
 make('spark',new T.BoxGeometry(1,1,1),basic(0xffffff),400)
 make('shard',new T.OctahedronGeometry(1),basic(0xffffff),256)
 make('case',...casing(),110)
 make('slat',new T.BoxGeometry(1,1,1),basic(0xffffff),72)
 return meshes
}
export class Effects{
 constructor(kit){
  this.kit=kit;this.world=kit.world
  this.debris=debrisMeshes(this.world)
  this.cloud=vaporTexture()
  this.materials=[]
  this.motes=[];this.objects=[];this.missiles=new Map();this.lights=[]
  this.shock=new T.TorusGeometry(1,.016,6,60)
  this.streak=new T.CylinderGeometry(1,1,1,6)
  this.ball=new T.SphereGeometry(1,10,8)
  this.mark=new T.PlaneGeometry(1,1)
  this.scars=[]
 }
 particle(type,pos,v,size,color,life,g=9.4){
  if(this.motes.length>800)this.motes.shift()
  this.motes.push({type,pos:{x:pos.x,y:pos.y,z:pos.z},v,size,color,g,life,age:0,spin:rand()*15})
 }
 object(mesh,pos,life,animation){
  mesh.position.set(pos.x,pos.y,-pos.z)
  this.world.add(mesh)
  this.objects.push({mesh,life,age:0,animation})
 }
 shine(pos,c,size,life,glow=1.1){
  const mesh=new T.Sprite(texMat(this.kit.spot,c,glow))
  mesh.scale.setScalar(size)
  this.object(mesh,pos,life,t=>{
   mesh.scale.setScalar(size*(.71+1.3*t))
   mesh.material.opacity=(1-t)**2*glow
  })
 }
 smoke(pos,count,size=1,shade=0x5d666a){
  if(this.objects.length>118)return
  for(let j=0;j<count;j++){
   const dark=shade===0x301c26
   const material=new T.SpriteMaterial({color:shade,map:this.cloud,transparent:true,depthWrite:false,opacity:.37})
   const q=new T.Sprite(material),spin=rand()*5
   q.scale.setScalar(.05)
   const velocity=point(rand()*.069,.043+rand()*.053,rand()*.069)
   const life=.61+Math.random()*.84,offset=rand()*PI
   this.object(q,pos,life,(t,dt)=>{
    q.material.rotation=offset+t*spin
    q.position.addScaledVector(velocity,dt*16)
    q.scale.setScalar((.22+t*1.59)*size)
    q.material.opacity=(dark?.54:.38)*(1-t)**1.7
   })
  }
 }
 flash(pos,color,strength,life){
  this.lights.push({pos,color,strength,life,age:0})
 }
 hitMark(pos,d){
  if(!d)return
  const v=xyz(pos)
  let normal=new T.Vector3(0,1,0),sep=abs(pos.y)
  for(const b of this.kit.sim.world.surfaces){
   const dx=pos.x-b.x,dz=pos.z-b.z
   if(abs(dx)>b.w*.5+.11||abs(dz)>b.d*.5+.11||pos.y>b.h+.11||pos.y<b.y-.11)continue
   const X=abs(abs(dx)-b.w/2),Z=abs(abs(dz)-b.d/2)
   if(X<sep){normal.set(Math.sign(dx),0,0);sep=X}
   if(Z<sep){normal.set(0,0,-Math.sign(dz));sep=Z}
   if(abs(b.h-pos.y)<sep){normal.set(0,1,0);sep=abs(b.h-pos.y)}
   if(abs(b.y-pos.y)<sep){normal.set(0,-1,0);sep=abs(b.y-pos.y)}
  }
  const patch=new T.Mesh(this.mark,basic(0x111923,{transparent:true,opacity:.89,map:this.cloud,depthWrite:false}))
  patch.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal)
  patch.position.copy(v).addScaledVector(normal,.006)
  patch.rotateZ(rand()*PI);patch.scale.setScalar(.146+rand()*.09)
  this.world.add(patch)
  this.scars.push(patch)
  if(this.scars.length>48){const m=this.scars.shift();m.removeFromParent();m.material.dispose()}
 }
 spray(pos,n,color,energy=1,type='spark',dir){
  for(let i=0;i<n;i++){
   const speed=(.29+Math.random()*.87)*energy
   const v={x:rand()*10*speed,y:(rand()+.23)*10*speed,z:rand()*10*speed}
   if(dir){v.x-=dir.x*2.3;v.y-=dir.y*1.7;v.z-=dir.z*2.3}
   this.particle(type,pos,v,(.53+Math.random()*.82)*energy,color[i%color.length],.24+Math.random()*(type==='spark'?.38:.92))
  }
 }
 event(e){
  const pos=e.pos,level=this.kit.settings.flicker?1:.42
  switch(e.type){
   case 'case':{
    const {src,yaw}=e,q=along(src,{x:cos(yaw),y:-.643,z:-sin(yaw)},.23)
    this.particle('case',q,{x:(1.68+rand())*cos(yaw),y:1.12+rand(),z:-1.68*sin(yaw)},1,0xd69a4b,1.16)
    break
   }
   case 'ray':{
    const laser=e.j===1
    const p=this.kit.sim.p
    const offset=-.018*(1-p.aim),drop=.166-.033*p.aim
    const start=along(e.src,e.d,.995)
    start.x+=cos(p.yaw)*offset+sin(p.yaw)*sin(p.pitch)*drop
    start.z+=-sin(p.yaw)*offset+cos(p.yaw)*sin(p.pitch)*drop
    start.y-=cos(p.pitch)*drop
    const a=xyz(start),b=xyz(e.end)
    const len=a.distanceTo(b)
    if(len<.26)break
    for(let k=0;k<(laser?3:1);k++){
     const r=laser?[.011,.026,.063][k]:.0039
     const opacity=k===0?1:k===1?.52:.14
     const streak=new T.Mesh(this.streak,basic(laser?k?0x28dcff:0xf8ffff:0xffcb62,
       {transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
     streak.quaternion.setFromUnitVectors(Y,tmp.subVectors(b,a).normalize())
     streak.scale.set(r,len,r)
     const mid=tmp.addVectors(a,b).multiplyScalar(.5)
     this.object(streak,{x:mid.x,y:mid.y,z:-mid.z},laser?.193:.061,t=>{streak.material.opacity=(1-t)*opacity})
    }
    if(laser){
     this.shine(e.end,0x3aefff,1.5,.244)
     this.flash(e.end,0x3ecbff,2.1,.34)
    }
    break
   }
   case 'impact':
    this.spray(pos,e.laser?27:9,e.laser?[0x83ffff,0x2ed5ff,0xffffff]:[0xffcc5b,0xff7517,0xffeda3],.84,'spark',e.d)
    this.shine(pos,e.laser?0x63fbff:0xffa237,.91,.115,level)
    this.smoke(pos,1,.57);this.hitMark(pos,e.d)
    break
   case 'blood':
    this.spray(pos,e.crit?14:8,[0x4e1429,0x8a132e,0xc02618],.56,'shard')
    this.shine(pos,0xff6443,.86,.106,level)
    this.flash(pos,0xff5039,1.18,.122)
    break
   case 'death':
    this.spray(pos,37,[0x241e2a,0x912137,0x3c2834,0x692232],1.45,'shard')
    this.spray(pos,17,[0xff6637,0xffb435],1.17)
    this.smoke(pos,4,1.7,0x301c26);this.shine(pos,0xff461c,2.71,.33)
    this.flash(pos,0xff552a,2,.32)
    break
   case 'explosion':{
    this.flash(pos,0xff771c,4.4,.66)
    this.shine(pos,0xffcd54,e.big?9:5,.396,1.63*level)
    this.spray(pos,77,[0xffcb54,0xff5919,0xff890e,0xffedaa],2.21)
    this.spray(pos,31,[0x494141,0x654934,0x393335],1.42,'shard')
    const size=e.big?1.51:1
    for(let i=0;i<7;i++){
     const p={x:pos.x+(i?rand()*1.99:0),y:pos.y+(i?rand()*1.45:0),z:pos.z+(i?rand()*1.99:0)}
     const q=plume(this.mark,'blast'),u=q.material.uniforms
     this.object(q,p,.48+Math.random()*.56,(t,dt)=>{
      u.span.value=size*(i?2.47:3.72)*(.57+1.27*(1-(1-t)**4))
      u.tick.value=t;u.power.value=level
      q.position.y+=dt*(1.45+.18*i)
     })
    }
    this.smoke(pos,8,3.5,0x3a3a41)
    const shock=new T.Mesh(this.shock,basic(0xffb858,{transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
    shock.rotation.x=PI/2
    this.object(shock,{...pos,y:max(.23,pos.y)},.53,t=>{
     shock.scale.setScalar(.42+(1-(1-t)**3)*4.1)
     shock.material.opacity=(1-t)*.78
    })
    break
   }
   case 'vent':{
    for(let i=0;i<9;i++){
     let dx=rand()*5,dz=rand()*5,y=rand()*4
     if(e.side==='left')dx+=3
     if(e.side==='right')dx-=3
     if(e.side==='floor')y+=4.9
     this.particle('slat',pos,{x:dx,y,z:dz},.44+Math.random()*.77,i%2===0?0x606a71:0x253039,2.16+rand())
    }
    this.spray(pos,28,[0xffb751,0xff752d,0xffdc6d])
    this.smoke(pos,7,1.93);this.flash(pos,0xffaf58,1.7,.29)
    break
   }
   case 'trail':this.smoke(pos,1,.48);this.shine(pos,0xff8731,.78,.145);break
   case 'splash':this.spray(pos,16,[0xff5512,0xce1611],.74);this.shine(pos,0xff5118,1.8,.233);break
  }
 }
 update(s,t,dt){
  const u=this.kit.materials.uniforms
  const live=new Set()
  for(const m of s.missiles){
   let ball=this.missiles.get(m.id)
   if(!ball){
    ball=new T.Mesh(this.ball,basic(m.friendly?0xffca49:0xff4f1e));ball.scale.setScalar(m.friendly?.083:.148)
    let glow=new T.Sprite(texMat(this.kit.spot,m.friendly?0xff8911:0xff3223,1.27));glow.scale.setScalar(9)
    ball.add(glow);this.world.add(ball);this.missiles.set(m.id,ball)
   }
   live.add(m.id)
   ball.position.set(m.x,m.y,-m.z)
  }
  for(const [id,b] of this.missiles)if(!live.has(id)){
   b.removeFromParent();b.material.dispose();b.children[0].material.dispose();this.missiles.delete(id)
  }
  for(const l of this.lights)l.age+=dt
  this.lights=this.lights.filter(l=>l.age<l.life)
  const hot=this.lights.map(l=>({...l,power:l.strength*(1-l.age/l.life)**2})).sort((a,b)=>b.power-a.power)
  for(let m of s.missiles)hot.push({pos:m,power:1.06,color:0xff4622})
  for(let e of [...s.enemies,...s.nests])if(e.hp&&(e.wind>.3||e.kind==='n'||e.kind==='b')){
   hot.push({pos:e,power:e.kind==='n'?1.3:.55+e.wind*1.55,color:0xff411c})
  }
  for(let i=0;i<2&&i<hot.length;i++){
   let l=hot[i],{x,y,z}=l.pos
   u.colors.value[i+1].setHex(l.color)
   u.hotspots.value[i+1].set(x,y,-z,l.power*(this.kit.settings.flicker?1:.46))
  }
  this.objects=this.objects.filter(o=>{
   o.age+=dt
   if(o.age>=o.life){o.mesh.removeFromParent();o.mesh.material.dispose();return false}
   o.animation(o.age/o.life,dt);return true
  })
  for(let mesh of Object.values(this.debris))mesh.count=0
  this.motes=this.motes.filter(f=>{
   const mesh=this.debris[f.type]
   f.age+=dt
   if(f.age>=f.life||mesh.count>=mesh.instanceMatrix.count)return false
   const v=f.v,p=f.pos
   v.y-=dt*f.g
   p.x+=v.x*dt;p.z+=v.z*dt;p.y+=v.y*dt
   if(p.y<.048){
    if(f.type==='case'&&v.y<-3)this.kit.sim.sound('casing',p,.37)
    p.y=.051;v.y=abs(v.y)*.38;v.x*=.72;v.z*=.72
   }
   dummy.position.set(p.x,p.y,-p.z)
   const size=f.size*clamp((1-f.age/f.life)*3)
   if(f.type==='spark'){
    tmp.set(v.x,v.y,-v.z)
    dummy.scale.set(.014*size,min(.52,tmp.length()*.029)*size,.013*size)
    dummy.quaternion.setFromUnitVectors(Y,tmp.normalize())
   }else{
    dummy.rotation.set(f.spin*f.age,f.spin*.5,PI/2+f.spin*p.y)
    if(f.type==='slat')dummy.scale.set(size*.32,size*.057,size*.031)
    else if(f.type==='case')dummy.scale.setScalar(size)
    else dummy.scale.set(size*.032,size*.082,size*.039)
   }
   dummy.updateMatrix()
   mesh.setMatrixAt(mesh.count,dummy.matrix)
   mesh.setColorAt(mesh.count++,tone.setHex(f.color))
   return true
  })
  for(let m of Object.values(this.debris)){
   m.instanceMatrix.needsUpdate=true
   if(m.instanceColor)m.instanceColor.needsUpdate=true
  }
 }
 dispose(){
  for(let m of Object.values(this.debris)){m.dispose();m.material.dispose()}
  for(let o of this.objects)o.mesh.material.dispose()
  for(let b of this.missiles.values()){b.material.dispose();b.children[0].material.dispose()}
  for(let q of this.scars)q.material.dispose()
  for(let g of [this.shock,this.streak,this.ball,this.mark,this.cloud])g.dispose()
 }
}
