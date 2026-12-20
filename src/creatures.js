import { anatomy,animate,place } from './anatomy.js'
import {PI,TAU,cos,sin,max,min,abs,mix,clamp,seeded} from './space.js'
import { forms } from './arsenal.js'
import {group,sphere,ring,tendril,pack,light,finish,releaseGeometry} from './mesh.js'

// Shared carapace, keratin and bioluminescent tissue. Highlights vary with curvature.
const chitin=finish(0x191c28,.185,.35,0,2)
const joint=finish(0x34202d,.36,.18,0,2)
const lacquer=finish(0x372338,.215,.37,0,2)
const plume=finish(0x3e1e25,.31,.28,0,2)
const meat=finish(0x932936,.46,.15,0,2)
const tongue=finish(0x73152e,.26,.27,0,2)
const ivory=finish(0xc9b298,.39,.11,0,2)
const shell=finish(0x998475,.31,.24,0,2)
const charcoal=finish(0x0e0e18,.44,.13,0,2)
const tissue=(hex,strength)=>finish(hex,.23,.2,strength,5)
const iris=tissue(0xff3812,1.13),pupil=tissue(0xffdc84,1.21),crimson=tissue(0xaa071d,.86)
const gold=finish(0xa95629,.29,.32,0,2),acid=tissue(0xff871c,1.21)
const indigo=finish(0x393257,.24,.31,0,2),cyan=light(0x69fff0,1.25)
const blackEye=finish(0x09050c,.103,.3,0,2)

