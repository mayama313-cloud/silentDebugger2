import * as T from 'three'
import { PI,TAU,cos,sin,mix,clamp,max,min,approach,dist } from './space.js'
import { plume } from './pyro.js'
import { guardPose,parry } from './combat.js'
import { guns } from './arsenal.js'
import { group,point,plate,tube,drum,box,ring,sphere,hose,bar,pack,releaseGeometry,mats as M,finish,metal,light } from './mesh.js'

const parker=metal(0x34434b,.49),edge=metal(0x66727b,.34),charcoal=finish(0x1c252c,.61,.36)
const guard=finish(0x263237,.65,.18,0,4),sleeve=finish(0x425056,.81,.04,0,4)
const grey=finish(0x909fa1,.38,.51),warm=finish(0xd45a18,.42,.43),oxide=metal(0x51382a,.42)

function screw(p,x,y,z,side,r=.006){
 const q=group(p,x,y,z,side*PI/2)
 tube(q,M.gasket,[0,0,.004],[0,0,-.001],r*1.28,r*1.28,10)
 tube(q,M.alloy,[0,0,-.001],[0,0,-.003],r,r,10)
 tube(q,M.black,[0,0,-.003],[0,0,-.0037],r*.58,r*.58,6)
}
function rail(p,x,y,z,w,l,n=14){
 box(p,M.dark,x,y,z,w,.018,l,.004)
 for(let j=0;j<n;j++){
  const Z=z+l*((j+.5)/n-.5)
  box(p,parker,x,y+.012,Z,w+.014,.013,l/n*.66,.002)
 }
}
function sight(p,j,Z,Y){
 const d=j===3?.123:.078,c=j===1?M.ice:j===3?M.green:M.amber
 const q=group(p,0,Y,Z)
 box(q,M.dark,0,-.066,0,.162,.048,d+.113,.009)
 box(q,M.black,0,-.037,0,.126,.024,d+.088,.007)
 for(let s of [-1,1]){
  box(q,edge,s*.081,-.067,0,.011,.031,d+.086,.004)
  tube(q,M.lead,[s*.069,-.061,-.047],[s*.095,-.061,-.047],.017,.017,12)
  screw(q,s*.098,-.061,-.047,s,.008)
  box(q,M.ice,s*.044,-.059,-.099,.017,.006,.01)
 }
 if(j===1||j===3){
  ring(q,charcoal,0,0,0,.068,.014,false,28)
  ring(q,M.lead,0,0,-.015,.067,.009,false,28)
  ring(q,M.gasket,0,0,.022,.067,.009,false,28)
  for(let i=0;i<18;i++){
   let r=i*TAU/18
   box(q,parker,.078*cos(r),.078*sin(r),.002,.013,.009,.053,.002).rotation.z=r
  }
  box(q,M.dark,0,.078,0,.042,.021,.06,.004)
  box(q,edge,0,.091,0,.04,.011,.046)
 }else{
  for(let s of [-1,1]){
   const a=[s*.058,-.036,-.015],b=[s*.058,.033,-.015],c=[s*.038,.057,-.015]
   bar(q,parker,a,b,.018,d,.004);bar(q,M.dark,b,c,.018,d,.005)
   bar(q,M.black,[s*.048,-.033,-.016],[s*.048,.033,-.016],.005,d+.002)
   box(q,edge,s*.048,-.025,-.057,.014,.014,.006)
   screw(q,s*.057,-.025,-.058,0,.003)
  }
  box(q,parker,0,.056,-.015,.09,.018,d,.005)
  box(q,M.gasket,0,.051,-.016,.077,.007,d+.003)
 }
 // Sight graticule, with a deliberately clear centre for the HUD crosshair.
 for(let s of [-1,1]){
  box(q,c,.031*s,0,.029,.013,.002,.001)
  box(q,c,0,.031*s,.029,.002,.013,.001)
 }
}
function glove(p,offset=0){
 const root=group(p,0,-.018+offset,0)
 tube(root,sleeve,[-.534,-.472,.226],[-.165,-.155,.693],.147,.093,16)
 tube(root,M.ceramic,[-.454,-.398,.334],[-.305,-.271,.523],.153,.13,14)
 for(let i=0;i<7;i++){
  let t=.43+i*.063,r=.133-.004*i
  const v=a=>[mix(-.534,-.165,a),mix(-.472,-.155,a),mix(.226,.693,a)]
  tube(root,i===3?warm:i===0?M.alloy:M.gasket,v(t),v(t+.046),r,r-.002,18)
 }
 const palm=group(root,-.107,-.126,.762)
 palm.rotation.x=-.14
 sphere(palm,guard,0,0,0,.087,.075,.125)
 box(palm,charcoal,-.06,-.009,-.01,.052,.102,.179,.022)
 for(let j=0;j<4;j++){
  const z=-.058+j*.044
  sphere(palm,M.gasket,-.022,.03,z,.036,.059,.025,10)
  box(palm,guard,-.052,.037,z,.027,.057,.04,.012).rotation.z=.12
  sphere(palm,guard,.053,-.012,z,.048,.026,.02,10)
 }
 tube(palm,guard,[-.034,.005,-.096],[-.047,.089,-.035],.037,.033,12)
 tube(palm,M.gasket,[-.047,.089,-.035],[-.023,.106,.061],.033,.024,12)
 sphere(palm,guard,-.023,.106,.061,.028,.027,.032,10)
 for(let i=0;i<5;i++)box(palm,M.rubber,-.048,.087,-.023+i*.012,.045,.018,.006)
}

