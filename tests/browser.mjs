// End-to-end checks on a file: URL. The release build is tested first. In the
// instrumented run we only render milestones so this also runs on software WebGL.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { localSource } from '../tools/local-source.mjs'
import { openGame } from './open.mjs'
import { checkAudio } from './browser-audio.mjs'

async function smoke(){
 const {browser,page,click,shot,mode,errors}=await openGame({production:true,width:1200,height:675})
 try{
  assert.equal(await page.evaluate(()=>window.__orbit),undefined)
  assert.deepEqual(await page.locator('button.primary:visible').allTextContents(),['ニューゲーム'])
  await page.waitForFunction(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0))
  assert.ok(await page.evaluate(()=>Array.from(document.images).every(i=>i.currentSrc.startsWith('data:'))))
  await shot('release-title')
  await click('settings')
  await page.locator('[data-key="sensitivity"]').press('ArrowLeft')
  assert.equal(await page.locator('[data-key="sensitivity"]').inputValue(),'0.66')
  await click('tab:1')
  await page.locator('[data-key="quality"]').selectOption('low')
  await click('tab:2');await click('soundtest')
  await page.reload()
  await click('settings')
  assert.equal(await page.locator('[data-key="sensitivity"]').inputValue(),'0.66')
  await click('tab:1')
  assert.equal(await page.locator('[data-key="quality"]').inputValue(),'low')
  await click('back')
  await click('new');await mode('intro')
  await page.keyboard.press('Space');await mode('play')
  await page.waitForFunction(()=>document.pointerLockElement===document.querySelector('#world'))
  await page.keyboard.down('w');await page.mouse.down()
  await page.waitForTimeout(480)
  await page.mouse.up();await page.keyboard.up('w')
  await page.keyboard.press('p');await mode('pause')
  await click('save');await click('quit');await click('accept');await mode('title')
  await page.reload()
  await click('continue');await mode('play')
  await page.keyboard.press('Tab');await mode('map')
  await shot('release-map')
  await click('transcript');await mode('transcript')
  assert.ok(await page.locator('.transcript article').count())
  await click('back');await mode('map')
  await click('gear');await mode('gear')
  assert.equal(await page.locator('.gun-spec').count(),1)
  await click('resume');await mode('play')
  assert.equal(await page.locator('#error').isVisible(),false)
  assert.deepEqual(errors,[])
  console.log('Release: title, settings, offline play, pointer lock, reload, save, map OK')
 }finally{await browser.close()}
}