function jointAt(root,name,x=0,y=0,z=0,phase=0,side=0){
 const a=group(root,x,y,z)
 a.name=name;a.userData={phase,side,keep:true}
 return a
}
function sculpt(p,m,nodes,n=9,s=7){return tendril(p,m,nodes,n,s)}
function hook(p,m,a,b,c,r){
 const part=sculpt(p,m,[[...a,r*.77],[...b,r*.84],[...c,.00087]],10,7)
 part.surface.tusk=m===shell||m===ivory
 return part
}
function eye(p,x,y,z,r,color=iris){
 sphere(p,blackEye,x,y,z,r*1.31,r*1.19,r,10)
 sphere(p,color,x,y,z-r*.53,r*.91,r*.82,r*.68,10)
 sphere(p,pupil,x,y+.009,z-r*1.08,r*.306,r*.65,r*.22,12)
 if(r>.1){
  sphere(p,blackEye,x,y,z-r*1.29,r*.134,r*.496,r*.093,12)
  sphere(p,pupil,x-.33*r,y+.37*r,z-r*1.19,r*.098,r*.104,r*.05,8)
  for(let i=0;i<28;i++){
   const a=i*TAU/28,u=cos(a),v=sin(a)
   hook(p,i%3?meat:shell,[x+u*r*.91,y+v*r*.83,z-r*.641],
    [x+u*r*.771,y+v*r*.67,z-r*.927],[x+u*r*.427,y+v*r*.48,z-r*1.19],r*.031)
  }
 }
}
function maw(p,kit,scale=1,small=false){
 const q=group(p);q.scale.setScalar(scale)
 sculpt(q,charcoal,[[0,.03,.264,.098],[0,.073,.06,.294],[0,.012,-.17,.241],[0,-.14,-.26,.152],[0,-.19,-.302,.014]],14,12)
 for(let s of [-1,1]){
  const jaw=jointAt(q,'jaw',s*.137,-.067,-.079,0,s)
  sculpt(jaw,joint,[[0,0,.025,.108],[.114*s,-.032,-.095,.113],[.099*s,-.154,-.213,.075],[.03*s,-.218,-.269,.045],[0,-.244,-.245,.002]])
  hook(jaw,ivory,[.1*s,-.117,-.193],[.127*s,-.223,-.264],[-.038*s,-.29,-.392],.044)
  hook(jaw,shell,[.118*s,-.057,-.096],[.176*s,-.211,-.106],[.108*s,-.338,-.136],.033)
  for(let i=0;i<4;i++){
   const X=(.06+.017*i)*s,Y=-.077-.036*i,Z=-.19-i*.023
   hook(jaw,ivory,[X,Y,Z],[X-.04*s,Y-.01,Z-.038],[X-.12*s,Y+.042,Z-.054],.018)
  }
  pack(jaw,kit.materials.body)
  sculpt(q,chitin,[[s*.054,.086,-.31,.025],[s*.143,.124,-.212,.106],[s*.182,.17,-.04,.127],[s*.263,.243,.125,.07],[s*.324,.357,.387,.004]])
  for(let i=0;i<3;i++)eye(q,(.063+.08*i)*s,.029+i*.037,-.248+.041*i,.052-i*.007)
  if(!small)for(let j=0;j<3;j++){
   hook(q,shell,[s*.206,.14,.103-j*.078],[s*(.298+j*.039),.221,.199-j*.084],[s*(.376+j*.048),.284,.34-j*.109],.031)
  }
  for(let i=0;i<5;i++){
   let x=(.024+i*.039)*s,z=-.325+i*.016
   hook(q,ivory,[x,-.057,z],[x*.976,-.091,z-.029],[x*.853,-.146-.047*cos(i),z-.045],.022)
  }
 }
 sculpt(q,meat,[[0,.19,.202,.034],[0,.229,.101,.059],[0,.258,-.067,.034],[0,.149,-.238,.006]])
 kit.glow(q,0,.043,-.318,.632,0xff310f,.43)
}
function mark(parent,kind){
 const {offset:[x,y,z],r}=anatomy[kind],front=kind==='s'?1:-1
 sphere(parent,iris,x,y,z,r,r,r,18)
 sphere(parent,pupil,x,y,z+front*r*.54,r*.68,r*.72,r*.55,16)
 sphere(parent,blackEye,x,y,z+front*r*1.06,r*.13,r*.49,r*.1)
}
function crawler(kit){
 const root=group(),body=jointAt(root,'breath')
 // Overlapping dorsal plates taper to a hooked tail.
 sculpt(body,joint,[[0,0,-.45,.116],[0,.01,-.132,.342],[0,.069,.351,.415],[0,.187,.708,.291],[0,.238,.97,.082]],16,12)
 for(let i=0;i<6;i++){
  const z=-.14+i*.178,r=.339+.061*sin(i*.87)-.017*i
  const cap=sphere(body,i%2?lacquer:chitin,0,.122+.037*i,z,r,.27-i*.013,.232,16)
  cap.rotation.x=-.31
  for(let s of [-1,1]){
   let q=group(body,0,.112+.04*i,z)
   sculpt(q,i%2?plume:joint,[[s*r*.28,.211,-.09,.027],[s*r*.86,.133,-.104,.067],[s*r,-.02,-.101,.056],[s*r*.73,-.154,-.073,.011]],8,6)
   hook(q,chitin,[s*r*.58,.136,0],[s*r*.97,.232,.143],[s*(r+.112),.324,.345],.065)
   sphere(q,crimson,s*r*.99,.022,-.088,.018,.027,.062,7)
  }
 }
 const head=jointAt(body,'head',...anatomy.c.pivot)
 mark(head,'c')
 maw(head,kit,1.13)
 pack(head,kit.materials.body)
 for(let s of [-1,1]){
  for(let i=0;i<4;i++){
   const leg=jointAt(body,'leg',s*.242,.004,-.29+i*.291,i*2.11+(s>0?PI:0),s)
   const k=i-1.58,z=.254*k,X=s*(.454+.122*cos(k)),y=.372+.101*sin(i)
   sculpt(leg,meat,[[0,0,0,.092],[X*.536,.104,z*.47,.075],[X,y,z,.031]])
   sculpt(leg,chitin,[[0,.036,0,.117],[X*.63,y*.767,z*.609,.089],[X,y,z,.078],[X*1.088,y+.087,z+.029,.026]])
   sphere(leg,joint,X,y,z,.092,.098,.096,10)
   hook(leg,ivory,[X,y+.013,z],[X+s*.029,y+.11,z-.045],[X+s*.104,y+.236,z+.028],.035)
   const knee=jointAt(leg,'knee',X,y,z,leg.userData.phase,s)
   const bottom=-y-.681
   sculpt(knee,chitin,[[0,0,0,.083],[s*.106,-.257,z*.204,.078],[s*.166,bottom*.612,z*.353,.041],[s*.29,bottom+.114,z*.654,.025],[s*.363,bottom,z*.818,.003]])
   hook(knee,plume,[s*.07,-.231,z*.12],[s*.215,-.517,z*.154],[s*.225,-.702,z*.451],.045)
   hook(knee,shell,[s*.279,bottom+.153,z*.57],[s*.323,bottom+.053,z*.606],[s*.238,bottom-.009,z*.752],.023)
   pack(knee,kit.materials.body);pack(leg,kit.materials.body)
  }
  for(let j=0;j<3;j++){
   let f=j*.053
   sculpt(head,j%2?meat:chitin,[[s*.173,.051-f,-.196,.019],[s*(.384+2*f),.15-2*f,-.29,.01],[s*(.489+f),.188-3*f,-.643,.008],[s*(.339+2*f),.027-f,-.802,.002]],12,5)
  }
  const claw=jointAt(body,'blade',s*.28,-.082,-.34,s,s)
  sculpt(claw,lacquer,[[0,0,0,.128],[s*.27,-.13,-.215,.094],[s*.368,.041,-.502,.086],[s*.36,.291,-.626,.067],[s*.286,.371,-.82,.011]])
  hook(claw,ivory,[s*.351,.086,-.565],[s*.344,-.149,-.811],[s*.029,-.301,-.961],.072)
  for(let i=0;i<3;i++)hook(claw,shell,[s*(.298-.056*i),-.174-i*.029,-.847-.021*i],[s*(.288-.056*i),-.118-i*.029,-.909-.021*i],[s*(.254-.056*i),-.081-i*.029,-.919-.021*i],.025)
  pack(claw,kit.materials.body)
  sculpt(body,chitin,[[s*.1,.176,-.512,.027],[s*.323,.368,-.377,.142],[s*.47,.627,-.129,.078],[s*.51,.772,.145,.001]],12,8)
 }
 pack(body,kit.materials.body)
 return root
}