function stock(p,a,j){
 const paint=[grey,M.ceramic,M.lead,finish(0x626962,.46,.32)][j]
 const accent=[warm,M.ocean,warningColor,warm][j]
 box(p,guard,0,-.111,.204,.176,.179,.421,.028)
 box(p,parker,0,-.015,.35,.207,.156,.382,.032)
 box(p,M.dark,0,.005,.446,.205,.149,.461,.026)
 box(p,paint,0,.028,.465,.212,.111,.427,.017)
 box(p,charcoal,0,-.052,.426,.229,.066,.41,.013)
 box(p,M.black,0,.034,.223,.211,.127,.072,.023)
 box(p,edge,0,.035,.206,.197,.114,.056,.018)
 box(p,M.gasket,0,.034,.184,.173,.098,.033,.012)
 // The gun has an inset rear ammunition display.
 box(p,M.black,0,.035,.163,.142,.074,.019,.007)
 for(let i=0;i<5;i++)box(p,M.titanium,0,-.073+i*.012,.138,.127,.005,.083)
 for(let s of [-1,1]){
  box(p,accent,s*.106,.022,.313,.009,.095,.051,.002)
  box(p,M.black,s*.103,.024,.343,.012,.1,.009)
  screw(p,s*.106,.046,.382,s);screw(p,s*.106,.052,.614,s)
  screw(p,s*.076,.036,.164,0,.005)
  box(p,M.black,s*.114,-.032,.467,.007,.027,.197,.002)
  box(p,M.chrome,s*.121,-.032,.504,.01,.012,.118)
  box(p,M.lead,s*.116,.084,.454,.018,.016,.255)
  plate(p,M.print,s*.1074,.019,.488,.183,.043,a.text(guns[j].model+'   /   ISN','#132028',j===2?'#a1adb2':'',240,54),0,s*PI/2)
  for(let i=0;i<4;i++)box(p,M.black,s*.11,.022,.56+i*.015,.009,.06,.007).rotation.x=-.31
  box(p,charcoal,s*.129,-.032,.401,.038,.024,.039,.004)
 }
 box(p,M.dark,0,-.116,.622,.147,.192,.125,.02)
 box(p,M.black,0,.092,.419,.134,.03,.359,.006)
 rail(p,0,.109,.404,.101,.356,13)
 for(let s of [-1,1]){
  tube(p,M.rail,[s*.079,.076,.243],[s*.079,.076,.41],.012,.012)
 }
}
const warningColor=metal(0xc5934a,.56)
function carbine(p,a){
 box(p,M.gasket,0,.014,.694,.233,.184,.068,.021)
 box(p,parker,0,.019,.88,.177,.159,.36,.034)
 rail(p,0,.102,.837,.077,.439,14)
 for(let s of [-1,1]){
  const q=group(p,.096*s,.018,.877,s*PI/2)
  box(q,M.dark,0,0,0,.33,.128,.021,.009)
  for(let i=-3;i<=3;i++){
   box(q,M.black,i*.042,.026,-.012,.032,.036,.006,.002)
   box(q,edge,i*.042,.013,-.017,.029,.008,.003)
   box(q,grey,i*.041,-.033,-.017,.024,.037,.023,.004)
  }
  box(q,warm,.127,0,-.016,.019,.123,.021)
 }
 tube(p,M.titanium,[0,0,1.03],[0,0,1.301],.044,.044,18)
 for(let z of [1.055,1.081,1.181,1.223,1.261])tube(p,M.dark,[0,0,z],[0,0,z+.028],.058,.058,16)
 box(p,M.dark,0,.082,1.024,.067,.118,.048,.012)
 box(p,M.ice,0,.129,1,.012,.029,.008)
 const q=group(p,.117,.014,.924)
 tube(q,M.gasket,[0,.009,-.102],[0,.009,.173],.045,.045,12)
 for(let z of [-.092,.119,.159])tube(q,M.titanium,[0,.009,z],[0,.009,z+.02],.049,.049,14)
 hose(p,M.black,[[.102,.08,.646],[.144,.101,.721],[.158,.066,.799],[.116,.029,.87]],.007,12,6)
}
function lancer(p,a){
 const ice=light(0x36e9ff,1.39)
 tube(p,ice,[0,.024,.631],[0,.024,1.237],.083,.072,18)
 for(let i=0;i<9;i++){
  const z=.66+i*.059
  tube(p,i%3===0?parker:M.lead,[0,.024,z],[0,.024,z+.033],.118,.118,18)
 }
 for(let s of [-1,1]){
  box(p,M.shell,s*.121,.016,.94,.068,.182,.503,.031)
  box(p,M.dark,s*.12,.112,.938,.041,.021,.461,.006)
  box(p,ice,s*.12,.127,.94,.016,.011,.358)
  box(p,parker,s*.122,.014,.712,.083,.207,.044,.015)
  for(let i=0;i<5;i++)box(p,M.ocean,s*.159,.026,.943+i*.034,.009,.076,.018)
  screw(p,s*.158,.07,.852,s)
 }
 box(p,M.dark,0,.024,1.222,.309,.206,.094,.038)
 box(p,M.ice,0,.024,1.279,.272,.151,.022,.009)
}
function cyclone(p,rotor){
 tube(p,M.dark,[0,0,.582],[0,0,.84],.203,.186,24)
 for(let i=0;i<4;i++){
  const z=.674+i*.037
  tube(p,i===0?warningColor:edge,[0,0,z],[0,0,z+.019],.206,.203,24)
 }
 for(let i=0;i<6;i++){
  let q=group(rotor)
  q.rotation.z=i*TAU/6
  tube(q,parker,[0,.098,.823],[0,.098,1.586],.043,.042,12)
  for(let z of [.88,1.131,1.378,1.541])tube(q,M.titanium,[0,.098,z],[0,.098,z+.035],.048,.048,12)
 }
 for(let z of [.88,1.19,1.443]){
  tube(rotor,M.lead,[0,0,z],[0,0,z+.06],.171,.171,24)
  tube(rotor,warningColor,[0,0,z+.034],[0,0,z+.046],.174,.174,24)
  for(let i=0;i<16;i++){
   const a=i*TAU/16
   box(rotor,charcoal,.171*cos(a),.171*sin(a),z+.026,.017,.035,.065).rotation.z=a
  }
 }
 for(let s of [-1,1]){
  const q=group(p,.176*s,.068,.574)
  tube(q,M.dark,[0,0,-.217],[0,0,.146],.073,.083,16)
  tube(q,M.black,[0,0,-.236],[0,0,-.2],.076,.076,16)
  ring(q,edge,0,0,-.242,.053,.008)
  tube(q,M.amber,[0,0,-.24],[0,0,-.244],.037,.037,12)
  for(let i=0;i<8;i++)box(q,edge,.013*s,.068,-.142+i*.035,.074,.031,.02)
 }
 for(let i=0;i<10;i++){
  const t=i/9,x=.105+.226*t,y=-.117-.133*t*t
  tube(p,M.brass,[x,y,.319],[x,y,.492],.013,.013,8)
  tube(p,M.dark,[x,y,.395],[x,y,.428],.016,.016,8)
 }
}
function launcher(p,a){
 tube(p,parker,[0,.022,.323],[0,.022,1.235],.177,.176,26)
 for(let [z,width,m] of [[.325,.076,M.dark],[.44,.021,edge],[.488,.178,grey],[.68,.059,warm],[.75,.199,charcoal],[.978,.08,warm],[1.07,.184,M.lead]]){
  tube(p,m,[0,.022,z],[0,.022,z+width],.185,.185,24)
 }
 for(let i=0;i<18;i++){
  const q=group(p,0,.022)
  q.rotation.z=i*TAU/18
  box(q,M.dark,0,.183,1.144,.035,.037,.23,.009)
  box(q,M.titanium,0,.184,.842,.023,.018,.208,.004)
 }
 const q=group(p,-.168,.058,.612,-PI/2)
 box(q,M.lead,0,0,0,.444,.151,.071,.023)
 plate(q,M.print,-.028,.022,-.037,.296,.064,a.stripe())
 box(q,M.amber,.103,-.038,-.044,.093,.016,.026)
 box(p,M.dark,0,.198,.471,.13,.076,.215,.016)
 for(let s of [-1,1])screw(p,s*.067,.21,.433,s,.009)
}

