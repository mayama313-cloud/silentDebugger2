import { Blood,splatter } from './blood.js'
import { sightLine } from './encounters.js'
import { forms,diveRemaining } from './combat.js'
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
  this.print=splatter();this.blood=new Blood(this);this.warnings=new Map()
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
 hitMark(pos,d,blood=0){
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
  if(blood&&sep>.09)return
  const patch=new T.Mesh(this.mark,basic(blood?0x630415:0x111923,{transparent:true,opacity:.89,map:blood?this.print:this.cloud,depthWrite:false}))
  patch.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal)
  patch.position.copy(v).addScaledVector(normal,.006)
  patch.rotateZ(rand()*PI);patch.scale.setScalar(blood||.146+rand()*.09)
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
   case 'blink':case 'parry':
    this.spray(pos,e.type==='blink'?22:38,e.type==='blink'?[0x66ddff,0xddffff]:[0xffbd43,0xfff4db],.84)
    this.flash(pos,e.type==='blink'?0x42aaff:0xffbb55,2.4,.25)
    break
   case 'wound':this.blood.burst(pos,.61);break
   case 'spray':this.blood.burst(pos,e.power||1.05);break
   case 'blood':{
    const force=e.weapon==='knife'?1.16:[.72,1.04,.59,1.38][e.weapon]
    this.blood.burst(pos,force+(e.weak?.49:0)+(e.crit?.12:0),e.d)
    break
   }
   case 'death':
    this.blood.burst(pos,1.5)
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
   case 'lance':{
    const a=xyz(e.src),b=xyz(e.end),length=a.distanceTo(b)
    const axis=b.clone().sub(a).normalize(),mid=a.clone().lerp(b,.5)
    for(let k=0;k<3;k++){
     const beam=new T.Mesh(this.streak,basic(e.hook?0xb89665:[0x72051b,0xbf071d,0xff9477][k],{transparent:true}))
     beam.quaternion.setFromUnitVectors(Y,axis)
     this.object(beam,{x:mid.x,y:mid.y,z:-mid.z},.29,f=>{
      const r=(1-f*f)*[.085,.049,.013][k]
      beam.scale.set(r,length,r);beam.material.opacity=1-f
      beam.position.y=mid.y+k*.043*(1-f)
     })
    }
    if(!e.hook)for(let i=0;i<min(16,length*2);i++){
     const v=a.clone().lerp(b,Math.random())
     this.blood.burst({x:v.x,y:v.y,z:-v.z},.24)
    }
    break
   }
   case 'trail':this.smoke(pos,1,.48);this.shine(pos,0xff8731,.78,.145);break
   case 'splash':this.spray(pos,16,[0xff5512,0xce1611],.74);this.shine(pos,0xff5118,1.8,.233);break
  }
 }
 birth(boss){
  if(!this.pool){
   // Uneven meniscus with concentric oily highlights, lit from the fissure.
   const material=new T.ShaderMaterial({
    uniforms:{age:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;
     void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
     uniform float age;
     void main(){
      float a=atan(p.y,p.x);
      float r=length(p)+.042*sin(a*9.+age)+.025*cos(a*17.)+.018*sin(p.x*53.+p.y*22.);
      float wave=sin(34.*r-age*6.+sin(7.*a));
      float rim=smoothstep(.68,.83,r);
      vec3 c=mix(vec3(.084,.007,.024),vec3(.56,.027,.036),rim+.17*(wave+1.));
      c+=vec3(.37,.16,.11)*pow(max(0.,wave),16.)*(.52+.44*cos(a*4.));
      gl_FragColor=vec4(c,(1.-smoothstep(.83,.86,r))*.97);
     }`
   })
   this.pool=new T.Mesh(this.mark,material)
   this.mound=new T.Mesh(this.ball,basic(0x61101a))
   this.world.add(this.mound)
   this.pool.rotation.x=-PI/2
   this.world.add(this.pool)
  }
  const t=boss.age,q=this.pool,dive=boss.dive
  this.mound.position.set(boss.x,.012,-boss.z)
  this.mound.visible=!!dive?.warning
  const rise=dive?clamp(1-diveRemaining(boss)/forms[boss.kind].warning):0
  this.mound.scale.set(1.32,.02+rise*.57,1.32)
  q.material.uniforms.age.value=t
  q.position.set(boss.x,.036,-boss.z)
  q.scale.setScalar(dive?(3.8+1.6*rise)*(1+.073*sin(14*t)):6.48*clamp(t/2.8)*(1+.036*sin(6*t)))
  if(t>(this.bubbleAt||0)){
   this.bubbleAt=t+.047
   const a=Math.random()*TAU,r=(.18+Math.random()*1.93)*clamp(t/2.8)
   const pos={x:boss.x+sin(a)*r,y:.062,z:boss.z+cos(a)*r}
   const bubble=new T.Mesh(this.ball,basic(0x860c18))
   this.object(bubble,pos,.46,f=>bubble.scale.setScalar(.105*sin(PI*f)))
   if(t>2.8)this.blood.burst(pos,.32)
  }
 }
 warn(s,t){
  const active=new Set()
  for(const e of s.enemies){
   if(!e.lock&&!e.dive?.warning)continue
   active.add(e.id)
   const ring=e.kind==='m'||e.kind==='s'||e.dive
   let mesh=this.warnings.get(e.id)
   if(!mesh){
    mesh=new T.Mesh(ring?this.shock:this.streak,basic(0xff4827,{transparent:true,depthWrite:false}))
    const orb=new T.Mesh(this.ball,basic(0xffbc87))
    mesh.add(orb);this.world.add(mesh)
    this.warnings.set(e.id,mesh)
   }
   mesh.material.opacity=.61+.25*sin(t*23)
   const orb=mesh.children[0]
   orb.visible=!ring
   if(ring){
    const q=e.kind==='m'?e.lock:e
    mesh.position.set(q.x,.076,-q.z)
    mesh.rotation.x=-PI/2
    mesh.scale.setScalar(e.kind==='m'?forms.m.area:e.kind==='s'?forms.s.reach:forms.b.diveRadius)
   }else{
    const {src,end,depth}=sightLine(this.kit.sim,e)
    const a=xyz(src),b=xyz(end),width=.006+.016*e.wind
    mesh.position.copy(a).lerp(b,.5)
    mesh.quaternion.setFromUnitVectors(Y,tmp.subVectors(b,a).normalize())
    mesh.scale.set(width,max(.001,depth),width)
    const radius=.055+.162*e.wind
    orb.position.y=-.5+radius/max(.001,depth)
    orb.scale.set(radius/width,radius/max(.001,depth),radius/width)
   }
  }
  for(const [id,m] of this.warnings)if(!active.has(id)){
   m.removeFromParent();m.material.dispose();m.children[0].material.dispose()
   this.warnings.delete(id)
  }
 }
 update(s,t,dt){
  this.warn(s,t)
  const u=this.kit.materials.uniforms
  this.blood.update(dt)
  const live=new Set()
  for(const m of s.missiles){
   let ball=this.missiles.get(m.id)
   if(!ball){
    ball=new T.Mesh(this.ball,basic(m.friendly?0xffca49:0xff4f1e));ball.scale.setScalar(m.friendly?.083:.148)
    let glow=new T.Sprite(texMat(this.kit.spot,m.friendly?0xff8911:0xff3223,1.27));glow.scale.setScalar(9)
    if(m.eye){
     ball.scale.setScalar(.241);ball.material.color.setHex(0xf2d3b8)
     const iris=new T.Mesh(this.ball,basic(0xc01b05)),pupil=new T.Mesh(this.ball,basic(0x1d0308))
     iris.position.z=.79;iris.scale.set(.65,.65,.32)
     pupil.position.z=1.08;pupil.scale.set(.19,.44,.12)
     glow.scale.setScalar(3);glow.material.opacity=.48
     ball.add(iris,pupil)
     ball.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),xyz(m.v).normalize())
    }
    ball.add(glow);this.world.add(ball);this.missiles.set(m.id,ball)
   }
   live.add(m.id)
   ball.position.set(m.x,m.y,-m.z)
  }
  for(const [id,b] of this.missiles)if(!live.has(id)){
   b.removeFromParent();b.traverse(o=>o.material.dispose());this.missiles.delete(id)
  }
  for(const l of this.lights)l.age+=dt
  this.lights=this.lights.filter(l=>l.age<l.life)
  const boss=this.kit.sim.intro||s.enemies.find(e=>e.dive)
  if(boss)this.birth(boss)
  else if(this.pool){
   const pool=this.pool
   const size=pool.scale.x
   this.pool=null;this.mound.removeFromParent();this.mound.material.dispose();this.mound=null
   this.object(pool,{x:pool.position.x,y:.036,z:-pool.position.z},2,f=>pool.scale.setScalar(size*(1-f*f)))
  }
  const hot=this.lights.map(l=>({...l,power:l.strength*(1-l.age/l.life)**2})).sort((a,b)=>b.power-a.power)
  if(boss)hot.unshift({pos:{x:boss.x,y:.58,z:boss.z-1},power:3.2+.74*sin(5*boss.age),color:0xff1308})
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
  this.print.dispose();this.blood.dispose()
  this.pool?.material.dispose()
  for(let m of Object.values(this.debris)){m.dispose();m.material.dispose()}
  for(let o of this.objects)o.mesh.material.dispose()
  this.mound?.material.dispose()
  for(const objects of [this.missiles,this.warnings])for(const m of objects.values())m.traverse(o=>o.material.dispose())
  for(let q of this.scars)q.material.dispose()
  for(let g of [this.shock,this.streak,this.ball,this.mark,this.cloud])g.dispose()
 }
}
