import test from 'node:test'
import assert from 'node:assert/strict'
import {soundBank} from '../tools/sound-bank.mjs'
import {Soundscape} from '../src/audio.js'
import {variations,renderCue,rate,decodeTake} from '../src/foley.js'
import {auditions} from '../src/auditions.js'
import {signals} from '../src/samples.js'

const bank=await soundBank()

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

