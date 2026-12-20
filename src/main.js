import { stages } from './campaign.js'
import { Simulation } from './simulation.js'
import { Archive,defaults } from './storage.js'
import { ShipView,panorama } from './view.js'
import { Soundscape } from './audio.js'
import { Hud } from './hud.js'
import { Controls } from './input.js'
import { Film } from './film.js'
import { buildPanel,format } from './panels.js'
import { seeded,clamp,min } from './space.js'

const el=id=>document.getElementById(id)
const step=1/100

function skyDust(){
 const r=seeded(801)
 for(let i=0;i<97;i++){
  let star=document.createElement('i'),d=r()*1.7+.35
  star.style.cssText='left:'+r()*100+'%;top:'+r()*100+'%;width:'+d+'px;height:'+d+'px;animation-delay:-'+r()*8+'s'
  el('dust').appendChild(star)
 }
}
class Game{
 constructor(){
  this.archive=new Archive()
  this.settings=this.archive.settings
  this.menu=el('menu')
  this.canvas=el('world')
  this.hud=new Hud(el('hud'),this.settings)
  this.audio=new Soundscape(this.settings)
  this.audio.warm()
  this.controls=new Controls(this)
  this.stack=[]
  this.tab=0;this.mode='title';this.busy=false;this.sim=null
  this.pausedAt=0;this.lastFrame=0;this.acc=0
  skyDust()
  const planet=new Image()
  planet.src=panorama;planet.alt=''
  el('space').appendChild(planet)
  el('game').addEventListener('click',e=>{
   const node=e.target.closest('button[data-action]')
   if(node&&!node.disabled){e.preventDefault();this.act(node.dataset.action)}
  })
  this.menu.addEventListener('input',e=>this.setting(e.target))
  window.addEventListener('resize',()=>{
   this.hud.resize()
   if(this.view)this.view.resize()
   if(this.sim&&!this.cinematic&&this.mode!=='play')this.view.render(this.sim.s.time,0)
  })
  document.addEventListener('fullscreenchange',()=>{if(this.mode==='title')buildPanel(this)})
  this.canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault()
   this.fail(new Error('3D 描画が中断されました。ページを再読み込みして「つづきから」を選んでください。'))
  })
  this.modeTo('title')
  if(!this.archive.persisted)this.notify('保存領域を使用できません。このタブを閉じると進行状況が失われます。',6400)
  this.lastFrame=performance.now()
  this.loop=t=>{
   const dt=Math.min(.25,Math.max(0,(t-this.lastFrame)*.001))
   this.lastFrame=t
   try{
    if(!document.hidden&&!this.busy&&!this.stopped)this.frame(dt)
    this.raf=requestAnimationFrame(this.loop)
   }catch(e){this.fail(e)}
  }
  this.raf=requestAnimationFrame(this.loop)
 }
 get cinematic(){return this.mode==='intro'||this.mode==='ending'}
 modeTo(mode){
  this.mode=mode;document.body.dataset.mode=mode
  const film=this.cinematic,play=mode==='play'
  el('status').hidden=true
  this.menu.hidden=film||play
  el('hud').hidden=!play
  el('cinema').hidden=!film
  el('space').classList.toggle('planet',mode==='win')
  el('space').hidden=el('dust').hidden=!!this.sim&&!['win','clear'].includes(mode)
  if(!film&&!play)this.controls.release()
  if(!this.menu.hidden){
   this.menu.setAttribute('aria-label',mode==='title'?'メインメニュー':'ゲームメニュー')
   buildPanel(this)
  }else document.activeElement?.blur()
  this.audio.setMode(mode)
  this.lastFrame=performance.now();this.acc=0
 }
 open(mode){
  if(this.mode==='play')this.pausedAt=performance.now()
  this.stack.push(this.mode)
  this.modeTo(mode)
 }
 pause(){
  if(this.busy||!this.sim?.active)return
  this.pausedAt=performance.now()
  this.stack=[]
  this.modeTo('pause')
 }
 resume(){
  if(!this.sim?.active)return
  this.stack=[]
  this.controls.reset()
  this.modeTo('play')
  this.controls.lock()
 }
 back(){
  if(this.busy)return
  if(this.mode==='pause'){this.resume();return}
  if(!this.stack.length)return
  const target=this.stack.pop()
  if(target==='play')this.resume()
  else this.modeTo(target)
 }
 notify(message,ms=2600){
  const status=el('status')
  status.textContent=message;status.hidden=false
  clearTimeout(this.statusTimer)
  this.statusTimer=setTimeout(()=>{status.hidden=true},ms)
 }
 setting(node){
  const k=node.dataset.key
  if(!Object.hasOwn(defaults,k))return
  if(node.type==='range'){
   node.style.setProperty('--pct',(node.value-node.min)/(node.max-node.min)*100+'%')
   node.parentElement.querySelector('output').textContent=format(k,node.value)
  }
  this.settings[k]=node.type==='range'?Number(node.value):node.type==='checkbox'?node.checked:node.value
  this.apply(k)
 }
 apply(k){
  this.archive.saveSettings()
  this.audio.apply()
  if(!k||k==='quality')this.view?.resize()
  if(this.sim&&(!k||['quality','fov','shake','flicker'].includes(k)))this.view.render(this.sim.s.time,0)
 }
 confirm(title,body,ok){
  this.confirmTitle=title;this.confirmBody=body;this.confirmAction=ok
  this.open('confirm')
 }
 save(id,sim=this.sim){
  const stored=this.archive.save(id,sim)
  if(id==='manual')this.notify(stored?'現在の進行をセーブしました':'一時保存しました。このタブを閉じると消えます。')
  else if(!stored)this.notify('保存領域が利用できないため、このタブ内に一時保存しています。')
 }
 fail(e){
  this.stopped=true
  this.controls.release()
  this.audio.silenceEvents()
  const box=el('error')
  box.textContent='ゲームの起動・描画に失敗しました。\n'+e.message+'\n\nWebGL 2 とハードウェア アクセラレーションが有効な Edge または Chrome でお試しください。'
  box.hidden=false
  console.error(e)
 }
 start(sim,opening=false){
  if(this.busy)return
  this.busy=true
  el('game').classList.add('busy')
  this.stack=[];this.pending=null;this.confirmAction=null
  this.controls.reset()
  this.controls.lock()
  this.audio.silenceEvents()
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   try{
    this.view??=new ShipView(this.canvas,this.settings)
    this.view.load(sim)
    this.sim=sim
    this.audio.update(sim)
    // Compile and upload everything before the first encounter or cinematic.
    this.view.render(sim.s.time,0)
    this.modeTo(opening?'intro':'play')
    this.save('auto')
    if(opening){
     this.film=new Film(false,sim)
     this.film.play(this,0)
    }else{
     this.audio.play(sim.s.time>0?'open':'boot',null,.75)
     this.hud.draw(sim,this.view.camera)
    }
    this.lastFrame=performance.now()
   }catch(e){this.fail(e)}
   finally{this.busy=false;el('game').classList.remove('busy')}
  }))
 }
 newStage(i){
  if(!(i>=0&&i<=this.archive.unlocked))return
  const action=()=>this.start(new Simulation(i),i===0)
  if(this.archive.last())this.confirm(i===0?'はじめから遊びますか？':'「'+stages[i].title+'」から開始しますか？',
   'オートセーブを上書きします。手動セーブと解放済みのチャプターは残ります。',action)
  else action()
 }
 restore(slot){
  if(slot)this.start(Simulation.restore(slot.state))
  else this.notify('有効なセーブが見つかりません。')
 }
 toTitle(){
  this.pending=null;this.film=null;this.stack=[]
  this.view?.clear()
  this.sim=this.hud.sim=this.hud.goal=this.audio.sim=null
  this.modeTo('title')
 }
 act(action){
  if(this.busy||this.stopped)return
  const [name,arg]=action.split(':')
  this.audio.start()
  if(!['mute','skip','soundtest','accept','new','back','resume','save'].includes(name))this.audio.play('ping',null,.75)
  switch(name){
   case 'mute':
    this.settings.muted=!this.settings.muted;this.apply('muted')
    if(this.mode==='title'||this.mode==='settings')buildPanel(this)
    else this.notify(this.settings.muted?'消音しました':'消音を解除しました',1100)
    break
   case 'full':
    if(document.fullscreenElement)document.exitFullscreen()
    else document.documentElement.requestFullscreen().catch(()=>this.notify('F11 キーでも全画面に切り替えられます。'))
    break
   case 'skip':this.skip();break
   case 'new':this.newStage(0);break
   case 'choose':this.newStage(Number(arg));break
   case 'continue':this.restore(this.archive.last());break
   case 'retry':this.restore(this.archive.slot('auto'));break
   case 'restart':{
    const s=this.sim.s
    const initial={logs:s.logs.filter(i=>i<s.index),totalTime:s.totalTime,totalKills:s.totalKills,
     messages:s.messages.filter(m=>m.deck!==this.sim.stage.deck)}
    this.start(new Simulation(s.index,initial))
    break
   }
   case 'equip':this.sim.equip(Number(arg));this.resume();break
   case 'restore':this.restore(this.archive.slot(arg));break
   case 'next':if(this.pending)this.start(this.pending);break
   case 'accept':this.confirmAction?.();break
   case 'tab':
    if(this.audio.previewing)this.audio.stopPreview()
    this.tab=Number(arg);buildPanel(this);break
   case 'back':this.back();break
   case 'pause':this.pause();break
   case 'resume':this.resume();break
   case 'save':this.save('manual');this.audio.play('accept');break
   case 'defaults':Object.assign(this.settings,defaults);this.apply();buildPanel(this);break
   case 'soundtest':
    if(this.settings.muted||!this.settings.effects||!this.settings.master)this.notify('消音を解除して音量を上げてください')
    else if(!this.audio.ctx)this.notify('このブラウザで音声を開始できません')
    else this.audio.preview(el('audition').value)
    break
   case 'title':this.toTitle();break
   case 'quit':
    this.confirm('タイトルに戻りますか？','未保存の進行は失われます。一時停止メニューから手動セーブができます。',()=>this.toTitle())
    break
   case 'log':
    this.logIndex=Number(arg);this.open('log')
    break
   case 'settings':this.tab=0;this.open('settings');break
   case 'chapters':case 'controls':case 'map':case 'transcript':case 'gear':case 'load':this.open(name);break
  }
 }
 skip(){
  if(!this.cinematic||this.busy)return
  if(this.mode==='ending')this.modeTo('win')
  else{
   this.resume()
   this.audio.play('bolt')
  }
  this.film=null
 }
 cleared(){
  const {sim}=this
  if(sim.s.index+1<stages.length){
   this.pending=new Simulation(sim.s.index+1,sim.carry())
   this.save('auto',this.pending)
   this.modeTo('clear')
  }else{
   this.archive.write('completed',{logs:sim.s.logs.length,timestamp:Date.now()})
   this.film=new Film(true,sim)
   this.modeTo('ending')
   this.film.play(this,0)
  }
 }
 events(){
  const {sim}=this
  for(let e of sim.output.splice(0)){
   switch(e.type){
    case 'checkpoint':
     if(sim.active){this.save('auto');sim.s.saved=2}
     break
    case 'award':break
    case 'log':this.logIndex=e.index;this.open('log');break
    case 'dead':this.modeTo('dead');break
    case 'clear':this.cleared();break
    case 'sound':this.audio.play(e.name,e.pos,e.level);break
    default:this.view.fx.event(e)
   }
  }
 }
 frame(dt){
  this.audio.update(this.sim)
  if(this.cinematic)this.film.play(this,dt)
  else if(this.mode==='play'){
   const sim=this.sim
   this.controls.applyMouse()
   this.acc+=min(.16,dt)
   while(this.acc>=step&&sim.active){
    sim.tick(step,this.controls.sample())
    this.acc-=step
   }
   this.events()
   if(this.mode!=='play')return
   this.view.adapt(dt)
   this.view.render(sim.s.time,dt)
   this.hud.draw(sim,this.view.camera)
  }
 }
}
const game=new Game()
if(__QA__)window.__orbit=game
