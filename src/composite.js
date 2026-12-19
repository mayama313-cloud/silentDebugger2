import * as T from 'three'

const vertexShader=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const shared=`
varying vec2 vUv;
uniform sampler2D sceneMap,zMap,aoMap,halo,blurMap;
uniform vec2 inverseSize,aoStep,glowStep,lens;
uniform float nearPlane,farPlane;
float zAt(vec2 uv){
 float z=texture2D(zMap,uv).r;
 return nearPlane*farPlane/(farPlane+z*(nearPlane-farPlane));
}
vec3 posAt(vec2 uv){
 float z=zAt(uv);
 return vec3((2.*uv-1.)*lens*z,-z);
}
float intensity(vec3 c){return dot(c,vec3(.239,.601,.16));}
`
// Reconstruct the view space normal from the two closest depth neighbours.
// Encode linear distance in two channels for a depth-aware upsample, including
// WebGL devices that cannot render to floating-point attachments.
const occlusion=shared+`
void main(){
 vec2 t=inverseSize,uv=(floor(vUv/t)+.5)*t;
 vec3 o=posAt(uv);
 vec3 wx=posAt(uv+vec2(t.x,0.))-o,wy=posAt(uv+vec2(0.,t.y))-o;
 vec3 ex=o-posAt(uv-vec2(t.x,0.)),ey=o-posAt(uv-vec2(0.,t.y));
 vec3 nn=normalize(cross(abs(wx.z)<abs(ex.z)?wx:ex,abs(wy.z)<abs(ey.z)?wy:ey));
 float angle=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))*6.283;
 vec2 r=vec2(cos(angle),sin(angle));
 vec2 radius=vec2(lens.y/lens.x,1.)*clamp(.355/-o.z,.004,.146);
 float occ=0.;
 for(int i=0;i<16;i++){
   float x=(float(i)+.72)/16.;
   vec3 delta=posAt(uv+r*radius*(.046+.954*x*x))-o;
   float dd=dot(delta,delta);
   float horizon=max(0.,(dot(nn,delta)-.006+.00044*o.z)*inversesqrt(dd+.0001)-.061);
   occ+=horizon*(1.-smoothstep(.016,.81,dd));
   r=mat2(-.73737,.67549,-.67549,-.73737)*r;
 }
 float depth=-o.z*255./farPlane;
 gl_FragColor=vec4(clamp(occ*.094,0.,.5),floor(depth)/255.,fract(depth),1.);
}
`
// Isolate the ceiling panels and luminous parts, then apply separable optical bloom.
const extract=shared+`
vec3 highlight(vec2 at){
 vec3 rgb=texture2D(sceneMap,at).rgb;
 float brightness=intensity(rgb)*.73+max(max(rgb.r,rgb.g),rgb.b)*.27;
 return rgb*smoothstep(.83,1.,brightness);
}
void main(){
 vec2 d=glowStep*.26;
 gl_FragColor=vec4(.25*(highlight(vUv+d)+highlight(vUv-d)+highlight(vUv+vec2(d.x,-d.y))+highlight(vUv-vec2(d.x,-d.y))),1.);
}
`
const blur=shared+`
uniform vec2 direction;
void main(){
 vec3 color=texture2D(blurMap,vUv).rgb*.1965;
 vec2 t=glowStep*direction;
 for(int i=1;i<=5;i++){
   float r=float(i);
   vec2 d=t*r;
   color+=(texture2D(blurMap,vUv-d).rgb+texture2D(blurMap,vUv+d).rgb)*.2*exp(-.123*r*r);
 }
 gl_FragColor=vec4(color,1.);
}
`
const composite=shared+`
float contact(float z){
 vec2 c=floor(vUv/aoStep);
 vec2 f=vUv/aoStep-c-.5;
 vec2 sums=vec2(0.);
 float tol=.026+.019*z;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec2 offset=vec2(float(i),float(j));
   vec3 sampled=texture2D(aoMap,(c+offset+.5)*aoStep).rgb;
   float depth=dot(sampled.gb,vec2(1.,1./255.))*farPlane;
   float factor=1.-smoothstep(.001,tol,abs(z-depth));
   float w=factor*(1.-.33*dot(offset-f,offset-f));
   sums+=vec2(sampled.r,1.)*max(.0,w);
 }
 return sums.x/max(.48,sums.y);
}
// Directional edge resolve. Limit the result to the local luminance range so
// small labels and distant grille details remain legible.
vec3 resolve(vec2 t){
 vec3 mid=texture2D(sceneMap,vUv).rgb;
 float tl=intensity(texture2D(sceneMap,vUv-t).rgb);
 float tr=intensity(texture2D(sceneMap,vUv+vec2(t.x,-t.y)).rgb);
 float bl=intensity(texture2D(sceneMap,vUv+vec2(-t.x,t.y)).rgb);
 float br=intensity(texture2D(sceneMap,vUv+t).rgb);
 float lo=min(min(tl,br),min(tr,bl));
 float hi=max(max(tl,br),max(tr,bl));
 if(hi-lo<.065)return mid;
 vec2 slope=vec2((bl+br)-(tl+tr),tl+bl-tr-br);
 float smoothBias=max((tl+tr+bl+br)*.036,.008);
 slope=clamp(slope/(min(abs(slope.x),abs(slope.y))+smoothBias),vec2(-6.),vec2(6.))*t;
 vec3 a=.5*(texture2D(sceneMap,vUv-slope/6.).rgb+texture2D(sceneMap,vUv+slope/6.).rgb);
 vec3 b=.5*a+.25*(texture2D(sceneMap,vUv-.5*slope).rgb+texture2D(sceneMap,vUv+.5*slope).rgb);
 float y=intensity(b);
 return mix(mid,(y<lo||y>hi)?a:b,.58*smoothstep(.05,.19,hi-lo));
}
void main(){
 vec3 rgb=resolve(inverseSize);
 float l=intensity(rgb);
 rgb*=1.-contact(zAt(vUv))*(1.-smoothstep(.77,.975,l));
 vec3 glow=texture2D(halo,vUv).rgb;
 rgb+=glow*vec3(.235,.245,.26)*(1.-.59*l);
 rgb=mix(vec3(intensity(rgb)),rgb,1.024);
 rgb=(rgb-.465)*1.046+.465;
 gl_FragColor=vec4(rgb,1.);
}
`
const intermediate=filter=>new T.WebGLRenderTarget(1,1,{minFilter:filter,magFilter:filter,depthBuffer:false})
export class Composite{
 constructor(){
  this.target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  this.ao=intermediate(T.NearestFilter)
  this.a=intermediate(T.LinearFilter);this.b=intermediate(T.LinearFilter)
  this.scene=new T.Scene()
  this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);this.camera.position.z=1
  this.u={sceneMap:{value:this.target.texture},zMap:{value:this.target.depthTexture},
   nearPlane:{value:.042},farPlane:{value:90},inverseSize:{value:new T.Vector2()},lens:{value:new T.Vector2()},
   aoStep:{value:new T.Vector2()},glowStep:{value:new T.Vector2()},aoMap:{value:this.ao.texture},
   halo:{value:this.a.texture},blurMap:{value:null},direction:{value:new T.Vector2()}}
  const make=fragmentShader=>new T.ShaderMaterial({uniforms:this.u,depthTest:false,depthWrite:false,vertexShader,fragmentShader})
  this.occlusion=make(occlusion);this.extract=make(extract);this.blur=make(blur);this.finish=make(composite)
  this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.finish)
  this.scene.add(this.quad)
 }
 setSize(w,h,quality){
  const samples=quality==='high'?4:0
  if(samples!==this.target.samples){this.target.dispose();this.target.samples=samples}
  this.target.setSize(w,h);this.u.inverseSize.value.set(1/w,1/h)
  const k=quality==='high'?.75:.5
  this.ao.setSize(Math.ceil(w*k),Math.ceil(h*k));this.u.aoStep.value.set(1/this.ao.width,1/this.ao.height)
  for(let t of [this.a,this.b])t.setSize(Math.ceil(w/4),Math.ceil(h/4))
  this.u.glowStep.value.set(1/this.a.width,1/this.a.height)
 }
 render(renderer,scene,camera){
  const y=Math.tan(camera.fov*Math.PI/360)
  const u=this.u
  u.lens.value.set(y*camera.aspect,y)
  u.nearPlane.value=camera.near;u.farPlane.value=camera.far
  const pass=(mat,dest)=>{
   this.quad.material=mat
   renderer.setRenderTarget(dest);renderer.render(this.scene,this.camera)
  }
  renderer.setRenderTarget(this.target);renderer.clear();renderer.render(scene,camera)
  pass(this.occlusion,this.ao)
  pass(this.extract,this.a)
  u.direction.value.set(1.59,0);u.blurMap.value=this.a.texture;pass(this.blur,this.b)
  u.direction.value.set(0,1.28);u.blurMap.value=this.b.texture;pass(this.blur,this.a)
  pass(this.finish,null)
 }
}

