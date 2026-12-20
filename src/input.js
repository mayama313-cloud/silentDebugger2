import { toggleKnife } from './arsenal.js'
import { mix } from './space.js'

export class Controls{
 constructor(app){
  this.app=app
  this.canvas=app.canvas
  this.keys=new Set()
  this.reset()
  const on=(name,fn,opts)=>window.addEventListener(name,fn,opts)
  on('keydown',e=>{app.audio.resume();this.key(e)})
  on('pointerdown',()=>app.audio.resume())
  on('keyup',e=>this.keys.delete(e.code))
  on('mousedown',e=>{
   const {mode}=this.app
   if(mode==='intro'||mode==='ending'){
    if(e.button===0&&document.pointerLockElement===this.canvas)this.app.skip()
    return
   }
   if(mode!=='play'||e.target!==this.canvas)return
   e.preventDefault();app.audio.start()
   if(!document.pointerLockElement)this.lock()
   if(e.button===0){this.fire=true;this.tap=true}
   if(e.button===2)this.aim=true
  })
  on('mouseup',e=>{
   if(e.button===0)this.fire=false
   if(e.button===2)this.aim=false
  })
  on('mousemove',e=>{
   if(document.pointerLockElement===this.canvas){
    if(this.skipMoves>0){this.skipMoves--;return}
   }else if(!(e.buttons&3))return
   if(app.mode!=='play'||app.busy)return
   const {movementX:x,movementY:y}=e
   if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>150||Math.abs(y)>150)return
   this.mouseX+=x
   this.mouseY+=y
  })
  on('wheel',e=>{
   app.audio.resume()
   if(app.mode!=='play'||!e.deltaY)return
   e.preventDefault()
   if(performance.now()-this.lastWheel<125)return
   this.lastWheel=performance.now();app.sim.cycle(Math.sign(e.deltaY))
  },{passive:false})
  on('contextmenu',e=>{if(app.mode==='play'||app.cinematic)e.preventDefault()})
  document.addEventListener('pointerlockerror',()=>this.legacyLockError?.())
  document.addEventListener('pointerlockchange',()=>{
   this.pendingLock=this.legacyLockError=null
   this.mouseX=this.mouseY=0
   this.skipMoves=0
   if(document.pointerLockElement===this.canvas){
    this.skipMoves=3
    if(app.mode!=='play'&&!app.cinematic&&!app.busy)document.exitPointerLock()
    this.locked=true
   }else{
    if(this.locked&&app.mode==='play')app.pause()
    this.locked=false
   }
  })
  on('blur',()=>{this.reset();if(app.mode==='play')app.pause()})
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden){
    if(app.mode==='play')app.pause()
    app.audio.ctx?.suspend().catch(()=>{})
   }else app.audio.resume()
   app.lastFrame=performance.now()
  })
 }
 applyMouse(){
  const x=this.mouseX,y=this.mouseY
  this.mouseX=this.mouseY=0
  if(!x&&!y)return
  const {settings:s,sim}=this.app
  const sensitivity=.00208*s.sensitivity*mix(1,s.ads,sim.p.aim)
  sim.turn(x*sensitivity,y*sensitivity*(s.invert?1:-1))
 }
 lock(raw=true){
  if(document.pointerLockElement||!this.canvas.requestPointerLock||this.pendingLock)return
  const failed=()=>{
   if(this.pendingLock!==failed)return
   this.pendingLock=this.legacyLockError=null
   if(raw)this.lock(false)
   else this.unavailable()
  }
  this.pendingLock=failed
  try{
   const result=raw?this.canvas.requestPointerLock({unadjustedMovement:true}):this.canvas.requestPointerLock()
   // Older implementations only signal failure through pointerlockerror.
   if(result)result.catch(failed)
   else this.legacyLockError=failed
  }catch{failed()}
 }
 unavailable(){
  if(this.app.mode==='play')this.app.notify('画面をクリックでマウス固定　／　右ドラッグ・矢印キーでも視点移動')
 }
 release(){
  this.pendingLock=this.legacyLockError=null
  this.locked=false
  if(document.pointerLockElement===this.canvas)document.exitPointerLock()
  this.reset()
 }
 reset(){
  this.mouseX=this.mouseY=0
  this.keys.clear()
  this.fire=this.tap=this.aim=this.jump=false
  this.lastWheel=-Infinity
 }
 key(e){
  if(this.app.busy||e.metaKey||e.ctrlKey||e.altKey||e.code==='F11')return
  const {app}=this,{sim,mode}=app,key=e.code
  if(!e.repeat&&key==='KeyM'){app.act('mute');return}
  if(app.cinematic){
   if(!e.repeat&&['Enter','Escape','Space'].includes(key)){e.preventDefault();app.skip()}
   return
  }
  if(mode!=='play'){
   if(e.repeat)return
   if(key==='Escape'||key==='Tab'&&mode==='map'){
    e.preventDefault()
    if(performance.now()-app.pausedAt>180)app.back()
   }else if(['ArrowUp','ArrowDown'].includes(key)&&!e.target.matches('input,select')){
    e.preventDefault()
    const all=[...app.menu.querySelectorAll('button:enabled')]
    if(!all.length)return
    let i=all.indexOf(document.activeElement)
    if(i<0)i=all.findIndex(b=>b.classList.contains('primary'))
    else i=(i+(key==='ArrowUp'?-1:1)+all.length)%all.length
    all[Math.max(0,i)].focus()
   }else if(key==='Enter'&&!e.target.matches('button,input,select')){
    e.preventDefault();app.menu.querySelector('button.primary:enabled')?.click()
   }
   return
  }
  if(key==='Escape'||key==='Tab'||key==='Space'||key.startsWith('Arrow'))e.preventDefault()
  if(e.repeat)return
  this.keys.add(key)
  switch(key){
   case 'KeyE':{
    const {x,z}=this.sampleDirection()
    sim.blink(x,z);break
   }
   case 'KeyG':sim.interact();app.events();break
   case 'KeyR':sim.reload();break
   case 'KeyQ':sim.parry();break
   case 'KeyC':break
   case 'KeyF':toggleKnife(sim);break
   case 'KeyT':if(sim.intro)break;sim.p.torch=!sim.p.torch;sim.sound('ping',null,.62);break
   case 'Space':this.jump=true;break
   case 'KeyP':case 'Escape':app.pause();break
   case 'Tab':app.open('map');break
   default:if(/^Digit[1-4]$/.test(key))sim.equip(Number(key.slice(-1))-1)
  }
 }
 sampleDirection(){
  const has=k=>this.keys.has(k)
  return {x:+has('KeyD')-has('KeyA'),z:+has('KeyW')-has('KeyS')}
 }
 sample(){
  const has=k=>this.keys.has(k)
  const v={
   ...this.sampleDirection(),
   yaw:+has('ArrowRight')-has('ArrowLeft'),pitch:+has('ArrowUp')-has('ArrowDown'),
   run:has('ShiftLeft')||has('ShiftRight'),jump:this.jump,crouch:has('KeyC'),
   fire:this.fire||this.tap,aim:this.aim
  }
  this.jump=this.tap=false
  return v
 }
}