function swim(kit){
 const root=group(),body=jointAt(root,'float')
 sculpt(body,plume,[[0,-.477,0,.073],[0,-.233,.092,.384],[0,.123,.042,.476],[0,.456,.159,.312],[0,.715,.311,.012]],17,15)
 for(let i=0;i<8;i++){
  const a=i*TAU/8
  let frond=jointAt(body,'frond',sin(a)*.261,-.266,cos(a)*.236,a,0)
  let l=1.12+.352*cos(a*2.62)
  const s=cos(a),c=sin(a)
  for(let k of [-1,1]){
   sculpt(frond,k<0?joint:meat,[[0,.007,0,.02],[c*.24+k*.07,-l*.25,s*.34,.013],
    [c*.37,-l*.62,k*.21+s*.514,.012],[c*.21+k*.33,-l*.87,s*.396,.007],
    [c*.56+k*.17,-l*1.16,s*.67,.001]],15,5)
  }
  const path=[[0,.166,0,.113],[sin(a)*.192,-.162,cos(a)*.181,.087],
    [sin(a)*.263,-l*.5,cos(a)*.331,.054],[sin(a)*.094,-l*.85,cos(a)*.508,.027],[sin(a)*.37,-l,cos(a)*.477,.004]]
  sculpt(frond,i%2?plume:tongue,path,15,8)
  for(let j=0;j<4;j++){
   const p=path[j],q=path[j+1]
   sphere(frond,j%2?gold:acid,(p[0]+q[0])*.5,(p[1]+q[1])*.5,(p[2]+q[2])*.5,p[3]*.71,p[3]*.61,p[3]*1.03,8)
  }
  pack(frond,kit.materials.body)
 }
 for(let s of [-1,1]){
  const fluke=jointAt(body,'fluke',s*.251,.068,.12,0,s)
  for(let i=0;i<6;i++){
   const start=.282-.101*i,tip=.974-.251*i,span=.74+.253*sin(i*.69)
   let bone=sculpt(fluke,i%2?gold:meat,[[0,start,-.013,.079],[s*.276,start*.94,.045,.153],
    [s*span*.699,tip*.721,.28,.114],[s*span,tip,.442,.001]],12,8)
   bone.scale.z=.835
   hook(fluke,chitin,[0,start+.04,-.058],[s*span*.559,tip*.66,.038],[s*span*1.124,tip+.036,.335],.049)
   hook(fluke,crimson,[s*.23,start,-.041],[s*span*.608,tip*.637,.027],[s*span*.842,tip*.81,.204],.023)
  }
  pack(fluke,kit.materials.body)
  sculpt(body,chitin,[[s*.044,-.25,-.439,.012],[s*.233,.076,-.31,.155],[s*.261,.454,-.129,.144],[s*.182,.822,.129,.013]])
  for(let i=0;i<5;i++)sphere(body,iris,s*(.269+.042*sin(i*.63)),.034+.079*i,-.379+.025*i,.037,.029,.034,8)
 }
 sphere(body,blackEye,0,.008,-.33,.266,.347,.153)
 mark(body,'w')
 for(let i=0;i<18;i++){
  const a=i*TAU/18
  hook(body,ivory,[.223*cos(a),.273*sin(a),-.407],[.228*cos(a),.265*sin(a),-.523],[.167*cos(a),.195*sin(a),-.577],.024)
 }
 kit.glow(body,0,.01,-.59,1.16,0xff711f,.61)
 pack(body,kit.materials.body)
 return root
}

