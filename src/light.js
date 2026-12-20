import * as T from 'three'

const vertexShader=`
attribute vec3 albedo;
attribute vec4 finish;
varying vec3 vN, vP, vC, vLocal,vObjectN;
varying vec4 vF;
varying vec2 vUv;
void main(){
  vP=(modelMatrix*vec4(position,1.)).xyz;
  vN=normalize(mat3(modelMatrix)*normal);
  vLocal=position;vObjectN=normal;
  vC=albedo;
  vF=finish;
  vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}
`

// Brushed metal reflections use a ship-shaped lighting environment. A second camera
// supplies the actual scene for the clear coat on the floor.
const fragmentShader=`
varying vec3 vN, vP, vC, vLocal,vObjectN;
varying vec4 vF;
varying vec2 vUv;
uniform sampler2D paint;
uniform sampler2D grain;
uniform float clock, restore, night, flashes, flashPower;
uniform vec3 beam, kickColor;
uniform vec4 hotspots[3];
uniform vec3 colors[3];
uniform float lampOn;
uniform vec2 size;
#ifdef DECK
 uniform float reflecting;
 uniform sampler2D mirror;
#endif
#ifndef WEAPON
 uniform sampler2D staticDepth,actorDepth;
 uniform vec4 staticBounds,actorBounds;
 uniform float shadowOn;
 float shadowFactor(vec3 p,vec3 n){
  if(shadowOn<.5||p.y>3.07)return 1.;
  vec2 xz=p.xz+vec2(.242,-.181)*p.y+.053*n.xz;
  vec2 uv=(xz-staticBounds.xy)*staticBounds.zw;
  vec2 v=(xz-actorBounds.xy)*actorBounds.zw;
  float edge=1.-smoothstep(.41,.489,max(abs(v.x-.5),abs(v.y-.5)));
  float visibility=1.;
  if(p.y<.084){
   // Two radii leave the points of contact crisp while softening the penumbra.
   float a=textureLod(staticDepth,uv,1.67).g;
   float b=textureLod(staticDepth,uv,3.38).g;
   float direct=textureLod(actorDepth,v,1.26).g;
   float wide=textureLod(actorDepth,v,2.97).g;
   visibility=1.-max(.162*a+.26*b,(direct*.21+wide*.23)*edge);
  }else{
   float y=p.y+.043;
   float a=textureLod(staticDepth,uv,.42).r;
   float b=textureLod(staticDepth,uv,1.75).r;
   float d=textureLod(actorDepth,v,1.06).r;
   float sta=.42*smoothstep(y,y+.31,a*4.)+.58*smoothstep(y,y+.52,b*4.);
   float moving=smoothstep(y,y+.42,d*4.)*edge;
   visibility=1.-max(sta,moving)*.235*(1.-smoothstep(2.48,3.05,p.y));
  }
  return visibility;
 }
#endif
float sat(float n){return clamp(n,0.,1.);}
float sq(float x){return x*x;}
float cube(float x){return x*x*x;}
float gaussian(float x){return exp(-x*x);}
vec3 studio(vec3 r, float rough){
  float bar=abs(abs(r.x)-.43);
  float hi=sat(r.y*2.+.13);
  float strip=gaussian(bar/(.065+.29*rough))*hi;
  float wall=gaussian((r.y-.32)/(.025+.21*rough))*(.2+.8*abs(r.x));
  float edge=gaussian((r.y+.45)/(.04+rough*.31))*(.7+.3*cos(r.x*12.));
  float frame=1.-.62*gaussian((abs(fract(r.z*2.4)-.5))/(.08+rough*.1));
  return vec3(.061,.093,.119)+vec3(.32,.38,.42)*hi+
    (vec3(1.55,1.63,1.67)*strip+vec3(.74,.91,1.14)*wall+vec3(.42,.31,.21)*edge)*frame;
}
void main(){
  vec3 C=vC;
  if(vUv.x>=0.){
   vec4 ink=texture2D(paint,vUv);
   if(ink.a<.39)discard;
   C*=ink.rgb;
  }
  vec3 N=normalize(vN);
  vec3 V=cameraPosition-vP;
  float dist=length(V);V/=max(.001,dist);
  float rough=vF.x, metal=vF.y, luminous=vF.z, kind=vF.w;
  vec3 P=vP;
  float injury=0.;
  float ambient=1.;
  float lab=0.;
  float engine=0.;
  #ifndef WEAPON
    if(night<.5){
      injury=(1.-restore)*smoothstep(3.,5.2,P.x)*smoothstep(14.5,16.5,-P.z);
      lab=smoothstep(2.9,6.,-P.x)*(1.-smoothstep(17.9,19.,-P.z));
    }
    if(night>2.5&&night<3.5){
      injury=(1.-restore)*mix(1.,.59,smoothstep(10.,14.,-P.z));
      engine=smoothstep(11.,16.,-P.z);
    }
    if(night>1.5&&night<2.5){
      lab=smoothstep(14.,17.,P.x);ambient=.86;
    }
    if(night>3.5)lab=smoothstep(18.,33.,-P.z)*.49;
  #endif
  float flash=flashes*(sin(clock*4.)*.07+step(.94,sin(clock*19.2))*.036);
  vec3 shade=mix(vec3(1.),vec3(.43,.48,.57)+flash,injury);
  bool emergency=injury>.2&&C.b>.9&&C.r>.79;
  if(luminous>.0){
    vec3 emission=C*luminous;
    if(kind>4.5){
      float nv=sat(dot(N,V));
      float vein=texture2D(grain,vLocal.xy*2.83).g;
      float pulse=sin(clock*7.23+vLocal.y*3.3);
      float glint=pow(max(dot(reflect(-V,N),normalize(vec3(-.361,.68,.71))),0.),68.);
      emission*=.16+nv*nv*.71+vein*.41+.055*pulse;
      emission+=vec3(.85,.96,1.)*glint;
    }
    if(emergency)emission*=mix(vec3(1.),vec3(.96,.34,.14)+flash,injury);
    gl_FragColor=vec4(emission,1.);
    return;
  }
  // Vary machining marks, mineral inclusions and gloss at two spatial frequencies.
  vec3 p=vLocal;
  vec2 t=p.xz+vec2(p.y*.124,p.y);
  if(abs(vObjectN.x)>.64)t=vec2(p.z,p.y);
  if(abs(vObjectN.z)>.64)t=vec2(p.x,p.y);
  vec4 m=texture2D(grain,t*1.4);
  vec4 f=texture2D(grain,t*.249+vec2(.27,.36));
  float fleck=m.x-.5;
  float grime=f.y-.5;
  float organ=step(1.5,kind)*(1.-step(2.5,kind));
  float fabric=step(3.5,kind);
  float grainDir=texture2D(grain,t*vec2(.15,3.2)).g-.5;
  float scratch=m.b;
  #ifndef WEAPON
    float oxide=smoothstep(.12,.39,grime+.22*fleck+.22*grainDir)*smoothstep(.48,.8,metal);
    C=mix(C,vec3(.39,.133,.061)*(.79+fleck),oxide*.89);
    rough+=oxide*.48;
    metal*=1.-oxide*.8;
  #endif
  C*=1.+fleck*(.079+fabric*.21)+grime*.082+grainDir*.122*metal;
  C+=vec3(.94,.92,.9)*scratch*(.034+.106*metal);
  if(organ>.1){
   float grainAxis=p.y+p.z*.57+p.x*.08;
   float ridge=sin(grainAxis*144.+f.y*23.+m.g*10.);
   float striae=smoothstep(.54,.93,ridge)*smoothstep(.12,.85,f.y);
   float vessel=exp(-abs(texture2D(grain,t*1.18+.031*m.r).g-.497)*97.);
   C*=.724+smoothstep(.24,.78,f.y)*.57+fleck*.24+.23*striae;
   C=mix(C,C*vec3(.46,.2,.23)+vec3(.051,.011,.013),vessel*.61);
   N=normalize(N+vec3(.18,-.23,.13)*(.32*striae-.25*vessel));
   rough+=.094*striae-.04*vessel;
  }
  rough=clamp(rough+grime*.23+fleck*.11-.09*scratch,.065,1.);
  N=normalize(N+(vec3(m.g,f.r,m.r)-.5)*(.026+organ*.122+fabric*.11));
  float nv=sat(dot(N,V));
  float fres=pow(1.-nv,4.);
  vec3 R=reflect(-V,N);
  vec3 reflection=studio(R,rough);
  vec3 L=normalize(vec3(-.42,1.,.36));
  vec3 L2=normalize(vec3(.62,.82,-.72));
  float ceiling=.08*max(N.y,0.);
  float ao=1.;
  float pool=1.;
  vec3 indirect=vec3(.02,.04,.06)*lab;
  vec3 neutral=vec3(.965,1.,1.035);
  #ifndef WEAPON
    float edge=abs(mod(P.z+1.5,3.)-1.5);
    float bay=abs(mod(P.x+1.5,3.)-1.5);
    float aisle=(1.-smoothstep(2.8,3.2,abs(P.x)));
    float nearest=abs(abs(P.x)-1.43);
    pool=.69+.22*cos(edge*2.094)+.042*cos(bay*2.094);
    pool+=.058*gaussian((P.y-2.64)*2.2);
    ao-=.36*exp(-max(P.y,0.)*4.8)*(1.-abs(N.y));
    ao-=.27*smoothstep(1.95,2.96,abs(P.x))*aisle*max(N.y,0.);
    ao-=.17*exp(-abs(P.y-4.2)*5.)*aisle*(1.-abs(N.y));
    vec3 q=P+R*max(0.,4.15-P.y)/max(.01,R.y);
    float qx=abs(mod(q.x+3.,6.)-3.);
    float qz=abs(mod(q.z+1.5,3.)-1.5);
    float scatter=.22+rough*.83+(1.-nv)*.19;
    float card=gaussian((qx-1.33)/scatter)*(1.-smoothstep(.91,1.61,qz));
    reflection=mix(reflection,vec3(.52,.61,.7)+vec3(1.,1.15,1.27)*card,smoothstep(.1,.54,R.y)*.65);
    if(engine>0.||injury>0.){
      float blue=engine*(.6+.4*restore)*exp(-abs(abs(P.x)-5.4)*.73);
      float amber=injury*(.14+.11*cos(P.z*1.09+1.29)+flash);
      indirect+=vec3(.0,.24,.32)*blue+vec3(.91,.21,.041)*amber;
    }
    neutral=mix(neutral,vec3(1.045,.977,.9),float(night>.5&&night<1.5));
  #else
    ao=.79+.21*smoothstep(-.29,.02,P.y);
    L=normalize(vec3(-.65,1.,.08));
  #endif
  float ndl=dot(N,L);
  vec3 irradiance=neutral*(.678+.158*ndl+.103*dot(L2,N)+ceiling+.074*abs(N.y));
  irradiance+=vec3(.075,.083,.09)*max(0.,-N.y);
  float alpha=rough*rough;
  float shine=pow(max(0.,dot(R,L)),mix(180.,8.,rough));
  float second=pow(max(0.,dot(R,L2)),mix(175.,9.,rough));
  float f0=mix(.032,.3,metal)*(1.-alpha*.57)+fres*(.24+.28*metal);
  vec3 spec=(reflection*f0+vec3(shine+.36*second)*(.25+metal*.31)*(1.-alpha))*mix(vec3(1.),C*.75+.25,metal);
  vec3 col=(C*irradiance*(1.-metal*.16)*pool*ambient+spec)*ao*shade+indirect*(.26+.85*C);
  if(organ>.5){
    float shell=step(.25,metal);
    vec3 rim=mix(vec3(.237,.097,.083),vec3(.07,.189,.241),shell);
    col+=rim*pow(1.-nv,2.3)+vec3(.025,.047,.059)*max(0.,dot(N,L2));
    col+=vec3(.43,.56,.63)*pow(max(dot(R,normalize(vec3(.28,.864,-.81))),0.),34.)*(1.-rough);
    col+=vec3(.148,.019,.013)*pow(sat(dot(-N,L)),2.)*(1.-shell);
  }
  #ifdef DECK
   if(reflecting>.5&&kind>.5&&kind<1.5){
    vec2 uv=gl_FragCoord.xy/size;
    uv.y=1.-uv.y;
    uv+=vec2(f.g-.5,m.g-.5)*vec2(.005,.005);
    float blur=.95+rough*2.24;
    vec3 reflected=texture2D(mirror,uv,blur).rgb;
    float gloss=.098+fres*.29+(.36-rough)*.17;
    col=mix(col,reflected,gloss);
    col+=smoothstep(.74,1.,reflected)*.067;
   }
  #endif
  #ifndef WEAPON
   col*=shadowFactor(P,N);
   vec3 key=normalize(beam);
   float spot=smoothstep(.883,.994,dot(key,-V));
   float hot=smoothstep(.959,.999,dot(key,-V));
   col+=(spot*.53+hot*.35)*lampOn*vec3(1.,.987,.87)*(C+.1)*(.4+.6*nv)/(1.+.028*dist*dist);
   for(int i=0;i<3;i++){
    vec3 l=hotspots[i].xyz-P;
    float power=hotspots[i].w/(1.+dot(l,l)*.58);
    vec3 ln=normalize(l);
    col+=colors[i]*power*(.12+.86*max(0.,dot(ln,N)))*(C+.26);
   }
   float haze=min(.47,1.-exp(-dist*dist*.00065));
   col=mix(col,vec3(.196,.285,.344)*shade,haze);
  #else
   col+=kickColor*flashPower*.68*smoothstep(.3,1.24,-P.z)*(.25+.72*C);
  #endif
  col=max(vec3(0.),col);
  // Compress only high highlights to retain the near-white paint and brushed edges.
  col=min(col,vec3(.81))+.19*(1.-exp(-max(col-.81,vec3(0.))*4.75));
  gl_FragColor=vec4(col,1.);
}
`

