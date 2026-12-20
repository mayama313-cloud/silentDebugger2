import { parry,dash,guardPose } from './combat.js'
import { Vector3 } from 'three'
import { clamp, min, max, abs, sin, cos, PI, TAU, atan2, dist } from './space.js'
import { guns,forms } from './arsenal.js'
import { pad } from './simulation.js'

const ice='#87f4ff',gold='#ffca69',white='#f4faff',red='#ff7355',sage='#83ffbb'
const jp='"Yu Gothic UI","Meiryo",sans-serif',mono='Consolas,monospace'
const dark='rgba(6,17,25,.83)'
function line(c,x,y,X,Y,color,width=1){
 c.strokeStyle=color;c.lineWidth=width
 c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
}
function circle(c,x,y,r,color,fill=false,stroke=1){
 c.beginPath();c.arc(x,y,r,0,TAU)
 if(fill){c.fillStyle=color;c.fill()}
 else{c.strokeStyle=color;c.lineWidth=stroke;c.stroke()}
}
function txt(c,text,x,y,size=16,color=white,align='left',family=jp,bold=600){
 c.font=bold+' '+size+'px '+family;c.textAlign=align;c.textBaseline='middle'
 c.fillStyle=color;c.fillText(text,x,y)
}
function plate(c,x,y,w,h,color=dark,corner=7){
 c.fillStyle=color
 c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y);c.lineTo(x+w,y+h-corner)
 c.lineTo(x+w-corner,y+h);c.lineTo(x,y+h);c.closePath();c.fill()
}
function diamond(c,x,y,size,color=gold){
 c.save();c.translate(x,y);c.rotate(PI*.25)
 c.fillStyle=dark;c.strokeStyle=color;c.lineWidth=2
 c.beginPath();c.rect(-size/2,-size/2,size,size);c.fill();c.stroke()
 c.fillStyle=color;c.fillRect(-1.8,-1.8,3.6,3.6);c.restore()
}
function arrow(c,x,y,angle,color,size=10){
 c.save();c.translate(x,y);c.rotate(angle);c.fillStyle=color
 c.strokeStyle='#08151d';c.lineWidth=1.6
 c.beginPath();c.moveTo(0,-size);c.lineTo(size*.72,size*.75);c.lineTo(0,size*.38)
 c.lineTo(-size*.72,size*.75);c.closePath();c.stroke();c.fill();c.restore()
}
const routeFor=sim=>sim.world.route(sim.p,sim.target(),1.78)
export function drawMap(canvas,sim){
 const c=canvas.getContext('2d'),width=canvas.width
 const {rooms,props,doors,logs,caches}=sim.stage,{s,p}=sim
 const left=min(...rooms.map(r=>r.x0)),right=max(...rooms.map(r=>r.x1))
 const front=max(...rooms.map(r=>r.z1)),back=min(...rooms.map(r=>r.z0))
 const unit=(width-66)/max(front-back,right-left)
 const X=x=>width/2+unit*(x-(left+right)/2),Y=z=>width/2-unit*(z-(front+back)/2)
 c.fillStyle='#08141e';c.fillRect(0,0,width,width)
 for(let i=0;i<width;i+=40){
  line(c,i,0,i,width,'#112432');line(c,0,i,width,i,'#112432')
 }
 for(const r of rooms){
  const x=X(r.x0),y=Y(r.z1),w=unit*(r.x1-r.x0),h=unit*(r.z1-r.z0)
  c.fillStyle=r===sim.zone?'#17424e':'#172e3d'
  c.fillRect(x,y,w,h)
 }
 for(const prop of props){
  c.fillStyle='#071723aa'
  c.fillRect(X(prop.x-prop.w/2),Y(prop.z+prop.d/2),unit*prop.w,unit*prop.d)
 }
 for(const b of sim.world.segments){
  const x=X(b.x),y=Y(b.z),v=b.axis==='x',d=b.len*unit/2
  line(c,x-(v?0:d),y-(v?d:0),x+(v?0:d),y+(v?d:0),'#73a1b4',3.6)
 }
 for(const d of doors){
  const x=X(d.x),y=Y(d.z),len=d.width*unit/2,v=d.axis==='x'
  if(d.lock&&!s.done[d.lock])line(c,x-(v?0:len),y-(v?len:0),x+(v?0:len),y+(v?len:0),red,6)
 }
 for(const r of rooms){
  const x=X((r.x0+r.x1)/2),y=Y((r.z0+r.z1)/2),vertical=r.x1-r.x0<=6
  c.save();c.translate(x,y)
  if(vertical)c.rotate(-PI/2)
  c.shadowColor='#000d';c.shadowBlur=6
  txt(c,r.name,0,vertical?-unit*1.52:0,24,r===sim.zone?'#ceffff':'#b0cbd9','center')
  c.restore()
 }
 const goal=sim.target()
 if(sim.goal.kind!=='defend'){
  c.setLineDash([10,9])
  c.strokeStyle=gold;c.lineWidth=3.4;c.beginPath();c.moveTo(X(p.x),Y(p.z))
  for(const t of [...routeFor(sim),goal])c.lineTo(X(t.x),Y(t.z))
  c.stroke();c.setLineDash([])
 }
 for(const [i,item] of caches.entries())if(!s.collected.includes(i)){
  const x=X(item.x),y=Y(item.z)
  circle(c,x,y,15,'#061a1d',true)
  line(c,x,y-9,x,y+9,sage,6);line(c,x-9,y,x+9,y,sage,6)
 }
 for(const log of logs){
  let x=X(log.x),y=Y(log.z)
  plate(c,x-13,y-15,26,30,'#091318',0)
  c.strokeStyle=s.logs.includes(s.index)?'#88afc4':white;c.lineWidth=3
  c.strokeRect(x-11,y-13,22,26)
  for(const j of [-6,0,6])line(c,x-6,y+j,x+5,y+j,c.strokeStyle,2)
 }
 if(sim.goal.kind==='nests'){
  for(const n of s.nests)if(n.hp>0)diamond(c,X(n.x),Y(n.z),17,red)
 }
 if(sim.goal.kind!=='defend')diamond(c,X(goal.x),Y(goal.z),22)
 for(const e of s.enemies)if(e.hp>0&&dist(e,p)<14)circle(c,X(e.x),Y(e.z),7,red,true)
 circle(c,X(p.x),Y(p.z),26,'#7ce4ff28',true);arrow(c,X(p.x),Y(p.z),p.yaw,ice,20)
}

