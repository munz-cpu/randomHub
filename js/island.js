function islandNames(text){
 let names
 try{names=raceNames(text)}catch(e){
  if(e.message.includes('200'))throw Error('최대 24마리까지 참가할 수 있어요.')
  throw e
 }
 if(names.length<2||names.length>24)throw Error('2~24마리로 명단을 맞춰 주세요.')
 return names
}

const islandStep=1/30
const islandDistance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const islandFire={x:0,z:-1.9}

function islandSpot(random){
 const angle=random()*Math.PI*2,r=Math.sqrt(random())*4.25
 const point={x:r*Math.cos(angle),z:r*Math.sin(angle)+.35}
 if(islandDistance(point,islandFire)<1.15)point.z+=2
 return point
}

function scatterIslandFood(game){
 for(let n=0;n<30;n++){
  const spot=islandSpot(game.random)
  if(game.ground.some(f=>islandDistance(f,spot)<.95))continue
  if(game.alive.some(p=>islandDistance(p,spot)<.8))continue
  game.ground.push({...spot,kind:game.random()<.6?'fruit':'nut'})
  return
 }
}

function createIslandGame(names,random=Math.random){
 const players=names.map((name,id)=>{
  const angle=(id+.5)*2*Math.PI/names.length
  const radius=names.length>14&&id%2?2.5:3.85
  return {name,id,x:radius*Math.sin(angle),z:.35+radius*Math.cos(angle),hp:75,
   yaw:angle+Math.PI/2,distance:0,drive:0,held:null,rest:0,roam:islandSpot(random)}
 })
 const game={players,alive:[...players],ground:[],log:[],exits:[],random,time:0,nextFood:3.25,focus:null}
 for(let i=0;i<Math.max(3,Math.ceil(names.length*.85));i++)scatterIslandFood(game)
 return game
}

function islandEvent(g,kind,p,title,story,other=null){
 const event={kind,id:p.id,other:other?.id,title,story,time:g.time}
 g.log.push(event)
 const priority={eat:1,steal:2,out:3}
 if(!g.focus||g.time-g.focus.time>1.65||priority[kind]>priority[g.focus.kind]||kind==='out')g.focus=event
}

// Choose using one snapshot of the island, before any contestant moves.
function islandIntent(g,p){
 if(p.rest>g.time)return [0,0]
 let best=Infinity,target=null
 for(const f of g.ground){
  const d=islandDistance(p,f)
  if(d<best){best=d;target=f}
 }
 let nearest=null,near=Infinity
 for(const q of g.alive){
  if(p===q)continue
  const d=islandDistance(p,q)
  if(p.held&&!q.held&&d<near){near=d;nearest=q}
  if(!p.held&&q.held&&g.time>=q.safeUntil&&d<best*.93&&d<4.4){
   best=d;target=q
  }
 }
 if(p.held||!target){
  if(islandDistance(p,p.roam)<.36)p.roam=islandSpot(g.random)
  target=p.roam
 }
 let dx=target.x-p.x,dz=target.z-p.z
 if(nearest&&near<2.5){
  dx=p.x-nearest.x-.22*p.x
  dz=p.z-nearest.z-.22*p.z
 }
 const dist=Math.hypot(dx,dz)||1
 dx/=dist;dz/=dist
 // Turn around the fire when it blocks the direct route.
 const ox=p.x,oz=p.z+1.9
 if(Math.hypot(ox,oz)<1.6&&dx*ox+dz*oz<0&&Math.abs(dx*oz-dz*ox)<.94){
  const side=dx*oz-dz*ox>0?1:-1
  dx=oz*side;dz=-ox*side
 }
 const speed=p.held?1.12:target===p.roam?1.4:2.15
 const scale=speed*islandStep/(Math.hypot(dx,dz)||1)
 return [dx*scale,dz*scale]
}

function moveIslandPlayers(g){
 const moves=g.alive.map(p=>islandIntent(g,p))
 const starts=g.alive.map(p=>({x:p.x,z:p.z}))
 g.alive.forEach((p,i)=>{p.x+=moves[i][0];p.z+=moves[i][1]})
 for(let pass=0;pass<2;pass++)for(const [i,p] of g.alive.entries()){
  for(let j=0;j<i;j++){
   const q=g.alive[j],d=islandDistance(p,q)
   if(d>=.72)continue
   const amount=(.72-d)/2,dx=d?(p.x-q.x)/d:1,dz=d?(p.z-q.z)/d:0
   p.x+=dx*amount;p.z+=dz*amount
   q.x-=dx*amount;q.z-=dz*amount
  }
  const fire=islandDistance(p,islandFire)
  if(fire<.94){
   p.x=fire?p.x*.94/fire:.94
   p.z=fire?(p.z+1.9)*.94/fire-1.9:-1.9
  }
  const r=Math.hypot(p.x,p.z)
  if(r>4.65){p.x*=4.65/r;p.z*=4.65/r}
 }
 g.alive.forEach((p,i)=>{
  const prev=starts[i],step=islandDistance(p,prev)
  p.distance+=step
  p.drive=Math.min(1,step/islandStep*.65)
  if(step>.004)p.yaw=Math.atan2(p.z-prev.z,p.x-prev.x)
 })
}

