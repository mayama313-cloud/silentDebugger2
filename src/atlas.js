import * as T from 'three'
import {PI,TAU,cos,sin,seeded} from './space.js'

function rect(g,x,y,w,h,color,r=0){
 g.fillStyle=color
 if(r){g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
 else g.fillRect(x,y,w,h)
}
function txt(g,text,x,y,size,color='#202a2e',bold=600,align='left',len=2000,font='Bahnschrift, Arial, sans-serif'){
 g.fillStyle=color;g.textAlign=align;g.textBaseline='middle'
 g.font=bold+' '+size+'px '+font;g.fillText(text,x,y,len)
}
function line(g,x,y,X,Y,color,w=1){
 g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()
}
function circle(g,x,y,r,c,w=0){
 g.beginPath();g.arc(x,y,r,0,TAU)
 if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke()}else{g.fillStyle=c;g.fill()}
}
function bolt(g,x,y,r=4){
 circle(g,x+.8,y+.8,r+.6,'#f2f4f5')
 circle(g,x,y,r,'#37424a')
 circle(g,x,y+.7,r*.71,'#859297')
 g.beginPath()
 for(let i=0;i<6;i++)g.lineTo(x+cos(i*TAU/6)*r*.46,y+sin(i*TAU/6)*r*.46)
 g.fillStyle='#1c2a32';g.fill()
}
function seam(g,x,y,w,h,r=3){
 rect(g,x,y+1.75,w,h,'#e5e8ed',r)
 rect(g,x,y,w,h,'#465057',r)
 rect(g,x+2,y+2,w-4,h-4,'#b8c2c9',r-1)
}
function barcode(g,x,y,scale,color){
 let r=seeded(53)
 for(let i=0;i<40;i++){
  let width=(1+Math.floor(r()*3))*scale
  rect(g,x,y,width,18*scale,color);x+=width+scale
 }
}
function safety(g,x,y,w,h,fill='#f4a033'){
 g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip()
 rect(g,0,0,w,h,'#21262a')
 for(let i=-h;i<w;i+=h*1.45){
  g.fillStyle=fill;g.beginPath()
  g.moveTo(i,0);g.lineTo(i+h*.69,0);g.lineTo(i+h*1.49,h);g.lineTo(i+h*.8,h);g.fill()
 }
 g.restore()
}
function fade(g,x0,y0,x1,y1,colors){
 const a=g.createLinearGradient(x0,y0,x1,y1)
 colors.forEach(([t,c])=>a.addColorStop(t,c))
 return a
}
function dust(g,w,h,seed,density){
 const r=seeded(seed)
 g.save()
 for(let i=0;i<density;i++){
  let x=r()*w,y=r()*h
  const width=r()*r()
  g.globalAlpha=.025+r()*.1
  if(i%21)rect(g,x,y,1+width*2,.85,r()<.6?'#060d12':'#fafafa')
  else line(g,x,y,x+r()*55-22,y+r()*30-15,r()>.6?'#ffffff':'#16232c',width+.25)
 }
 g.restore()
}
// Corrosion starts at exposed fasteners. Runoff follows gravity on vertical panels.
function corrosion(g,w,h,id,floor){
 const r=seeded(721+id*23+(floor?7:0))
 g.save()
 for(let i=0;i<6;i++){
  const x=i%2?w-(floor?28:20):floor?28:20
  const y=(floor?[29,h/2,h-29]:[21,109,h-117])[i>>1]
  const spread=6+21*r()
  for(let k=0;k<84;k++){
   const distance=spread*r()**2,a=r()*TAU
   const u=x+distance*cos(a),v=y+distance*sin(a)
   g.globalAlpha=.08+r()*.37
   circle(g,u,v,.42+2.23*r(),k%3?'#5b2816':'#b25220')
   if(!floor&&k%8===0){
    const length=18+112*r()
    line(g,u,v,u+2,v+length,fade(g,u,v,u,v+length,[[0,'#682311'],[1,'#68231100']]),1+r()*4)
   }
  }
 }
 g.restore()
}
function shadowEdge(g,w,h,v=.5){
 const c='rgba(22,34,40,'+v+')',m='rgba(22,34,40,'+v*.27+')'
 for(let [x,y,u,t] of [[0,0,0,h*.19],[0,h,0,h*.78],[0,0,w*.115,0],[w,0,w*.885,0]]){
  rect(g,0,0,w,h,fade(g,x,y,u,t,[[0,c],[.24,m],[1,'rgba(12,19,24,0)']]))
 }
}
function skin(g,w,h,id){
 rect(g,0,0,w,h,fade(g,0,0,0,h,[[0,'#d0d8dc'],[.28,'#f1f0eb'],[.72,'#e4e8e7'],[1,'#bbc6cc']]))
 shadowEdge(g,w,h,.4)
 g.strokeStyle='#a3afaf';g.lineWidth=1.1;g.beginPath();g.roundRect(11,11,w-22,h-22,14);g.stroke()
 for(let x of [20,w-20])for(let y of [21,109,h-117,h-23])bolt(g,x,y,4.2)
 for(let x of [29,w-56]){
  for(let y of [46,h-96]){
   rect(g,x,y,26,52,'#f9f9f3',4)
   rect(g,x,y-1,26,51,'#808c91',4)
   rect(g,x+3,y+2,20,45,'#3a454d',4)
   rect(g,x+6,y+5,14,26,'#c3ccd2',2)
   rect(g,x+10,y+33,6,9,'#141c23',1)
  }
 }
 if(id===1||id===3){
  seam(g,84,71,w-168,h-193,17)
  rect(g,87,74,w-174,h-199,'#e6e9e8',16)
  for(let i=0;i<2;i++){
   const y=110+(h-301)*i
   rect(g,w-139,y,36,54,'#566167',5)
   rect(g,w-135,y+3,28,46,'#969ea5',3)
   bolt(g,w-121,y+26,8)
  }
  txt(g,'ACCESS   /   '+(id===1?'H₂O':'O₂'),106,h-150,12,'#455158')
 }
 if(id===2){
  for(let y of [h*.312,h*.656]){
   line(g,1,y,w-1,y,'#657078',2.2)
   line(g,1,y+1.8,w-1,y+1.8,'#fefefe')
   for(let x of [109,w-127])bolt(g,x,y-14)
  }
 }
 const c='#425057'
 barcode(g,w-175,h-81,.82,c)
 txt(g,'ISN - '+(142+id)+'  /  KC',w-175,h-54,10,c)
 rect(g,87,h-72,34,21,'#f8ac41')
 txt(g,'△',96,h-60,17,'#202a2e')
 txt(g,'NO STEP     /     MAX   36 kPa',132,h-66,10,c)
 txt(g,'SERVICE BY AUTHORIZED CREW ONLY',132,h-54,7,c)
 corrosion(g,w,h,id,false)
 dust(g,w,h,id+43,7200)
}
function floorArt(g,w,h,id){
 rect(g,0,0,w,h,id===2?'#78888e':id?'#b6bfc4':'#c3c9cb')
 shadowEdge(g,w,h,.32)
 g.lineWidth=2
 for(let i of [3,13]){
  g.beginPath();g.roundRect(i,i,w-i*2,h-i*2,18);g.strokeStyle=i===3?'#53636d':'#e1e8e9';g.stroke()
 }
 for(let x of [28,w-28]){
  for(let y of [29,h/2,h-29])bolt(g,x,y,6)
  for(let y of [78,h-148]){
   rect(g,x-9,y,22,67,'#dde3e4',4);rect(g,x-10,y,21,65,'#55626a',3)
   rect(g,x-8,y+3,16,60,'#27343b',4);rect(g,x-4,y+16,8,34,'#9ea6ac',2)
  }
 }
 for(let i=0;i<3;i++)rect(g,82+i*9,h-48,4,16,'#535d62')
 txt(g,'LOAD  /  540 kg',123,h-39,11,'#48535a')
 const random=seeded(id*34+7)
 g.save()
 for(let j=0;j<125;j++){
  g.globalAlpha=random()*.09;g.beginPath()
  let cx=random()*w,cy=random()*h
  g.arc(cx,cy,random()*171,random()*TAU,random()*TAU)
  g.strokeStyle=j%3?'#1f333f':'#ffffff';g.lineWidth=random()*2;g.stroke()
 }
 g.restore()
 corrosion(g,w,h,id,true)
 dust(g,w,h,135+id,29000)
}
function weave(g,w,h,id){
 rect(g,0,0,w,h,id?'#29373e':'#889297')
 for(let y=1;y<h;y+=id?12:18)for(let x=0;x<w;x+=id?12:36){
  if(id){
   line(g,x,y,x+6,y+6,'#a6b4b9',2);line(g,x+6,y+6,x+12,y,'#81919c',2)
  }else{
   rect(g,x+2,y+2,31,14,'#d7dce0',5)
   rect(g,x+2,y+1,30,13,'#2e3a43',5)
   rect(g,x+4,y+3,26,8,'#121e23',4)
  }
 }
 shadowEdge(g,w,h)
}
function lcd(g,w,h,id){
 const accent=['#72eaf2','#ffae57','#a5efb3','#5da4ff'][id%4],white='#e3f7ff',dim='#43616c'
 rect(g,0,0,w,h,fade(g,0,0,w,h,[[0,'#0a1f28'],[1,'#061016']]))
 for(let i=0;i<w;i+=12){line(g,i,0,i,h,'#172e39');line(g,0,i,w,i,'#172e39')}
 rect(g,13,15,6,14,accent)
 txt(g,['LIFE SUPPORT','ENERGY GRID','CRYO SYSTEMS','NAVIGATION'][id%4],27,23,16,white)
 txt(g,'ISANA    /    SYS 0'+(id+1),w-15,23,11,accent,600,'right')
 line(g,13,40,w-13,40,dim,1.4)
 const rand=seeded(id*29+95)
 if(id%2===0){
  const cx=120,cy=151
  for(let i=0;i<8;i++){
   const start=rand()*TAU
   g.beginPath();g.arc(cx,cy,30+8*i,start,start+rand()*PI+PI)
   g.lineWidth=i%4===0?6:1.55;g.strokeStyle=i%3===0?accent:dim;g.stroke()
  }
  for(let i=0;i<54;i++){
   const a=i*TAU/54
   line(g,cx+cos(a)*90,cy+sin(a)*90,cx+cos(a)*96,cy+sin(a)*96,i%6?dim:white,i%6?1:2)
  }
  txt(g,id===2?'12':'97%',cx,cy,22,white,600,'center')
 }else{
  for(let i=0;i<5;i++){
   for(let j=0;j<5;j++){
    const x=20+j*39,y=62+i*37
    rect(g,x,y,35,32,'#173442',4);rect(g,x+4,y+4,26,4,rand()>.35?accent:dim)
    txt(g,Math.floor(rand()*843),x+5,y+21,11,white)
   }
  }
 }
 for(let i=0;i<6;i++){
  txt(g,['FLOW','TEMP','ORBIT','KPA','OXYGEN','SUPPLY'][i],247,66+17*i,10,white)
  rect(g,322,63+17*i,117,6,'#102c3c')
  rect(g,322,63+17*i,rand()*91+26,6,i===4?'#ff9261':accent)
  txt(g,(80+rand()*20).toFixed(1),486,66+17*i,10,white,500,'right')
 }
 rect(g,242,180,251,69,'#14313c')
 for(let i=0;i<98;i++){
  const n=6+Math.pow(rand(),2)*14+21*Math.pow(sin(i/13+id),6),x=248+i*2.45
  rect(g,x,214-n*.66,1.4,n,accent)
 }
 for(let i=0;i<48;i++)rect(g,16+i*10,h-19,8,6,i>33?dim:accent)
 for(let i=0;i<h;i+=3)rect(g,0,i,w,1,'#00151b33')
}