function radar(c,sim,x,y,t,target){
 const {s,p}=sim
 c.save();c.translate(x,y)
 circle(c,0,0,53,'#03111dcc',true)
 circle(c,0,0,53,'#a8edff75',false,1.2)
 circle(c,0,0,27,'#b6efff38')
 const v=t%2/2
 circle(c,0,0,51*v,'rgba(127,229,244,'+(1-v)*.54+')',false,1.4)
 const bearing=q=>atan2(q.x-p.x,q.z-p.z)-p.yaw
 for(let i=0;i<36;i++){
  const a=TAU*i/36-p.yaw,d=i%9?49:45
  line(c,sin(a)*d,cos(a)*d,sin(a)*52,cos(a)*52,i%9?'#c1f0ff6b':white,i%9?1:1.7)
 }
 c.fillStyle='#9af1ff23';c.beginPath();c.moveTo(0,0)
 c.arc(0,0,50,-PI*.5-.68,-PI*.5+.68);c.closePath();c.fill()
 arrow(c,0,0,0,ice,8)
 if(target){
  let a=bearing(target),d=clamp(dist(p,target)*3.42,13,46)
  diamond(c,sin(a)*d,-cos(a)*d,6.8)
 }
 for(const e of s.enemies){
  let d=dist(e,p)
  if(d>15||e.hp<=0)continue
  let a=bearing(e),x=sin(a)*d*3.25,y=-cos(a)*d*3.25
  circle(c,x,y,7+sin(t*9),'#ff604b48',true)
  circle(c,x,y,e.kind==='b'?5.4:3.55,red,true)
 }
 c.restore()
}
function vitals(c,w,h,m,p){
 const x=m,y=h-m-62,col=p.hp>32?ice:red
 plate(c,x,y,195,62)
 line(c,x+1,y,x+1,y+62,col,2.3)
 const trace=[0,0,-3,4,-12,10,-3,0,0]
 for(let i=1;i<trace.length;i++)line(c,x+11+4*i,y+25+trace[i-1],x+15+4*i,y+25+trace[i],col,2)
 txt(c,String(p.hp),x+55,y+25,31,white,'left',mono,700)
 txt(c,'VITAL',x+178,y+25,13,col,'right',mono)
 for(let i=0;i<10;i++){
  let px=x+15+i*16.8
  c.fillStyle='#abc9d240';c.fillRect(px,y+47,14.5,4.2)
  c.fillStyle=col;c.fillRect(px,y+47,14.5*clamp(p.hp/10-i),4.2)
 }
 const g=guns[p.gun],ammo=p.ammo[p.gun],danger=ammo<g.mag*.23,ax=w-m-186
 plate(c,ax,y,186,62)
 for(const [i,key,cd] of [[0,'E',p.blinkCD],[1,'Q',p.parryCD]]){
  const left=ax+96*i
  plate(c,left,y-32,90,26)
  txt(c,key+'  '+(cd?cd.toFixed(1):i?'PARRY':'BLINK'),left+45,y-18,14,cd?'#afadb0':ice,'center',mono)
 }
 if(p.knife){
  txt(c,'F   /   KNIFE',ax+16,y+19,18,ice,'left',mono)
  txt(c,'発光部を狙って刺突',ax+16,y+43,14,white)
  return
 }
 txt(c,pad(ammo),ax+16,y+25,32,danger?red:white,'left',mono,700)
 txt(c,g.model+'  '+g.name,ax+171,y+17,12,g.color,'right',mono,700)
 txt(c,p.reload?'再装填中':g.type,ax+171,y+34,13,white,'right')
 c.fillStyle='#cdd6d83f';c.fillRect(ax+16,y+47,155,4.2)
 c.fillStyle=p.reload?ice:danger?red:g.color;c.fillRect(ax+16,y+47,155*(p.reload?1-p.reload/g.reload:ammo/g.mag),4.2)
}
function reticle(c,x,y,p){
 c.save();c.translate(x,y)
 if(p.hurt>0){
  c.save();c.rotate(p.damageFrom-p.yaw)
  c.strokeStyle='rgba(254,64,37,'+clamp(p.hurt*2.65)+')';c.lineWidth=5
  c.beginPath();c.arc(0,0,97,-PI*.5-.4,-PI*.5+.4);c.stroke();c.restore()
 }
 const g=guns[p.gun]
 c.shadowBlur=3;c.shadowColor='#000'
 let gap=5+5*p.moving+12*p.recoil+2*p.run+(p.gun===2?4:0)
 if(!p.reload){
  for(let i=0;i<4;i++){
   c.rotate(PI*.5)
   if(p.aim<.96){
    c.globalAlpha=1-p.aim
    line(c,0,-gap,0,-gap-6,'#061725bb',3.25)
    line(c,0,-gap,0,-gap-6,white,1.65)
   }
  }
  c.globalAlpha=1
  circle(c,0,0,p.aim>.8?3.45:2.4,'#001219d8',true);circle(c,0,0,p.aim>.8?2.07:1.45,p.aim>.8?g.color:white,true)
 }else{
  c.lineWidth=2.7;c.strokeStyle=ice;c.beginPath();c.arc(0,0,12,-PI/2,-PI/2+TAU*(1-p.reload/g.reload));c.stroke()
 }
 if(p.hit>0||p.kill>0){
  const gap=p.kill>0?7:10
  for(let i=0;i<4;i++){
   c.rotate(PI*.5)
   line(c,gap,gap,gap+6,gap+6,p.kill>0?red:p.critical?gold:white,p.kill>0?3:2)
  }
 }
 c.restore()
}

