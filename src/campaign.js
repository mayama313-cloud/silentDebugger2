// Distances are metres. x is starboard, z is forward. Rooms share a wall at doorways.
const room = (id,name,kind,x0,z0,x1,z1,h=4.2) => ({id,name,kind,x0,z0,x1,z1,h})
const door = (x,z,axis,width,label,lock=null) => ({x,z,axis,width,label,lock})
const item = (type,x,z,w,d,h,turn=0) => ({type,x,z,w,d,h,turn})
const crate = (x,z,h=1.1,w=1.42,d=1.22) => item('crate',x,z,w,d,h)
const consoleAt = (x,z,turn=0) => item('station',x,z,2.52,1.07,1.56,turn)
const tank = (x,z) => item('tank',x,z,1.56,1.56,4.1)
const pod = (x,z,turn=0) => item('bunk',x,z,1.44,2.95,2.84,turn)
const engine = (x,z) => item('engine',x,z,2.8,2.8,6.5)
const cargo = (x,z,w,d,h) => item('cargo',x,z,w,d,h)
const goal = (id,x,z,kind,name,action,speaker,text,turn=0) =>
  ({id,x,z,kind,name,action,speaker,text,turn})
const log = (x,z,turn,title,author,body) => ({x,z,turn,title,author,body})
const cache = (x,z) => ({x,z})
// A trigger is a proximity circle, a completed objective, or a timer during a defence.
const breach = (when,side,x,z,pack,delay=0) => ({when,side,x,z,pack,delay})
const end = (x,z,next) => goal('exit',x,z,'lift',next+'に向かう','連絡リフトを起動','','')
export const stages = [
 {
  deck:'07', code:'QUARANTINE', title:'検疫研究棟', chapter:'ひとり分の足音',
  spawn:[0,1.7], color:'#15a5b1',
  briefing:'生体信号を検出。保全技師、凪ユウ。研究室で主任のカードを回収してください。',
  report:'研究室の端末に、船内放送と同じ声紋が残っていた。発信源は貨物庫の標本だ。\n居住区から、短い打音が三つ、間を置いて二つ。救難符号だ。',
  rooms:[
   room('axis','中央通路','hall',-3,0,3,30),
   room('lab','生物研究室','lab',-17,6,-3,18,4.8),
   room('aux','補助電源室','aux',3,15,16,27,4.8),
   room('lift','連絡リフト','lift',-4.5,30,4.5,38)
  ],
  doors:[door(-3,12,'x',4.4,'01   BIO LAB'),door(3,21,'x',4.4,'02   AUX POWER'),
   door(0,30,'z',3.6,'06   HABITAT','gate')],
  props:[tank(-6.4,8.6),tank(-6.4,15.4),tank(-12.5,8.6),tank(-12.5,15.4),
   consoleAt(-9.5,16.9),crate(-15.4,7.55,.84),crate(1.93,14.24),crate(-1.94,23.34,1.34),
   item('coil',7,17.6,1.86,1.86,4.8),item('coil',7,24.4,1.86,1.86,4.8),
   item('coil',12,17.6,1.86,1.86,4.8),item('coil',12,24.4,1.86,1.86,4.8),
   crate(4.52,25.35,.94),crate(-3.3,36.42)],
  goals:[
   goal('key',-15.17,12,'key','研究室で主任のカードを回収','カードキーを取る','検疫主任・澪','凪、起きた？　船内放送を信じないで。まず向かいの補助電源を入れて。',Math.PI/2),
   goal('power',14.27,21,'power','補助電源室で通電を復旧','補助電源を接続','船内システム','居住区への経路が復旧。隔壁の認証には検疫主任のカードが必要です。',-Math.PI/2),
   goal('gate',0,30,'gate','中央通路の隔壁を開く','カードをかざす','保全回線・凪','今のは……澪の録音か？　まだ生存者がいるのか。'),
   end(0,36.42,'居住区')
  ],
  logs:[log(-4.76,16.62,0,'採取記録 09','澪 ／ 検疫主任','ミナモの海底で、空洞の多い殻を回収した。\n水槽の外から指で三度叩くと、中から三度返ってくる。\n\n一時間後、誰も触れていないのに、私の咳払いまで聞こえた。標本は貨物区画で隔離する。')],
  caches:[cache(-15.1,16.31),cache(10,16.5)],
  breaches:[
   breach([0,6.8,3.35],'left',-3,9,'c'),
   breach('key','ceiling',-8.76,12.2,'c',.6),
   breach([0,16.4,3.7],'far',.56,28.7,'w'),
   breach([6,21,3.45],'floor',10.5,21,'c'),
   breach('power','rear',4.63,18.64,'cc',.6),
   breach('gate','ceiling',1.2,34.1,'w',.48),
   breach('key','far',0,13.6,'o',1.3)
  ]
 },
 {
  unlock:{after:'roll',gun:1,reason:'名簿の保全権限で、寝台の救助用レーザーを回収。'},
  deck:'06',code:'HABITAT',title:'居住区',chapter:'目覚めない乗客',
  spawn:[0,1.72], color:'#de8554',
  briefing:'冷凍睡眠ユニットに低酸素警報。寝台の乗員名簿から、救える人を探してください。',
  report:'七番艇の眠りは保たれた。十二人の命を乗せた小さな船は、今も母船に繋がっている。\n切り離しを妨げているのは、船腹を這う殻の群れだった。',
  rooms:[
   room('entry','生活通路','living',-3,0,3,12),
   room('lounge','展望ラウンジ','lounge',-12,12,12,24,4.65),
   room('cabin','第七寝台','bunks',-12,24,0,39),
   room('med','医療区画','med',0,24,12,39),
   room('lift','搬送リフト','lift',12,13.5,21,22.5)
  ],
  doors:[door(0,12,'z',4.36,'COMMONS'),door(-6,24,'z',3.92,'CABINS'),
   door(6,24,'z',3.92,'MEDICAL'),door(0,32,'x',3.82,'07   TRANSFER'),
   door(12,18,'x',3.6,'04   FREIGHT','gate')],
  props:[
   item('sofa',-8.65,14.2,4.2,1.4,1,-Math.PI),item('sofa',-8.65,21.8,4.2,1.4,1),
   item('table',-8.6,18,2.8,1.26,.86),item('plant',-2.6,18,2.26,2.26,2.75),
   item('plant',4,21.86,1.5,1.52,2.46),item('table',6.6,15.1,2.8,1.26,.86),
   pod(-10.85,26.18,Math.PI/2),pod(-10.85,29.4,Math.PI/2),pod(-10.85,32.62,Math.PI/2),
   pod(-10.85,35.84,Math.PI/2),pod(-1.09,26.18,-Math.PI/2),pod(-1.09,29.4,-Math.PI/2),
   item('bench',-5.84,29.8,2.27,1.27,.86),item('planetarium',-3.48,36,1.4,1.4,2),
   item('bed',3.3,27.26,1.57,2.76,1.05),item('bed',8.99,27.26,1.57,2.76,1.05),
   item('bed',3.3,34.52,1.57,2.76,1.05),item('bed',8.99,34.52,1.57,2.76,1.05),
   consoleAt(10.16,37.88),crate(16.29,15.1,.93)
  ],
  goals:[
   goal('roll',-7.3,37.42,'data','第七寝台の名簿を照合','乗員名簿を開く','保全回線・凪','七番艇だけ十二人分の脈がある。寝台の番号、全部子どもだ。'),
   goal('air',6.41,37.22,'power','医療区画で酸素を再供給','酸素ポンプを再起動','検疫主任・澪','私が手動で切り離した。侵入経路は吸気ダクトよ。子どもたちの回路は独立させて。'),
   goal('link',-10.21,19.8,'data','ラウンジで艇の回路を独立','独立回路に切り替える','船内システム','七番艇の酸素濃度、正常。貨物用の係留索に異物を検知。',Math.PI/2),
   goal('gate',12,18,'gate','搬送リフトのロックを解除','搬送区画を開放','保全回線・凪','索を外す。待っててくれ、必ず地球へ帰そう。',-Math.PI/2),
   {...end(19.35,18,'貨物庫'),turn:-Math.PI/2}
  ],
  logs:[log(9.5,21.9,0,'星を見る約束','ヒナ ／ 乗客 7-03','お父さんが、星を見失ったら窓を三回、それから二回叩けって。\nいつでも返事するから、って。\n\nパパがいない夜は、わたしが弟に返事をしている。')],
  caches:[cache(-9.7,16),cache(1.61,37.6),cache(10.35,30.47)],
  breaches:[
   breach([0,10,3.54],'ceiling',-2,16,'w'),
   breach([-6,24,4.35],'rear',-5.2,14.34,'cc',1.2),
   breach([-6,30,4],'far',-8.5,36.42,'c'),
   breach('roll','right',0,35.96,'c'),
   breach([4.8,32,4.7],'floor',6,28.44,'w'),
   breach('air','rear',5.5,19.2,'ch',1.1),
   breach('link','ceiling',4.55,17.29,'wc',.7),
   breach('link','rear',-3.64,22.8,'cc',1.6),
   breach([0,10,3.54],'far',0,19,'s',1.55)
  ]
 },
 {
  unlock:{after:'crane',gun:2,reason:'荷役管制室の防衛装備が使用可能に。'},
  deck:'04',code:'FREIGHT',title:'貨物庫',chapter:'海底からの荷物',
  spawn:[0,1.78], color:'#fab336',
  briefing:'係留索の点検路が塞がれています。荷役室の端末で搬送機を動かしてください。',
  report:'最後の殻が砕けると、聞き覚えのある声が途切れた。七番艇の送り出し準備は完了。\nだがエンジンが動かない。澪の記録には、機関室で待つ誰かの名があった。',
  rooms:[
   room('entry','検品通路','freight',-3,0,3,12),
   room('cargo','第一貨物庫','cargo',-15,12,15,39,7.5),
   room('office','荷役管制室','office',-15,3,-3,12),
   room('cold','保冷倉庫','cold',15,18,27,33,5.7),
   room('lift','機関リフト','lift',-4.5,39,4.5,48)
  ],
  doors:[door(0,12,'z',4.54,'HANGAR  4'),door(-9,12,'z',3.68,'CONTROL'),
   door(15,25.5,'x',5.02,'COLD STORE','crane'),door(0,39,'z',3.6,'02   REACTOR','gate')],
  props:[
   cargo(-10,19,6,3,4.9),cargo(-5.4,23.4,3,6,2.52),cargo(-11.74,28.68,3,6,4.86),
   cargo(-5,34,6,3,2.52),cargo(6.62,17.65,6,3,4.95),cargo(11.7,20.5,3,6,2.5),
   cargo(4.84,26,3,6,2.52),cargo(10.3,32.8,6,3,4.86),cargo(4.7,36.4,3,3,2.5),
   crate(-2.5,15.71),crate(1.6,21.82,.94),crate(1.7,23.12,1.91),crate(-8.13,36.4),crate(-7.99,30.2,1.28),
   consoleAt(-12.65,10.62),consoleAt(-5.84,10.62),crate(-4.29,4.38,1.3),
   tank(18,29.66),tank(18,21.14),tank(24.66,29.83),crate(20.52,24.13),crate(21.92,27.9,.83)
  ],
  goals:[
   goal('crane',-11.3,4.56,'crane','荷役管制室でコンテナを吊り上げる','クレーンで搬入口を開ける','荷役主任・柊','搬入口が開いた。赤く脈打つ塊が三つ、冷蔵区画で増殖中だ。根ごと焼いてくれ。',Math.PI),
   goal('nests',21,25.5,'nests','保冷倉庫の発光する卵嚢を破壊','卵嚢を撃つ','保全回線・凪','船内放送が止まった。……まただ。今度はエンジンの音を真似ている。'),
   goal('release',-12.15,36.88,'data','貨物庫の係留索を解除','係留索を巻き取る','船内システム','七番艇、自由浮遊に移行。主機関の出力が不足しています。'),
   goal('gate',0,39,'gate','機関リフトを開く','隔壁を開く','検疫主任・澪','機関室で二系統を同期して。凪、あなたに伝えておきたいことがある。'),
   end(0,46.31,'機関室')
  ],
  nests:[[21,31.37],[25.35,25.04],[22.65,19.8]],
  logs:[log(-13.16,24.14,Math.PI/2,'積荷 44-B','柊 ／ 荷役主任','船外からは聞こえないはずのノックで起こされた。\n検疫主任に怒鳴られた。開けるな、娘じゃない、と。\n\nヒナは眠っている。そうだ。分かってる。今度は俺の声で開けろと言っている。')],
  caches:[cache(-5.47,6),cache(12.94,14.65),cache(-9.38,31.39),cache(25.55,31.42)],
  breaches:[
   breach([0,11,3.62],'far',-.51,29.1,'hc'),
   breach([-8,14,4.24],'floor',-9,8,'c'),
   breach('crane','rear',-4.3,15.46,'wc',.28),
   breach([0,22.5,6.1],'ceiling',-2.1,28,'wc'),
   {...breach([11,25.45,5.8],'far',23.29,26.55,'h'),requires:'crane'},
   breach([19,26,4.1],'ceiling',19.35,28.18,'w'),
   breach('nests','rear',11.2,25.6,'ccw',.34),
   breach([-6,31,5.9],'far',-13,33.5,'ch'),
   breach('release','ceiling',-.44,35.8,'ww',.3),
   breach([0,11,3.62],'far',1.6,24,'l',1.6)
  ]
 },
 {
  unlock:{after:'a',gun:3,reason:'冷却塔の破砕用ランチャーに電力が復旧。'},
  deck:'02',code:'PROPULSION',title:'機関室',chapter:'偽物の心拍',
  spawn:[0,1.68],color:'#fa7339',
  briefing:'主機関が停止しました。左右の冷却器を起動し、中央の点火装置まで戻ってください。',
  report:'点火の振動にまぎれて、かすかな呼吸音が残った。澪の声で続いていた通信は、最後の一通を除き、すべて模倣だった。\n信号の発信源は、今や船橋にある。',
  rooms:[
   room('entry','圧力調整通路','fault',-3,0,3,12),
   room('core','主機関室','core',-10.5,12,10.5,36,6.5),
   room('cool1','冷却塔 A','aux',-22.5,12,-10.5,24,5.4),
   room('cool2','冷却塔 B','aux',10.5,24,22.5,36,5.4),
   room('lift','船橋リフト','lift',-4.5,36,4.5,45)
  ],
  doors:[door(0,12,'z',4.38,'FUSION CORE'),door(-10.5,18,'x',4.2,'A   COOLANT'),
   door(10.5,30,'x',4.2,'B   COOLANT'),door(0,36,'z',3.6,'01   BRIDGE','gate')],
  props:[
   engine(-5.42,17.6),engine(-5.42,24),engine(-5.42,30.4),engine(5.42,17.6),engine(5.42,24),engine(5.42,30.4),
   ...[-1,1].flatMap(s=>[-1,1].map(t=>item('coil',s*16.5,(s<0?18:30)+t*3.2,2.31,2.31,5.4))),
   crate(-8.6,34.4,1.58),crate(-8.5,32.9),crate(8.8,14),crate(-2.8,21.55,.87),crate(2.8,26.44,.99)
  ],
  goals:[
   goal('a',-20.52,18,'power','西側の冷却塔 A を復旧','冷却弁 A を開く','保全回線・凪','冷却弁は開いてる。……エンジンに張りついてるのは何だ？',Math.PI/2),
   goal('b',20.52,30,'power','東側の冷却塔 B を復旧','冷却弁 B を開く','検疫主任・澪','凪、帰ってきて。地球に着くまで無線は切らないで。何があっても、切らないで。',-Math.PI/2),
   goal('start',0,24,'power','中央制御盤で主機関を点火','炉心を再起動','船内システム','炉心を加圧します。安定化まで、機関室内で生き延びてください。'),
   goal('defend',0,24,'defend','再起動が完了するまで生存','機関を防衛','澪 ／ 最終記録','凪、この録音以外は私じゃない。船ごと海に沈めて。あれの声が地球に届く前に。'),
   goal('gate',0,36,'gate','船橋への隔壁を開く','船橋への経路を確保','保全回線・凪','澪、十二人は連れて帰るよ。君との約束だ。'),
   end(0,43.46,'船橋')
  ],
  logs:[log(8.72,20.92,-Math.PI/2,'音の届く距離','澪 ／ 最終記録の断片','電波に乗るのは声だけじゃない。受信側の装置が規則的な振動で変質し始める。\n\n救難信号を止めて。通信機は捨てていい。\n灯りなら、声を運ばずに帰り道を指せる。')],
  caches:[cache(-18.76,13.7),cache(19.5,34.48),cache(-8.88,28.25),cache(3.24,13.83)],
  defendTime:22,
  breaches:[
   breach([0,7,3.2],'right',3,9,'c'),
   breach([-9,18,4.8],'far',-19.58,20.1,'wh'),
   breach('a','rear',-7.8,18.4,'hc',1.3),
   breach([2,27,6],'floor',2,31,'cc'),
   breach([12,30,4.3],'ceiling',17,30,'w'),
   breach('b','rear',8.47,27.38,'wc',.6),
   breach('start','far',0,14.2,'cc'),
   breach('start','ceiling',1.78,32,'w',4),
   breach('start','rear',-8.93,21.25,'ch',8),
   breach('start','far',8.81,28.26,'cw',13),
   breach('start','floor',-1.96,16,'h',17),
   breach('start','far',-4.2,27,'m',2.8)
  ]
 },
 {
  deck:'01',code:'BRIDGE',title:'船橋',chapter:'最後の応答',
  spawn:[0,1.68],color:'#729bff',
  briefing:'地球へ救難信号を送信中。送信を止めて軌道を変更し、七番艇で脱出してください。',
  report:'イサナは大気圏に沈み、船内放送は途切れた。\n窓の向こうで、夜明けが雲のふちを照らしている。',
  rooms:[
   room('entry','航法通路','bridgehall',-3,0,3,18),
   room('radio','深宇宙通信室','office',-15,3,-3,15,4.65),
   room('bridge','中央船橋','bridge',-15,18,15,39,5.2),
   room('escape','七番艇ドック','escape',15,24,25.5,36,4.7)
  ],
  doors:[door(-3,9,'x',3.94,'COMMS'),door(0,18,'z',4.8,'FLIGHT DECK','gate'),
   door(15,30,'x',4,'07   LIFEBOAT','escape')],
  props:[
   consoleAt(-7.7,13.85),consoleAt(-11.19,13.85),item('dish',-8.3,6.48,2.42,2.42,4.65),
   ...[-1,1].flatMap(s=>[consoleAt(s*10.54,35.7),consoleAt(s*7.65,35.7),
    consoleAt(s*8.12,23.2),consoleAt(s*10.95,23.2),
    item('chair',s*9.52,33.86,1,1,1.56),item('chair',s*8.48,21.55,1,1,1.56),
    item('nav',s*5.34,28,2.28,2.28,1.35)]),
   crate(17.75,26.13,1.29),crate(19.2,26.21),item('bed',18.4,33.89,1.49,2.62,1.18)
  ],
  goals:[
   goal('mute',-13.28,8.83,'data','切断する通信回線を特定','地球への送信を遮断','船内システム','長距離回線を物理切断しました。……凪、どうして？　ここから出して。',Math.PI/2),
   goal('gate',0,18,'gate','中央船橋を開放','気密扉を開く','保全回線・凪','声は船橋の奥からだ。乗組員の声を全部覚えてる。'),
   goal('boss',0,32.64,'boss','船橋の擬声体を排除','発光器官を狙う','保全回線・凪','やっと静かになった。あとはイサナを、大気圏へ。'),
   goal('course',0,36.51,'data','航路を大気圏突入に変更','最終航路を確定','船内システム','最終航路を受理。これより全権限を放棄します。よい航海を、凪ユウ。'),
   goal('escape',15,30,'gate','右舷の七番艇ドックを開く','ドックを開放','保全回線・凪','三回、それから二回。今度のノックは、ちゃんと窓からだ。',-Math.PI/2),
   goal('exit',23.46,30,'launch','七番艇でイサナから脱出','七番艇を発進','','',-Math.PI/2)
  ],
  logs:[log(-12.91,31.1,Math.PI/2,'帰還手順','凪 ／ 保全技師・私用メモ','灯台用レーザーの動作を確認。信号を光に置き換えれば、無線を使わず救助艇と交信できる。\n\n澪はいつも通路で僕を見つけると、三度、二度と懐中電灯を瞬かせた。')],
  caches:[cache(-12.4,4.92),cache(-12.71,20.24),cache(12.47,33.5),cache(12.37,20.34)],
  breaches:[
   breach([0,7,3.35],'ceiling',-5.8,9.1,'w'),
   breach('mute','rear',-2,9.3,'ch',.75),
   breach('gate','floor',0,33,'b',.35),
   {...breach([0,26.55,6.5],'rear',-12,26.36,'c',.9),requires:'gate'},
   breach('enrage','far',11.4,29,'wc',.42),
   breach('course','floor',9,30,'h',.88),
   breach('mute','far',-.2,14.2,'r',1.55)
  ]
 }
]

