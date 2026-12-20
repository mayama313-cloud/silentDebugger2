import {sample} from './samples.js'
import {seeded,TAU} from './space.js'

export const rate=44100
// Each index chooses actual takes, not just a playback speed. Stop/reload
// timing is in seconds and follows the weapon animation in arsenal.js.
export const variations={
 collapse:2,dive:2,eruption:2,bloodRay:3,
 impact0:4,impact1:3,impact2:4,impact3:3,pierce:3,slash:3,cut:3,gouge:3,parry:2,blink:2,birth:1,
 rifle:8,chain:8,tail:3,laser:3,rocket:3,blast:3,spin:1,
 step:4,stepGrate:4,land:3,jump:2,casing:4,ricochet:5,bolt:3,swap:3,
 reload0:2,reload1:2,reload2:2,reload3:2,hit:4,wound:3,acid:3,break:3,rupture:2,
 snarl:3,shrill:3,howl:2,lunge:3,spit:3,growl:3,gather:2,
 clatter:4,stomp:3,scratch:3,slam:2,rattle:3,vent:3,steps:3,
 knock:1,door:2,crane:1,power:1
}

export function decodeTake(bank,key){
 const info=bank[key]
 if(!info)throw Error('Missing audio take: '+key)
 if(!info.samples){
  const bytes=atob(info.pcm),a=new Float32Array(bytes.length/2)
  for(let i=0;i<a.length;i++){
   const w=bytes.charCodeAt(2*i)|(bytes.charCodeAt(2*i+1)<<8)
   a[i]=(w>=32768?w-65536:w)/32768
  }
  info.samples=a
 }
 return info
}

// The two measured stereo channels remain separate. A ConvolverNode requires
// its impulse response at the hardware rate, including at 48 and 96 kHz.
export function takeBuffer(ctx,bank,key){
 const {samples,rate:hz,channels}=decodeTake(bank,key)
 const frames=samples.length/channels
 const out=ctx.createBuffer(channels,Math.round(frames*ctx.sampleRate/hz),ctx.sampleRate)
 for(let c=0;c<channels;c++){
  const a=out.getChannelData(c)
  for(let i=0;i<a.length;i++){
   const x=i*hz/ctx.sampleRate,j=Math.floor(x),k=j*channels+c
   a[i]=samples[k]+((samples[k+channels]??samples[k])-samples[k])*(x-j)
  }
 }
 return out
}

