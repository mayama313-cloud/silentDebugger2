import { PI,cos,sin,min,max,currentRoom } from './space.js'
import { group,plate,box,bar,ring,tube,sphere,pack,mats as M,finish,light } from './mesh.js'
import { guns } from './arsenal.js'
import { screen } from './architecture.js'
import { freightBox } from './fixtures.js'

function doorLeaf(root,kit,w,h,s){
 const leaf=group(root)
 box(leaf,M.titanium,0,h/2,0,w-.012,h-.015,.33,.069)
 for(let k=0;k<2;k++){
  const q=group(leaf,0,0,0,k*PI),side=s*(k?-1:1)
  box(q,M.shell,0,h/2,-.173,w-.104,h-.12,.097,.036)
  box(q,M.alloy,0,1.85,-.237,w-.31,2.31,.046,.021)
  box(q,M.ceramic,0,1.834,-.261,w-.43,2.129,.044,.021)
  box(q,M.gasket,0,2.31,-.286,w*.712,.519,.061,.028)
  box(q,M.glass,0,2.31,-.318,w*.636,.392,.047,.021)
  plate(q,M.print,0,.851,-.314,w*.756,.131,kit.atlas.stripe())
  box(q,M.dark,-side*(w/2-.087),1.644,-.245,.139,3.21,.156,.036)
  for(let i=0;i<4;i++)box(q,M.rail,0,.242+i*.078,-.23,w*.72,.027,.014)
  for(let sign of [-1,1]){
   box(q,M.titanium,sign*(w*.369),1.56,-.293,.091,.38,.07)
   box(q,M.dark,sign*(w*.369),1.56,-.336,.053,.296,.031)
  }
  plate(q,M.print,0,1.438,-.292,.727,.339,kit.atlas.text('ISN  ／  '+kit.sim.stage.deck,'#475b65','',220,68))
 }
 pack(leaf,kit.materials.body).layers.enable(2)
 return leaf
}

export function bulkhead(kit,d){
 const {world,atlas:a,materials:m,sim}=kit
 const r=group(world,d.x,0,d.z,d.axis==='x'?-PI/2:0)
 const h=d.lock==='crane'?4.08:3.26,w=d.width
 const top=max(...sim.stage.rooms.filter(b=>d.x>=b.x0&&d.x<=b.x1&&d.z>=b.z0&&d.z<=b.z1).map(b=>b.h))
 const fixed=group(r)
 box(fixed,M.titanium,0,h+(top-h)/2,0,w+.18,top-h,.445)
 for(let s of [-1,1]){
  box(fixed,M.dark,s*(w/2+.009),h/2,0,.268,h+.2,.632,.035)
  box(fixed,M.alloy,s*(w/2+.187),h/2,0,.213,h+.2,.813,.044)
  box(fixed,M.shell,s*(w/2-.061),h/2,0,.17,h+.06,.77,.046)
  for(let i=0;i<4;i++)box(fixed,M.titanium,s*(w/2+.02),.28+i*.903,0,.36,.149,.865,.036)
  for(let sign of [-1,1]){
   box(fixed,M.lead,s*(w/2-.074),h/2,-sign*.407,.119,h*.68,.071)
   box(fixed,d.lock?M.amber:M.teal,s*(w/2-.074),h/2,-sign*.455,.04,h*.62,.028)
   bar(fixed,M.chrome,[s*(w/2-.424),h,-sign*.31],[s*(w/2-.04),h-.391,-sign*.31],.135,.27)
  }
  const front=group(fixed,0,0,0,s>0?PI:0)
  box(front,M.ceramic,0,h+.359,-.246,w+.16,.746,.261,.041)
  box(front,M.dark,0,h+.339,-.398,w*.861,.529,.096,.026)
  plate(front,M.screen,0,h+.337,-.45,w*.821,.46,a.banner(d.label,sim.stage.color))
  box(front,M.led,0,h-.026,-.247,w*.761,.047,.246)
 }
 plate(fixed,M.print,0,.036,0,w-.07,.491,a.stripe(),-PI/2)
 pack(fixed,m.body).layers.enable(1)
 if(!d.lock)return
 if(d.lock==='crane'){
  const cargo=group(r)
  freightBox(cargo,kit,4.908,1.856,3.989);pack(cargo,m.body).layers.enable(2)
  kit.animate.push(s=>{cargo.position.y=4.334*(s.doors.crane||0)})
 }else{
  for(let side of [-1,1]){
   const leaf=doorLeaf(r,kit,w/2,h,side)
   const led=group(leaf)
   box(led,M.red,-side*(w/4-.086),1.6,-.337,.043,1.772,.016)
   pack(led,m.body)
   kit.animate.push(s=>{
    const amount=s.doors[d.lock]||0
    const smooth=amount*amount*(3-2*amount)
    leaf.position.x=side*(w/4+smooth*(w/2+.14))
    leaf.position.z=.09*Math.min(1,amount*9)
    led.visible=!s.done[d.lock]
    leaf.visible=amount<.99
   })
  }
 }
}