function bruiser(kit){
 const root=group(),body=jointAt(root,'heavy')
 sculpt(body,meat,[[0,-.68,.194,.168],[0,-.301,.14,.371],[0,.06,.18,.475],[0,.42,.051,.501],[0,.664,.174,.159]],17,16)
 mark(body,'h')
 const head=jointAt(body,'head',0,.399,-.398)
 maw(head,kit,1.37)
 for(let i=0;i<4;i++){
  const z=.092+i*.19
  const scale=.495-.061*i
  sphere(body,i===0?ivory:shell,0,.62-.116*i,z,scale,.209,.267,14)
  hook(body,ivory,[0,.673-.11*i,z],[0,.868-.109*i,z+.084],[0,1.092-.093*i,z+.236],.075)
 }
 for(let s of [-1,1]){
  hook(head,ivory,[s*.208,.18,-.103],[s*.401,.578,.017],[s*.419,.781,-.492],.128)
  hook(head,shell,[s*.267,.214,.019],[s*.451,.407,.021],[s*.712,.473,.108],.091)
  for(let j=0;j<6;j++){
   const y=.33-.118*j
   sculpt(body,j%2?chitin:lacquer,[[s*.041,y-.088,-.325,.058],[s*.294,y,-.285,.097],[s*.443,y+.089,-.048,.073],[s*.364,y+.071,.407,.019]])
   sphere(body,crimson,s*.141,y-.115,-.342,.091,.024,.021,9)
  }
  let arm=jointAt(body,'arm',s*.487,.336,-.032,s>0?PI:0,s)
  sculpt(arm,joint,[[0,.02,.052,.22],[s*.35,-.112,.082,.257],[s*.419,-.539,-.032,.183],[s*.353,-.864,-.221,.161],[s*.299,-1.106,-.522,.137]],14,10)
  const pauldron=sphere(arm,shell,s*.206,.034,0,.392,.313,.439,16)
  pauldron.rotation.z=-s*.24
  for(let k=-3;k<=3;k++){
   const t=k/3,h=.306-.189*t*t
   sculpt(arm,k%2?joint:plume,[[s*(.16+t*.245),h,-.083,.027],[s*(.204+t*.211),h-.031,-.227,.036],
    [s*(.244+t*.224),.071,-.447+.119*t*t,.031],[s*(.27+t*.21),-.176,-.392+.118*t*t,.019],
    [s*(.275+t*.221),-.231,-.257,.004]],11,6)
   hook(arm,shell,[s*.329,-.16,-.33+t*.14],[s*(.417+t*.172),-.136,-.481+t*.19],
    [s*(.494+t*.272),-.299,-.441+t*.37],.031)
  }
  for(let i=0;i<5;i++){
   let z=(i-2)*.138
   hook(arm,i%2?shell:ivory,[s*.228,.235,z],[s*.489,.338,z*1.31],[s*.747,.58,z*1.89],.094)
   hook(arm,plume,[s*.139,-.014,z],[s*.338,-.392,z-.087],[s*.637,-.433,z-.017],.072)
  }
  for(let i=0;i<3;i++){
   sphere(arm,i===1?plume:chitin,s*.398,-.628-i*.176,-.1-i*.143,.228,.235,.276,12)
  }
  for(let i=-2;i<=2;i++){
   let x=.323+i*.086
   sphere(arm,joint,s*x,-1.074,-.51,.077,.123,.139,10)
   hook(arm,ivory,[s*x,-1.05,-.499],[s*(x+i*.019),-1.177,-.713],[s*(x+i*.026),-1.392+.021*i*i,-.876+.049*i*i],.061)
  }
  pack(arm,kit.materials.body)
  const leg=jointAt(body,'foot',s*.262,-.318,.333,s>0?0:PI,s)
  sculpt(leg,joint,[[0,0,0,.207],[s*.24,-.166,.193,.174],[s*.11,-.456,.304,.103],[s*.185,-.756,.056,.116]],14,10)
  sphere(leg,chitin,s*.222,-.227,.154,.173,.191,.19)
  sphere(leg,plume,s*.186,-.748,-.017,.192,.116,.284)
  for(let j=0;j<3;j++)hook(leg,ivory,[s*(.088+.102*j),-.736,-.133],[s*(.09+.121*j),-.799,-.265],[s*(.076+.14*j),-.836,-.437],.045)
  pack(leg,kit.materials.body)
 }
 pack(head,kit.materials.body);pack(body,kit.materials.body)
 return root
}

