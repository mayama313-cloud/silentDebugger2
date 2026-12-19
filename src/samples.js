import { TAU,sin,min,max,seeded } from './space.js'

// Suit, terminal and radio tones stay electronic. Physical cues are built
// from recorded layers in foley.js.
export const signals=['open','ping','boot','radio','interference','read','denied','health','accept','clear','acquire','down']
export function sample(name,seed=1,rate=44100) {
 let out=new Float32Array(Math.ceil(rate*3.6)),end=0
 const r=seeded(993317+seed*719)
 const mix=(delay,duration,gain,gen,attack=.0018,fall=6)=>{
  let start=Math.round(delay*rate),len=Math.round(duration*rate)
  for(let i=0;i<len;i++){
   const t=i/rate,u=i/len
   const env=min(1,t/attack)*Math.exp(-fall*u)*min(1,(1-u)*13)
   out[start+i]+=gain*env*gen(t,u,i)
  }
  end=max(end,start+len)
 }
 function tone(delay,len,gain,f0,f1,pow=1,rough=0,attack=.001,fall=6){
  let phase=0
  mix(delay,len,gain,(t,u)=>{
   const freq=f1+(f0-f1)*Math.pow(1-u,pow)
   phase+=TAU*freq/rate
   return sin(phase)+rough*(sin(phase*1.988)*.57+sin(phase*2.991)*.29+sin(phase*5.215)*.136)
  },attack,fall)
 }
 function noise(delay,len,gain,lo,hi,attack=.001,fall=6){
  let lower=0,upper=0
  const slow=1-Math.exp(-TAU*lo/rate),fast=1-Math.exp(-TAU*hi/rate)
  mix(delay,len,gain,(t,u)=>{
   const q=2*r()-1
   lower+=slow*(q-lower);upper+=fast*(q-upper)
   return (upper-lower)
  },attack,fall)
 }
 function metal(delay,gain,freq=524,len=.163){
  const f=freq*(.964+r()*.073)
  for(const [j,v] of [1,1.413,2.414,3.12,4.973,7.22,9.58].entries()){
   const hz=f*v
   if(hz<13000)tone(delay,len*(1-j*.103),gain*.31/(1+j*.28),hz,hz*.994,3,.11,.00025,7)
  }
  noise(delay,.052,gain,1600,11900,.00031,9)
 }
 function action(d,g){
  noise(d,.087,g*.67,600,7700)
  metal(d,g*.37,651,.072);metal(d+.029,g*.57,448,.09)
  tone(d+.03,.084,g*.47,268,157,7)
 }
 function signal(pattern,gain=.21){
  for(let [start,hz,d=.16] of pattern){
   tone(start,d,gain,hz,hz*.996,1,.02,.006,4)
   tone(start,d*.69,gain*.23,hz*2,hz*1.996,1,.01,.005,4)
  }
 }
 switch(name){
  case 'down':tone(0,1.4,.421,210,34,2,.33);noise(0,1.91,.946,50,418);break
  case 'open':signal([[0,617],[.079,923]],.13);break
  case 'read':signal([[0,619],[.092,991],[.171,1240]],.14);break
  case 'accept':signal([[0,659],[.087,987,.411]]);break
  case 'denied':signal([[0,217],[.154,193]]);break
  case 'health':signal([[0,392],[.078,594],[.17,784,.45]]);break
  case 'acquire':signal([[0,294],[.089,441],[.179,589],[.279,882,.76]],.24);action(.249,.52);break
  case 'clear':
   for(let [j,f] of [146.8,220,293.6,440,587,659].entries())tone(j*.128,2.31,.21,f,f,.5,.29,.064,4.22)
   break
  case 'boot':
   noise(.094,1.87,.52,130,737,.21)
   tone(.27,1.5,.19,127,384,2,.29,.12);signal([[.74,1222],[.83,812],[1.26,1214,.58]],.143)
   break
  case 'ping':signal([[0,927,.7]],.1);break
  case 'radio':case 'interference':{
   const lost=name==='interference'
   metal(.003,.23,567,.063)
   noise(.012,.158,.62,1260,7204,.003,5)
   noise(.043,lost?1.814:.43,.23,484,2876,.054,3)
   signal([[.077,947,.105],[.18,643,.172]],.17)
   if(lost){
    noise(.28,.93,.31,98,583,.061,3.3)
    for(let j=0;j<14;j++){
     const d=.312+r()*1.055
     noise(d,.063,.24,860,4430);tone(d,.074,.07,1749+r()*211,811,.8,.82)
    }
    tone(.61,.637,.113,183,155,2,.7,.14,3.42)
    tone(.92,.668,.081,165,84,2,.7,.08,3.5)
   }
   break
  }
  default:throw Error('Unknown sound: '+name)
 }
 const buffer=out.subarray(0,end)
 let lastIn=0,lastOut=0
 for(let i=0;i<buffer.length;i++){
  const raw=buffer[i],hp=.996*lastOut+raw-lastIn
  lastOut=hp;lastIn=raw;buffer[i]=.94*Math.tanh(hp*1.12)
 }
 return buffer
}
