import { Simulation } from './simulation.js'

export const defaults=Object.freeze({
 sensitivity:.67,ads:.61,invert:false,fov:68,shake:.62,flicker:true,quality:'balanced',
 master:.79,music:.51,effects:.91,muted:false,captions:true
})
const key='pale-orbit.v5.'
function settingsFrom(raw){
 let out={...defaults}
 for(const k of Object.keys(out)){
  if(typeof raw?.[k]!==typeof out[k])continue
  if(typeof out[k]==='number'){
   let [a,b]=({sensitivity:[.1,2.5],ads:[.15,1],fov:[52,90]})[k]||[0,1]
   if(!Number.isFinite(raw[k])||raw[k]<a||raw[k]>b)continue
  }
  if(k==='quality'&&!['balanced','high','low'].includes(raw[k]))continue
  out[k]=raw[k]
 }
 return out
}
export class Archive{
 constructor(store){
  try{this.store=store??window.localStorage}catch{}
  this.fallback=new Map()
  this.persisted=!!this.store
  this.settings=settingsFrom(this.read('settings'))
  this.unlocked=Math.max(0,Math.min(4,Number(this.read('unlocked'))||0))
 }
 read(id){
  try{return this.fallback.get(id)??JSON.parse(this.store?.getItem(key+id)??'null')}catch{return null}
 }
 write(id,value){
  this.fallback.set(id,structuredClone(value))
  try{
   this.store.setItem(key+id,JSON.stringify(value))
   return true
  }catch{this.persisted=false;return false}
 }
 saveSettings(){return this.write('settings',this.settings)}
 slot(id){
  const entry=this.read(id)
  if(!entry||!Number.isFinite(entry.timestamp)||!Simulation.valid(entry.state))return null
  return entry
 }
 last(){
  const auto=this.slot('auto'),manual=this.slot('manual')
  return manual&&(!auto||auto.timestamp<manual.timestamp)?manual:auto
 }
 save(id,sim){
  if(!sim.active)return false
  this.unlock(sim.s.index)
  return this.write(id,{timestamp:Date.now(),state:sim.snapshot()})
 }
 unlock(index){
  this.unlocked=Math.max(index,this.unlocked)
  this.write('unlocked',this.unlocked)
 }
}