function echo(kit){
 const root=group(),body=jointAt(root,'float')
 const random=seeded(937)
 // Concentric teeth and irises around the resonating throat.
 sphere(body,indigo,0,.02,.161,.77,.893,.66,22)
 sphere(body,blackEye,0,.015,-.445,.71,.71,.261,20)
 for(let j=0;j<3;j++)ring(body,[tongue,meat,crimson][j],0,0,-.56-j*.071,.689-j*.118,.072-j*.015,false,48)
 for(let i=0;i<30;i++){
  const a=i*TAU/30,r=.57+random()*.023,u=cos(a),v=sin(a)
  const length=.149+random()*.158,z=-.818-random()*.12
  hook(body,i%3?ivory:shell,[u*r,v*r,-.592],[u*(r-.035),v*(r-.046),z],[u*(r-length)+v*.021,v*(r-length)-u*.012,z+.073],.034+random()*.024)
  const next=a+PI/30
  const m=cos(next),n=sin(next)
  hook(body,shell,[m*.669,n*.669,-.561],[m*.582,n*.582,-.737],[m*.465,n*.465,-.829],.025)
  hook(body,plume,[m*.737,n*.737,-.394],[m*.88,n*.88,-.519],[m*1.022,n*1.022,-.225],.051)
  hook(body,joint,[u*.67,v*.67,-.412],[u*.95,v*.94,-.116],[u*1.17,v*1.18,.34],.129)
  sphere(body,i%2?iris:crimson,u*.747,v*.747,-.422,.045,.049,.057,8)
 }
 let throat=jointAt(body,'heart',...anatomy.b.pivot)
 mark(throat,'b')
 for(let i=0;i<27;i++){
  const a=i*TAU/27,r=.261+random()*.041,u=cos(a),v=sin(a)
  hook(throat,i%2?meat:gold,[u*r,v*r,-.05],[u*.187,v*.21,-.231],[u*.072,v*.086,-.305],.016)
 }
 for(let i=0;i<16;i++){
  const a=i*TAU/16,side=jointAt(body,'frond',.741*cos(a),.794*sin(a),.195,a,1)
  let r=1.16+.624*random()
  sculpt(side,i%2?joint:tongue,[[0,0,0,.052],[.218*cos(a),.284*sin(a),.21,.046],
   [cos(a)*.63,sin(a)*.533,.79,.031],[cos(a)*.76+.283*sin(a),sin(a)*.71-.278,.446,.022],
   [cos(a)*r,sin(a)*r-.251,.826,.002]],15,6)
  pack(side,kit.materials.body)
 }
 for(let i=0;i<12;i++){
  const a=i*TAU/12
  sphere(throat,meat,.293*cos(a),.293*sin(a),-.116,.113,.115,.064,10)
 }
 kit.glow(throat,0,0,-.395,2.28,0xff2f1d,.51)
 pack(throat,kit.materials.body)
 for(let s of [-1,1]){
  for(let i=0;i<6;i++){
   const q=jointAt(body,'crown',s*.339,.566-.219*i,.225,i*.916,s)
   const x=s*(1.01+.291*sin(i*.679)),y=1.194-i*.471
   sculpt(q,i%2?indigo:chitin,[[0,0,0,.196],[x*.468,y*.616,.021,.194],[x*.839,y*.928,.259,.133],[x,y,.462,.084],[x*1.19,y*.83,.812,.002]],12,9)
   sculpt(q,tongue,[[0,0,-.159,.076],[x*.468,y*.601,-.168,.082],[x*.932,y,.31,.005]])
   hook(q,ivory,[x*.54,y*.61,.053],[x*.899,y*.728,-.253],[x*1.17,y*.77,-.438],.114)
   for(let j=0;j<4;j++){
    const t=.42+.118*j
    sphere(q,iris,x*t,y*(t+.088),-.11+j*.07,.061,.06,.083,8)
   }
   pack(q,kit.materials.body)
  }
  for(let i=0;i<4;i++){
   const frond=jointAt(body,'frond',s*(.289+i*.144),-.484,.39+i*.11,i+s*.821,s)
   sculpt(frond,plume,[[0,0,0,.179],[s*.114,-.344,-.194,.104],[s*.17,-.862,-.042,.072],[s*.372,-1.043,.341,.041],[s*.582,-1.13,.667,.002]],15,8)
   pack(frond,kit.materials.body)
  }
  const scythe=jointAt(body,'blade',s*.62,-.463,.276,0,s)
  sculpt(scythe,chitin,[[0,0,0,.169],[s*.85,.06,.179,.196],[s*1.145,-.238,-.41,.17],[s*.944,-.557,-.926,.109],[s*.531,-.682,-1.35,.01]],15,9)
  hook(scythe,ivory,[s*1.04,-.479,-.782],[s*.686,-.876,-1.196],[s*.121,-1.104,-1.398],.129)
  pack(scythe,kit.materials.body)
 }
 pack(body,kit.materials.body)
 return root
}