function resolveIslandFood(g){
 // Resolve simultaneous contacts by distance, breaking equal distances randomly.
 const claims=[]
 for(const p of g.alive){
  if(p.held||p.rest>g.time)continue
  for(const f of g.ground){
   const d=islandDistance(p,f)
   if(d<=.48)claims.push({p,f,d,tie:g.random()})
  }
  for(const q of g.alive){
   if(!q.held||q.safeUntil>g.time)continue
   const d=islandDistance(p,q)
   if(d<=.93)claims.push({p,q,f:q.held,d,tie:g.random()})
  }
 }
 const used=new Set()
 for(const {p,q,f} of claims.sort((a,b)=>a.d-b.d||a.tie-b.tie)){
  if(p.held||used.has(f))continue
  used.add(f)
  if(q){
   q.held=null
   q.rest=g.time+.65
   islandEvent(g,'steal',p,p.name+'의 먹이 가로채기',q.name+'에게서 '+(f.kind==='fruit'?'바나나':'코코넛')+'를 빼앗았습니다.',q)
  }else g.ground.splice(g.ground.indexOf(f),1)
  p.held=f
  p.grabbed=g.time
  p.from=q?.id
  p.safeUntil=g.time+(q?1.05:.62)
  p.eatAt=g.time+(q ? .95 : 1.72)
 }
 for(const p of g.alive){
  if(!p.held||g.time<p.eatAt)continue
  const fruit=p.held.kind==='fruit',before=p.hp
  p.hp=Math.min(100,p.hp+(fruit?16:22))
  p.held=null
  p.rest=g.time+.34
  p.ate=g.time
  p.gain=Math.ceil(p.hp)-Math.ceil(before)
  islandEvent(g,'eat',p,p.name+' 체력 +'+p.gain,(fruit?'바나나':'코코넛')+'를 먹었습니다.')
 }
}

function stepIsland(g){
 if(g.alive.length<=1)return
 g.time+=islandStep
 if(g.time>=g.nextFood){
  const batch=Math.min(g.alive.length-g.ground.length,Math.max(2,Math.round(g.alive.length*.52)))
  for(let i=0;i<batch;i++)scatterIslandFood(g)
  g.nextFood+=Math.max(3.4,7*batch/g.alive.length)*(.8+g.random()*.4)
 }
 moveIslandPlayers(g)
 const empty=[]
 for(const p of g.alive){
  const cost=(2.6+.055*g.time+.7*p.drive)*islandStep
  if(p.hp<=cost)empty.push({p,fraction:p.hp/cost,tie:g.random()})
  else p.hp-=cost
 }
 // Stop at the first instant only one remains, even on a near-simultaneous finish.
 for(const {p,fraction} of empty.sort((a,b)=>a.fraction-b.fraction||a.tie-b.tie)){
  if(g.alive.length===1)break
  p.hp=0
  p.exit=g.time-islandStep*(1-fraction)
  p.place=g.alive.length
  if(p.held){g.ground.push({...p.held,x:p.x,z:p.z});p.held=null}
  g.exits.unshift(p)
  g.alive.splice(g.alive.indexOf(p),1)
  islandEvent(g,'out',p,p.name+' 탈락 · '+p.place+'위','체력이 모두 떨어졌습니다.')
 }
 if(g.alive.length>1)resolveIslandFood(g)
}

// Elimination is immediate in the simulation. Only the display keeps a fallen body.
const islandFallSeconds=2.35
function updateIslandFalls(game,falls,dt,skip=false){
 for(const [id,age] of falls){
  if(skip||age+dt>=islandFallSeconds)falls.delete(id)
  else falls.set(id,age+dt)
 }
 for(const p of game.exits){
  if(p.exitShown)continue
  p.exitShown=true
  if(!skip)falls.set(p.id,0)
 }
}

