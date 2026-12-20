import {rate,renderCue,variations,takeBuffer} from './foley.js'
import {Acoustics,gainNode,outputStage,position,locate,threats} from './acoustics.js'
import {auditions} from './auditions.js'
import {signals} from './samples.js'
import {seeded,dist,min,max,sin} from './space.js'

const levels={
 rifle:.864,chain:.56,tail:.335,laser:.84,rocket:.78,blast:.83,spin:.35,
 step:.412,stepGrate:.397,land:.49,jump:.36,casing:.66,ricochet:.63,hit:.51,break:.66,
 reload0:.47,reload1:.49,reload2:.52,reload3:.54,bolt:.487,swap:.433,knock:.67,
 growl:.67,clatter:.72,howl:.66,rattle:.71,shrill:.79,vent:.73,snarl:.67,stomp:.65,
 door:.63,crane:.66,power:.57
}
const distant=new Set(['rifle','laser','rocket','chain','blast','vent','slam','howl'])
// Shared by one-shot effects and music notes. Permanent ambience has a fixed graph.
const voiceLimit=24
const cues=[...signals,...Object.keys(variations)].flatMap(name=>
 Array.from({length:variations[name]??1},(_,i)=>[name,i]))
export class Soundscape{
 constructor(settings,bank=__SOUND_BANK__){
  this.settings=settings
  this.sources=new Set();this.buffers=new Map();this.r=seeded(920)
  this.mode='title';this.next=0;this.beat=0
  this.bank=bank;this.ready=new Map();this.last=new Map()
  this.cooldowns=new Map();this.voices=new Set();this.loops=new Map()
  this.foot=1;this.lastShot=-1
 }
 warm(){
  if(this.warming||this.warmed)return
  if(typeof Worker==='undefined'||typeof __SOUND_WORKER__==='undefined')return this.prepareAll()
  this.warming=true
  const url=URL.createObjectURL(new Blob([__SOUND_WORKER__],{type:'text/javascript'}))
  try{
   const worker=new Worker(url,{name:'ISANA audio'})
   worker.onmessage=({data})=>{
    if(!data){URL.revokeObjectURL(url);this.warmed=true;return}
    this.prepare(data.key,data.pcm)
   }
   worker.onerror=e=>{e.preventDefault();URL.revokeObjectURL(url);worker.terminate();this.prepareAll()}
   worker.postMessage({queue:cues,bank:this.bank})
  }catch{URL.revokeObjectURL(url);this.prepareAll()}
 }
 prepareAll(){
  for(const [name,i] of cues){
   const key=name+':'+i
   if(!this.buffers.has(key)&&!this.ready.has(key))this.prepare(key,renderCue(this.bank,name,i))
  }
  this.warmed=true
 }
 prepare(key,pcm){
  if(this.buffers.has(key))return
  if(!this.ctx){this.ready.set(key,pcm);return}
  const b=this.ctx.createBuffer(1,pcm.length,rate)
  b.copyToChannel(pcm,0)
  this.buffers.set(key,b)
  this.ready.delete(key)
 }
 resume(){
  const ctx=this.ctx
  if(ctx?.state==='suspended'||ctx?.state==='interrupted')ctx.resume().catch(()=>{})
 }
 start(context=null){
  if(this.ctx){this.resume();return}
  if(!context&&!window.AudioContext)return
  const ctx=this.ctx=context||new AudioContext({latencyHint:'interactive'})
  for(const [key,pcm] of this.ready)this.prepare(key,pcm)
  if(!this.warming&&!this.warmed)this.prepareAll()
  this.main=gainNode(ctx,outputStage(ctx),0)
  this.sfx=gainNode(ctx,this.main,0);this.music=gainNode(ctx,this.main,0)
  this.env=gainNode(ctx,this.music,1);this.drama=gainNode(ctx,this.env,.001)
  this.ambience=gainNode(ctx,this.env,1)
  this.drive=gainNode(ctx,this.sfx,0)
  this.rooms=new Acoustics(ctx,this.bank,this.sfx)
  this.motor=this.loop('turbine',this.drive,.22,.73)
  this.feed=this.loop('ratchet',this.drive,.34,.46)
  this.bed()
  this.apply()
  if(!context)this.resume()
 }
 change(g,v,fade=.044){
  if(!g||!this.ctx)return
  g.gain.setTargetAtTime(v,this.ctx.currentTime,fade)
 }
 apply(){
  if(!this.ctx)return
  this.change(this.main,this.settings.muted?0:this.settings.master*.86)
  this.change(this.sfx,this.settings.effects)
  this.change(this.music,this.settings.music*.87)
  if(this.settings.muted)this.silenceEvents()
 }
 setMode(mode){
  if(this.previewing&&mode!=='settings')this.stopPreview()
  this.mode=mode
  this.change(this.env,['pause','log','settings','map','controls','transcript','gear','load','confirm'].includes(mode)?.29:1,.24)
  if(mode!=='play'){
   this.change(this.drive,0)
   this.change(this.drama,.001)
   this.change(this.ambience,1)
  }
  if(mode==='pause'||mode==='title')this.silenceEvents()
 }
 stopVoice(v,t){
  if(!v||v.end<=t)return
  // Fade an in-flight voice. A scheduled one can be cancelled before it starts.
  if(t<=v.start)v.end=t
  else{v.gain.gain.setTargetAtTime(0,t,.004);v.end=min(v.end,t+.023)}
  v.src.stop(v.end)
 }
 silenceEvents(){
  for(const v of this.sources)this.stopVoice(v,this.ctx.currentTime)
  this.sources.clear();this.cooldowns.clear();this.lastShot=-1;this.tail=null;this.reload=null
 }
 stopPreview(){
  this.silenceEvents()
  this.previewing=false
  this.rooms?.select(this.sim?.zone.kind??'hall',true)
 }
 preview(id){
  const entry=auditions[id]
  if(!entry||!this.ctx||this.settings.muted)return
  this.silenceEvents()
  this.previewing=true
  this.rooms.select(entry.room,true)
  // Same sequence and same takes in both test rooms.
  const random=this.r,last=this.last,foot=this.foot
  this.r=seeded(39135);this.last=new Map();this.foot=1
  const t=this.ctx.currentTime+.047
  for(const [offset,name,level,pan] of [...entry.events].sort((a,b)=>a[0]-b[0])){
   this.play(name,null,level,t+offset,pan)
  }
  this.r=random;this.last=last;this.foot=foot
 }
 buffer(name){
  const n=variations[name]??1
  const last=this.last.get(name)
  let i=Math.floor(this.r()*(last===undefined?n:max(1,n-1)))
  if(n>1&&last!==undefined&&i>=last)i++
  if((name==='rifle'||name==='chain')&&last!==undefined&&i%4===last%4)i=(i+1)%n
  this.last.set(name,i)
  const key=name+':'+i
  // A first click can arrive while the worker is still preparing this take.
  if(!this.buffers.has(key))this.prepare(key,renderCue(this.bank,name,i))
  return this.buffers.get(key)
 }
 hasRoom(t,limit){
  // Count future starts too, but allow sequential cues in a scheduled preview.
  for(const v of this.voices)if(v.end>t&&v.end>v.start&&--limit===0)return false
  return true
 }
 play(name,pos=null,level=1,when=null,stereo=0){
  const ctx=this.ctx
  if(!ctx||this.settings.muted||level<=0)return
  if(pos&&this.sim&&dist(pos,this.sim.p)>33)return
  const auto=name==='rifle'||name==='chain'
  let t=when??ctx.currentTime
  if(t+1e-6<(this.cooldowns.get(name)??0))return
  const secondary=threats.has(name)||pos||name==='casing'||name==='tail'
  if(!this.hasRoom(t,secondary?voiceLimit-4:voiceLimit))return
  if(auto){
   // Keep two simulation ticks delivered by one slow frame from stacking
   // their transients on the same sample, without queuing a late burst.
   const gap=name==='rifle'?.097:.05
   if(when===null&&this.lastGun===name)t=max(t,min(t+.09,this.lastShot+gap*.94))
   this.stopVoice(this.tail,t)
   this.lastShot=t;this.lastGun=name
  }
  const cooldown=(auto||name==='tail') ? .04 : .06
  this.cooldowns.set(name,t+cooldown)
  if(name==='swap'||name.startsWith('reload'))this.stopVoice(this.reload,t)
  if(name==='step'||name==='stepGrate'){this.foot*=-1;stereo=this.foot*.092}
  const src=ctx.createBufferSource();src.buffer=this.buffer(name)
  const timing=name.startsWith('reload')||name==='knock'
  src.playbackRate.value=timing?1:1+(this.r()-.5)*(auto?.058:variations[name]?.105:.024)
  const gain=gainNode(ctx,this.sfx,(levels[name]??.722)*level)
  const v={src,pos,gain,name,pan:null,start:t,threat:threats.has(name)}
  position(v,src,this.sim,stereo)
  if(variations[name]){
   // Electronic UI/communications stay dry inside the helmet.
   const amount=distant.has(name)?1.09:v.threat?.82:name.startsWith('reload')?.34:name==='tail'?.87:.61
   v.send=gainNode(ctx,this.rooms.input,amount)
   gain.connect(v.send)
  }
  v.end=t+src.buffer.duration/src.playbackRate.value
  this.sources.add(v);this.voices.add(v)
  src.onended=()=>{
   src.disconnect();v.pan?.disconnect();v.stereo?.disconnect();v.direct?.disconnect()
   v.filter?.disconnect();v.send?.disconnect();gain.disconnect()
   this.sources.delete(v);this.voices.delete(v)
   if(this.tail===v)this.tail=null
   if(this.reload===v)this.reload=null
  }
  src.start(t)
  if(auto)this.tail=this.play('tail',null,name==='chain'?.83:1,t+(name==='chain'?.084:.131))
  if(name.startsWith('reload'))this.reload=v
  return v
 }
 loop(key,bus,speed,volume,stereo=0){
  const ctx=this.ctx,src=ctx.createBufferSource()
  if(!this.loops.has(key))this.loops.set(key,takeBuffer(ctx,this.bank,key))
  src.buffer=this.loops.get(key)
  src.loop=true;src.playbackRate.value=speed
  const pan=ctx.createStereoPanner();pan.pan.value=stereo
  src.connect(pan);pan.connect(gainNode(ctx,bus,volume));src.start()
  return src
 }
 bed(){
  const ctx=this.ctx
  this.loop('fan',this.ambience,.846,.071,-.66)
  this.loop('fan',this.ambience,.913,.064,.66)
  this.systems=gainNode(ctx,this.ambience,.026)
  this.loop('turbine',this.systems,.37,1,.26)
  this.loop('motor',this.systems,.198,.53,-.5)
  for(const hz of [36.71,48.99,49.318,73.416,147.14]){
   const osc=ctx.createOscillator();osc.frequency.value=hz
   const g=gainNode(ctx,this.ambience,hz>100?.006:.022)
   osc.connect(g);osc.start()
  }
 }
 note(bus,t,freq,end,volume,dur,attack=.008,stereo=0,type='sine'){
  if(!this.hasRoom(t,voiceLimit-8))return
  const ctx=this.ctx,q=ctx.createOscillator(),g=ctx.createGain(),pan=ctx.createStereoPanner()
  q.type=type;q.frequency.setValueAtTime(freq,t);q.frequency.exponentialRampToValueAtTime(end,t+dur)
  pan.pan.value=stereo
  g.gain.setValueAtTime(.00001,t);g.gain.linearRampToValueAtTime(volume,t+attack)
  g.gain.exponentialRampToValueAtTime(.00001,t+dur)
  q.connect(pan);pan.connect(g);g.connect(bus)
  const voice={start:t,end:t+dur+.006}
  this.voices.add(voice)
  q.onended=()=>{q.disconnect();pan.disconnect();g.disconnect();this.voices.delete(voice)}
  q.start(t);q.stop(voice.end)
 }
 schedule(t,k){
  const r=this.r,i=this.sim?.s.index||0,base=[73.416,65.406,55,48.99,73.416][i]
  if(k%16===0){
   const f=base*[1,.75,.8899,.667][Math.floor(k/16)%4]
   for(let [j,m] of [1,1.496,2.003,3.001,4.493].entries()){
    this.note(this.env,t+.135*j,f*m*.997,f*m,.048/(1+.29*j),8.71,1.77,.4*sin(j*3.54),'triangle')
   }
  }
  if(k%4===0||r()>.76){
   const f=base*[8,9,12,16,18,24][Math.floor(r()*6)],pan=(r()-.5)*1.62
   const level=r()*.028+.025
   this.note(this.env,t,f,f,level,.219,.004,pan)
   if(r()>.55)this.note(this.env,t+.091,f*1.501,f*1.5,level*.791,.124,.003,pan)
   this.note(this.env,t+.326,f,f,level*.19,.63,.009,-pan)
  }
  if(k%8===3&&r()>.44){
   const stereo=(r()-.5)*1.45
   for(let j=0;j<6;j++){
    let f=base*(8+Math.floor(r()*18))
    this.note(this.env,t+j*.061,f,f,.012,.062,.002,stereo)
   }
  }
  if(k%2===0){
   const f=k%8?base*.749:base
   this.note(this.drama,t,2*f,.6*f,.25,.461,.003,0,'triangle')
   this.note(this.drama,t+.158,f*1.3,f,.094,.244,.012,-.29)
  }
 }
 update(sim){
  this.sim=sim
  if(!this.ctx||this.ctx.state==='suspended')return
  const t=this.ctx.currentTime
  if(t>this.next+.36)this.next=t+.017
  while(this.next<t+.34){this.schedule(this.next,this.beat++);this.next+=.318}
  if(this.mode!=='play'||!sim)return
  const {s,p}=sim
  const danger=s.enemies.some(e=>dist(e,p)<11)
  this.change(this.drama,danger?.67:p.hp<=27?.46:.001,.38)
  this.change(this.drive,p.spool*.34,.046)
  this.motor.playbackRate.setTargetAtTime(.22+1.36*p.spool,t,.051)
  this.feed.playbackRate.setTargetAtTime(.29+1.41*p.spool,t,.031)
  this.rooms.select(sim.zone.kind)
  this.change(this.systems,({core:.097,aux:.054,freight:.044,bunks:.008,cargo:.046,fault:.083})[sim.zone.kind]??.026,.61)
  const busy=t-this.lastShot<.18
  this.change(this.ambience,busy?.63:danger?.78:1,busy?.048:.37)
  for(let v of this.sources)locate(v,sim)
 }
}