export function renderCue(bank,name,index=0){
 if(!Object.hasOwn(variations,name))return sample(name,index+5,rate).slice()
 const out=new Float32Array(rate*4)
 const r=seeded(406187+index*72577+name.charCodeAt(0)*799+name.length)
 const rand=(lo,hi)=>lo+r()*(hi-lo)
 const pick=n=>Math.floor(r()*n)
 const take=index%4
 let end=0
 // Resample, shape, and blend in a background worker once per variation.
 // 'bend' is a speed ratio at the end of the layer. It never affects the
 // event clock, so an uneven roar or spool doesn't change sync with the game.
 function layer(key,delay,volume,speed=1,{offset=0,duration=3.98,fade=.027,attack=.00035,bend=1,low=0,high=0}={}){
  const {samples:a,rate:hz}=decodeTake(bank,key)
  let phase=hz*offset
  const first=Math.round(rate*delay)
  const length=Math.min(out.length-first,Math.round(rate*duration),
   Math.floor((a.length-1-phase)*rate/(hz*speed*(1+bend)*.5)))
  const h=high?1-Math.exp(-TAU*high/rate):1,l=low?1-Math.exp(-TAU*low/rate):0
  const start=Math.max(1,rate*attack),release=Math.max(1,rate*fade)
  const step=hz*speed/rate
  let lp=0,hp=0
  for(let i=0;i<length;i++){
   const j=Math.floor(phase)
   if(j+1>=a.length)break
   const v=a[j]+(a[j+1]-a[j])*(phase-j)
   lp+=h*(v-lp);hp+=l*(lp-hp)
   const envelope=Math.min(1,i/start,(length-1-i)/release)
   out[first+i]+=(lp-hp)*volume*envelope
   phase+=step*(1+(bend-1)*(i+.5)/length)
  }
  end=Math.max(end,first+length)
 }
 function chirp(delay,duration,level,from,to,decay){
  const first=Math.round(delay*rate),n=Math.round(rate*duration)
  let phase=0
  for(let i=0;i<n;i++){
   const u=i/n
   phase+=TAU*(to+(from-to)*Math.pow(1-u,6))/rate
   out[i+first]+=level*Math.min(1,i/66,(1-u)*9)*Math.exp(-decay*u)*Math.sin(phase)
  }
  end=Math.max(end,first+n)
 }
 function boot(grate,delay=0,volume=1,foot=take){
  const shift=rand(.94,1.025)
  const heel=delay+rand(.022,.036)
  layer('shoe'+foot,delay,volume*(grate?.32:.59)*[1,1,.81,.63][foot],shift,{high:9900})
  layer('deck'+((foot+1)%4),heel,volume*(grate?.48:.15),shift*(grate?.975:.79),{high:grate?11800:1460})
  layer('weight',heel,volume*rand(.127,.187),shift*1.09,{duration:.146,fade:.072})
  layer('fabric',heel+rand(.027,.084),volume*rand(.059,.098),rand(1.01,1.25))
  if(grate){
   layer('sheet',heel+.012,volume*.219,rand(1.13,1.32),{low:230})
   layer('ring',heel+.03,volume*.198,rand(.64,.88),{offset:rand(.066,.238),duration:.145,fade:.06,high:7650})
  }
 }
 function claw(time,amount){
  layer('clip',time,amount*.67,rand(.8,1.15))
  layer('case',time+.02,amount*.29,rand(.44,.71))
  layer('deck'+pick(4),time+.011,amount*.53,rand(1.15,1.47))
  layer('crack',time+.035,amount*.28,rand(.89,1.41),{duration:.135})
 }
 function thud(time,amount){
  layer('plate',time,amount,rand(.66,.93))
  layer('weight',time+.007,amount*.83,rand(.61,.85))
 }
 switch(name){
  case 'rifle':case 'chain':{
   const big=name==='chain'
   const pitch=rand(.955,1.035)
   layer('snap'+(index%3),0,big?.58:.96,pitch*(big?.89:1.04),{attack:.00007})
   layer('slide'+take,.0006,big?.27:.38,pitch*1.14,{offset:.009,duration:.045,fade:.026,low:2200})
   layer('rifle'+take,.0008,big?.62:.74,pitch*(big?.73:.93),
    {duration:big?.127:.231,fade:big?.086:.127,attack:.00008})
   layer('body'+(index%2),.002,big?.95:.57,pitch*(big?.6:.77),{duration:big?.105:.147,fade:.066})
   layer('weight',.003,big?.59:.41,pitch*(big?1.05:1.24),{duration:big?.106:.151,fade:.064})
   layer('slide'+((take+1)%4),big?.018:.032,big?.27:.31,pitch*(big?1.32:.94),{high:13200})
   layer('belt',big?.011:.046,big?.19:.16,rand(1.26,1.47),{offset:.09,duration:.076,fade:.022})
   chirp(.002,big?.089:.123,big?.34:.243,big?133:176,big?61:79,4.2)
   break
  }
  case 'tail':
   // Distant microphones start after the shock, once per burst.
   layer('return',0,.71,rand(.92,1.06),{offset:.084,duration:.268,attack:.015,fade:.155,high:7740})
   layer('report',0,.35,rand(.86,1.04),{offset:.066,duration:.166,attack:.014,fade:.133,high:3350})
   layer('blast',.009,.56,rand(1.07,1.22),{offset:.397,attack:.022,fade:.241,high:2350})
   break
  case 'spin':
   layer('ratchet',0,.63,.74,{bend:1.65,attack:.063,fade:.11})
   layer('turbine',.003,.54,.68,{bend:1.81,duration:1.37,attack:.12,fade:.221})
   break
  case 'laser':
   layer('snap'+index,0,.63,.87)
   layer('jet',.002,.59,1.69,{attack:.0013,high:10500})
   layer('blast',.006,.48,1.39,{low:70,high:2600})
   layer('pressure',.033,.39,1.17,{bend:.44,attack:.017,high:8300})
   layer('bolt',.216,.21,1.4)
   chirp(.001,.21,.263,3760,381,4.4)
   chirp(.003,.317,.38,193,51,5.6)
   chirp(.053,.25,.154,1460,186,4.8)
   break
  case 'rocket':
   layer('body'+(index%2),0,.92,.51)
   layer('slide'+take,.004,.48,.79)
   layer('jet',.015,.9,.82,{high:11000})
   layer('pressureWave',.022,.51,1.73,{bend:.71})
   layer('slam',.015,.44,1.245,{high:930})
   layer('latch',.25,.22,.79)
   chirp(.002,.34,.4,166,42,5)
   break
  case 'blast':
   layer('blast',0,.98,rand(.792,.942))
   layer('jet',.006,.53,.66,{high:7100})
   layer('pressureWave',.039,.69,rand(.69,.85),{attack:.047,high:2750})
   layer('slam',.047,.75,.555)
   layer('duct',.24,.316,.79,{attack:.091})
   for(let i=0;i<7;i++)layer(i%2?'plate':'case',.15+r()**1.8*1.04,.08+r()*.16,rand(.49,1.36))
   chirp(.01,.89,.56,98,32,5.1)
   break
  case 'step':case 'stepGrate':boot(name==='stepGrate');break
  case 'jump':
   layer('fabric',0,.44,.86);layer('shoe'+take,.011,.32,1.18);layer('mag',.12,.117,.85);break
  case 'land':
   boot(true,0,.84);boot(false,.066,.82,(take+2)%4)
   thud(.024,.35);layer('fabric',.113,.32,.82);break
  case 'swap':
   layer('fabric',0,.52,rand(.91,1.16));layer('mag',.02,.49,1.38)
   layer('latch',.17,.49,1.1);layer('slide'+take,.163,.23,.87)
   layer('sheet',.184,.19,1.58);break
  case 'bolt':
   layer('slide'+take,0,.64,.85)
   layer('latch',.018,.49,.94);layer('plate',.013,.34,1.35);break
  case 'reload0':case 'reload1':case 'reload2':case 'reload3':{
   const gun=Number(name.at(-1)),duration=[1.44,1.88,2.46,2.28][gun]
   const seat=duration*.667
   layer('mag',0,.72,[1.13,.97,.78,.86][gun])
   layer('latch',.039,.44,.82)
   layer('fabric',.18,.39,.76)
   layer('fabric',seat-.29,.34,1.1)
   if(gun===1){
    layer('pressure',.15,.29,1.07,{high:8800})
    layer('motor',.34,.23,.47,{bend:2.04,attack:.075,fade:.082})
    chirp(.46,1,.057,156,775,1.66)
   }else if(gun===2){
    layer('ring',.231,.57,.57)
    layer('ratchet',.57,.34,.91,{duration:.85,attack:.044,fade:.1})
    layer('belt',.472,.396,.81)
    layer('belt',1.113,.36,.69)
   }else if(gun===3){
    layer('belt',.34,.35,.78);layer('rack',.594,.67,.754)
    layer('pressure',seat+.085,.221,1.47)
   }
   layer('slide'+(index+2),seat-.021,.57,gun===0?.95:.715)
   layer('belt',seat-.112,.529,1.07)
   thud(seat,.34)
   layer('bolt',duration-.267,.59,1.194)
   break
  }
  case 'casing':
   for(const [j,d] of [0,rand(.078,.158),rand(.184,.268)].entries()){
    layer('case',d,[.48,.25,.092][j],rand(1.1,1.4),{offset:.004,duration:.079,fade:.024})
    layer('ring',d+.008,[.29,.146,.074][j],rand(1,1.42),{offset:rand(.072,.314),duration:.114})
   }
   break
  case 'ricochet':
   layer('sheet',0,.69,rand(1.12,1.4))
   layer('slide'+take,.006,.53,1.46)
   layer('ring',.012,.36,1.3,{offset:rand(.07,.271),duration:.28,fade:.102})
   if(index===1||index===4)chirp(.008,.157,.096,3912,1320,3.08)
   break
  case 'impact0':case 'impact1':case 'impact2':case 'impact3':{
   const j=Number(name.at(-1)),speed=rand(.92,1.09)*[1.18,.84,1.52,.66][j]
   const duration=[.146,.31,.091,.46][j]
   if(bank[name]?.channels===1){
    layer(name,0,.85,rand(.96,1.04),{duration,fade:.016})
    break
   }
   layer('flesh',0,.77,speed,{duration})
   layer('shell',.004,.45,speed,{duration})
   if(j===1)chirp(.006,.26,.39,3410,366,5)
   if(j===0||j===3)layer('weight',.009,.74,speed,{duration})
   if(j===3)layer('wet',.032,.68,speed)
   break
  }
  case 'pierce':case 'parry':
   layer('ring',0,.68,rand(1.24,1.58),{duration:name==='pierce'?.15:.57})
   if(name==='parry'){
    layer('slam',0,.8,1.41)
    chirp(.025,.39,.28,540,1760,4)
    chirp(.004,.5,.55,205,34,4.5)
    layer('ring',.435,.56,.78,{attack:.025,duration:.5})
    layer('crack',.492,.58,1.33)
   }
   break
  case 'slash':case 'blink':
   layer('pressure',0,.74,rand(1.32,1.78),{duration:.24,bend:.52})
   if(name==='blink')chirp(0,.25,.3,1488,71,4)
   break
  case 'cut':case 'gouge':
   layer('flesh',0,.98,rand(.82,1.12))
   if(name==='gouge'){
    layer('wet',.056,.92,.79)
    layer('crack',.15,.74,.88)
   }
   break
  case 'bloodRay':
   layer('wet',0,.78,rand(1.62,1.91))
   layer('pressure',.013,.62,1.75,{bend:.46,duration:.49})
   chirp(0,.36,.35,2170,103,5.4)
   break
  case 'collapse':case 'eruption':case 'dive':
   layer('duct',0,.68,rand(.55,.88))
   layer('wet',.03,.75,name==='dive'?.54:1.11)
   if(name==='collapse')layer('slam',.46,.95,.57)
   if(name==='eruption')layer('crack',.014,.84,.77)
   chirp(0,.84,.55,name==='dive'?175:51,name==='dive'?32:88,3)
   break
  case 'birth':
   for(let i=0;i<7;i++)layer('wet',i*.43,.55,rand(.51,.98))
   layer('roar',1.45,.67,.49,{bend:1.28})
   chirp(.1,3.72,.53,32,83,.65)
   break
  case 'wound':case 'hit':case 'acid':case 'break':case 'rupture':case 'spit':{
   const kill=name==='rupture'||name==='break',heavy=name==='rupture',hurt=name==='wound'
   const speed=rand(.84,1.12)*(heavy?.63:1)
   layer('shell',0,.59,speed)
   layer('flesh',.018,.65,speed*.71)
   layer('weight',0,.61,hurt?.67:.89)
   if(kill){
    layer('wet',.017,.83,speed)
    layer('crack',.083,.57,speed*.65)
    layer('deck'+take,.216,.51,speed*.61)
    if(heavy){layer('roar',.007,.69,.73,{bend:.65});layer('slam',.156,.72,.72)}
   }else if(hurt){
    layer('sniff',.038,.86,.87,{duration:.34,high:3700});layer('fabric',.043,.44,.802)
   }else if(name==='acid'||name==='spit'){
    layer('wet',0,.56,1.43,{low:311})
    layer('pressure',.061,.37,1.24,{high:7700,bend:.76})
   }
   break
  }
  case 'snarl':case 'lunge':case 'howl':case 'growl':case 'shrill':case 'gather':{
   const fly=name==='shrill'||name==='gather',boss=name==='howl',warning=name==='gather'||name==='growl'
   const length=warning?.542:name==='lunge'?.436:boss?1.96:1.066
   const p=rand(.88,1.06)*(fly?1.41:boss?.664:1),fade=length*.21
   layer('whine',0,.52,p*.73,{duration:length,fade,bend:.75})
   layer('growl',.008,fly?.35:.64,p*1.18,{offset:.22,duration:length,fade,bend:.66})
   layer('cry',.021,warning?.24:.45,p*(fly?.78:.459),{offset:rand(.127,.39),duration:length,fade,bend:warning?1.31:.52,high:7050})
   layer('hiss',.008,fly?.365:.209,p*.76,{offset:.165,duration:length,fade,bend:.85,high:6470})
   layer('shell',.025,.27,p*.91)
   if(!fly)layer('roar',.05,.53,p*1.28,{offset:.326,duration:length,fade,bend:.65})
   if(boss){layer('pressureWave',.06,.413,.85,{high:526});thud(.069,.51)}
   break
  }
  case 'clatter':case 'steps':case 'scratch':
   if(name==='steps'){
    for(let j=0;j<6;j++)claw(j*.14+rand(.003,.031),.4+j*.111)
   }else{
    claw(0,.9);claw(rand(.051,.08),.66)
    if(name==='scratch')layer('scrape',.012,.47,1.7)
   }
   break
  case 'slam':case 'stomp':
   thud(.012,.84);layer('deck'+take,0,.73,.635);layer('scrape',.039,.36,1.56)
   layer('slam',.009,name==='slam'?.73:.37,.97,{duration:.68,fade:.215});break
  case 'rattle':
   layer('duct',0,.62,1.35,{high:6320})
   layer('scrape',.085,.43,.97)
   for(let d of [0,.129,.31,.507,.646])layer('sheet',d,rand(.31,.63),rand(.94,1.12))
   break
  case 'vent':
   layer('slam',0,.94,.974)
   layer('sheet',.009,.81,.64)
   layer('pressure',.024,.423,1.19,{high:8830})
   layer('duct',.094,.77,rand(.88,1.24))
   layer('belt',.241,.42,.776);layer('ring',.354,.319,1.17)
   break
  case 'knock':
   for(let d of [0,.197,.395,1.23,1.43]){
    layer('plate',d,.46,rand(.86,1),{high:2800})
    layer('deck'+pick(4),d+.008,.4,1.21,{high:1600})
   }
   break
  case 'door':case 'crane':case 'power':{
   const crane=name==='crane',power=name==='power',finish=crane?2.28:1.03
   layer('belt',0,.42,.88)
   thud(.032,.48)
   layer('pressure',.057,.45,.93,{high:8200})
   layer('piston',.011,.423,crane?.532:power?.866:1.122,{bend:crane?.78:1.06})
   layer('duct',.148,.371,crane?.573:1.27,{high:2430})
   if(crane)layer('scrape',.29,.39,.53)
   if(power){layer('turbine',.017,.34,.555,{attack:.147,bend:1.67,fade:.79});chirp(.13,1.26,.107,68,157,2.27)}
   layer('slam',finish,.63,1.183,{high:4710})
   layer('clip',finish+.073,.41,.91)
   break
  }
 }
 let hp=0
 for(let i=0;i<end;i++){
  hp+=.00348*(out[i]-hp)
  out[i]=.946*Math.tanh((out[i]-hp)*1.245)*Math.min(1,(end-i-1)/140)
 }
 return out.slice(0,end)
}
