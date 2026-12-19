import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { bundle } from '../tools/build.mjs'
export async function openGame({production=false,width=1152,height=648}={}){
 await fs.mkdir('qa',{recursive:true})
 await bundle({test:!production})
 let file='dist/PALE-ORBIT.html'
 if(!production){
  const source=(await fs.readFile('index.html','utf8')).replace('<head>','<head><base href="../">')
   .replace('src="pale-orbit.js"','src="qa/test-bundle.js"')
  file='qa/test.html';await fs.writeFile(file,source)
 }
 const executablePath=[process.env.BROWSER_PATH,process.env.EDGE,
 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
 'C:/Program Files/Google/Chrome/Application/chrome.exe',
 '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 '/usr/bin/chromium','/usr/bin/google-chrome'].find(x=>x&&existsSync(x))
 const browser=await chromium.launch({executablePath,headless:true,
   args:['--enable-unsafe-swiftshader','--disable-background-networking','--no-first-run']})
 const page=await browser.newPage({viewport:{width,height}})
 page.setDefaultTimeout(45000)
 const errors=[]
 page.on('console',m=>{
  if(m.type()==='error'||m.type()==='warning'&&!m.text().includes('ReadPixels')){
   console.warn(m.type(),m.text().slice(0,1500))
   if(m.type()==='error')errors.push(m.text())
  }
 })
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 await page.context().setOffline(true)
 await page.goto(pathToFileURL(path.resolve(file)).href)
 const click=async action=>page.locator('[data-action="'+action+'"]:visible').first().click()
 const mode=async target=>page.waitForFunction(m=>document.body.dataset.mode===m&&!document.querySelector('#game').classList.contains('busy'),target)
 const shot=async name=>page.screenshot({animations:'disabled',path:'qa/'+name+'.png'})
 const read=()=>page.evaluate(()=>{const a=window.__orbit,s=a.sim?.s
  return {mode:a.mode,lock:!!document.pointerLockElement,t:s?.time,i:s?.index,p:s?.progress,unlocked:s?.unlocked,hp:s?.p.hp,gun:s?.p.gun,yaw:s?.p.yaw,pos:[s?.p.x,s?.p.z],saved:a.archive.persisted,
   e:s?.enemies.length,audio:a.audio.ctx?.state,tri:a.view?.renderer.info.render.triangles}
 })
 return {browser,page,click,shot,read,mode,errors}
}
