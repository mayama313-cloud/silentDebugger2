import { stages } from './campaign.js'
import { clock,pad } from './simulation.js'
import { guns } from './arsenal.js'
import { drawMap } from './hud.js'
import {auditions} from './auditions.js'

const paths={
  play:'M6 4.5v15l13-7.5Z',right:'m9 6 6 6-6 6',back:'M20 12H4m7-7-7 7 7 7',
  next:'M4 12h16m-7-7 7 7-7 7',quit:'M9 4H4v16h5m4-13 5 5-5 5m-5-5h11',
  resume:'m5 5 10 7-10 7Zm13 0v14',close:'M5 5l14 14M5 19 19 5',
  chapters:'m3 7 9-4 9 4-9 4ZM3 12l9 4 9-4M3 17l9 4 9-4',
  sound:'M3 9h4l5-4v14l-5-4H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  muted:'M3 9h4l5-4v14l-5-4H3Zm13 0 6 6m-6 0 6-6',
  full:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',shrink:'M9 4v5H4m11-5v5h5m-5 11v-5h5M9 20v-5H4',
  settings:'M5 5v14m7-14v14m7-14v14M2 9h6M9 15h6m1-8h6',
  controls:'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM6 9h.5M10 9h.5M14 9h.5M18 9h.5M6 12h.5M10 12h.5M14 12h.5M18 12h.5M8 15h8',
  phones:'M3 14v-2a9 9 0 0 1 18 0v2M4 12h3v8H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 1-2Zm16 0h-3v8h2a2 2 0 0 0 2-2v-4a2 2 0 0 0-1-2Z',
  save:'M4 4h13l3 3v13H4ZM8 4v6h8V4m0 16v-6H8v6',
  load:'M4 8v12h16V8M12 3v11m-4-4 4 4 4-4',
  restart:'M4 10a8.3 8.3 0 1 1 1 7M4 4v6h6',
  check:'m4 12 5 5L20 6',diamond:'m12 3 9 9-9 9-9-9Z',
  map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15',
  log:'M6 3h12v18H6ZM9 8h6m-6 4h6m-6 4h4',
  lock:'M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3m-4 5v2'
}
export function icon(name){
 return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
}
const mark='<svg class="orb-mark" viewBox="0 0 48 46" aria-hidden="true"><circle cx="24" cy="23" r="15.5"/><ellipse cx="24" cy="23" rx="24.5" ry="6.1" transform="rotate(-35 24 23)"/><path d="m10 29 29-11" opacity=".5"/><circle cx="38" cy="7" r="2.6" fill="#ffc15b" stroke="none"/></svg>'
export const signal='<span class="signal" aria-hidden="true">'+[6,11,22,14,26,35,19,7,11,20,12,9,24,16,8,6].map(h=>'<i style="height:'+h+'px"></i>').join('')+'</span>'
const label=(accent,title)=>`<div><div class="eyebrow">${accent}</div><h2>${title}</h2></div>`
const btn=(act,text,symbol='',style='secondary',arrow=false)=>`<button type="button" class="${style}" data-action="${act}">${symbol?icon(symbol):''}<span>${text}</span>${arrow?icon('right'):''}</button>`
const round=(act,name,tip)=>`<button type="button" class="icon-btn" data-action="${act}" aria-label="${tip}" title="${tip}">${icon(name)}</button>`
const nav=(act,text,symbol,first=false)=>btn(act,text,symbol,first?'primary':'plain',true)
const panel=(accent,title,body,wide=false)=>`<div class="panel${wide?' wide':''}"><div class="headline">${label(accent,title)}${round('back','close','閉じる')}</div>${body}</div>`
const clean=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const detail=s=>'<p class="detail">'+s+'</p>'
const actions=(a,b)=>'<div class="actions">'+a+b+'</div>'
const back=btn('back','戻る','back')
const tabs=['操作','映像','サウンド']
const keys=[
 ['移動','W A S D'],['視点移動','マウス'],['射撃','左ボタン'],['精密照準','右ボタン'],
 ['走る','Shift'],['ジャンプ','Space'],['しゃがむ','C'],['再装填','R'],['武器選択','1 ～ 4'],['武器切替','ホイール'],
 ['ブリンク','E'],['パリィ','Q'],['ナイフ','F'],['端末・アイテム','G'],['ライト','T'],['マップ・記録','Tab'],['消音切替','M'],['一時停止・設定','Esc / P'],['全画面切替','F11']
]
export function settingsBody(tab,s){
 const range=(key,name,min,max,step=.01,unit='')=>{
  const value=s[key],pct=(value-min)*100/(max-min)
  return `<label class="setting"><span>${name}</span><input type="range" data-key="${key}" min="${min}" max="${max}" value="${value}" step="${step}" style="--pct:${pct}%"><output>${format(key,value)}</output></label>`
 }
 const check=(key,name)=>`<label class="setting"><span>${name}</span><input type="checkbox" data-key="${key}" ${s[key]?'checked':''}></label>`
 if(tab===0)return range('sensitivity','マウス感度',.1,2.5)+range('ads','照準中の感度倍率',.15,1)+check('invert','上下操作を反転')+
  range('fov','視野角（垂直）',52,90,1)+detail('数字を小さくすると、視点がゆっくり動きます。照準時は通常の感度に倍率を掛けます。')
 if(tab===1)return '<label class="setting"><span>描画品質</span><select data-key="quality">'+
  [['low','軽量'],['balanced','標準'],['high','高精細']].map(([id,text])=>`<option value="${id}" ${s.quality===id?'selected':''}>${text}</option>`).join('')+'</select></label>'+
  range('shake','画面の揺れ',0,1)+check('flicker','照明の点滅・強い閃光')+check('captions','襲撃の方向と音を字幕で表示')+
  detail('「標準」では負荷に応じて解像度を自動調整します。「軽量」では床の反射と動的な影を省略します。')
 return range('master','全体の音量',0,1)+range('effects','効果音',0,1)+range('music','BGM・船内環境音',0,1)+check('muted','すべて消音')+
  '<div class="setting listen"><label for="audition">効果音の試聴</label><select id="audition">'+
  Object.entries(auditions).map(([id,{title}])=>`<option value="${id}">${title}</option>`).join('')+
  '</select>'+btn('soundtest','再生','sound')+'</div>'
}
export function format(key,value){
 if(key==='sensitivity'||key==='ads')return Number(value).toFixed(2)+'×'
 if(key==='fov')return value+'°'
 return Math.round(value*100)+'%'
}
const fmtDate=t=>new Date(t).toLocaleString('ja-JP',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
function record(act,code,name,meta,locked){
 return `<button class="record" data-action="${act}" ${locked?'disabled':''}><span>${code}</span><b>${name}</b><span>${meta}</span>${icon(locked?'lock':'right')}</button>`
}
function goals(sim){
 return '<div class="objs">'+sim.stage.goals.map((g,i)=>{
  const c=i===sim.s.progress?'now':i<sim.s.progress?'done':'todo'
  return '<span class="'+c+'">'+icon(c==='done'?'check':'diamond')+g.name+'</span>'
 }).join('')+'</div>'
}
function stats(s,all=false){
 return '<div class="stats">'+[['経過時間',clock(s.time+(all?s.totalTime:0))],['撃破数',s.kills+(all?s.totalKills:0)],['乗員記録',s.logs.length+' / 5']].map(([k,v])=>
  `<div><strong>${v}</strong><span class="detail">${k}</span></div>`).join('')+'</div>'
}

export function buildPanel(app){
 const {mode,menu,archive,sim,settings,tab}=app,s=sim?.s,stage=sim?.stage
 const last=archive.last()
 let html=''
 switch(mode){
  case 'title':
   html=`<div class="topline"><div class="ship-mark">${mark}<div><strong>ISANA</strong><small>DEEP SPACE SURVEY</small></div></div><div class="utilities">
    ${round('mute',settings.muted?'muted':'sound',settings.muted?'消音を解除':'消音')}
    ${round('full',document.fullscreenElement?'shrink':'full','全画面切替')}
   </div></div>
   <div class="title-wrap">
    <h1><img src="assets/title.svg" alt="PALE ORBIT"></h1>
    <div class="kana">ペイル・オービット</div>
    <div class="menulist">
     ${last?nav('continue','つづきから','play',true):''}
     ${nav('new','ニューゲーム',last?'restart':'play',!last)}
     ${archive.unlocked>0?nav('chapters','チャプター選択','chapters'):''}
     ${archive.slot('manual')?nav('load','ロード','load'):''}
     ${nav('settings','設定','settings')}${nav('controls','操作方法','controls')}
    </div>
   </div>
   <div class="bottomline"><div class="phones">${icon('phones')} ヘッドホン推奨</div><div class="ship-data"><div><b>深宇宙探査船 イサナ</b><br>MINAMO　/　LOW ORBIT</div>${signal}</div></div>`
   break
  case 'pause':
   html=`<section class="pause"><div>${label('PALE ORBIT　 /　 PAUSED','一時停止')}
    <div class="menulist">
    ${nav('resume','探索を再開','resume',true)}${nav('map','マップ・記録','map')}
    ${nav('save','セーブ','save')}${nav('load','ロード','load')}${nav('settings','設定','settings')}
    ${nav('controls','操作方法','controls')}${nav('quit','タイトルに戻る','quit')}
    </div></div>
    <div class="objective-card"><div class="eyebrow">STAGE 0${s.index+1}　/　DECK ${stage.deck}</div>
    <h3>${stage.title}</h3>${goals(sim)}<div class="line"></div>
    ${detail(sim.p.hp+' HP　　'+s.kills+' 撃破　　'+clock(s.time))}</div>
   </section>`
   break
  case 'settings':
   html=panel('System configuration','設定',`
   <div class="tabs">${tabs.map((k,i)=>`<button class="${i===tab?'selected':''}" data-action="tab:${i}">${k}</button>`).join('')}</div>
   <div class="settings-body">${settingsBody(tab,settings)}</div>
   ${actions(btn('defaults','初期設定に戻す','restart'),btn('back','完了','check','primary'))}`)
   break
  case 'controls':
   html=panel('Input guide','操作方法','<div class="key-list">'+keys.map(([n,v])=>'<div><span>'+n+'</span><kbd>'+v+'</kbd></div>').join('')+'</div>'+
    detail('ガトリングは右ボタンで予備回転。空の弾倉は自動で再装填します。マウスが固定されない場合は、右ドラッグか矢印キーで視点を動かせます。')+actions(back,btn('settings','感度を調整','settings')),true)
   break
  case 'log':{
   const index=app.logIndex,entry=stages[index].logs[0]
   html=panel('Archive　/　0'+(index+1),entry.title,'<div class="log-author">'+icon('log')+entry.author+'</div><p class="logtext">'+entry.body+'</p>'+
    actions(detail('乗員記録　'+s.logs.length+' / 5'),btn('back','閉じる','check','primary')))
   break
  }
  case 'transcript':
   html=panel('Radio history　/　ISANA','通信履歴',
    '<div class="transcript">'+s.messages.slice().reverse().map(msg=>
     '<article><div><time>DECK '+clean(msg.deck??stage.deck)+'　'+clock(msg.time)+'</time><b>'+clean(msg.speaker)+'</b></div><p>'+clean(msg.text)+'</p></article>'
    ).join('')+'</div>'+actions(back,btn('resume','探索を再開','play','primary')),true)
   break
  case 'gear':
   html=panel('Equipment　/　'+s.unlocked+' of 4','装備',
    '<div class="loadout">'+guns.map((g,i)=>i<s.unlocked?
      '<button class="gun-spec" data-action="equip:'+i+'" style="--accent:'+g.color+'"><span><kbd>'+(i+1)+'</kbd>　'+g.model+'　'+g.name+
      '　'+g.type+'</span><span>'+g.hint+'</span><small>'+s.p.ammo[i]+' / '+g.mag+'　　'+(!s.p.knife&&s.p.gun===i?'装備中':'選択して再開')+'</small></button>':
      '<div class="not-issued">'+icon('lock')+' 第 '+(i+1)+' ステージで入手</div>'
    ).join('')+'</div>'+actions(back,btn('resume','探索を再開','play','primary')),true)
   break
  case 'map':
   html=panel('Deck '+stage.deck+'　/　'+stage.code,stage.title,`<div class="map-grid"><div><canvas id="map" width="880" height="880"></canvas>
    <div class="detail key-legend"><span style="color:#80f3f7">▲ 現在地</span><span style="color:var(--yellow)">◆ 目標</span><span>▣ 記録</span><span style="color:#71ffb8">✚ 回復</span></div>
    </div><aside><div class="eyebrow">Route</div>${goals(sim)}
    <div class="line"></div><h3>乗員記録　${s.logs.length} / 5</h3>
    <div class="records">${stages.map((st,i)=>record('log:'+i,'0'+(i+1),s.logs.includes(i)?st.logs[0].title:'未回収','',!s.logs.includes(i))).join('')}</div>
    </aside></div>${actions('<div class="tool-group">'+btn('pause','一時停止','back')+btn('transcript','通信履歴','log')+btn('gear','装備','controls')+'</div>',btn('resume','探索を再開','play','primary'))}`,true)
   break
  case 'load':
   html=panel('Restore point','ロード','<div class="records">'+['auto','manual'].map(id=>{
    const slot=archive.slot(id)
    return record('restore:'+id,id==='auto'?'AUTO':'SAVE',slot?stages[slot.state.index].title:'記録なし',slot?fmtDate(slot.timestamp):'',!slot)
   }).join('')+'</div>'+detail('選んだ時点から再開します。現在の未保存の進行は失われます。')+actions(back,''))
   break
  case 'chapters':
   html=panel('Mission select','チャプター選択','<div class="records">'+stages.map((s,i)=>record('choose:'+i,'0'+(i+1),s.title,s.chapter,i>archive.unlocked)).join('')+
    '</div>'+detail('到達済みの区画の先頭から開始します。武器は進行に合わせて支給されます。')+actions(back,''))
   break
  case 'confirm':
   html=panel('Confirm',app.confirmTitle,detail(app.confirmBody)+actions(btn('back','キャンセル','back'),btn('accept','決定','check','primary')))
   break
  case 'clear':case 'win':case 'dead':{
   const dead=mode==='dead',win=mode==='win'
   const title=dead?'生命反応消失':win?'イサナからの脱出':'区画クリア'
   const heading=dead?'SIGNAL LOST':win?'MISSION COMPLETE':'STAGE 0'+(s.index+1)+'   /   '+stage.code
   html=`<div class="report"><div class="eyebrow">${heading}</div><h2>${title}</h2>
   <p>${dead?'生命維持装置が停止しました。':win?'七番艇、生存者十三名。'+(s.logs.length===5?'すべての乗員記録を回収しました。':'未回収の乗員記録が残っています。'):stage.report}</p>
   ${stats(s,win)}
   <div class="actions">
   ${dead?btn('retry','チェックポイントから再開','restart','primary')+btn('restart','区画の最初から','chapters')+btn('load','ロード','load'):win?btn('chapters','チャプター選択','chapters','primary'):btn('next','次の区画　／　'+stages[s.index+1].title,'next','primary')}
   ${btn('title','タイトルへ','quit')}
   </div></div>`
   break
  }
 }
 menu.innerHTML=html;menu.scrollTop=0
 if(mode==='map')drawMap(document.getElementById('map'),sim)
}