async function campaign(){
 const {browser,page,click,shot,mode,errors,read}=await openGame({width:Number(process.env.W)||1152,height:Number(process.env.H)||648})
 try{
  await checkAudio({page,click,mode})
  const script=await build({plugins:[localSource],entryPoints:['tests/pilot.mjs'],bundle:true,format:'iife',globalName:'pilotCode',write:false})
  await page.addScriptTag({content:script.outputFiles[0].text})
  await page.evaluate(()=>{
   const app=window.__orbit
   cancelAnimationFrame(app.raf)
   window.advance=dt=>app.frame(dt)
   window.drive=()=>{
    const {sim}=app
    if(window.driverSim!==sim){window.driver=window.pilotCode.pilot(sim);window.driverSim=sim}
    let fired=false
    for(let i=0;i<9000;i++){
     const shots=sim.p.shots
     window.driver.take(.01)
     const interesting=sim.output.find(e=>['award','log','checkpoint','clear','dead'].includes(e.type))
     if(interesting||sim.p.shots>shots&&!fired||sim.output.some(e=>e.type==='vent'||e.type==='explosion')){
      fired=true
      app.events()
     }else{
      sim.output.length=0
     }
     if(interesting||!sim.active){
      if(app.mode==='play')app.frame(.01)
      const gl=app.view.renderer.getContext()
      return {kind:interesting?.type,mode:app.mode,logs:[...sim.s.logs],gun:sim.p.gun,
       event:sim.s.progress,hp:sim.p.hp,t:sim.s.time,error:gl.getError(),weapons:sim.s.unlocked,
       save:app.archive.slot('auto')?.state.unlocked,used:[...window.driver.gunsUsed]}
     }
    }
    throw Error('Unable to reach '+sim.goal.id)
   }
  })
  const advance=t=>page.evaluate(dt=>window.advance(dt),t)
  await click('settings');await click('tab:1')
  await page.locator('[data-key="quality"]').selectOption('high')
  await click('back')
  await click('new');await mode('intro')
  await advance(7.1)
  await shot('intro-lab')
  await page.keyboard.press('Space');await mode('play')
  await advance(.12)
  assert.equal((await read()).unlocked,1)
  await page.keyboard.press('4');await advance(.1)
  assert.equal((await read()).gun,0)
  await page.mouse.move(211,314)
  await page.mouse.move(248,342,{steps:3})
  const view=await read()
  assert.ok(view.lock&&view.yaw!==0,'mouse lock and yaw')
  await page.mouse.down({button:'right'})
  await advance(.155)
  assert.ok(await page.evaluate(()=>__orbit.sim.p.aim>.7))
  await page.mouse.up({button:'right'})
  await page.mouse.down();await advance(.03);await page.mouse.up()
  assert.ok(await page.evaluate(()=>__orbit.sim.p.ammo[0]<32))
  await page.keyboard.press('r')
  assert.ok(await page.evaluate(()=>__orbit.sim.p.reload>0))
  await page.keyboard.press('f')
  assert.ok(await page.evaluate(()=>__orbit.sim.p.knife&&!__orbit.sim.p.reload))
  await page.keyboard.press('f')
  await page.keyboard.press('q')
  assert.ok(await page.evaluate(()=>!__orbit.sim.p.knife&&__orbit.sim.p.guard>0))
  await page.keyboard.press('t')
  assert.ok(await page.evaluate(()=>__orbit.sim.p.torch))
  // Idle under attack to verify the failure state and automatic recovery.
  const dead=await page.evaluate(()=>{
   const app=__orbit,sim=app.sim
   sim.turn(-sim.p.yaw,-sim.p.pitch)
   for(let i=0;i<4000&&sim.active;i++){
    sim.tick(.01,i<103?{z:1}:{})
    if(i%20===0||!sim.active)app.events()
   }
   return app.mode
  })
  assert.equal(dead,'dead')
  await click('retry');await mode('play');await advance(.055)
  assert.deepEqual((await read()).pos,[0,1.7])
  assert.equal((await read()).hp,100)
  await shot('deck1')
  for(let stage=0;stage<5;stage++){
   const info=await read()
   assert.equal(info.i,stage)
   assert.equal(info.e,0)
   assert.equal(info.unlocked,Math.max(1,stage))
   assert.equal(info.audio,'running')
   let award=false,finished=false
   for(let j=0;j<14;j++){
    const r=await page.evaluate(()=>window.drive())
    assert.equal(r.error,0)
    assert.notEqual(r.mode,'dead')
    if(r.mode==='log'){
     assert.deepEqual(r.logs,Array.from({length:stage+1},(_,n)=>n))
     await shot('log'+(stage+1))
     await click('back');await mode('play')
    }
    if(r.kind==='award'){
     award=true
     assert.equal(r.weapons,stage+1);assert.equal(r.gun,stage)
     assert.equal(r.save,r.weapons)
     await advance(.16);await advance(.16);await advance(.16)
     await shot('award'+(stage+1))
     await page.keyboard.press('Tab');await mode('map')
     await click('transcript');await mode('transcript')
     assert.ok((await page.locator('.transcript article').count())>=5)
     await shot('communications')
     await click('back');await click('gear');await mode('gear')
     assert.equal(await page.locator('.gun-spec').count(),r.weapons)
     await shot('equipment')
     await click('resume');await mode('play')
     await page.keyboard.press('p');await mode('pause')
     await click('save');await click('load');await click('restore:manual');await mode('play')
     const restored=await read()
     assert.equal(restored.gun,r.gun);assert.equal(restored.unlocked,r.weapons)
     await page.keyboard.press('1');await advance(.16);await advance(.16);await advance(.16)
     assert.equal((await read()).gun,0)
     await page.mouse.wheel(0,120);await advance(.1)
     assert.equal((await read()).gun,1)
     await page.keyboard.press(String(stage+1));await advance(.16)
     assert.equal((await read()).gun,stage)
    }
    if(r.kind==='clear'){
     assert.equal(award,stage>0&&stage<4)
     console.log('Deck',stage+1,JSON.stringify(r))
     if(stage!==4){
      await mode('clear');await shot('result'+stage)
      await click('next');await mode('play')
      await advance(.05);await shot('deck'+(stage+2))
     }else{
      await mode('ending')
      for(let i=0;i<3;i++){
       await advance(i===0?2.3:6.2)
       await shot('outro'+i)
      }
      await advance(5);await mode('win')
      assert.ok(await page.locator('#space.planet img').isVisible())
      assert.ok(await page.evaluate(()=>document.querySelector('#space img').naturalWidth>=1000))
      await shot('final')
      await click('title');await mode('title')
      await click('chapters');await mode('chapters')
      assert.equal(await page.locator('.record:enabled').count(),5)
      await click('choose:2');await click('accept');await mode('play')
      assert.equal((await read()).unlocked,2)
     }
     finished=true;break
    }
   }
   assert.equal(finished,true)
  }
  assert.equal(await page.locator('#error').isVisible(),false)
  assert.deepEqual(errors,[])
  console.log('Campaign: all stages, unlocks, save, death, retry, ending, chapters OK')
 }finally{await browser.close()}
}
if(!process.env.CAMPAIGN_ONLY)await smoke()
if(!process.env.SMOKE_ONLY)await campaign()