function pedestal(q,kit,g){
 const {atlas:a,sim,materials:m}=kit,kind=g.kind
 box(q,M.dark,0,.093,0,1.34,.187,1.138,.06)
 box(q,M.alloy,0,.197,0,1.16,.121,.938,.034)
 box(q,M.ceramic,0,.675,0,1.097,.927,.825,.095)
 box(q,M.titanium,0,.672,-.396,.857,.689,.126,.048)
 plate(q,M.print,0,.536,-.463,.669,.251,a.grill())
 box(q,M.gasket,0,.847,-.469,.68,.166,.056,.019)
 for(let i=0;i<7;i++)box(q,i%3===0?M.amber:M.led,-.224+.075*i,.852,-.499,.044,.031,.012)
 for(let s of [-1,1])tube(q,M.chrome,[s*.57,.098,0],[s*.57,1.081,0],.056,.056,12)
 box(q,M.lead,0,1.083,0,1.486,.144,1.049,.057)
 if(kind==='key'){
  box(q,M.black,0,1.163,0,1.179,.058,.801,.026)
  box(q,M.teal,0,1.201,0,.879,.036,.58,.014)
 }else{
  const q2=group(q,0,1.512,.145)
  q2.rotation.x=-.285
  screen(q2,a,0,0,0,1.224,.733,a.control(g.id,sim.stage.deck,false))
  if(g.id!=='exit'){
   const online=group(q2)
   plate(online,M.screen,0,0,-.071,1.224,.733,a.control(g.id,sim.stage.deck,true))
   pack(online,m.body)
   kit.animate.push(s=>{online.visible=!!s.done[g.id]})
  }
  plate(q,M.print,0,1.156,-.323,1.271,.293,a.grill(1),-PI/2)
  box(q,M.amber,.445,1.174,-.363,.21,.039,.124,.015)
  if(kind==='power')for(let x of [-.43,-.11,.212]){
   box(q,M.lead,x,1.205,-.317,.146,.068,.278)
   box(q,M.orange,x,1.264,-.365,.157,.113,.119,.027).rotation.x=.25
  }
 }
}

function rack(parent,kit,g){
 const id=kit.sim.stage.unlock.gun,gun=guns[id]
 const q=group(parent,0,.64,-.52)
 box(q,M.titanium,0,0,0,1.579,.81,.26,.06)
 box(q,M.gasket,0,0,-.136,1.452,.719,.057,.026)
 for(let j=0;j<11;j++)box(q,M.rail,(j-5)*.125,0,-.17,.068,.61,.02)
 for(let s of [-1,1]){
  box(q,M.alloy,s*.43,-.11,-.232,.124,.198,.19,.026)
  box(q,M.orange,s*.43,-.121,-.343,.086,.135,.061,.016)
  box(q,M.lead,s*.77,.023,-.116,.068,.696,.211,.015)
  box(q,M.amber,s*.77,.164,-.227,.021,.275,.019)
 }
 box(q,M.black,0,.298,-.186,1.215,.118,.042,.009)
 plate(q,M.screen,0,.298,-.211,1.161,.096,kit.atlas.text('EQUIPMENT     /     '+gun.model+'     '+gun.name,'#121b23',gun.color,376,42))
 const model=group(q,id===2?-.54:-.467,.031,-.353,-PI/2)
 model.scale.setScalar(id===3?.697:.665);model.userData.keep=true
 kit.issuedRack={model,id}
 kit.animate.push(s=>{model.visible=!s.done[g.id]})
}