function caption(c,text,x,y,size,color=white,key=''){
 c.font='600 '+size+'px '+jp
 const width=c.measureText(text).width+(key?68:32)
 const h=size+22
 plate(c,x-width/2,y-h/2,width,h)
 if(key){
  const start=x-width/2+12
  plate(c,start,y-13,27,26,color,3)
  txt(c,key,start+13.5,y,17,'#07151b','center',mono)
 }
 txt(c,text,x+(key?16:0),y,size,color,'center')
}
function comms(c,msg,w,h,m){
 const maxWidth=min(w-530,634),size=17
 c.font='600 '+size+'px '+jp
 const lines=['']
 for(const ch of msg.text){
  const i=lines.length-1
  if(c.measureText(lines[i]+ch).width>=maxWidth&&!('。、？！」'.includes(ch)))lines.push(ch)
  else lines[i]+=ch
 }
 const bw=max(218,...lines.map(l=>c.measureText(l).width))+40
 // Keep the radio text between the vitals and the physical weapon readout.
 const x=max(m+213,min((w-bw)*.5,w*.67-bw)),y=h-m-44-24*lines.length
 c.save()
 c.globalAlpha=clamp(msg.t*3)
 plate(c,x,y,bw,44+24*lines.length,'#07111ceb')
 line(c,x+1,y,x+1,h-m,ice,2)
 for(let i=0;i<9;i++){
  let dy=2+abs(sin(i*1.14+msg.t*14))*5
  line(c,x+17+i*3,y+18-dy,x+17+i*3,y+18+dy,ice,1.55)
 }
 txt(c,msg.speaker,x+54,y+18,13,ice)
 lines.forEach((l,i)=>txt(c,l,x+17,y+43+i*24,size))
 c.restore()
}
function gunsList(c,s,w,y){
 c.save();c.globalAlpha=clamp(s.p.showGuns*3.85)
 const x=w*.5-225
 for(const [i,g] of guns.entries()){
  const active=!s.p.knife&&i===s.p.gun,have=i<s.unlocked,l=x+113*i
  plate(c,l,y,109,33,active?g.color:dark,4)
  txt(c,i+1,l+11,y+17,14,active?'#0b1117':have?g.color:'#afc2cc','left',mono)
  txt(c,have?g.name:'未入手',l+66,y+17,13,active?'#0b1117':have?white:'#afc2cc','center',have?mono:jp)
 }
 c.restore()
}

