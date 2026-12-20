import {takeBuffer} from './foley.js'
import {min,max,ray,distance3,cos,sin,clamp} from './space.js'
import {viewpoint} from './arsenal.js'

export function gainNode(ctx,target,value){
 const g=ctx.createGain();g.gain.value=value;g.connect(target)
 return g
}
export const threats=new Set(['clatter','shrill','steps','rattle','vent','stomp','growl','snarl','howl','scratch','gather','lunge','spit','slam'])
const spaces={
 hall:[1,.14,0],lab:[.81,.35,.15],lift:[.19,.99,0],living:[.57,.04,0],bunks:[.38,.03,0],
 med:[.72,.23,0],lounge:[.49,.11,.38],office:[.47,.08,0],freight:[.63,.72,.06],
 cold:[.43,.58,.53],cargo:[.17,.17,1],core:[.14,.62,.68],aux:[.47,.78,.23],
 fault:[.49,.84,.13],bridge:[.34,.23,.64],bridgehall:[.91,.07,.06],escape:[.41,.69,.21]
}

export class Acoustics{
 constructor(ctx,bank,sfx){
  this.ctx=ctx
  this.input=ctx.createBiquadFilter()
  this.input.type='highpass';this.input.frequency.value=134;this.input.Q.value=.52
  // Send into measured spaces. Changing the input mix lets the previous
  // room's reflections decay naturally instead of chopping off the tail.
  this.rooms=['passage','hold','bay'].map((id,i)=>{
   const ir=takeBuffer(ctx,bank,id),verb=ctx.createConvolver()
   const left=ir.getChannelData(0),right=ir.getChannelData(1)
   let energy=0
   for(let n=0;n<ir.length;n++)energy+=(left[n]**2+right[n]**2)*.5
   const scale=[.16,.202,.163][i]*Math.sqrt(32000/ctx.sampleRate/energy)
   for(let n=0;n<ir.length;n++){left[n]*=scale;right[n]*=scale}
   verb.normalize=false;verb.buffer=ir
   const predelay=ctx.createDelay(.1);predelay.delayTime.value=[.008,.012,.023][i]
   const send=gainNode(ctx,predelay,0)
   this.input.connect(send);predelay.connect(verb);verb.connect(sfx)
   return send
  })
  this.select('hall',true)
 }
 select(kind,immediate=false){
  if(this.kind===kind)return
  this.kind=kind
  const levels=spaces[kind]??spaces.hall
  for(let [i,g] of this.rooms.entries()){
   const t=this.ctx.currentTime
   g.gain.cancelScheduledValues(t)
   if(immediate)g.gain.setValueAtTime(levels[i],t)
   else g.gain.setTargetAtTime(levels[i],t,.121)
  }
 }
}

// Coordinates in the simulation point down +Z. Web Audio looks along -Z.
// Transform the source into the listener's frame so turning the head also
// moves an already ringing vent or an explosion in the headphones.
export function locate(v,sim,force=false){
 if(!v.pan||!sim)return
 const p=sim.p,eye=viewpoint(p),t=v.src.context.currentTime
 const X=v.pos.x-eye.x,Z=v.pos.z-eye.z,Y=v.pos.y-eye.y
 const x=X*cos(p.yaw)-Z*sin(p.yaw),z=X*sin(p.yaw)+Z*cos(p.yaw)
 const pitch=p.pitch
 v.pan.positionX.setValueAtTime(x,t)
 v.pan.positionY.setValueAtTime(Y*cos(pitch)-z*sin(pitch),t)
 v.pan.positionZ.setValueAtTime(-z*cos(pitch)-Y*sin(pitch),t)
 if(force||t>=v.nextTrace){
  const d=distance3(eye,v.pos)
  const wall=sim.world.trace(eye,ray(eye,v.pos))+.51<d
  const cutoff=wall?1280:max(3250,18900/(1+d*.052))
  const amp=wall?(v.threat?.64:.48):1
  if(force){
   v.filter.frequency.setValueAtTime(cutoff,t)
   v.direct.gain.setValueAtTime(amp,t)
  }else{
   v.filter.frequency.setTargetAtTime(cutoff,t,.042)
   v.direct.gain.setTargetAtTime(amp,t,.042)
  }
  v.nextTrace=t+.097
 }
}
export function position(v,head,sim,stereo){
 const ctx=v.src.context
 if(v.pos&&sim){
  const filter=v.filter=ctx.createBiquadFilter()
  filter.type='lowpass';filter.Q.value=.47
  const pan=v.pan=ctx.createPanner()
  pan.panningModel=v.threat?'HRTF':'equalpower'
  pan.distanceModel='inverse';pan.refDistance=v.threat?3.65:2.91;pan.rolloffFactor=v.threat?.55:.68
  head.connect(filter);filter.connect(pan)
  v.direct=gainNode(ctx,v.gain,1)
  pan.connect(v.direct)
  locate(v,sim,true)
 }else if(stereo){
  const p=v.stereo=ctx.createStereoPanner()
  p.pan.value=clamp(stereo,-1,1);head.connect(p);p.connect(v.gain)
 }else head.connect(v.gain)
}
// Soft-knee peak safety after the compressor. The normal mix passes through
// unchanged. This also bounds simultaneous point-blank explosions.
export function outputStage(ctx){
 const limit=ctx.createDynamicsCompressor()
 limit.threshold.value=-7;limit.knee.value=7;limit.ratio.value=12
 limit.attack.value=.002;limit.release.value=.166
 const cap=ctx.createWaveShaper()
 cap.curve=Float32Array.from({length:4097},(_,i)=>{
  const v=i/2048-1
  return Math.abs(v)<.77?v:Math.sign(v)*(.77+.2*Math.tanh((Math.abs(v)-.77)/.2))
 })
 limit.connect(cap);cap.connect(ctx.destination)
 return limit
}

