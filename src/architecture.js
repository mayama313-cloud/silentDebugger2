import { PI,sin,cos,min,max,abs,clamp,currentRoom } from './space.js'
import { group,box,plate,bar,ring,sphere,tube,drum,pack,finish,metal,light,mats as M } from './mesh.js'
import { addViewport, ceilingCrane, furniture, setDressing } from './fixtures.js'
import { terminals, breaches, bulkhead } from './devices.js'

const industrial=['cargo','freight','core','fault','aux','cold']
const narrow=['hall','freight','living','bridgehall','fault']
export function screen(p,atlas,x,y,z,w,h,id=0){
 box(p,M.dark,x,y,z,w+.11,h+.119,.111,.034)
 box(p,M.black,x,y,z-.057,w+.036,h+.042,.02,.007)
 plate(p,M.screen,x,y,z-.069,w,h,Array.isArray(id)?id:atlas.screen(id))
 box(p,M.green,x+w*.409,y-h/2-.035,z-.064,.053,.009,.009)
}
function floors(p,f,kit,r){
 const {atlas:a}=kit
 const w=r.x1-r.x0,d=r.z1-r.z0,nx=Math.round(w/3),nz=Math.round(d/3)
 const W=w/nx,D=d/nz,mx=(r.x0+r.x1)/2,mz=(r.z0+r.z1)/2
 const hard=industrial.includes(r.kind),hall=narrow.includes(r.kind)
 const dark=hard?M.rail:M.alloy
 plate(f,M.lead,mx,-.014,mz,w+.04,d+.04,null,-PI/2)
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const x=r.x0+(i+.5)*W,z=r.z0+(j+.5)*D
  const k=hard&&((i+j)%3!==1)?2:(i*j+i+j)%2
  plate(f,M.floor,x,0,z,W-.018,D-.018,a.floor(k),-PI/2)
  if(hard&&r.kind!=='cargo'&&i%3===0){
   plate(f,dark,x,.006,z,W*.72,D-.23,a.grill(),-PI/2)
  }
  if(hall){
   const s=x>mx?1:-1
   plate(f,M.titanium,mx+s*2.07,.01,z,.617,D-.052,null,-PI/2)
   for(let t of [-1,1]){
    plate(f,M.print,mx+s*2.07,.018,z+t*D/4,.534,D/2-.048,a.grill(),-PI/2)
    plate(f,M.chrome,mx+s*(2.07+t*.281),.017,z,.027,D-.052,null,-PI/2)
   }
   plate(f,M.lead,mx+s*1.681,.009,z,.082,D-.02,null,-PI/2)
   plate(f,M.yellow,mx+s*1.547,.009,z,.054,D-.02,null,-PI/2)
   plate(f,M.lead,mx+s*2.49,.012,z,.14,D-.03,null,-PI/2)
   plate(f,M.ice,mx+s*2.49,.018,z,.045,D*.72,null,-PI/2)
   if(j%3===1)for(let h=0;h<5;h++){
    plate(f,M.lead,mx+s*1.29,.01,z+.121*h,.22,.069,null,-PI/2)
   }
  }
 }
 if(hall){
  for(let j=0;j<nz;j+=2){
   let z=r.z0+j*D+2
   for(let s of [-1,1])for(let i=0;i<2;i++){
    let c=plate(f,M.white,mx+s*.208,.013,z-i*.281,.544,.104,null,-PI/2)
    c.rotation.order='YXZ';c.rotation.y=s*.57
   }
  }
 }
}
function chandelier(p,x,y,z,w,l,c){
 box(p,M.lead,x,y+.085,z,w+.24,.17,l+.24,.04)
 box(p,M.alloy,x,y+.015,z,w+.12,.073,l+.126,.031)
 box(p,M.dark,x,y-.016,z,w+.039,.042,l+.045)
 box(p,c,x,y-.042,z,w,.027,l,.013)
 for(let s of [-1,1]){
  box(p,M.white,x+s*(w/2+.071),y-.016,z,.052,.056,l+.071)
  box(p,M.chrome,x,y-.043,z+s*l*.47,w,.016,.017)
 }
}
function roof(p,r,kit){
 const {atlas:a}=kit
 const w=r.x1-r.x0,d=r.z1-r.z0,nx=Math.round(w/3),nz=Math.round(d/3),H=r.h
 const W=w/nx,D=d/nz,mx=(r.x0+r.x1)/2,mz=(r.z0+r.z1)/2
 const hard=industrial.includes(r.kind),hall=narrow.includes(r.kind)
 box(p,M.gasket,mx,H+.08,mz,w,.16,d)
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const x=r.x0+(i+.5)*W,z=r.z0+(j+.5)*D
  box(p,hard?M.dark:M.titanium,x,H-.052,z,W-.028,.103,D-.023)
  const lamp=r.kind==='fault'||(i+3*j)%7===4?M.red:M.ice
  if(hall){
   const s=i?1:-1
   chandelier(p,mx+s*1.33,H-.29,z,.626,D-.555,lamp)
   box(p,M.alloy,mx+s*1.96,H-.134,z,.019,.131,D-.044)
   box(p,M.titanium,mx+s*.695,H-.145,z,.248,.09,D-.139)
   for(let k=0;k<5;k++)box(p,M.lead,mx+s*.69,H-.199,z+.066*k,.18,.033,.023)
  }else{
   if((i+j)%2===0||nx<4)chandelier(p,x,H-(hard?.8:.324),z,hard?.524:.82,2.1,lamp)
   if(!hard)plate(p,M.print,x+(i%2?-.95:.95),H-.111,z,.44,D*.48,a.grill(1),PI/2)
   if(hard){
    box(p,M.lead,x+W*.48,H-.275,z,.26,.548,D)
    box(p,M.alloy,x+W*.48,H-.558,z,.43,.089,D)
    for(let n=0;n<2;n++){
     const t=x-W*.31+n*.24
     tube(p,n?M.rail:M.alloy,[t,H-.35,z-D/2],[t,H-.35,z+D/2],.086,.086,8)
    }
   }
   box(p,M.titanium,x,H-.17,z-D/2,W,.203,.087)
  }
 }
 if(hall){
  box(p,M.lead,mx,H-.133,mz,1.036,.16,d-.042)
  for(let i=-2;i<=2;i++){
   let x=mx+i*.159
   tube(p,abs(i)===1?M.chrome:M.dark,[x,H-.255,r.z0],[x,H-.255,r.z1],.067,.067,9)
  }
  for(let j=0;j<nz;j++){
   let z=r.z0+(j+.5)*D
   for(let s of [-1,1]){
    box(p,M.titanium,mx+s*.439,H-.216,z,.065,.28,D)
    box(p,M.ice,mx+s*.438,H-.367,z,.026,.013,D-.52)
    box(p,M.alloy,mx,H-.342,z+s*.81,.93,.06,.095)
   }
   box(p,M.dark,mx,H-.357,z,.72,.09,.428,.035)
   box(p,M.led,mx,H-.412,z,.49,.04,.171,.016)
   for(let s of [-1,1])box(p,M.rail,mx+s*.311,H-.403,z,.04,.034,.274)
  }
  for(let j=1;j<nz;j++){
   const z=r.z0+j*D
   if(kit.sim.stage.doors.some(b=>b.axis==='x'&&abs(b.z-z)<b.width/2+.5))continue
   hoop(p,mx,z,H,j%3===0)
  }
 }
 if(r.kind==='cargo')ceilingCrane(p,r,kit)
}
function hoop(p,x,z,H,mark){
 const root=group(p,x,0,z)
 for(let s of [-1,1]){
  const pts=[[2.07,-.07],[2.602,.69],[2.602,H-1.126],[1.9,H-.43],[0,H-.43]]
  for(let i=0;i<4;i++){
   const [x0,y0]=pts[i],[x1,y1]=pts[i+1]
   let h=Math.hypot(x1-x0,y1-y0)
   const q=group(root,(x0+x1)*s/2,(y0+y1)/2)
   q.rotation.z=-Math.atan2((x1-x0)*s,y1-y0)
   box(q,M.titanium,s*.087,0,0,.365,h+.067,.358)
   box(q,M.gasket,s*.064,0,0,.379,h+.064,.24)
   box(q,M.shell,s*.043,0,0,.38,h+.048,.195,.026)
   if(i===3)continue
   for(let mirror of [-1,1]){
    box(q,M.alloy,s*.073,0,.179*mirror,.291,h-.036,.027)
    box(q,M.ceramic,s*.058,0,.193*mirror,.252,h-.073,.036,.01)
    if(i===1){
     box(q,M.gasket,0,0,.208*mirror,.108,1.88,.042,.019)
     box(q,M.led,0,.11,.232*mirror,.066,1.39,.018)
     for(let k=0;k<3;k++)box(q,M.rail,0,-.704-k*.065,.232*mirror,.077,.035,.021)
    }
   }
   if(i===1){
    box(q,mark?M.orange:M.lead,-s*.014,-.74,0,.322,.263,.419,.024)
    box(q,M.rail,-s*.149,.066,0,.024,1.18,.138)
    for(let k of [-1,1])box(q,M.titanium,-s*.149,k*.92,0,.05,.087,.19)
   }
   if(i===2)box(q,M.led,-s*.154,0,0,.025,h*.64,.088)
  }
 }
}
function viewport(side){
 const r=side.room
 return (r.kind==='lounge'&&side.yaw===PI/2)||
  (['bridge','escape','office','med'].includes(r.kind)&&side.yaw===0)||
  (r.kind==='living'&&side.yaw===-PI/2)
}
function wallSegment(p,s,kit){
 const {atlas:a,sim}=kit
 const q=group(p,s.x,0,s.z,s.yaw),H=s.room.h,kind=s.room.kind,len=s.len
 const openings=viewport(s)&&len>4
 const hard=industrial.includes(kind),hall=narrow.includes(kind)
 const color=hard?M.titanium:kind==='bunks'?M.soft:M.rail
 const belt=hard?M.orange:kind==='lab'||kind==='med'?M.ocean:kind==='living'||kind==='lounge'?M.orange:M.lead
 const n=Math.max(1,Math.round(len/3)),w=len/n
 box(q,M.dark,0,H/2,-.018,len,H,.036)
 if(openings){
  addViewport(q,kit,len,H,s)
  return
 }
 const light=kind==='fault'?M.amber:M.led
 for(let i=0;i<n;i++){
  let x=(i+.5)*w-len/2
  let at=group(q,x,0,0)
  box(at,color,0,1.833,-.093,w-.019,2.62,.155,.042)
  const id=i===0&&!hall&&w>2.48&&kind!=='bunks'?0:hall?(i%3===1?0:2):hard?3:(i+1)%4
  plate(at,hard?M.rail:M.alloy,0,1.83,-.175,w-.052,2.553,a.wall(id))
  box(at,belt,0,2.998,-.18,w-.022,.16,.029)
  box(at,M.white,0,2.922,-.199,w-.04,.017,.008)
  for(let y of [.444,.712]){
   box(at,y<.5?M.rail:M.chrome,0,y,-.21,w-.046,.101,.064)
   box(at,M.gasket,0,y+.047,-.247,w-.09,.018,.024)
  }
  if(w>1.54){
   for(const sign of [-1,1]){
    const x=sign*(w*.5-.082)
    box(at,M.lead,x,1.83,-.218,.138,2.32,.089,.016)
    for(const y of [1.04,2.58])box(at,M.chrome,x,y,-.271,.062,.062,.025,.009)
   }
   for(let j=0;j<2;j++){
    const y=2.695+j*.109
    tube(at,j?M.brass:M.rail,[-w*.5,y,-.26],[w*.5,y,-.26],.046,.046,10)
    tube(at,M.dark,[-.074,y,-.26],[.074,y,-.26],.065,.065,10)
   }
  }
  // Recessed equipment trunk, accessible handrail and chamfered kick plate.
  box(at,M.gasket,0,.23,-.18,w-.024,.471,.36)
  box(at,M.titanium,0,.103,-.373,w-.025,.152,.048)
  box(at,M.alloy,0,.399,-.384,w-.022,.487,.063).rotation.x=PI*.23
  if(w>1.15){
   tube(at,M.chrome,[-w*.419,.79,-.312],[w*.419,.79,-.312],.036,.036,9)
   for(let sign of [-1,1]){
    box(at,M.lead,sign*w*.419,.788,-.251,.072,.124,.193,.014)
    box(at,M.alloy,sign*w*.42,.815,-.337,.095,.084,.049)
    box(at,M.gasket,sign*w*.451,2.934,-.202,.158,.052,.016)
   }
  }
  if(H>=3.88){
   box(at,M.rail,0,3.229,-.185,w-.023,.254,.287)
   box(at,M.ceramic,0,3.27,-.29,w-.024,.161,.124,.024)
   box(at,M.lead,0,3.126,-.331,w-.022,.106,.071)
   box(at,light,0,3.122,-.374,w*.844,.043,.034)
   const height=H-3.357
   if(height<1.8){
    const sloped=group(at,0,3.346+height*.49,-.68)
    sloped.rotation.x=-Math.atan2(.767,height)
    const h=Math.hypot(.767,height)
    box(sloped,color,0,0,0,w-.024,h,.112,.024)
    if(w>1.26){
     box(sloped,M.alloy,0,0,-.064,w*.59,.381,.04,.014)
     plate(sloped,M.print,0,0,-.088,w*.555,.308,a.grill(1))
     for(let t of [-1,1])box(sloped,M.rail,t*w*.372,0,-.064,.048,h*.91,.02)
    }
   }else{
    box(at,M.rail,0,3.285+height*.5,-.144,w-.028,height+.24,.211)
    for(let j=0;j<3;j++){
     tube(at,j===0?M.orange:M.alloy,[-w/2,3.778+j*.27,-.432],[w/2,3.778+j*.27,-.432],.11,.11,10)
    }
    box(at,M.lead,w*.42,3.345+height/2,-.358,.236,height,.39)
    plate(at,M.titanium,0,H-1.27,-.278,.69*w,1.27,a.grill())
   }
  }
  if(w<1.86)continue
  const marker=hall&&s.axis==='x'&&abs(s.z+x*sin(s.yaw)-4.5)<1.5
  const signHere=marker&&s.x<0
  if(signHere||(!hall&&i===0&&w>2.48&&kind!=='bunks')){
   plate(at,M.print,0,1.861,-.188,2.13,1.363,a.sign(sim.stage.deck,sim.stage.code,sim.stage.color))
   box(at,belt,-w*.41,1.898,-.19,.078,1.65,.029)
  }else if(marker||(!hall&&i%4===2)||hall&&i%3===2&&s.x>0){
   screen(at,a,.021,1.967,-.25,w*.677,1.029,(sim.s.index+i)%4)
   box(at,M.rail,0,1.249,-.295,w*.706,.096,.31,.029)
   for(let j=0;j<12;j++)box(at,j%5===0?M.amber:j%2===0?M.black:M.ice,
     -.68+j*.125,1.307,-.378,.09,.021,.046)
  }else if(i%2===0){
   box(at,M.titanium,w*.251,1.94,-.199,.284,.518,.053,.02)
   plate(at,M.print,w*.251,1.967,-.228,.242,.327,a.grill())
   box(at,M.amber,w*.251,1.743,-.235,.159,.024,.023)
  }
  if(hard&&i%2===1){
   for(let j=0;j<2;j++){
    let X=-w*.41+j*.21
    tube(at,j?M.chrome:M.lead,[X,.34,-.329],[X,3.33,-.329],.087,.087,10)
    for(let y of [.96,2.758])box(at,M.titanium,X,y,-.296,.215,.072,.29)
   }
  }
 }
}