export function terminals(kit){
 const {sim,world,atlas:a,materials:m}=kit
 sim.stage.goals.forEach((g,i)=>{
  if(['boss','nests','gate','defend'].includes(g.kind))return
  const q=group(world,g.x,0,g.z,g.turn)
  pedestal(q,kit,g)
  if(sim.stage.unlock?.after===g.id)rack(q,kit,g)
  pack(q,m.body).layers.enable(1)
  kit.shadow(g.x,g.z,2.66,2.23,.81)
  const highlight=group(q)
  for(let t of [-1,1])box(highlight,M.amber,0,1.082,t*.531,1.31,.036,.023)
  pack(highlight,m.body)
  kit.glow(highlight,0,1.133,-.561,1.46,0xffb429,.36)
  kit.animate.push(s=>{highlight.visible=s.progress===i})
  if(g.kind==='key'){
   const card=group(q,0,1.66,0)
   box(card,M.yellow,0,0,0,.639,.409,.036,.017)
   for(let k of [0,1]){
    const f=group(card,0,0,0,k*PI)
    box(f,M.dark,0,.099,-.019,.638,.068,.012)
    plate(f,M.print,.07,-.024,-.028,.412,.099,a.text('ACCESS  07','#121917','',208,54))
    box(f,M.shell,-.218,-.046,-.024,.108,.142,.024)
    for(let j=0;j<8;j++)box(f,M.gasket,.023+j*.03,-.135,-.024,.016,.066,.022)
   }
   pack(card,m.body)
   kit.glow(card,0,0,-.012,1.13,0xffac29,.45)
   kit.animate.push((s,t)=>{
    card.visible=!s.done.key
    card.rotation.y=t*1.17
    card.position.y=1.663+.073*sin(t*2.63)
   })
  }
 })
 for(let g of sim.stage.logs){
  const q=group(world,g.x,0,g.z,g.turn)
  box(q,M.dark,0,.051,0,.886,.104,.725,.035)
  tube(q,M.chrome,[0,0,0],[0,1.103,0],.096,.083)
  const pad=group(q,0,1.317,0)
  pad.rotation.x=-.42
  box(pad,M.gasket,0,0,0,.83,.74,.111,.042)
  plate(pad,M.screen,0,0,-.061,.742,.591,a.screen(3))
  plate(pad,M.screen,0,.189,-.067,.633,.136,a.text('CREW  LOG','#132928','#84eaff',220,48))
  pack(q,m.body).layers.enable(1)
  kit.shadow(g.x,g.z,1.64,1.36,.72)
  kit.glow(q,0,1.513,-.217,.9,0x6ceaff,.37)
 }
 sim.stage.caches.forEach((c,i)=>{
  const q=group(world,c.x,0,c.z)
  box(q,M.gasket,0,.237,0,.849,.472,.606,.071)
  box(q,M.white,0,.291,0,.878,.315,.624,.056)
  for(let x of [-.304,.302])box(q,M.titanium,x,.291,0,.068,.397,.652)
  for(let n=0;n<2;n++){
   box(q,M.green,0,.495,0,n?.095:.358,.031,n?.358:.095)
   box(q,M.green,0,.277,-.326,n?.078:.262,n?.271:.077,.02)
  }
  pack(q,m.body)
  kit.glow(q,0,.561,0,1.596,0x58ffba,.32)
  kit.animate.push(s=>{q.visible=!s.collected.includes(i)})
 })
}

export function breaches(kit){
 const {sim,world,atlas:a,materials:m}=kit
 sim.stage.breaches.forEach((e,id)=>{
  if(e.side==='rear'||e.side==='far')return
  const floor=e.side==='floor',roof=e.side==='ceiling'
  const height=currentRoom(sim.stage,e).h,scale=e.pack.includes('b')?2.09:1
  const q=group(world,e.x,floor?.034:roof?height-(height>5?.94:.489):1.846,e.z,
    e.side==='left'?PI/2:e.side==='right'?-PI/2:0)
  q.rotation.x=(floor?-1:roof?1:0)*PI/2
  if(!roof&&!floor)q.translateZ(.421)
  q.scale.setScalar(scale)
  const fixed=group(q)
  box(fixed,M.black,0,0,.031,1.681,1.377,.095)
  plate(fixed,M.gasket,0,0,-.019,1.46,1.129,a.grill(1))
  for(let t of [-1,1]){
   box(fixed,M.titanium,.819*t,0,-.049,.119,1.398,.133)
   box(fixed,M.rail,0,.648*t,-.051,1.606,.114,.138)
   for(let j=0;j<5;j++)box(fixed,M.alloy,t*.818,-.486+j*.243,-.121,.053,.067,.021)
   box(fixed,M.amber,t*.653,.642,-.121,.152,.028,.013)
  }
  pack(fixed,m.body)
  const panel=group(q,0,0,-.052)
  for(let k=-5;k<=5;k++){
   box(panel,M.rail,0,k*.10,0,1.448,.083,.083).rotation.x=.322
   box(panel,M.alloy,0,k*.10+.027,-.031,1.45,.013,.043)
  }
  for(let t of [-1,1])box(panel,M.titanium,t*.438,0,-.061,.059,1.161,.034)
  plate(panel,M.print,0,.433,-.093,.52,.084,a.text('INTAKE    /    07','#1b252a','#e1b961',180,32))
  pack(panel,m.body)
  kit.animate.push((s,t)=>{
   const vent=s.events[id]
   panel.visible=!vent.open
   if(vent.warned&&!vent.open)panel.position.z=.071+.032*sin(76*t)
  })
 })
}
