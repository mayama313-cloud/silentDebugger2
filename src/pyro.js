import * as T from 'three'

// Camera-facing thermal plumes. Edges break up in turbulent gas while the core
// stays white-hot. No downloaded sprite sheets or fixed-frame animation.
const vertexShader=`
varying vec2 point;
uniform float span;
void main(){
 point=position.xy*2.;
 vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
 center.xy+=position.xy*span;
 gl_Position=projectionMatrix*center;
}
`
const noise=`
varying vec2 point;
uniform float tick,power;
float hash21(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float valueNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),
            mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.)),f.x),f.y);
}
float fbm(vec2 p){
 mat2 warp=mat2(1.62,1.23,-1.23,1.62);
 float v=0.,amplitude=.54;
 for(int i=0;i<5;i++){
  v+=amplitude*valueNoise(p);
  p=warp*p+9.13;
  amplitude*=.494;
 }
 return v;
}
vec3 thermal(float t){
 vec3 col=mix(vec3(.52,.027,.001),vec3(1.,.36,.011),smoothstep(.06,.47,t));
 return mix(col,vec3(1.32,1.21,.94),smoothstep(.57,.96,t));
}
`
const muzzle=noise+`
uniform float laser;
void main(){
 vec2 p=point;
 float d=length(p);
 if(d>1.)discard;
 float a=atan(p.y,p.x+.00001)+tick*4.;
 float n=fbm(p*5.+tick);
 float star=pow(max(cos(5.*a+n*2.3),0.),8.);
 float streak=pow(max(cos(12.*a+n),0.),17.);
 float fire=(1.-d*2.4)+1.23*(n-.57)+.41*star+.24*streak;
 float faded=1.-smoothstep(.72,1.,d);
 float alpha=clamp(.39*exp(-d*3.)+smoothstep(.01,.44,fire),0.,1.);
 float core=1.2*exp(-d*6.)+fire;
 vec3 color=thermal(core);
 if(laser>.5){
  float slit=exp(-abs(p.y)*57.)*exp(-abs(p.x)*2.46);
  alpha=slit+1.93*exp(-d*8.)+.12*streak*exp(-d*5.);
  color=mix(vec3(.015,.72,1.1),vec3(.88,1.27,1.4),smoothstep(.88,1.34,alpha));
 }
 gl_FragColor=vec4(color,alpha*faded*power);
}
`
const fireball=noise+`
uniform float seed;
void main(){
 vec2 p=point;
 float d=length(p);
 if(d>1.)discard;
 vec2 v=p*2.38+vec2(seed,seed-tick*1.82);
 float n=fbm(v)-.5;
 float inner=fbm(v*3.+n*3.);
 float t=.975+1.33*n+.69*(inner-.5)-d*1.16-tick*.91;
 vec3 rgb=thermal(t);
 float shape=1.-smoothstep(.77,1.,d-.12*n);
 float opacity=(smoothstep(-.46,-.016,t)*shape)*min(1.,(1.-tick)*2.65);
 rgb=mix(vec3(.112,.097,.105),rgb,smoothstep(-.19,.16,t));
 gl_FragColor=vec4(rgb,opacity*power);
}
`
export function plume(geometry,variant){
 const burst=variant==='blast'
 const material=new T.ShaderMaterial({
  uniforms:{power:{value:1},tick:{value:0},span:{value:1},seed:{value:Math.random()*23},laser:{value:+(variant==='laser')}},
  vertexShader,fragmentShader:burst?fireball:muzzle,transparent:true,
  blending:burst?T.NormalBlending:T.AdditiveBlending,depthWrite:false
 })
 const mesh=new T.Mesh(geometry,material)
 mesh.frustumCulled=false
 return mesh
}

export function casing(){
 const points=[[.0001,-.016],[.006,-.016],[.006,-.0145],[.0049,-.0141],[.0049,-.0129],[.006,-.0124],
   [.0057,.0084],[.0046,.011],[.0045,.016],[.0037,.016],[.0036,.009],[.0001,.008]]
 const geo=new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),14)
 const mat=new T.ShaderMaterial({
  vertexShader:`
  varying vec3 viewNormal,eye;
  varying vec2 local;
  void main(){
    vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
    local=position.xy;
    viewNormal=normalize(normalMatrix*mat3(instanceMatrix)*normal);
    eye=-p.xyz;
    gl_Position=projectionMatrix*p;
  }`,
  fragmentShader:`
  varying vec3 viewNormal,eye;
  varying vec2 local;
  void main(){
    vec3 n=normalize(viewNormal),v=normalize(eye),r=reflect(-v,n);
    float shine=pow(max(0.,r.y),9.)+.86*exp(-abs(r.x+.17)*18.);
    float ridges=.95+.05*sin(3600.*local.y);
    vec3 col=vec3(.88,.63,.314)*(.34+.36*max(n.y,0.)+.13*r.y)*ridges;
    col+=shine*vec3(.98,.94,.65);
    if(local.y>.011&&dot(v,n)<.02)col*=.23;
    gl_FragColor=vec4(col,1.);
  }`
 })
 return [geo,mat]
}