export class Hud{
 constructor(canvas,settings){
  this.canvas=canvas;this.ctx=canvas.getContext('2d')
  this.settings=settings;this.v=new Vector3()
  this.resize()
 }
 resize(){
  const px=min(devicePixelRatio,2)
  this.canvas.width=innerWidth*px;this.canvas.height=innerHeight*px
  const scale=clamp(min(innerWidth/1390,innerHeight/780),.85,1.72)
  const k=min(scale,innerWidth/995,innerHeight/585)*px
  this.ctx.setTransform(k,0,0,k,0,0)
  this.w=this.canvas.width/k;this.h=this.canvas.height/k
 }
 guidance(sim){
  if(sim.goal.kind==='defend'&&!sim.hunt)return null
  const target=sim.target(),t=sim.s.time
  if(this.sim!==sim||this.goal!==target||this.next<t||this.door!==sim.world.doorKey){
   this.sim=sim;this.goal=target;this.door=sim.world.doorKey;this.next=t+.32
   const route=routeFor(sim)
   this.via=route.length>2?route.slice(1,-1).find(p=>dist(p,sim.p)>1.72):null
  }
  return this.via&&dist(sim.p,this.via)>.65?this.via:target
 }
 project(camera,o,y){
  const v=this.v.set(o.x,y,-o.z).applyMatrix4(camera.matrixWorldInverse)
  if(v.z>-.01)return false
  v.applyMatrix4(camera.projectionMatrix)
  if(abs(v.x)>.91||abs(v.y)>.78)return false
  return {x:this.w*(v.x+1)*.5,y:this.h*(1-v.y)*.5}
 }
 waypoint(c,sim,goal,camera,m,reach){
  const {s,p,stage}=sim,w=this.w,h=this.h
  if(goal&&!reach){
   let q=this.project(camera,goal,goal===this.via?1.77:sim.goal.kind==='boss'?3.73:2.18)
   const distance=Math.ceil(dist(goal,p)),angle=atan2(goal.x-p.x,goal.z-p.z)-p.yaw
   c.save()
   c.globalAlpha=p.aim>.4?.22:.95
   if(q){
    const boss=sim.goal.kind==='boss'
    if(!boss||goal===this.via){
     if(abs(q.x-w/2)<55&&abs(q.y-h/2)<55)q.y=h/2-67
     diamond(c,q.x,q.y,15)
     plate(c,q.x-23,q.y+17,46,20,'#091923d5',3)
     txt(c,distance+' m',q.x,q.y+27,13,gold,'center',mono)
    }
   }else{
    const a=sin(angle)>=0?1:-1,x=a>0?w-m-29:m+29,y=h*.47
    plate(c,x-28,y-19,56,49,dark,4)
    arrow(c,x,y-3,a*PI*.5,gold,8)
    txt(c,distance+' m',x,y+17,14,gold,'center',mono)
   }
   c.restore()
  }
  for(const log of stage.logs)if(dist(log,p)<8.5&&dist(log,p)>2.4&&!s.logs.includes(s.index)){
   let q=this.project(camera,log,1.88)
   if(q)caption(c,'記録',q.x,q.y,13,ice)
  }
 }
 draw(sim,camera){
  const c=this.ctx,{p,s,stage}=sim,t=s.time
  const w=this.w,h=this.h,m=Math.round(min(w,h)*.042),cx=w/2,cy=h/2
  c.clearRect(0,0,w,h)
  const intro=sim.intro
  if(intro){
   const f=clamp(min(intro.age,intro.emerge-intro.age)*2)
   c.fillStyle='#050406';c.fillRect(0,0,w,h*.098*f);c.fillRect(0,h-h*.098*f,w,h*.098*f)
   c.save();c.globalAlpha=f*clamp(intro.age-3.6)
   txt(c,'E C H O    /    擬 声 体',cx,h*.95,22,'#ffb198','center')
   c.restore();return
  }
  if(p.warp||p.guard||p.stop){
   const power=p.warp/dash.trail||p.stop/parry.stop||guardPose(p)
   c.save();c.translate(cx,cy)
   for(let i=0;i<52;i++){
    c.rotate(TAU/52)
    const r=h*(.28+(i*7%11)*.018)
    c.globalAlpha=power*.61
    line(c,r,0,r+h*.35*power,0,p.warp?ice:gold,i%3+1)
   }
   c.restore()
   if(p.stop){
    const f=1-p.stop/parry.stop
    c.save();c.globalAlpha=clamp((1-f)*4)
    c.fillStyle='rgba(22,63,78,.24)';c.fillRect(0,0,w,h)
    c.translate(cx,cy);c.rotate(-.26)
    for(let i=-1;i<=1;i++){
     const a=(1-f)**3*5*i
     line(c,-w*.42*f,a,w*.42*f,a,i?ice:white,(1-f)*4)
    }
    circle(c,0,0,36+156*Math.sqrt(f),gold,false,4*(1-f))
    c.restore()
    txt(c,'P A R R Y    /    反撃',cx,cy+79,18,gold,'center')
   }
   if(p.guard)circle(c,cx,cy,35+20*p.guard,ice,false,3)
  }
  for(const e of s.enemies){
   if(!e.disabled||e.kind==='b')continue
   const q=this.project(camera,e,e.y+forms[e.kind].half+.14)
   if(q)txt(c,'×2   '+e.disabled.left.toFixed(1)+'s',q.x,q.y,16,gold,'center',mono,700)
  }
  const placed=[]
  for(const hit of sim.numbers.values()){
   const q=this.project(camera,hit.pos,hit.pos.y)
   if(!q||placed.length>=9)continue
   const age=t-hit.time,crit=hit.grade==='critical',weak=hit.grade==='weak'
   const x=clamp(q.x+39,62,w-62)
   let y=q.y-44-age*48
   while(placed.some(v=>abs(v.x-x)<111&&abs(v.y-y)<37))y-=38
   if(y<46)continue
   placed.push({x,y})
   c.save();c.globalAlpha=clamp((1-age)*4);c.shadowColor='#060608';c.shadowBlur=5
   txt(c,(crit?'✦ ':weak?'◇ ':'')+hit.total,x,y,(crit?34:weak?29:23)+7*clamp(1-age*7),crit?'#ff806a':weak?'#ffdc68':white,'center',mono,800)
   c.restore()
  }
  if(p.hurt>0||p.hp<55){
   const blood=c.createRadialGradient(cx,cy,h*.29,cx,cy,w*.58)
   const alpha=clamp(p.hurt*1.15+clamp((55-p.hp)/55)*(.38+.068*sin(t*5)),0,.76)
   blood.addColorStop(0,'rgba(185,15,0,0)');blood.addColorStop(1,'rgba(205,30,0,'+alpha+')')
   c.fillStyle=blood;c.fillRect(0,0,w,h)
  }
  const width=max(252,sim.objective.length*16+56)
  plate(c,m,m,width,68)
  line(c,m+1,m,m+1,m+68,gold,2.4)
  txt(c,'DECK '+stage.deck,m+16,m+19,13,ice,'left',mono)
  txt(c,stage.title+'　/　'+sim.zone.name,m+88,m+19,13,'#c9dee7')
  diamond(c,m+21,m+46,10.6)
  txt(c,sim.objective,m+42,m+46,16)
  if(s.saved>0||s.time<14&&s.index===0){
   c.save();c.globalAlpha=clamp((s.saved>0?s.saved:14-s.time)*3)
   const saved=s.saved>0
   plate(c,m,m+73,saved?143:130,27,'#0b1722bd',4)
   txt(c,saved?'✓　オートセーブ':'TAB　マップ・記録',m+12,m+86,13,saved?ice:white)
   c.restore()
  }
  const left=sim.remaining
  if(left.total){
   const label=left.pending?'増援待機 '+left.pending:left.alive?'交戦中':'死亡確認中'
   plate(c,m,m+105,198,27)
   txt(c,'室内 '+left.total+'　／　'+label,m+12,m+119,13,left.alive?gold:ice)
  }
  const boss=s.enemies.find(e=>e.kind==='b')
  if(boss&&boss.hp>0){
   const bw=min(357,w*.29)
   plate(c,cx-bw*.5,m,bw,48)
   const label=boss.dive?boss.dive.warning?'隆起　／　回避':'潜行中':
    boss.disabled?'無防備  ×2    '+boss.disabled.left.toFixed(1)+'s':forms.b.name
   txt(c,label,cx,m+17,15,boss.dive?red:boss.disabled?gold:white,'center')
   c.fillStyle=gold;c.fillRect(cx-bw*.5+11,m+41,(bw-22)*(boss.weakTotal||0)/(forms.b.hp*forms.b.breakRatio),2.5)
   c.fillStyle='#ccd4e02b';c.fillRect(cx-bw*.5+11,m+33,bw-22,5)
   c.fillStyle=red;c.fillRect(cx-bw*.5+11,m+33,(bw-22)*boss.hp/forms.b.hp,5)
  }
  const reach=sim.near(),goal=this.guidance(sim)
  radar(c,sim,w-m-56,m+56,t,goal)
  this.waypoint(c,sim,goal,camera,m,reach?.kind==='goal')
  const reward=s.reward
  if(reward&&t-reward.time<5.4){
   const gun=guns[reward.gun],alpha=clamp((5.4-(t-reward.time))*2.4)
   c.save();c.globalAlpha=alpha
   const bw=436,top=m+61-8*(1-clamp((t-reward.time)*5))
   plate(c,cx-bw/2,top,bw,90,'#081523ed')
   line(c,cx-bw/2,top,cx+bw/2,top,gun.color,2)
   txt(c,'新装備　／　'+gun.model+'  '+gun.name+'　'+gun.type,cx,top+20,17,gun.color,'center')
   txt(c,stage.unlock.reason,cx,top+45,14,'#cde2ea','center')
   txt(c,gun.hint,cx,top+68,14,white,'center')
   c.restore()
  }
  if(s.cue?.t>0&&this.settings.captions){
   const cue=s.cue,offset=atan2(cue.x-p.x,cue.z-p.z)-p.yaw
   const dir=['天井','床下'].includes(cue.dir)?cue.dir:cos(offset)<-.51?'背後':cos(offset)>.86?'前方':sin(offset)<0?'左側':'右側'
   caption(c,dir+'　 '+cue.text,cx,h*.333,15,'#ffb181')
  }
  if(reach)caption(c,reach.action,cx,stage.unlock?.after===reach.target.id?h*.236:cy+h*.138,17,reach.kind==='locked'?'#ffc495':reach.kind==='log'?ice:gold,reach.kind==='locked'?'':'G')
  if(s.toast?.t>0)caption(c,s.toast.text,cx,p.showGuns>0?min(h*.697,h-m-167):h*.705,15,white)
  reticle(c,cx,cy,p)
  vitals(c,w,h,m,p)
  if(p.showGuns>0)gunsList(c,s,w,h-m-140)
  const msg=s.messages.at(-1)
  if(msg?.t>0)comms(c,msg,w,h,m)
 }
}