export const intro = [
 [0, '深宇宙探査船 〈イサナ〉', '地球を離れて九年。衛星ミナモの海から、私たちはひとつの殻を引き上げた。'],
 [5.4, '未送信の音声記録　／　検疫主任・澪', '「凪、目が覚めたら、私の声を信じないで。」'],
 [9.6, '覚醒シーケンス　／　第 7 デッキ', '最後の通信から 47 時間。船内に、ひとり分の足音が戻った。']
]
export function epilogue(logCount) {
 return [
  stages.at(-1).report,
  '七番艇の窓を叩いた。三回、そして二回。\n十二人の眠りの向こうから、誰かがぎこちなく叩き返した。',
  logCount === stages.length
    ? '澪が残した手順で、灯台の光を地球へ送った。\n二十六日後、白い救助艇が三度、それから二度、光った。'
    : '僕は送信機を船外に捨てた。\n帰り道を探す僕らの背後で、積荷のない船倉が小さく鳴った。'
 ]
}

// Optional transmissions are triggered by crossing the threshold, never by a
// countdown at spawn. A priority message from an objective can interrupt them.
export const signals=[
 [
  ['lab','保全回線・凪','二番だけ空だ。底に残った殻……内側から割れてる。','radio'],
  ['aux','艦内放送','保全技師、凪ユウ。研究室へお戻りください。主任がお待ちです。','interference']
 ],
 [
  ['lounge','近距離受信　／　七番艇','［窓を叩く音。三回。一拍置いて、二回。］','knock'],
  ['med','保全回線・凪','医療区画の受信機に、僕の声が残ってる。僕は四十七時間、眠っていたのに。','radio']
 ],
 [
  ['cargo','荷役主任・柊','四十四番、Ｂ列。……ヒナか？　そこにいるのか？','interference'],
  ['cold','未登録回線','パパ、ここを開けて。もう叩く指が痛いよ。','interference']
 ],
 [
  ['core','保全回線・凪','炉心の回転数はゼロだ。じゃあ、聞こえてるこの音は……。','radio'],
  ['cool2','機関室　／　異常振動','三回、二回、三回、二回。……打音が速くなっている。','knock']
 ],
 [
  ['radio','長距離送信　／　宛先　地球','こちらイサナ。生存者は一名。私の名前は、凪ユウ。応答してください。','interference'],
  ['escape','七番艇　／　船体センサー','［小さな拳がガラスを叩く。最後の二回だけ、少し遅れた。］','knock']
 ]
]