function brushed(){
 const size=512,data=new Uint8Array(size*size*4)
 let seed=5473
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const values=new Float32Array(65536)
 for(let i=0;i<values.length;i++)values[i]=rand()
 const val=(x,y,n)=>values[(x%n+n)%n+256*((y%n+n)%n)]
 function noise(x,y,n){
  x=x*n/size;y=y*n/size
  let a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b
  return (val(a,b,n)*(1-u)+val(a+1,b,n)*u)*(1-v)+(val(a,b+1,n)*(1-u)+val(a+1,b+1,n)*u)*v
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let k=(x+y*size)*4
  data[k]=rand()*255
  data[k+1]=255*(.31*noise(x,y,5)+.25*noise(x,y,19)+.19*noise(x,y,57)+.17*noise(x,y,131)+.08*rand())
  data[k+3]=255
 }
 for(let i=0;i<650;i++){
  let x=rand()*size,y=rand()*size,a=rand()*6.28,l=rand()**3*74
  for(let j=0;j<l;j++){
   const X=(Math.floor(x+Math.cos(a)*j)+size)%size,Y=(Math.floor(y+Math.sin(a)*j)+size)%size
   data[(X+Y*size)*4+2]=rand()*255
  }
 }
 let tx=new T.DataTexture(data,size,size);tx.wrapS=tx.wrapT=T.RepeatWrapping
 tx.generateMipmaps=true;tx.magFilter=T.LinearFilter;tx.minFilter=T.LinearMipmapLinearFilter;tx.needsUpdate=true
 return tx
}

export function makeMaterials(atlas){
 const uniforms={}
 for(let [k,v] of Object.entries({
  staticDepth:null,actorDepth:null,shadowOn:0,staticBounds:new T.Vector4(),actorBounds:new T.Vector4(),
  paint:atlas.map,grain:brushed(),clock:0,restore:0,night:0,flashes:1,flashPower:0,
  lampOn:0,beam:new T.Vector3(),kickColor:new T.Color(),size:new T.Vector2(1,1),
  hotspots:Array.from({length:3},()=>new T.Vector4(0,0,0,0)),
  colors:Array.from({length:3},()=>new T.Color()),reflecting:0,mirror:null
 }))uniforms[k]={value:v}
 const make=defines=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,defines})
 return {uniforms,body:make({}),floor:make({DECK:1}),hand:make({WEAPON:1})}
}
