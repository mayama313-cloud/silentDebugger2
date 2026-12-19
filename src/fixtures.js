import * as T from 'three'
import { PI,TAU,sin,cos,abs,min,max,seeded } from './space.js'
import { group,plate,box,sphere,tube,drum,ring,bar,hose,tendril,pack,mats as M,finish,metal,light } from './mesh.js'
import { specimen } from './specimens.js'
import { screen } from './architecture.js'

const cushion=finish(0x984734,.78,.02,0,4),fabric=finish(0x878f92,.85,.02,0,4)
const porcelain=finish(0xe6ded0,.57,.07),wood=finish(0x9d7051,.61,.04),moss=finish(0x54763d,.76,.01)
const warning=finish(0xd28e30,.53,.41),sea=finish(0x357982,.54,.39)
const status=light(0xc9feff,1.16)

export function addViewport(p,kit,len,H,s){
 const big=s.room.kind==='bridge',w=len-.7,h=H-1.27,y=h/2+.81
 box(p,M.rail,0,.457,-.189,len,.92,.37)
 box(p,M.shell,0,.507,-.32,len-.02,.512,.208,.04)
 box(p,M.gasket,0,y,-.116,w+.47,h+.32,.145,.065)
 box(p,M.ceramic,0,H-.212,-.168,len,.438,.51)
 box(p,M.titanium,0,.798,-.347,len,.155,.485)
 const view=new T.Mesh(new T.PlaneGeometry(w,h),kit.sky)
 view.position.set(0,y,.196)
 p.add(view)
 for(let sign of [-1,1]){
  box(p,M.chrome,sign*(w/2+.059),y,-.254,.213,h+.206,.412,.042)
  box(p,M.led,0,y+sign*(h/2+.037),-.394,w-.07,.031,.043)
  for(let t of [-1,1])bar(p,M.titanium,[sign*(w/2-.58),y+t*h/2,-.284],[sign*w/2,y+t*(h/2-.58),-.284],.144,.21)
 }
 const bays=big?5:Math.max(2,Math.round(w/4.45))
 for(let j=1;j<bays;j++){
  let x=(j/bays-.5)*w
  box(p,M.dark,x,y,-.23,.188,h+.12,.21)
  box(p,M.alloy,x,y,-.337,.088,h+.12,.076)
  for(let k of [-1,1]){
   box(p,M.lead,x,y+k*(h/2-.13),-.333,.314,.271,.22)
   box(p,M.ice,x,y+k*(h/2-.12),-.45,.093,.015,.021)
  }
 }
 if(big){
  for(let i=0;i<51;i++){
   const x=(i-25)*.49
   box(p,M.lead,x,.566,-.434,.25,.047,.062)
  }
 }
}
function crate(p,a,w,d,h,cargo=false){
 const serial=Math.round(Math.abs(p.position.x*359+p.position.z*67))%87+11
 const long=w<d
 if(long){p.rotation.y+=PI/2;[w,d]=[d,w]}
 const stacked=cargo&&h>3.4,count=stacked?2:1
 for(let j=0;j<count;j++){
  let H=h/count,q=group(p,0,H*j,0)
  const accent=cargo?(j?M.titanium:serial%4===1?M.ceramic:w>5?warning:sea):serial%5?M.ceramic:sea
  box(q,M.lead,0,H*.5,0,w-.092,H-.082,d-.087,.066)
  for(let i of [-1,1])for(let k of [-1,1]){
   box(q,M.gasket,i*(w*.5-.07),H/2,k*(d*.5-.07),.155,H,.16,.018)
   box(q,M.alloy,i*(w*.5-.076),H*.45,k*(d*.5-.066),.168,H*.086,.172)
  }
  for(let f=0;f<4;f++){
   const g=group(q,0,H/2,0,f*PI/2),W=f%2?d:w,Z=(f%2?w:d)/2
   box(g,accent,0,0,-Z+.043,W-.23,H-.19,.08,.022)
   if(cargo){
    const n=Math.round(W/.3)
    for(let i=1;i<n;i++){
     const x=(i/n-.5)*W
     box(g,accent,x,0,-Z-.024,.148,H-.32,.112,.032)
    }
    for(let v of [-1,1])box(g,M.titanium,0,v*(H/2-.095),-Z-.035,W-.058,.134,.125)
    plate(g,M.print,-W*.24,.158,-Z-.089,1.13,.636,a.text(p.position.lengthSq()===0?'44-B':String(serial)+'-'+(j?'A':'C'),'#e5e7e2','#24323a',240,122))
    plate(g,M.print,W*.288,-H*.24,-Z-.087,.754,.09,a.stripe())
    box(g,M.dark,W*.314,.452,-Z-.065,.347,.514,.092)
    plate(g,M.print,W*.314,.49,-Z-.115,.271,.327,a.grill())
    box(g,M.amber,W*.314,.275,-Z-.127,.19,.038,.031)
   }else{
    box(g,M.rail,0,0,-Z,W*.52,H*.52,.044,.016)
    box(g,M.dark,0,H*.191,-Z-.034,W*.29,.098,.081,.016)
    plate(g,M.print,0,-H*.08,-Z-.026,W*.339,.134,a.text('C–'+serial,'#26313a','#cfcbbd',192,56))
    for(let s of [-1,1]){
     box(g,M.dark,s*W*.32,0,-Z,.079,H-.068,.11)
     box(g,M.alloy,s*W*.32,H*.167,-Z-.059,.107,.159,.022)
     box(g,M.orange,s*W*.32,-.033,-Z-.06,.077,.07,.019)
    }
   }
  }
  box(q,accent,0,H-.036,0,w-.31,.084,d-.31,.02)
  for(let s of [-1,1])box(q,M.titanium,s*w*.33,H-.021,0,.138,.073,d-.013)
 }
}
export function freightBox(p,kit,w,d,h){crate(p,kit.atlas,w,d,h,true)}
export function ceilingCrane(p,r,kit){
 for(let z of [22.87,28.15]){
  box(p,M.orange,0,5.718,z,29.8,.822,.32)
  for(let s of [-1,1])box(p,M.lead,0,5.72+.445*s,z,29.8,.142,.57)
  for(let i=0;i<16;i++){
   box(p,M.gasket,-14+i*1.88,5.73,z,.152,.78,.38).rotation.z=.55
  }
 }
 box(p,M.titanium,12.59,5.631,25.5,3.41,.588,6.19)
 box(p,warning,12.59,5.136,25.5,3.14,.478,4.748,.05)
 for(let x of [11.52,13.66])for(let z of [24.04,26.96]){
  tube(p,M.dark,[x,4.978,z],[x,4.16,z],.041)
  ring(p,M.orange,x,4.137,z,.195,.057)
 }
}
function reactor(p,kit,h,massive){
 const R=massive?1.29:.88,n=massive?12:8
 drum(p,M.gasket,0,h/2,0,.712*R,h,24)
 for(let i=0;i<11;i++){
  let r=R*[1,.98,.962,.82,.774,.763,.774,.82,.953,.98,1.016][i]
  drum(p,i===5?M.teal:i%2?M.shell:M.titanium,0,(i+.5)*h/11,0,r,h/11-.018,28)
 }
 for(let s of [-1,1]){
  let y=h/2+s*h*.23
  for(let i of [-1,0,1])drum(p,i?M.rail:massive?M.ice:M.amber,0,y+i*.145,0,R*.972,.098,32)
  ring(p,M.titanium,0,y+s*.48,0,R*.889,.161,true,36)
 }
 for(let i=0;i<n;i++){
  let q=group(p,0,0,0,i*TAU/n)
  box(q,M.lead,0,h/2,-R*.868,.172,h*.512,.16,.037)
  tube(q,i%2===0?M.alloy:M.chrome,[0,h*.255,-R*.962],[0,h*.745,-R*.962],.062,.062,10)
  for(let j of [-1,1]){
   const y=h/2+j*h*.103
   tube(q,M.lead,[0,y-.09,-R*.99],[0,y+.09,-R*.99],.119,.119,8)
   box(q,M.ceramic,0,h/2+j*h*.388,-R,.38,.792,.138,.045)
   plate(q,M.print,0,h/2+j*h*.39,-R-.071,.287,.346,kit.atlas.grill())
  }
  if(i%3===0){
   hose(q,M.chrome,[[0,.048,-R*1.17],[0,.646,-R*1.2],[0,1.12,-R*1.18],[0,1.297,-R]],.081)
   box(q,M.orange,0,.66,-R*1.195,.168,.116,.177)
  }
 }
 if(massive)kit.glow(p,0,h/2,-1.09,2.9,0x33d8ff,.32)
}
function laboratory(p,kit,b){
 const h=b.h
 specimen(p,kit,b)
 for(let i of [-1,1]){
  let y=h/2+i*(h/2-.453)
  drum(p,M.titanium,0,y,0,.727,.911)
  drum(p,M.shell,0,y,0,.778,.544)
  drum(p,M.teal,0,y-i*.462,0,.691,.07)
  ring(p,M.chrome,0,y-i*.37,0,.691,.041,true)
 }
 for(let i=0;i<4;i++){
  let q=group(p,0,0,0,(i+.5)*TAU/4)
  tube(q,M.rail,[0,.644,-.631],[0,h-.644,-.631],.052,.052,10)
  box(q,M.alloy,0,h/2,-.666,.107,h-1.42,.076)
  box(q,M.ice,0,h/2,-.709,.018,h-2.3,.021)
  box(q,M.gasket,0,h/2+.815,-.675,.146,.313,.13)
  for(let j of [-1,1])box(q,M.white,0,h/2+j*(h/2-1.113),-.641,.193,.392,.169,.034)
 }
 screen(p,kit.atlas,0,1.581,-.745,.509,.26,2)
}
function desk(p,kit){
 const a=kit.atlas
 box(p,M.dark,0,.5,.096,2.39,.954,.768,.07)
 for(let s of [-1,1]){
  box(p,M.ceramic,1.171*s,.531,0,.151,1.042,.991,.035)
  box(p,M.lead,1.17*s,.226,-.494,.121,.36,.065)
 }
 box(p,M.rail,0,.91,0,2.58,.16,1.123,.055)
 box(p,M.black,0,.993,0,2.352,.036,.989)
 for(let i=0;i<3;i++){
  let q=group(p,(i-1)*.788,1.397,.299,0)
  q.rotation.x=-.152
  screen(q,a,0,0,0,.653,.536,(i+kit.sim.s.index)%4)
  plate(p,M.screen,(i-1)*.77,1.021,-.116,.694,.345,a.screen((i+1)%4),-PI/2)
  for(let j=0;j<7;j++){
   box(p,j%4?M.alloy:M.amber,(i-1)*.78-.26+j*.087,1.036,-.412,.064,.038,.077)
  }
 }
 plate(p,M.print,0,.49,-.298,1.59,.289,a.grill())
}
function chair(p){
 for(let [h,r,t] of [[.079,.388,.158],[.344,.113,.648],[.524,.239,.107]])drum(p,M.titanium,0,h,0,r,t,12)
 box(p,M.dark,0,.637,0,.842,.229,.874,.097)
 const q=group(p,0,.98,-.365)
 q.rotation.x=-.156
 box(q,M.ceramic,0,.076,0,.838,.998,.234,.102)
 for(let k=-2;k<3;k++)box(q,M.cloth,0,.113+k*.152,.108,.736,.143,.182,.059)
 box(q,M.gasket,0,.6,.018,.56,.211,.28,.082)
 for(let sign of [-1,1]){
  box(p,M.rail,sign*.408,.768,0,.073,.336,.227)
  box(p,M.gasket,sign*.408,.937,0,.136,.084,.685,.032)
 }
}
function bunk(p,kit,b){
 const a=kit.atlas,number=1+2*kit.sim.stage.props.filter(o=>o.type==='bunk').indexOf(b)
 box(p,M.shell,0,1.412,.087,2.932,2.824,1.132,.123)
 for(let i of [0,1]){
  let q=group(p,0,i*1.298+.148)
  box(q,M.gasket,0,.592,-.412,2.729,1.197,.416,.158)
  box(q,M.glass,0,.614,-.617,2.544,.997,.122,.051)
  box(q,porcelain,0,.182,-.671,2.321,.138,.077,.037)
  box(q,fabric,.329,.225,-.686,1.575,.186,.086,.043)
  box(q,M.ceramic,-.853,.258,-.684,.381,.174,.075,.036)
  box(q,M.lead,.97,.699,-.705,.367,.791,.104,.041)
  plate(q,M.screen,.97,.827,-.764,.283,.297,a.screen(2))
  box(q,M.green,.97,.552,-.769,.181,.017,.019)
  box(q,M.teal,-.145,1.068,-.674,1.874,.029,.029)
  for(let x of [-.728,.374])box(q,M.alloy,x,.656,-.707,.041,.94,.03)
  plate(q,M.print,-1.037,.835,-.696,.238,.176,a.text(String(number+i).padStart(2,'0'),'#dfecf4','',112,72))
 }
}
function bed(p,kit){
 box(p,M.lead,0,.446,0,.88,.883,2.14,.09)
 box(p,M.white,0,.793,0,1.52,.323,2.716,.119)
 box(p,fabric,0,.978,0,1.27,.234,2.41,.114)
 box(p,M.white,0,1.129,.93,1.025,.19,.558,.093)
 for(let s of [-1,1]){
  tube(p,M.chrome,[s*.7,1.156,-.868],[s*.7,1.156,.892],.034)
  for(let t of [-1,1])tube(p,M.lead,[s*.7,.82,t*.873],[s*.7,1.156,t*.873],.045)
  box(p,M.teal,s*.751,.768,0,.024,.045,1.981)
 }
 box(p,M.alloy,0,.677,1.324,.122,1.167,.139)
 screen(p,kit.atlas,0,1.536,1.205,.617,.335,0)
}
function pot(p,prop){
 const r=prop.w*.38,random=seeded(prop.x*237)
 tube(p,M.ceramic,[0,0,0],[0,.717,0],r*.89,r,18)
 drum(p,M.dark,0,.708,0,r*.901,.17)
 ring(p,M.chrome,0,.737,0,r,.061,true)
 for(let i=0;i<28;i++){
  let q=group(p,0,.758,0,i*2.4),h=(prop.h-.71)*(.25+random()*.75)
  const d=r*(.39+random()*.69)
  tendril(q,i%3?moss:finish(0x819460),[[0,0,0,.024],[d*.32,h*.55,0,.069],[d*.739,h,0,.113],[d,h*.84,.18,.004]],8,5).scale.z=.55
 }
}
function seats(p){
 box(p,M.gasket,0,.271,0,4.07,.504,1.14,.066)
 box(p,M.ceramic,0,.695,.535,4.16,1.014,.211,.068)
 for(let i=-1;i<=1;i++){
  box(p,cushion,i*1.294,.57,-.133,1.258,.26,.932,.11)
  box(p,cushion,i*1.294,.875,.365,1.258,.611,.274,.116)
 }
 for(let s of [-1,1])box(p,porcelain,s*2,.649,0,.192,.636,1.232,.082)
}
function table(p,w,d,kit,bench){
 for(let s of [-1,1]){
  drum(p,M.titanium,s*w*.326,.42,0,.097,.758)
  drum(p,M.dark,s*w*.326,.05,0,.25,.091)
 }
 box(p,M.ceramic,0,.788,0,w,.117,d,.053)
 box(p,wood,0,.852,0,w-.077,.041,d-.047,.018)
 function mug(x,z,angle,color,fallen=false){
  const q=group(p,x,fallen?.977:.989,z,angle)
  if(fallen)q.rotation.z=PI/2
  drum(q,color,0,0,0,.1,.223,18)
  drum(q,M.dark,0,.114,0,.083,.01,18)
  ring(q,color,.097,-.006,0,.068,.015)
  ring(q,M.alloy,0,.091,0,.095,.007,true)
 }
 const a=kit.atlas
 if(bench){
  const helmet=group(p,.59,1.183,.03,.57)
  sphere(helmet,M.ceramic,0,0,0,.32,.33,.314,19)
  sphere(helmet,M.gasket,0,.019,-.118,.306,.266,.246,20)
  sphere(helmet,M.glass,0,.021,-.151,.279,.229,.247,21)
  ring(helmet,M.titanium,0,-.231,0,.246,.049,true)
  for(let s of [-1,1]){
   box(helmet,M.lead,s*.293,-.019,0,.074,.219,.197,.034)
   box(helmet,M.orange,s*.334,.011,0,.014,.113,.168)
  }
  mug(-.75,.24,.47,M.ocean)
 }else if(p.position.x<0){
  mug(.91,.24,.23,M.white)
  mug(-.463,-.313,-.5,M.orange,true)
  const plateSet=group(p,.271,.904,-.183,-.22)
  drum(plateSet,porcelain,0,0,0,.255,.045)
  ring(plateSet,M.ocean,0,.023,0,.221,.012,true)
  for(let j of [0,1])box(plateSet,M.alloy,.35+.033*j,.001,0,.012,.019,.344)
 }else{
  mug(.807,-.193,-.55,M.ocean)
  mug(-.491,.219,.23,M.rail)
  const pad=group(p,-1.013,.887,-.131,.317)
  box(pad,M.gasket,0,.013,0,.438,.041,.313,.016)
  plate(pad,M.screen,0,.036,0,.4,.282,a.screen(3),-PI/2)
 }
 const file=group(p,bench?-.25:p.position.x<0?-.918:.27,.885,.088,.279)
 box(file,fabric,0,0,0,.393,.029,.487)
 for(let i=0;i<2;i++){
  const paper=group(file,.021*i,.021+i*.006,-.024*i,i*.381)
  box(paper,porcelain,0,0,0,.36,.008,.44)
  plate(paper,M.print,-.03,.006,.12,.217,.044,a.text('ISANA   /   07','#25404d','',149,36),-PI/2)
  for(let j=0;j<8;j++)box(paper,j===6?M.orange:M.rail,0,.006,.035-j*.023,.274,.002,.005)
 }
}
export function furniture(parent,kit,b){
 let p=group(parent,b.x,0,b.z,b.turn)
 kit.shadow(b.x,b.z,b.w+.92,b.d+.92,.71)
 switch(b.type){
  case 'crate':case 'cargo':crate(p,kit.atlas,b.w,b.d,b.h,b.type==='cargo');break
  case 'coil':case 'engine':reactor(p,kit,b.h,b.type==='engine');break
  case 'tank':laboratory(p,kit,b);break
  case 'station':desk(p,kit);break
  case 'chair':chair(p);break
  case 'bed':bed(p,kit);break
  case 'bunk':bunk(p,kit,b);break
  case 'plant':pot(p,b);break
  case 'sofa':seats(p);break
  case 'bench':case 'table':table(p,b.w,b.d,kit,b.type==='bench');break
  case 'planetarium':case 'nav':case 'dish':{
   const r=b.w*.44
   drum(p,M.lead,0,.52,0,r,1.03)
   drum(p,M.white,0,.617,0,r*1.046,.496)
   drum(p,M.ice,0,.912,0,r*1.038,.047)
   drum(p,M.glass,0,1.031,0,r*.949,.103)
   for(let i=0;i<3;i++)ring(p,M.teal,0,1.416,0,r*.674-.08*i,.011,false,48).rotation.set(i*.771,i*.428,0)
   if(b.type==='dish')tube(p,M.chrome,[0,1.106,0],[0,4.69,0],.117)
   sphere(p,M.ice,0,1.403,0,.16,.16,.16)
   break
  }
 }
}
export function setDressing(parent,kit,r){
 if(r.kind==='core'){
  for(let x of [-5.42,5.42])for(let y of [3.28,4.31,5.22]){
   tube(parent,M.titanium,[x,y,17.6],[x,y,30.4],.27,.27,14)
   for(let z of [19.31,22.43,25.51,28.58])tube(parent,M.alloy,[x,y,z],[x,y,z+.16],.343,.343,16)
  }
 }
 if(r.kind==='lab'||r.kind==='med'){
  for(let i=0;i<5;i++){
   let x=r.x0+.426+i*.176
   tube(parent,i===0?M.ocean:M.alloy,[x,r.h-.55,r.z0],[x,r.h-.55,r.z1],.072,.072,10)
  }
 }
 if(r.kind==='bridge'){
  const q=group(parent,0,0,0)
  for(let n of [0,1,2])ring(q,n===0?M.gasket:M.teal,0,.018,28.8,3.94+n*.069,n?.009:.056,true,92)
  for(let x of [-1,1]){
   box(q,M.titanium,3.9*x,.088,35.149,.17,.173,5.779)
   box(q,M.ice,3.9*x,.184,35.149,.064,.025,5.718)
  }
 }
 if(r.kind==='bunks'){
  for(let i=0;i<3;i++){
   const q=group(parent,-3+i*.52,.064,33.5+i*.26,.26+i*.14)
   box(q,porcelain,0,0,0,.435,.028,.351)
   plate(q,M.print,0,.018,0,.32,.19,kit.atlas.text('ISANA','#354959','',208,72),-PI/2)
  }
 }
 if(r.kind==='lift'||r.kind==='escape'){
  const side=abs(r.x0)>8,centerX=(r.x0+r.x1)/2,centerZ=(r.z0+r.z1)/2
  const q=group(parent,centerX,.018,centerZ,side?-PI/2:0)
  for(let s of [-1,1]){
   box(q,M.rail,1.88*s,.014,0,.114,.027,5.77)
   box(q,M.teal,1.88*s,.034,0,.036,.013,5.42)
   for(let i of [-1,1])plate(q,M.print,1.39*s,.021,i*1.959,.711,.152,kit.atlas.stripe(),-PI/2)
  }
  plate(q,M.print,0,.029,-.535,2.516,.806,kit.atlas.text(side&&r.kind==='escape'?'BOAT  07':'TRANSIT','#e8e9de','#4b5b5d',384,112),-PI/2)
 }
}
