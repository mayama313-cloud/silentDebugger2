import * as T from 'three'
import panorama from '../assets/minamo.png'
export { panorama }
import { parry,dash } from './combat.js'
import { Effects } from './effects.js'
import { Creatures } from './creatures.js'
import { WeaponView } from './weapon-view.js'
import { Atlas } from './atlas.js'
import { buildArchitecture } from './architecture.js'
import { makeMaterials } from './light.js'
import { Visibility } from './visibility.js'
import { CastShadows } from './shadows.js'
import { Composite } from './composite.js'
import { dropTemplates, releaseGeometry } from './mesh.js'
import { viewpoint, guns, viewDirection } from './arsenal.js'
import { PI, sin, cos, min, max, clamp, mix, approach } from './space.js'

export function spotTexture(){
 const c=document.createElement('canvas');c.height=c.width=128
 const g=c.getContext('2d'),a=g.createRadialGradient(64,64,0,64,64,64)
 for(let [stop,opacity] of [[0,1],[.17,.8],[.33,.51],[.6,.177],[1,0]])a.addColorStop(stop,'rgba(255,255,255,'+opacity+')')
 g.fillStyle=a;g.fillRect(0,0,128,128)
 return new T.CanvasTexture(c)
}

export class ShipView {
 constructor(canvas,settings){
  this.settings=settings
  const gl=this.renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'})
  gl.autoClear=false
  gl.setClearColor(0x0b111b)
  gl.info.autoReset=false
  const texture=new T.TextureLoader().load(panorama)
  this.sky=new T.ShaderMaterial({
   uniforms:{panorama:{value:texture}},
   vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform sampler2D panorama; varying vec2 vUv; void main(){gl_FragColor=vec4(texture2D(panorama,vUv).rgb*1.07,1.);}'
  })
  this.panorama=texture
  this.camera=new T.PerspectiveCamera(68,1,.042,90)
  this.reflected=new T.PerspectiveCamera(68,1,.042,90)
  this.mirror=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
  this.composite=new Composite()
  this.world=new T.Scene()
  this.spot=spotTexture()
  this.scale=1;this.energy=0;this.frame=0
  this.localMaterials=[]
  this.resize()
 }
 load(sim){
  this.clear()
  this.sim=sim
  this.atlas=new Atlas()
  this.materials=makeMaterials(this.atlas)
  this.animate=[];this.issuedRack=null
  this.rooms=buildArchitecture(this)
  this.visibility=new Visibility(sim.stage)
  this.gun=new WeaponView(this)
  this.actors=new Creatures(this)
  this.fx=new Effects(this)
  this.shadows=new CastShadows(this)
  this.materials.uniforms.night.value=sim.s.index
  this.resize()
  dropTemplates()
 }
 clear(){
  this.shadows?.dispose();this.shadows=null
  this.actors?.dispose();this.gun?.dispose();this.fx?.dispose()
  releaseGeometry(this.world)
  for(let m of this.localMaterials)m.dispose()
  this.localMaterials.length=0
  if(this.atlas){
   this.atlas.dispose()
   const m=this.materials
   m.uniforms.grain.value.dispose()
   for(let mesh of [m.body,m.hand,m.floor])mesh.dispose()
  }
  this.sim=this.actors=this.gun=this.fx=this.atlas=this.materials=this.issuedRack=null
  this.animate=[];this.rooms=[]
  this.renderer.renderLists.dispose()
 }
 glow(root,x,y,z,size,color,opacity){
  const m=new T.SpriteMaterial({map:this.spot,blending:T.AdditiveBlending,opacity,color,depthWrite:false,transparent:true})
  const sprite=new T.Sprite(m);sprite.scale.set(size,size,1)
  sprite.position.set(x,y,-z);root.add(sprite);sprite.userData.persistent=true
  this.localMaterials.push(m)
  return sprite
 }
 shadow(x,z,w,d,opacity=.69){
  const mat=new T.MeshBasicMaterial({map:this.spot,color:0x081019,transparent:true,opacity,depthWrite:false})
  const q=new T.Mesh(new T.PlaneGeometry(w*1.44,d*1.44),mat)
  q.rotation.x=-PI/2;q.position.set(x,.046,-z)
  this.localMaterials.push(mat);this.world.add(q)
  return q
 }
 adapt(dt){
  if(this.settings.quality!=='balanced'||dt<=0)return
  this.elapsed=(this.elapsed||0)+dt
  this.samples=(this.samples||0)+1
  if(this.elapsed<2.4)return
  const rate=this.samples/this.elapsed
  this.elapsed=this.samples=0
  const previous=this.scale
  // Hysteresis keeps resolution stable when frame time is close to the target.
  if(rate<41){
   this.scale=max(.67,previous-(rate<25?.22:.11));this.fast=0
  }else if(rate>56){
   this.fast=(this.fast||0)+1
   if(this.fast>=3){this.scale=min(1,previous+.11);this.fast=0}
  }else this.fast=0
  if(this.scale!==previous)this.resize()
 }
 resize(){
  const width=innerWidth,height=max(1,innerHeight)
  const quality=this.settings.quality
  if(this.quality!==quality){
   this.scale=1;this.elapsed=this.samples=this.fast=0;this.quality=quality
  }
  const cap=quality==='high'?2560:quality==='low'?1280:1920
  const dpr=min(quality==='high'?1.65:quality==='low'?.9:1.25,cap/width,devicePixelRatio)*this.scale
  this.w=max(1,Math.round(width*dpr));this.h=max(1,Math.round(height*dpr))
  this.renderer.setSize(this.w,this.h,false)
  this.mirror.setSize(Math.ceil(this.w*.42),Math.ceil(this.h*.42))
  this.composite.setSize(this.w,this.h,quality)
  this.camera.aspect=this.reflected.aspect=width/height
  this.materials?.uniforms.size.value.set(this.w,this.h)
 }
 cameraPose(s,t,pose){
  const p=s.p,camera=this.camera,power=this.settings.shake
  const shake=p.shake*power
  const eye=viewpoint(p)
  const yaw=p.yaw+p.kickX+sin(t*113)*shake*.017
  const pitch=p.pitch+p.kickY+cos(t*137)*shake*.018
  const bob=power*(sin(p.stride)*p.moving*.003-p.lean*.012)
  camera.position.set(eye.x,eye.y,-eye.z)
  camera.rotation.set(pitch,-yaw,bob,'YXZ')
  camera.fov=this.settings.fov*mix(1,guns[p.gun].zoom,p.aim)+p.run*4.5+shake*1.4
  const rush=p.warp/dash.trail,stop=p.stop/parry.stop
  camera.fov+=(13*sin(PI*Math.sqrt(1-rush))-8*sin(PI*Math.sqrt(1-stop)))*power
  camera.position.y-=power*.067*sin(PI*p.land/.2)
  camera.rotation.z+=power*(.03*sin(PI*stop)-.022*sin(PI*rush))
  if(pose){
   camera.position.set(pose.x,pose.y,-pose.z)
   camera.rotation.set(pose.pitch,-pose.yaw,pose.roll||0,'YXZ')
   camera.fov=pose.fov||camera.fov
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
 }
 render(t,dt,pose=null){
  const gl=this.renderer,{s,p}=this.sim,c=this.camera
  const u=this.materials.uniforms
  this.frame++
  gl.info.reset()
  const boss=this.sim.intro
  if(boss&&!pose){
   const k=boss.age/boss.emerge
   pose={x:boss.x+1.88*cos(k*PI),y:1.23+.55*cos(k*PI),z:boss.z-5.9+1.6*k,
    yaw:Math.atan2(-1.88*cos(k*PI),5.9-1.6*k),pitch:-.25+.47*k,roll:.026*sin(PI*2*k),fov:57-7*k}
  }
  this.cameraPose(s,t,pose)
  for(let act of this.animate)act(s,t,dt)
  this.actors?.update(s,t,dt)
  u.clock.value=t
  u.restore.value=approach(u.restore.value,+(s.index===3?!!s.done.start:!!s.done.power),3,dt)
  u.flashes.value=this.settings.flicker?1:0
  u.lampOn.value=p.torch?1:0
  u.flashPower.value=clamp(p.flash*14)*(this.settings.flicker?1:.29)
  u.kickColor.value.setRGB(...[[1,.58,.18],[.2,.83,1],[1,.69,.19],[1,.46,.17]][p.gun])
  c.getWorldDirection(u.beam.value)
  for(let l of u.hotspots.value)l.w=0
  u.hotspots.value[0].set(c.position.x+u.beam.value.x,c.position.y-.19+u.beam.value.y,c.position.z+u.beam.value.z,1.768*u.flashPower.value)
  u.colors.value[0].copy(u.kickColor.value)
  this.fx?.update(s,t,p.stop?0:dt)
  if(!this.shadows.stage&&this.settings.quality!=='low')for(const r of this.rooms)r.fixed.visible=true
  this.shadows.draw(c)
  const visible=this.visibility.from(c,s.doors)
  for(let r of this.rooms)r.floor.visible=r.fixed.visible=visible.has(r.room)
  if(this.settings.quality!=='low'){
   const mirror=this.reflected
   mirror.position.copy(c.position);mirror.position.y*=-1
   mirror.rotation.set(-c.rotation.x,c.rotation.y,-c.rotation.z,'YXZ')
   mirror.projectionMatrix.copy(c.projectionMatrix)
   // Exclude the reflecting plates, including their sampler, from the offscreen pass.
   for(let room of this.rooms)room.floor.visible=false
   gl.setRenderTarget(this.mirror);gl.clear();gl.render(this.world,mirror)
   gl.setRenderTarget(null)
   for(let room of this.rooms)room.floor.visible=room.fixed.visible
   u.mirror.value=this.mirror.texture;u.reflecting.value=1
   this.composite.render(gl,this.world,c)
  }else{
   u.reflecting.value=0;gl.clear();gl.render(this.world,c)
  }
  if(!pose&&this.gun){gl.clearDepth();this.gun.render(gl,p,t,dt,this.settings)}
 }
}