function nest(kit){
 const root=group(),body=jointAt(root,'heart')
 sphere(body,tongue,0,.006,0,.71,.951,.726,18)
 sphere(body,iris,0,.133,0,.656,.872,.675,18)
 for(let i=0;i<12;i++){
  const q=group(body,0,0,0,i*TAU/12)
  sculpt(q,i%2?chitin:meat,[[0,-.946,-.522,.19],[.133,-.426,-.606,.116],[.01,.047,-.672,.079],[.178,.625,-.452,.053],[.066,1.135,-.059,.021]],14,8)
  hook(q,joint,[0,-.492,-.561],[0,-.896,-.757],[0,-.966,-1.163],.14)
  if(i%2===0)sphere(q,crimson,0,.063,-.641,.12,.187,.095,9)
 }
 kit.glow(body,0,.113,0,3.59,0xff310f,.49)
 pack(body,kit.materials.body)
 return root
}
// Five different silhouettes share the organ and limb rig used by the hit tests.
function mutant(kit,kind){
 const root=group(),spec=anatomy[kind],body=jointAt(root,spec.body)
 const material=kit.materials.body
 if(kind==='o'){
  sphere(body,plume,0,0,.07,.451,.54,.412)
  ring(body,meat,0,.12,-.322,.317,.088)
  sphere(body,blackEye,0,.12,-.32,.297,.291,.048)
  const globe=jointAt(body,'globe',...spec.pivot)
  mark(globe,kind);pack(globe,material)
  for(let j=0;j<10;j++){
   const a=TAU*j/10,x=cos(a),y=sin(a)
   hook(body,ivory,[x*.32,.12+y*.32,-.32],[x*.47,.12+y*.51,-.52],[x*.36,.12+y*.398,-.68],.056)
  }
 }else mark(body,kind)
 if(kind==='s'){
  sphere(body,joint,0,.04,.06,.67,.95,.64)
  for(let j=0;j<6;j++){
   const y=-.53+j*.281
   sphere(body,j%2?chitin:shell,0,y,-.456,.94-.03*j,.246,.286,18)
   hook(body,ivory,[0,y,-.61],[0,y+.03,-.83],[0,y+.12,-.92],.105)
  }
  ring(body,gold,0,.21,.674,.47,.069)
 }else if(kind==='l'){
  sculpt(body,indigo,[[0,-.96,.18,.09],[0,-.56,.22,.32],[0,.06,.054,.145],[0,.38,0,.36],[0,.81,.15,.051]],16,13)
  ring(body,gold,0,.41,-.357,.252,.035)
 }else if(kind==='m'){
  sphere(body,meat,0,-.14,0,.61,.58,.605)
  for(let i=0;i<12;i++){
   const a=TAU*i/12,x=cos(a),z=sin(a)
   hook(body,i%2?chitin:plume,[x*.32,-.31,z*.32],[x*.79,.21,z*.79],[x*.61,.75,z*.61],.171)
   hook(body,joint,[x*.48,-.18,z*.48],[x*.75,-.71,z*.75],[x*1.13,-.8,z*1.13],.112)
  }
 }else if(kind==='r'){
  sphere(body,plume,0,-.11,0,.47,.91,.4)
  for(let i=0;i<7;i++)ring(body,i%2?shell:chitin,0,.6-i*.112,-.26,.258+i*.025,.053)
  for(let i=0;i<3;i++)eye(body,0,.57-i*.133,-.44,.061,cyan)
 }
 for(const side of [-1,1]){
  if(kind!=='m'){
   const h=forms[kind].height,foot=jointAt(body,'foot',side*.25,-.28,.08,side<0?PI:0,side)
   const r=kind==='s'?.27:.117
   sculpt(foot,kind==='s'?chitin:joint,[[0,0,0,r],[side*.145,-.32,.23,r*1.3],[side*.16,-h+.47,.06,r*.64],[side*.21,-h+.31,-.165,r*.72]])
   pack(foot,material)
  }
  if(kind==='m')continue
  const limb=jointAt(body,'lash',side*.31,.129,0,side,side)
  if(kind==='l'){
   for(let i=0;i<7;i++)hook(limb,i%2?indigo:shell,[0,.1,0],[side*.41,.48-.11*i,.11],[side*(.7+.064*i),.97-.226*i,.54],.092)
  }else if(kind==='r'){
   for(let j=0;j<9;j++)ring(limb,j%2?gold:joint,side*(.2+j*.069),.23-j*.093,-j*.114,.117,.035).rotation.y=j%2*.91
   hook(limb,ivory,[side*.76,-.52,-.91],[side*.93,-.89,-1.11],[side*.69,-.61,-1.32],.109)
  }else{
   const r=kind==='s'?.244:.105
   sculpt(limb,chitin,[[0,0,0,r],[side*.471,.23,.04,r],[side*.57,-.42,-.24,r*.77]])
   hook(limb,shell,[side*.57,-.42,-.24],[side*.59,-.73,-.38],[side*.46,-.8,-.81],r*.94)
  }
  pack(limb,material)
 }
 pack(body,material)
 return root
}
const builders={c:crawler,w:swim,h:bruiser,b:echo,n:nest}

