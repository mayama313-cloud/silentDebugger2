import { intro,epilogue } from './campaign.js'
import { clamp, PI } from './space.js'

const byId=id=>document.getElementById(id)
export class Film{
 constructor(ending,sim){
  this.ending=ending
  this.shot=-1
  this.t=0
  this.lines=ending?epilogue(sim.s.logs.length).map((line,i)=>[
   [0,5.8,12][i],['航行記録　／　ミナモ周回軌道','七番艇　／　生存者 13 名','個人記録　／　凪ユウ'][i],line
  ]):intro
  this.length=ending?19:14.4
 }
 play(app,dt){
  const t=this.t+=dt
  if(t>this.length){app.skip();return}
  const n=t<this.lines[1][0]?0:t<this.lines[2][0]?1:2
  const [start,speaker,text]=this.lines[n]
  const duration=(this.lines[n+1]?.[0]??this.length)-start,u=(t-start)/duration
  const alpha=clamp(Math.min(u,1-u)*duration*1.62)
  if(n!==this.shot){
   this.shot=n
   const art=this.ending?n===2:n===0
   const space=byId('space')
   space.hidden=!art;space.classList.toggle('planet',this.ending)
   byId('dust').hidden=!art
   byId('cin-speaker').textContent=speaker
   byId('cin-text').textContent=text
   const sound=this.ending?['power','knock','read']:['open','knock','boot']
   app.audio.play(sound[n],null,n===0?.55:.9)
  }
  byId('cinema').style.setProperty('--fade','rgba(0,3,7,'+(1-alpha)+')')
  byId('cin-caption').style.opacity=clamp(alpha*1.36-.19)
  let pose
  if(!this.ending){
   if(n===1)pose={x:-4.1-u*2,z:11.87-u*1.1,y:1.26+u*.2,yaw:-1.29-u*.24,pitch:.061,roll:-.04,fov:60}
   if(n===2){
    const r=Math.pow(1-u,2.37)
    pose={x:-r*.36,z:1.7+.41*r,y:1.625-1.04*r,yaw:r*.31,pitch:r*.68-.038,roll:r*-.26,fov:app.settings.fov-6*r}
   }
  }else{
   if(n===0)pose={x:2.4-2*u,z:27.7+3*u,y:2.16+u*.7,yaw:-.2+.16*u,pitch:-.018,fov:65-3*u}
   if(n===1)pose={x:20.51+u*.24,z:29.46+u*4.64,y:1.56+u*.44,yaw:.046-.056*u,pitch:.05,fov:61}
  }
  if(pose)app.view.render(app.sim.s.time+t,dt,pose)
 }
}