export class Atlas{
 constructor(size=4096){
  this.canvas=document.createElement('canvas');this.canvas.width=this.canvas.height=size
  this.g=this.canvas.getContext('2d');this.size=size
  this.rows=[];this.end=0;this.entries=new Map()
  this.map=new T.CanvasTexture(this.canvas)
  this.map.anisotropy=4
  this.map.colorSpace=T.NoColorSpace
 }
 add(id,w,h,draw){
  if(this.entries.has(id))return this.entries.get(id)
  const margin=5,stride=h+margin*2,s=this.size
  let row=this.rows.filter(r=>r.height>=stride&&r.x+w+margin*2<s).sort((a,b)=>a.height-b.height)[0]
  if(!row){
   if(this.end+stride>s)throw Error('Texture atlas exceeded at '+id)
   row={height:stride,x:0,y:this.end}
   this.rows.push(row);this.end+=stride
  }
  const g=this.g,x=row.x+margin,y=row.y+margin
  row.x+=w+margin*2
  g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip()
  draw(g,w,h);g.restore()
  const rect=[(x+.6)/s,1-(y+h-.6)/s,(w-1.2)/s,(h-1.2)/s]
  this.entries.set(id,rect)
  this.map.needsUpdate=true
  return rect
 }
 wall(i){return this.add('wall'+i,512,512,(g,w,h)=>skin(g,w,h,i))}
 floor(i){return this.add('floor'+i,640,640,(g,w,h)=>floorArt(g,w,h,i))}
 grill(i=0){return this.add('grate'+i,288,252,(g,w,h)=>weave(g,w,h,i))}
 screen(i=0){return this.add('lcd'+i,512,288,(g,w,h)=>lcd(g,w,h,i))}
 stripe(){return this.add('caution',512,48,(g,w,h)=>safety(g,0,0,w,h))}
 text(str,color='#213039',bg='',w=384,h=72,weight=700){
  return this.add([str,color,bg,w,h,weight].join(':'),w,h,(g,w,h)=>{
   if(bg)rect(g,0,0,w,h,bg)
   txt(g,str,w/2,h*.54,h*.87,color,weight,'center',w*.96)
  })
 }
 sign(no,sub,accent){
  return this.add('sign'+no+sub,512,320,(g,w,h)=>{
   txt(g,no,9,144,272,'#273943',750,'left',355)
   rect(g,390,49,81,8,accent)
   for(let i=0;i<6;i++)rect(g,390,75+i*11,60+11*sin(i),3,'#43505b')
   barcode(g,390,190,.68,'#43505b')
   txt(g,'D E C K',390,234,21)
   rect(g,18,261,454,3,'#344954')
   txt(g,sub,19,294,34,'#293b44',650,'left',460)
  })
 }
 control(id,deck,done){
  const legend={
   power:['AUXILIARY POWER','DISCONNECTED','BUS ONLINE','0 V','440 V'],
   roll:['CREW MANIFEST','BIOMETRIC SCAN','CREW IDENTIFIED','07','12'],
   air:['OXYGEN SUPPLY','LOW PRESSURE','FLOW NOMINAL','12.4','20.9'],
   link:['LIFEBOAT 07','SHARED CIRCUIT','ISOLATED','O₂','O₂'],
   crane:['GANTRY CRANE','INTERLOCK','CARGO LIFTED','44-B','04 M'],
   release:['DOCKING CLAMP','TETHER LOCKED','DISENGAGED','07','07'],
   a:['COOLANT LOOP  A','BYPASS','PUMP ACTIVE','71 °C','18 °C'],
   b:['COOLANT LOOP  B','BYPASS','PUMP ACTIVE','83 °C','17 °C'],
   start:['REACTOR CTRL','IGNITION HOLD','RESTART','0%','100%'],
   mute:['EARTH UPLINK','BROADCASTING','OFFLINE','TX','—'],
   course:['ORBITAL PATH','STANDBY','DE-ORBIT','340','011'],
   exit:deck==='01'?['LIFEBOAT 07','CREW ABOARD','LAUNCH','12','13']:['TRANSIT','CABIN READY','TRANSIT',deck,deck]
  }[id]
  if(!legend)return this.screen(0)
  return this.add('control'+id+deck+done,560,324,(g,w,h)=>{
   const bright=done?'#83fdc1':'#ffc561',dim='#528491',base='#061822',white='#caedf7'
   rect(g,0,0,w,h,base)
   for(let i=0;i<12;i++)line(g,14,66+i*16,w-14,66+i*16,'#123240')
   for(let i=0;i<31;i++)line(g,15+18*i,62,15+18*i,248,'#123240')
   rect(g,0,0,w,52,'#12323e')
   rect(g,14,16,6,21,bright)
   txt(g,legend[0],32,28,24,white,650)
   txt(g,'ISN   /   '+deck,540,27,16,'#94bdc5',550,'right')
   circle(g,139,157,80,'#061822')
   for(let i=0;i<52;i++){
    let a=i*TAU/52-PI/2
    line(g,139+70*cos(a),157+70*sin(a),139+79*cos(a),157+79*sin(a),i>35&&!done?dim:bright,i%4?2:5)
   }
   circle(g,139,157,64,'#5599a6',2)
   txt(g,legend[done?4:3],139,153,42,white,650,'center',105)
   txt(g,'CHANNEL '+deck,139,187,10,dim,540,'center')
   const captions=id==='roll'?['HINA','KOU','RIN','AN','UI','AKI']:['LINK','BUS 1','BUS 2','SYNC','OUTPUT','PHASE']
   const rand=seeded(371+id.length)
   for(let i=0;i<6;i++){
    const v=done?86+rand()*14:12+rand()*57,y=83+i*29
    txt(g,captions[i],262,y,14,white)
    if(id==='roll'){
     for(let j=0;j<2;j++){
      let a=334+j*111
      circle(g,a+4,y,4,'#72ffc0')
      txt(g,'07-'+String(1+i+j*6).padStart(2,'0'),a+19,y,14,'#aaced6',530)
      line(g,a+70,y,a+91,y,bright,3)
     }
    }else{
     rect(g,327,y-4,157,8,'#24505f')
     rect(g,327,y-4,157*v*.01,8,i===3?bright:'#60ccde')
     txt(g,v.toFixed(1),536,y,14,white,500,'right')
    }
   }
   rect(g,12,263,w-24,49,bright)
   txt(g,legend[done?2:1],w/2,289,23,base,700,'center')
   for(let i=0;i<h;i+=4)rect(g,0,i,w,1,'#0618272b')
  })
 }
 banner(str,color,arrow='↑'){
  return this.add('way'+str+color+arrow,640,114,(g,w,h)=>{
   rect(g,0,0,w,h,'#0c1a22')
   rect(g,0,0,11,h,color)
   rect(g,31,25,61,63,color,6)
   txt(g,arrow,62,54,50,'#071c22',750,'center')
   txt(g,str,119,60,54,'#f0f7f7',650,'left',480)
   for(let i=0;i<8;i++)rect(g,609,22+i*9,13,4,'#3e5660')
  })
 }
 dispose(){this.map.dispose()}
}
