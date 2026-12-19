import * as T from 'three'

// Shadows use a sheared orthographic projection. A full-deck map is captured once.
// Only moving doors and jointed creatures need drawing again as the player moves.
const vertexShader=`
uniform vec4 bounds;
varying float y;
void main(){
 vec3 p=(modelMatrix*vec4(position,1.)).xyz;
 y=p.y;
 vec2 uv=(p.xz+vec2(.242,-.181)*p.y-bounds.xy)*bounds.zw;
 gl_Position=vec4(uv*2.-1.,1.-p.y*.5,1.);
}
`
const fragmentShader=`
varying float y;
void main(){
 if(y<.063||y>3.07)discard;
 gl_FragColor=vec4(y*.25,smoothstep(.025,.37,y),1.,1.);
}
`
const target=n=>new T.WebGLRenderTarget(n,n,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
export class CastShadows{
 constructor(kit){
  this.kit=kit
  this.camera=new T.OrthographicCamera(-110,110,110,-110,.1,160)
  this.camera.position.z=74
  const bounds={value:new T.Vector4()}
  this.material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{bounds},side:T.DoubleSide})
  this.u=kit.materials.uniforms
  const rooms=kit.sim.stage.rooms
  const left=Math.min(...rooms.map(r=>r.x0))-2,right=Math.max(...rooms.map(r=>r.x1))+2
  const front=-Math.max(...rooms.map(r=>r.z1))-2,back=-Math.min(...rooms.map(r=>r.z0))+2
  this.u.staticBounds.value.set(left,front,1/(right-left),1/(back-front))
 }
 capture(rt,bounds,layer){
  const {renderer,world}=this.kit
  const previous=renderer.getClearColor(new T.Color())
  this.material.uniforms.bounds.value.copy(bounds)
  world.overrideMaterial=this.material
  this.camera.layers.set(layer)
  renderer.setRenderTarget(rt);renderer.setClearColor(0);renderer.clear()
  renderer.render(world,this.camera)
  world.overrideMaterial=null
  renderer.setRenderTarget(null);renderer.setClearColor(previous)
 }
 draw(camera){
  const u=this.u,kit=this.kit
  if(kit.settings.quality==='low'){u.shadowOn.value=0;return}
  if(!this.stage){
   this.stage=target(1536)
   this.actors=target(640)
   this.capture(this.stage,u.staticBounds.value,1)
   u.staticDepth.value=this.stage.texture;u.actorDepth.value=this.actors.texture
  }
  u.shadowOn.value=1
  const {x,z}=camera.position
  // Snap the moving projection to the centre of a texel to limit shimmer.
  u.actorBounds.value.set(Math.round(x*25)/25-12.8,Math.round(z*25)/25-12.8,1/25.6,1/25.6)
  this.capture(this.actors,u.actorBounds.value,2)
 }
 dispose(){
  this.stage?.dispose();this.actors?.dispose();this.material.dispose()
 }
}