function startIsland(){
 document.title='침팬지 무인도 | RandomHub'
 const root=$('.game')
 root.className='islandGame'
 root.innerHTML=`
 <h1>침팬지 무인도</h1>
 <div class="isLayout">
  <div>
   <div class="isView">
    <canvas aria-hidden="true"></canvas><div class="isTags"></div>
    <div class="isStatus"><strong class="isDay"></strong><small class="isCount"></small></div>
   </div>
   <div class="isCaption" aria-live="polite"><strong></strong><p></p></div>
   <div class="isBar" hidden><button id="isPause">일시정지</button><button id="isSpeed">1배속</button><button id="isNext">다음 사건</button><button id="isSkip">결과 보기</button></div>
  </div>
  <aside>
   <div id="isSetup"><label for="isNames">참가 명단</label>
    <textarea id="isNames" rows="4"></textarea>

    <p>2~24마리 · 쉼표 또는 줄바꿈으로 구분<br>같은 이름은 망고*3처럼 입력하세요.</p>
    <div role="alert"></div>
    <button id="isStart" class="isMain">생존 시작</button>
    <details><summary>프리셋</summary><div class="saves"></div></details>
    <details><summary>생존 규칙</summary><p>체력 75로 시작하고 움직일수록 더 빨리 소모합니다. 바나나는 16, 코코넛은 22를 회복합니다. 먹기 전에는 다른 침팬지가 빼앗을 수 있어요. 시간이 갈수록 허기가 심해집니다.</p></details>
   </div>
   <div id="isBoard" hidden><h2></h2><ol></ol>
    <button class="isMain" id="isAgain">다시 뽑기</button><button id="isEdit">명단 수정</button>
    <details><summary>생존 일지</summary><div id="isLog"></div></details>
   </div>
  </aside>
 </div>`
 const input=$('#isNames'),alert=root.querySelector('[role=alert]')
 input.value=readSetting('rh-island-roster-v1')||'망고, 두리, 코코, 밤비, 마루, 보리'
 let names,game,hats,render,paused,speed,last=performance.now(),dirty=true,buffer=0
 let intro=true,celebration=0,lastPanel=-1,logged=0,headline=''
 const falls=new Map()
 const tags=$('.isTags'),board=$('#isBoard'),bar=$('.isBar')
 const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
 try{render=createIslandScene($('.isView canvas'),()=>dirty=true)}
 catch(e){console.error(e)}
 function caption(title,story){
  if(headline===title+story)return
  headline=title+story
  $('.isCaption strong').textContent=title
  $('.isCaption p').textContent=story
 }
 function panel(){
  const {alive,ground,log,time,exits,focus}=game
  const win=!intro&&alive.length===1&&!falls.size
  root.dataset.phase=intro?'setup':win?'win':falls.size?'out':'food'
  $('#isSetup').hidden=!intro
  board.hidden=intro
  bar.hidden=intro||win
  $('#isAgain').hidden=!win
  $('.isStatus').hidden=intro&&!!render
  $('.isDay').textContent=intro?'문자 중계':win?'생존 종료':clock(time)+' · 바닥 먹이 '+ground.length+'개'
  $('.isCount').textContent=intro||win?'':alive.length+'마리 생존'
  if(intro){
   caption('마지막까지 살아남을 침팬지는?','먹이를 주워 먹고 체력을 채워요. 체력이 0이 되면 탈락합니다.')
   return
  }
  if(win)caption(alive[0].name+' 우승',clock(time)+' 생존 · '+exits[0].name+' 탈락으로 마지막까지 살아남았습니다.')
  else if(falls.size)caption(exits[0].name+' 탈락 · '+exits[0].place+'위','체력이 모두 떨어졌습니다.')
  else if(focus&&time-focus.time<2.4)caption(focus.title,focus.story)
  else if(!ground.length&&alive.some(p=>p.held))caption('남은 먹이 쟁탈전','먹이를 든 침팬지에게 다가가면 빼앗을 기회가 생겨요.')
  else caption('먹이를 찾는 중','바나나 +16 · 코코넛 +22 · 먹기 전에는 빼앗길 수 있어요.')
  board.querySelector('h2').textContent=win?'최종 순위':'생존자 · 체력'
  const list=board.querySelector('ol')
  const roster=win?[...alive,...exits]:game.players.filter(p=>p.hp>0||falls.has(p.id))
  const key=win?'results':roster.map(p=>p.id).join(',')
  if(list.dataset.size!==key){
   list.dataset.size=key
   list.replaceChildren(...roster.map((p,k)=>{
    const li=document.createElement('li'),number=document.createElement('b'),name=document.createElement('div')
    number.textContent=p.id+1
    number.style.backgroundColor=islandColor(p.id)
    name.textContent=p.name
    if(win)li.append((k+1)+'위')
    li.append(number,name,document.createElement('strong'))
    if(!win){
     const meter=document.createElement('div')
     meter.className='isHealth'
     meter.setAttribute('role','meter')
     meter.setAttribute('aria-label',p.name+' 체력')
     meter.setAttribute('aria-valuemin','0')
     meter.setAttribute('aria-valuemax','100')
     meter.append(document.createElement('i'))
     li.append(meter)
    }
    return li
   }))
  }
  roster.forEach((p,i)=>{
   const row=list.children[i],value=row.querySelector('strong')
   row.classList.toggle('isActive',!win&&!!p.held)
   if(!win){
    row.classList.toggle('isLow',p.hp<=45)
    row.classList.toggle('isHungry',p.hp<=20)
    row.classList.toggle('isFallen',!p.hp)
    row.style.setProperty('--health',p.hp+'%')
    row.lastElementChild.setAttribute('aria-valuenow',Math.ceil(p.hp))
   }
   const text=win?(i?p.exit.toFixed(2)+'초 탈락':'우승'):p.hp?(p.held?'먹이 보유 · ':'')+Math.ceil(p.hp)+' / 100':'탈락 · 0 / 100'
   if(value.textContent!==text)value.textContent=text
  })
  while(logged<log.length){
   const e=log[logged++],line=document.createElement('p')
   line.textContent=clock(e.time)+' · '+e.title+' — '+e.story
   $('#isLog').prepend(line)
  }
  lastPanel=time
 }
 function resetView(){
  falls.clear()
  buffer=celebration=logged=0
  dirty=true
  last=performance.now()
  board.querySelector('ol').removeAttribute('data-size')
  $('#isLog').replaceChildren()
  tags.replaceChildren(...names.map((name,i)=>{
   const tag=document.createElement('div')
   tag.dataset.name=name
   tag.style.backgroundColor=islandColor(i)
   tag.hidden=true
   return tag
  }))
  panel()
 }
 function setup(){
  try{names=islandNames(input.value)}catch{names=['망고','두리']}
  intro=true
  hats=raceHats(names.length)
  game=createIslandGame(names)
  resetView()
 }
 function start(){
  try{names=islandNames(input.value)}catch(e){alert.textContent=e.message;input.focus();return}
  alert.textContent=''
  writeSetting('rh-island-roster-v1',input.value)
  if(!intro||names.length!==hats.length)hats=raceHats(names.length)
  game=createIslandGame(names)
  intro=false
  speed=1
  paused=false
  $('#isPause').textContent='일시정지'
  $('#isSpeed').textContent='1배속'
  resetView()
  $('.isView').scrollIntoView({block:'nearest'})
 }
 $('#isStart').onclick=$('#isAgain').onclick=start
 $('#isEdit').onclick=()=>{setup();input.focus()}
 $('#isPause').onclick=e=>{paused=!paused;e.target.textContent=paused?'계속하기':'일시정지'}
 $('#isSpeed').onclick=e=>{speed=speed===4?1:speed*2;e.target.textContent=speed+'배속'}
 function advance(toEnd){
  const count=game.log.length
  while(game.alive.length>1&&(toEnd||game.log.length===count))stepIsland(game)
  updateIslandFalls(game,falls,0,toEnd||reducedMotion.matches||!render)
  if(game.alive.length===1)paused=false
  dirty=true
  last=performance.now()
  panel()
 }
 $('#isNext').onclick=()=>advance(false)
 $('#isSkip').onclick=()=>advance(true)
 bindRosterPresets({
  input,hint:alert,validate:islandNames,
  load(){
   setup()
   try{islandNames(input.value);alert.textContent=''}
   catch(e){alert.textContent=e.message+' 명단을 수정해 주세요. 원본은 유지됩니다.'}
  }
 })
 input.oninput=()=>{alert.textContent=''}
 input.onchange=setup
 setup()
 new ResizeObserver(()=>dirty=true).observe($('.isView'))
 function tick(now){
  const dt=Math.max(0,Math.min(.25,(now-last)/1000))
  last=now
  if(!bar.hidden&&!paused){
   buffer+=dt*speed
   while(buffer>=islandStep&&game.alive.length>1){
    stepIsland(game)
    buffer-=islandStep
   }
   const prior=falls.size
   updateIslandFalls(game,falls,dt,reducedMotion.matches||!render)
   if(game.time-lastPanel>=.15||logged!==game.log.length||prior!==falls.size){
    panel()
    dirty=true
   }
  }else if(bar.hidden)celebration+=dt
  if(render&&(dirty||(!reducedMotion.matches&&(!paused||bar.hidden)))){
   dirty=false
   render(game,game.time+(reducedMotion.matches?0:celebration),hats,tags.children,intro,falls)
  }
  requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
