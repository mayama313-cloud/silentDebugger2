import assert from 'node:assert/strict'
import {auditions} from '../src/auditions.js'

// Render through the real browser mixer, including both the compressor and
// the hardware-rate conversion of the measured impulse responses. No sound
// card, network, microphone or changes to the system volume are needed.
export async function checkAudio({page,click,mode}){
 await page.waitForFunction(()=>window.__orbit.audio.warmed)
 const results=await page.evaluate(async names=>{
  const original=window.__orbit.audio
  const results={}
  for(const name of [...names,'mute','stress']){
   const sfx=new original.constructor({master:1,effects:1,music:0,muted:name==='mute'},original.bank)
   const rate=name==='step'?44100:48000
   const ctx=new OfflineAudioContext(2,rate*4,rate)
   sfx.ready=new Map(original.ready)
   sfx.start(ctx)
   if(name==='stress'){
    sfx.rooms.select('cargo',true)
    for(let n=0;n<20;n++){
     const t=.3+.052*n
     sfx.play('chain',null,1,t)
     if(n%4===0)sfx.play('blast',null,1.35,t)
     if(n%6===0)sfx.play('rupture',null,1,t)
    }
   }else sfx.preview(name==='mute'?'rifle':name)
   const b=await ctx.startRendering()
   let peak=0,energy=0,side=0,tail=0
   const a=b.getChannelData(0),c=b.getChannelData(1)
   for(let j=0;j<b.length;j++){
    const x=a[j],y=c[j]
    energy+=x*x+y*y;side+=(x-y)**2
    peak=Math.max(peak,Math.abs(x),Math.abs(y))
    if(j>rate*2.31)tail+=x*x+y*y
   }
   results[name]={peak,energy,side,tail}
  }
  return results
 },Object.keys(auditions))
 for(const [name,r] of Object.entries(results)){
  if(name==='mute'){assert.equal(r.energy,0);continue}
  assert.ok(r.peak>.03&&r.peak<.98&&Number.isFinite(r.energy),name+' peak '+r.peak)
  assert.ok(r.side>.0001,name+' stereo')
 }
 assert.ok(results.cargo.tail>results.rifle.tail*2,'the hold should have longer reflections')
 await click('settings');await click('tab:2')
 await page.locator('#audition').selectOption('chain')
 await click('soundtest')
 await page.locator('#audition').selectOption('vent')
 await click('soundtest')
 const state=await page.evaluate(()=>[...window.__orbit.audio.sources].map(v=>v.name))
 assert.ok(state.includes('snarl')&&!state.includes('chain'))
 await click('back');await mode('title')
 assert.equal(await page.evaluate(()=>window.__orbit.audio.sources.size),0)
 console.log('Sound: worker, 10 previews, room decay, mute, cancellation and peak guard OK')
}