function direction(p,kit,r){
 const {sim,atlas:a}=kit
 if(!narrow.includes(r.kind))return
 const list=sim.stage.doors.filter(d=>d.axis==='x'&&d.z<r.z1&&d.z>r.z0)
 for(let d of list){
  const s=Math.sign(d.x),shade=s<0?M.ocean:M.orange
  let z=d.z-d.width*.68
  box(p,M.lead,0,3.5,z,3.241,.609,.146,.037)
  plate(p,M.screen,0,3.5,z-.082,3.122,.539,a.banner(d.label,s<0?'#68d8db':'#ffae55',s<0?'←':'→'))
  for(let x of [-1,1])box(p,M.titanium,x,3.902,z,.087,.436,.078)
  for(let j=0;j<4;j++)for(let t of [-1,1]){
   let o=plate(p,shade,s*(.336+j*.599),.021,d.z+t*.209,.624,.124,null,-PI/2)
   o.rotation.order='YXZ';o.rotation.y=-s*t*.71
  }
  const symbol=plate(p,M.black,s*1.292,.026,d.z-.64,1.89,.27,a.text(d.label,'#f1ede3','#28383c'),-PI/2)
  symbol.renderOrder=1
 }
}

export function buildArchitecture(kit){
 const {sim,world,materials}=kit
 const stage=sim.stage,rooms=[]
 for(let room of stage.rooms){
  const fixed=group(world),floor=group(world)
  fixed.name='Deck '+stage.deck+' / '+room.name;floor.name='Deck plates'
  floors(fixed,floor,kit,room);roof(fixed,room,kit)
  for(let s of sim.world.segments)if(s.room===room)wallSegment(fixed,s,kit)
  direction(fixed,kit,room)
  for(const prop of stage.props)if(currentRoom(stage,prop)===room)furniture(fixed,kit,prop)
  setDressing(fixed,kit,room)
  pack(fixed,materials.body).layers.enable(1)
  pack(floor,materials.floor)
  rooms.push({room,fixed,floor})
 }
 for(let d of stage.doors)bulkhead(kit,d)
 terminals(kit)
 breaches(kit)
 return rooms
}
