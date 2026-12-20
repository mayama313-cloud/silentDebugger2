import test from 'node:test'
import assert from 'node:assert/strict'
import {soundBank} from '../tools/sound-bank.mjs'
import {Soundscape} from '../src/audio.js'
import {variations,renderCue,rate,decodeTake} from '../src/foley.js'
import {auditions} from '../src/auditions.js'
import {signals} from '../src/samples.js'
import {Simulation} from '../src/simulation.js'

const bank=await soundBank()

function testMixer(){
 const nodes=[]
 const ctx={currentTime:0,state:'running',sampleRate:48000,destination:{},
  createBuffer(ch,length,hz){
   const channels=Array.from({length:ch},()=>new Float32Array(length))
   return {length,duration:length/hz,getChannelData:i=>channels[i],copyToChannel:(a,i)=>channels[i].set(a)}
  }}
 for(const type of ['Gain','DynamicsCompressor','WaveShaper','BiquadFilter','Convolver','Delay',
  'BufferSource','StereoPanner','Oscillator','Panner']){
  ctx['create'+type]=()=>{
   const node={context:ctx,typeName:type,connect(){},disconnect(){this.disconnected=true},start(){},stop(){}}
   for(const key of ['gain','threshold','knee','ratio','attack','release','frequency','Q','delayTime',
    'playbackRate','pan','positionX','positionY','positionZ']){
    node[key]={setTargetAtTime(){},setValueAtTime(){},cancelScheduledValues(){},
     exponentialRampToValueAtTime(){},linearRampToValueAtTime(){}}
   }
   nodes.push(node)
   return node
  }
 }
 const mixer=new Soundscape({master:1,effects:1,music:1},bank)
 mixer.start(ctx)
 return {ctx,mixer,nodes}
}

test('busy mixer protects player sounds, reuses buffers and releases all transient nodes',()=>{
 const {ctx,mixer,nodes}=testMixer()
 const count=mixer.buffers.size
 assert.equal(count,signals.length+Object.values(variations).reduce((a,b)=>a+b,0))
 assert.equal(nodes.filter(n=>n.typeName==='DynamicsCompressor').length,1)
 const first=nodes.length
 mixer.sim=new Simulation()
 const p=mixer.sim.p
 const pos={x:p.x+1,y:1,z:p.z}
 mixer.note(mixer.env,0,440,440,.1,1)
 mixer.play('step')
 mixer.play('growl',pos)
 for(let i=0;i<1000;i++)assert.equal(mixer.play('growl',pos),undefined)
 for(const name of Object.keys(variations))mixer.play(name,pos)
 assert.equal(mixer.voices.size,20)
 for(const name of signals)mixer.play(name)
 assert.equal(mixer.voices.size,24)
 assert.equal(mixer.buffers.size,count)
 for(const n of nodes.slice(first))n.onended?.()
 assert.ok(nodes.slice(first).every(n=>n.disconnected))
 assert.equal(mixer.voices.size,0)
 assert.equal(mixer.sources.size,0)
 ctx.currentTime=.059
 assert.equal(mixer.play('growl',pos),undefined)
 ctx.currentTime=.06
 assert.ok(mixer.play('growl',pos))
})

test('scheduled bursts keep their cadence and suspended audio can resume',()=>{
 const {mixer,ctx}=testMixer()
 mixer.preview('chain')
 assert.equal([...mixer.sources].filter(v=>v.name==='chain').length,19)
 mixer.silenceEvents()
 assert.ok(mixer.play('chain'))
 assert.equal(mixer.play('chain'),undefined)
 ctx.state='suspended'
 ctx.resume=async()=>{ctx.state='running'}
 mixer.resume()
 assert.equal(ctx.state,'running')
})

test('Every take and suit cue renders finite, bounded PCM with silence at the splice',()=>{
 const used=new Set()
 for(const id of [...Object.keys(variations),...signals]){
  const signatures=new Set()
  for(let i=0;i<(variations[id]??1);i++){
   const a=renderCue(bank,id,i)
   let peak=0,energy=0
   for(const x of a){peak=Math.max(peak,Math.abs(x));energy+=x*x}
   assert.ok(peak<=1&&peak>.005&&energy>.01,id)
   assert.ok(a.length>=rate*.025&&a.length<rate*4,id+' duration')
   assert.ok(Math.abs(a[0])<.0001&&Math.abs(a.at(-1))<.001,id+' click')
   assert.ok(!signatures.has(energy),id+' duplicate take')
   signatures.add(energy)
  }
  used.add(id)
 }
 for(const {events} of Object.values(auditions)){
  for(const [t,name] of events)assert.ok(t>=0&&used.has(name),name)
 }
 for(const [id,take] of Object.entries(bank)){
  if(take.channels===1&&id!=='fan')assert.ok(take.samples,id+' unused')
 }
})

test('No immediately repeated take, including the close mic of an automatic burst',()=>{
 const mixer=new Soundscape({},bank)
 mixer.ctx={createBuffer:()=>({copyToChannel(){}})}
 for(const id of ['rifle','chain','casing','step','stepGrate','snarl']){
  let previous=-1
  const heard=new Set()
  for(let n=0;n<122;n++){
   mixer.buffer(id)
   const current=mixer.last.get(id)
   assert.notEqual(current%4,previous%4,id)
   previous=current;heard.add(current)
  }
  assert.equal(heard.size,variations[id])
 }
})

test('Measured spaces have stereo width and increasingly long reflections',()=>{
 let last=0
 for(const id of ['passage','hold','bay']){
  const {samples,channels,rate}=decodeTake(bank,id)
  const length=samples.length/(channels*rate)
  assert.equal(channels,2)
  assert.ok(length>last)
  let side=0
  for(let i=0;i<samples.length;i+=2)side+=(samples[i]-samples[i+1])**2
  assert.ok(side>.01,id)
  last=length
 }
})

