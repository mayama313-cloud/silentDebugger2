import * as T from 'three'
import { PI,TAU,cos,sin,seeded } from './space.js'
import { group,box,plate,ring,tube,tendril,sphere,pack,mats as M,finish } from './mesh.js'

// Liquid, glass and suspended particles each have their own depth. The diffuse
// specimen and the support rings are part of the room's static mesh.
function glass(p,kit,h,cold){
 const liquid=new T.ShaderMaterial({
  uniforms:{clock:kit.materials.uniforms.clock,cold:{value:cold?1:0}},transparent:true,depthWrite:false,
  vertexShader:`
   varying vec3 n,wp;
   varying vec2 vUv;
   void main(){
    wp=(modelMatrix*vec4(position,1.)).xyz;
    n=mat3(modelMatrix)*normal;vUv=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`,
  fragmentShader:`
   varying vec3 n,wp;
   varying vec2 vUv;
   uniform float clock,cold;
   void main(){
    vec3 normal=normalize(n),eye=normalize(cameraPosition-wp);
    float edge=pow(1.-max(dot(eye,normal),0.),2.7);
    vec3 reflected=reflect(-eye,normal);
    float dir=abs(reflected.x);
    float bar=exp(-pow(abs(dir-.57)*57.,2.))*.37+exp(-pow(abs(dir-.65)*37.,2.))*.17;
    bar+=.45*exp(-pow(abs(reflected.y-.43)*59.,2.));
    float bubbles=0.;
    for(int i=0;i<3;i++){
     vec2 grid=vec2(vUv.x*31.,(vUv.y-clock*(.143+float(i)*.019))*16.)+float(i)*2.232;
     grid.x+=.046*sin(3.1*grid.y+clock);
     vec2 cell=floor(grid);
     float seed=fract(sin(dot(cell,vec2(52.137,71.39)))*714.212);
     if(seed>.896){
      vec2 pt=fract(grid)-.14-.7*vec2(seed,fract(seed*16.38));
      bubbles+=1.-smoothstep(.004,.029,length(pt));
     }
    }
    float glow=pow(abs(vUv.y-.5)*2.,4.);
    vec3 color=mix(vec3(.026,.54,.62),vec3(.24,.46,.76),cold);
    color+=vec3(.4,.77,.83)*glow+vec3(.14,.38,.44)*edge+bar+bubbles*.44;
    gl_FragColor=vec4(color,clamp(.35+edge*.56+bar+bubbles*.36+glow*.24,0.,.95));
   }`
 })
 const pane=new T.Mesh(new T.CylinderGeometry(.608,.608,h-1.715,40,1,true),liquid)
 pane.position.y=h*.5
 p.add(pane);kit.localMaterials.push(liquid)
}

const shell=finish(0x4b3037,.37,.21,0,2),lip=finish(0xba8975,.52,.07,0,2)
const flesh=finish(0x623c3c,.56,.08,0,2),bone=finish(0xc2ac86,.53,.07,0,2)
export function specimen(p,kit,prop){
 const {h,x,z}=prop,cold=kit.sim.s.index===2,R=seeded(431+x*719+z*312)
 const idx=kit.sim.stage.props.filter(v=>v.type==='tank').indexOf(prop)+1
 const hollow=idx===2
 glass(p,kit,h,cold)
 const card=kit.atlas.text('SAMPLE   /   0'+idx,'#192526',hollow?'#efb552':'#d6e5e7',187,42)
 for(let i=0;i<4;i++){
  const q=group(p,0,0,0,i*PI/2)
  for(let j of [0,1]){
   const at=j?h-.45:.45
   box(q,M.alloy,0,at,-.771,.593,.326,.029,.013)
   plate(q,M.print,0,at+.047,-.793,.527,.115,card)
   for(let k=-4;k<=4;k++)box(q,k<0?M.black:M.titanium,k*.058,at-.072,-.79,.024,.066,.019)
   for(let s of [-1,1]){
    tube(q,M.dark,[s*.25,at-.08,-.778],[s*.25,at-.08,-.816],.018,.018,7)
    for(let k=0;k<5;k++)box(q,k===4?(hollow?M.amber:M.teal):M.lead,s*.393,at-.113+.058*k,-.677,.064,.017,.048)
   }
  }
  for(let y of [.91,h-.91])box(q,M.ice,0,y,-.496,.368,.041,.09)
  if(i%2===0)tube(q,M.chrome,[0,.881,-.43],[0,h-.891,-.43],.013,.013,8)
 }
 for(let j=0;j<3;j++)ring(p,j===1?M.chrome:M.titanium,0,.919+j*1.067,0,.548,.012,true,36)
 const q=group(p,0,h*.54,0,TAU*R())
 if(hollow){
  for(let i=0;i<7;i++){
   const a=TAU*R(),r=.31*R()
   sphere(p,i%3?lip:shell,cos(a)*r,.961+R()*.066,sin(a)*r,.117,.069,.08,8)
  }
  return
 }
 const k=.68+R()*.25
 q.scale.setScalar(k);q.rotation.z=-.39+.57*R()
 sphere(q,shell,0,.14,0,.376,.539,.317,21)
 for(let i=0;i<8;i++){
  const chord=.257+.138*sin(i/7*PI)
  const t=group(q,0,i*.095-.224,0)
  t.rotation.x=.21+i*.037
  ring(t,i%2?lip:flesh,0,0,0,chord,.036,true,20).scale.y*=.89
 }
 for(let i=0;i<7;i++){
  const side=group(q,0,0,0,i*TAU/7)
  tendril(side,i%2?bone:lip,[[.123,.003,0,.051],[.317,.306,0,.047],[.282,.573,0,.031],[.117,.77+R()*.07,0,.004]],11,6)
  tendril(side,flesh,[[.173,-.196,0,.062],[.261,-.433,.094,.041],[.115,-.637,.145,.032],[.214,-.819-R()*.16,.19,.004]],12,6)
 }
}
