import test from 'node:test'
import assert from 'node:assert/strict'
import { Controls } from '../src/input.js'
import { Simulation } from '../src/simulation.js'

function setup(t){
 globalThis.window=new EventTarget()
 globalThis.document=new EventTarget()
 t.after(()=>{delete globalThis.window;delete globalThis.document})
 const canvas={},sim=new Simulation(),turn=t.mock.method(sim,'turn')
 const controls=new Controls({canvas,sim,mode:'play',settings:{sensitivity:1,ads:1},notify:t.mock.fn()})
 const move=(movementX,movementY,buttons=0)=>window.dispatchEvent(
  Object.assign(new Event('mousemove'),{movementX,movementY,buttons}))
 return {controls,canvas,sim,turn,move}
}

test('mouse discards lock transients and whole spikes, then turns once per frame',t=>{
 const {controls,canvas,turn,move}=setup(t)
 move(50,50,1)
 document.pointerLockElement=canvas
 document.dispatchEvent(new Event('pointerlockchange'))
 for(let i=0;i<3;i++)move(100,100)
 move(151,40)
 move(30,-151)
 move(150,-150)
 move(20,-10)
 assert.equal(turn.mock.callCount(),0)
 controls.applyMouse()
 controls.applyMouse()
 assert.equal(turn.mock.callCount(),1)
 assert.deepEqual(turn.mock.calls[0].arguments,[170*.00208,160*.00208])
 move(5,6)
 controls.reset()
 controls.applyMouse()
 assert.equal(turn.mock.callCount(),1)
})

test('drag input respects inversion and both pitch limits',t=>{
 const {controls,sim,move}=setup(t)
 controls.app.settings.invert=true
 for(const sign of [1,-1]){
  for(let i=0;i<10;i++)move(0,150*sign,2)
  controls.applyMouse()
  assert.equal(sim.p.pitch,sign*85*Math.PI/180)
 }
})

for(const failure of ['throw','reject','event']){
 test('raw pointer lock falls back once on '+failure,async t=>{
  const {controls,canvas}=setup(t)
  const calls=[]
  canvas.requestPointerLock=(...args)=>{
   calls.push(args)
   if(failure==='throw')throw Error()
   if(failure==='reject')return Promise.reject(Error())
  }
  controls.lock()
  if(failure==='event'){
   document.dispatchEvent(new Event('pointerlockerror'))
   document.dispatchEvent(new Event('pointerlockerror'))
  }
  await Promise.resolve()
  await Promise.resolve()
  assert.deepEqual(calls,[[{unadjustedMovement:true}],[]])
  assert.equal(controls.app.notify.mock.callCount(),1)
 })
}