export class WeaponView{
 constructor(kit){
  this.kit=kit
  this.camera=new T.PerspectiveCamera(60,1,.035,4)
  this.scene=new T.Scene()
  const c=this.canvas=document.createElement('canvas');c.width=192;c.height=94
  this.texture=new T.CanvasTexture(c);this.texture.colorSpace=T.SRGBColorSpace
  this.digitMaterial=new T.MeshBasicMaterial({map:this.texture,toneMapped:false})
  const blade=this.blade=group(this.scene)
  tube(blade,sleeve,[.24,-.26,-.35],[0,-.015,-.08],.086,.068)
  tube(blade,M.rail,[.059,-.071,-.144],[.034,-.05,-.117],.081,.081)
  tube(blade,M.gasket,[0,0,-.24],[0,0,.01],.029,.028,14)
  for(let i=0;i<4;i++){
   sphere(blade,guard,-.012,-.013,-.039-i*.039,.052,.042,.024)
   box(blade,M.titanium,.025,.012,-.039-i*.039,.035,.031,.028,.008)
  }
  sphere(blade,M.rubber,.028,-.032,-.092,.06,.061,.095)
  tube(blade,guard,[.051,.018,-.095],[-.018,.032,-.042],.028,.023)
  box(blade,M.brass,0,0,0,.044,.149,.022,.006)
  box(blade,M.chrome,0,0,.145,.016,.071,.29,.006)
  box(blade,M.dark,.002,.01,.151,.018,.038,.281)
  box(blade,M.ice,0,.014,.159,.02,.004,.222)
  tube(blade,M.chrome,[0,0,.29],[0,.023,.432],.036,.001,4).scale.x=.009
  pack(blade,kit.materials.hand)
  this.groups=guns.map((_,j)=>{
   const p=group(this.scene),rotor=group(p),arm=group(p)
   const h=[.207,.215,.248,.293][j]
   stock(p,kit.atlas,j)
   glove(arm,j===2?-.086:j===3?-.056:0)
   if(j===0)carbine(p,kit.atlas)
   if(j===1)lancer(p,kit.atlas)
   if(j===2)cyclone(p,rotor)
   if(j===3)launcher(p,kit.atlas)
   sight(p,j,j===3?.483:.52,h)
   if(j===2)pack(rotor,kit.materials.hand)
   pack(arm,kit.materials.hand)
   pack(p,kit.materials.hand)
   const readout=new T.Mesh(new T.PlaneGeometry(.126,.061),this.digitMaterial)
   readout.position.set(0,.035,-.1525);p.add(readout)
   let muzzle=group(p,0,.012,[1.302,1.291,1.59,1.26][j])
   const flare=plume(new T.PlaneGeometry(1,1),j===1?'laser':'gas')
   flare.renderOrder=4;muzzle.add(flare)
   kit.localMaterials.push(flare.material)
   const glow=kit.glow(muzzle,0,0,-.093,1.05,j===1?0x44ecff:0xff993f,.98)
   return {root:p,rotor,arm,h,muzzle,flare,glow}
  })
  // Show the very same hardware in the release cradle. The player's arms,
  // ammo read-out and muzzle flash are separate parts of the first-person rig.
  if(kit.issuedRack){
   const {model,id}=kit.issuedRack,g=this.groups[id]
   for(let source of [g.root,g.rotor])for(let o of source.children){
    if(!o.isMesh||o.material!==kit.materials.hand)continue
    const body=new T.Mesh(o.geometry,kit.materials.body)
    body.userData.persistent=true
    model.add(body)
   }
  }
 }
 display(j,count){
  if(this.last===j+'-'+count)return
  this.last=j+'-'+count
  const g=this.canvas.getContext('2d')
  const w=guns[j],c=count<=w.mag*.24?'#ff6042':w.color
  g.fillStyle='#051017';g.fillRect(0,0,192,94)
  g.fillStyle=c;g.font='bold 72px Consolas,monospace';g.textAlign='left'
  g.fillText(String(count).padStart(2,'0'),9,67,111)
  g.font='700 21px Arial,sans-serif'
  g.fillStyle='#bad0ce';g.fillText(w.model,124,35,61)
  g.fillStyle=c;g.fillText(j===3?'HE':j===1?'ION':'AUTO',124,63,61)
  for(let k=0;k<18;k++){
   g.fillStyle=k/18<count/w.mag?c:'#2c413f';g.fillRect(10+k*9.5,77,7,8)
  }
  this.texture.needsUpdate=true
 }
 pose(p,t,dt){
  const j=p.gun,aim=p.aim,g=this.groups[j],style=guns[j]
  const guard=guardPose(p),draw=p.knife?guard:clamp((guard-.36)/.64)
  for(let a of this.groups)a.root.visible=!p.knife&&g===a&&guard<.97
  this.blade.visible=p.knife||draw>0
  if(this.blade.visible){
   const t=.56-p.swing,impact=p.stop?sin(PI*p.stop/parry.stop):0
   const push=clamp(t/.14)*clamp((p.swing-.035)/(p.gouge?.18:.39))
   const twist=p.gouge*sin(PI*clamp((t-.14)/.41))
   const sway=.009*sin(p.stride)*p.moving
   this.blade.position.set(mix(.264-.21*push,.19,draw),
    mix(-.219+.165*push+sway-p.switchTime*.57-(p.knife?0:.58),-.098,draw),-.53-.25*push+.068*impact)
   this.blade.rotation.set(mix(.38-.29*push,.28,draw),mix(.54-.41*push,1.35,draw),
    mix(-.33+twist,-.68,draw)+impact*.23,'YXZ')
  }
  this.display(j,p.ammo[j])
  const rest=1-aim,load=sin(PI*p.reload/style.reload),change=sin(PI*p.switchTime/.38)
  const lower=load+change*1.11+.159*p.run,move=p.moving*(1-.72*aim)*this.kit.settings.shake
  // Let the player inspect a console, weapon cradle or wall marking up close.
  const sim=this.kit.sim,o=sim.goal,space=dist(o,p)
  const facing=((o.x-p.x)*sin(p.yaw)+(o.z-p.z)*cos(p.yaw))/max(.01,space)
  const inspect=space<3.88&&facing>.76&&!['nests','defend','boss','gate'].includes(o.kind)
  const near=inspect&&!p.flash&&!p.reload&&!sim.s.enemies.some(e=>dist(p,e)<5.2)
  this.lower=approach(this.lower??+near,+near,near?7:16,dt)
  const relax=this.lower*rest*(1-clamp(p.recoil*3))
  let x=.137*relax+[.275,.28,.305,.32][j]*rest+.014*cos(p.stride)*move-p.sway*.26-load*.057
  let y=mix([-.308,-.315,-.355,-.395][j],-g.h,aim)+sin(2*p.stride)*.013*move
       +.004*sin(t*2.56)*rest-lower*.183-p.recoil*.011-relax*.183
  let z=mix([.416,.427,.517,.588][j],.124,aim)-p.recoil*.038
  g.root.position.set(x+.31*guard,y-.77*guard,-z+.085*guard)
  g.root.rotation.set(.036*rest+p.recoil*.047-.28*lower-.16*relax,.203*rest+load*.357+p.sway*.16,
   .013*rest-.54*load-.05*p.run+.019*p.lean*rest,'YXZ')
  g.root.rotation.x-=guard*.91;g.root.rotation.z-=guard*.83
  g.arm.position.set(-.061*load,-.167*load,.244*load)
  g.arm.rotation.z=load*.29;g.rotor.rotation.z=p.rotor
  const f=clamp(p.flash*16)*(this.kit.settings.flicker?1:.37)
  g.muzzle.visible=f>0
  const uniforms=g.flare.material.uniforms
  uniforms.tick.value=p.shots*1.7183+t*3
  uniforms.span.value=(j===1?.94:j===3?1.17:.81)*(.51+f*.54)
  uniforms.power.value=f*(1-aim*.42)
  g.glow.material.opacity=f*.58
  this.camera.aspect=this.kit.camera.aspect
  this.camera.fov=61-aim*6
  this.camera.updateProjectionMatrix()
 }
 render(gl,p,t,dt){
  this.pose(p,t,dt)
  gl.render(this.scene,this.camera)
 }
 dispose(){this.texture.dispose();this.digitMaterial.dispose();releaseGeometry(this.scene)}
}