export class Creatures{
 constructor(kit){
  this.kit=kit;this.pool=new Map();this.templates={}
  for(let kind of new Set([...kit.sim.stage.breaches.map(v=>v.pack).join(''),...(kit.sim.stage.nests?['n']:[])]))
   this.templates[kind]=builders[kind]?builders[kind](kit):mutant(kit,kind)
 }
 update(s,t,dt){
  const visible=new Set()
  for(let e of [...s.enemies,...s.nests]){
   if(!e.hp&&!e.death)continue
   visible.add(e.id)
   let obj=this.pool.get(e.id)
   if(!obj){
    const root=this.templates[e.kind].clone(),rig=[]
    root.traverse(child=>{if(child.name)rig.push(child);if(child.isMesh)child.layers.enable(2)})
    this.kit.world.add(root)
    const R=forms[e.kind].hit
    const shadow=this.kit.shadow(e.x,e.z,R*3.49,R*3.62,e.kind==='w'?.47:.94)
    shadow.userData.persistent=true
    obj={root,shadow,rig};this.pool.set(e.id,obj)
   }
   const {root,shadow,rig}=obj
   const f=place(root,e)
   if(e.death){
    const fall=1-e.death.left/e.death.duration
    root.rotation.z+=fall*1.32
    root.position.y*=1-fall*fall
    root.scale.multiplyScalar(1-fall**3)
   }
   shadow.visible=root.visible=!e.dive||root.position.y>-1.97
   shadow.position.set(e.x,.042,-e.z)
   shadow.scale.setScalar(.68+f*.32)
   for(let joint of rig)animate(joint,e,s.time+e.id*.41,s.done.enrage)
  }
  for(let [id,obj] of this.pool)if(!visible.has(id)){
   obj.root.removeFromParent();obj.shadow.removeFromParent();obj.shadow.geometry.dispose();this.pool.delete(id)
  }
 }
 dispose(){
  for(let obj of this.pool.values()){obj.root.removeFromParent();obj.shadow.geometry.dispose()}
  for(let root of Object.values(this.templates))releaseGeometry(root)
  this.pool.clear()
 }
}
