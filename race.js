function raceNames(text){
 const names=[],counts=new Map(),seen=new Map()
 for(const item of text.split(/[,\n]/)){
  if(!item.trim())continue
  const [name,n='1',...rest]=item.split('*').map(part=>part.trim())
  if(!name||rest.length||!/^\d+$/.test(n)||Number(n)<1)throw Error('이름 뒤에 *와 1 이상의 정수를 입력하세요.')
  if(names.length+Number(n)>200)throw Error('한 경주에 최대 200마리까지 출전할 수 있어요.')
  counts.set(name,(counts.get(name)||0)+Number(n))
  for(let i=0;i<Number(n);i++)names.push(name)
 }
 return names.map(name=>{
  const n=(seen.get(name)||0)+1
  seen.set(name,n)
  return counts.get(name)>1?name+' #'+n:name
 })
}

function raceHats(count){
 const bag=[]
 return Array.from({length:count},()=>{
  if(!bag.length)bag.push(...chimpModel.hats.keys())
  const index=bag.splice(rand(bag.length),1)[0]
  const id=index===0?rand(chimpModel.capCount):chimpModel.capCount+index-1
  return {...chimpModel.hats[index],id}
 })
}
function startRace(){
 document.title='침팬지 대경주 | RandomHub'
 $('.play').className='race'
 $('.game').replaceWith($('#raceUI').content.cloneNode(true))
 const track=$('#track'),input=$('#setup textarea'),go=$('#go'),board=$('#podium'),hint=$('#hint')
 const select=$('#setup select'),title=$('#setup input'),key='rh-presets-v1'
 const saved=new Map(JSON.parse(localStorage.getItem(key)||'[]'))
 let runners=[],audio,enabled=localStorage.getItem('rh-sfx')!=='off'
 const skip=$('#skipIntro')
 const decoded=new Map()
 let currentVoice,voiceToken=0,duck=1
 function stopVoice(){
  voiceToken++
  currentVoice?.stop()
  currentVoice=null
 }
 function voiceError(error){
  console.error('침팬지 효과음 재생 실패',error)
  $('#sound').textContent='효과음 재시도'
  enabled=false
  $('#sound').setAttribute('aria-pressed','false')
 }
 async function call(id,volume=.24){
  if(!enabled)return
  stopVoice()
  const token=voiceToken
  try{
   if(!audio)throw Error('Web Audio unavailable')
   if(audio.state!=='running')await audio.resume()
   if(!decoded.has(id)){
    const bytes=Uint8Array.from(atob(raceClips[id-1]),c=>c.charCodeAt(0))
    decoded.set(id,audio.decodeAudioData(bytes.buffer).then(buffer=>{
     let peak=0
     for(let i=0;i<buffer.numberOfChannels;i++){
      for(const sample of buffer.getChannelData(i))peak=Math.max(peak,Math.abs(sample))
     }
     return {buffer,peak:Math.max(.12,peak)}
    }))
   }
   const {buffer,peak}=await decoded.get(id)
   if(token!==voiceToken||!enabled)return
   const source=audio.createBufferSource(),gain=audio.createGain()
   source.buffer=buffer
   gain.gain.value=Math.min(.64,volume*2.4)/peak
   source.connect(gain).connect(audio.destination)
   source.onended=()=>{
    source.disconnect()
    gain.disconnect()
    if(currentVoice===source)currentVoice=null
   }
   currentVoice=source
   source.start()
  }catch(error){
   decoded.delete(id)
   if(token===voiceToken)voiceError(error)
  }
 }
 function syncSound(){
  $('#sound').setAttribute('aria-pressed',String(enabled))
  $('#sound').textContent=enabled?'효과음 끄기':'효과음 켜기'
  if(!enabled)stopVoice()
 }
 syncSound()
 const ost=$('#ost'),music=$('#music')
 let musicOn=localStorage.getItem('rh-ost')!=='off'
 ost.volume=.34
 function syncMusic(){
  music.textContent=musicOn?'음악 끄기':'음악 켜기'
  music.setAttribute('aria-pressed',musicOn)
  ost.muted=!musicOn
 }
 music.onclick=()=>{
  musicOn=!musicOn
  localStorage.setItem('rh-ost',musicOn?'on':'off')
  syncMusic()
 }
 syncMusic()
 const stadium=$('.stadium'),full=$('#fullscreen'),screenGo=$('#screenGo')
 const standings=$('#standings'),list=$('#rankList'),toggle=$('#rankToggle')
 toggle.onclick=()=>{
  standings.hidden=!standings.hidden
  toggle.setAttribute('aria-expanded',String(!standings.hidden))
 }
 const camera=track.querySelector('select')
 function syncCamera(){
  if(!camera.value.startsWith('lane:'))camera.querySelector('option[data-runner]')?.remove()
  for(const r of runners){
   const button=r.row.children[1]
   const active=camera.value==='lane:'+r.lane
   button.setAttribute('aria-pressed',String(active))
   button.title=active?'자동 중계로 돌아가기':r.lane+'번 '+r.name+' 추적'
  }
 }
 function followRunner(r){
  const value=r?'lane:'+r.lane:'auto'
  if(!r||camera.value===value)camera.value='auto'
  else{
   camera.querySelector('option[data-runner]')?.remove()
   const option=new Option(r.lane+'번 · '+r.name,value)
   option.dataset.runner=''
   camera.add(option)
   camera.value=value
  }
  camera.dispatchEvent(new Event('change'))
 }
 camera.addEventListener('change',syncCamera)
 let lastUpdate=-1
 function updateRanks(order,t,finished,event){
  if(t>=0&&t-lastUpdate<.12&&finished!==order.length)return
  lastUpdate=t
  $('#finishCount').textContent=finished+' / '+order.length+' 완주'
  const animate=t>=0&&!standings.hidden&&!reducedMotion.matches&&order.length<=40&&order.some((r,i)=>list.children[i]!==r.row)
  const heights=animate?order.map(r=>r.row.offsetTop):[]
  order.forEach((r,i)=>{
   const row=r.row
   if(list.children[i]!==row)list.insertBefore(row,list.children[i])
   const [place,name,status,metric]=row.children
   const rank=String(i+1)
   if(place.textContent!==rank)place.textContent=rank
   const hit=event&&affected(event,r,t-event.start)
   const badge=fallPose(r,t)?.label||itemFrame(r,t)||(hit?(hit.amount<0?'감속':'가속'):event?.actor===r?'발동':t>=r.evolveAt?'진화':'')
   if(status.textContent!==badge){
    status.textContent=badge
    status.className=badge.startsWith('◆')?'using':badge.startsWith('◇')?'holding':''
    status.title=badge.startsWith('◆')?'아이템 사용 중':badge.startsWith('◇')?'아이템 보유 중':''
   }
   const value=r.rank?r.record.toFixed(3)+'s':t<0?'대기':Math.floor(r.progress*course)+'m'
   if(metric.textContent!==value)metric.textContent=value
   row.classList.toggle('done',!!r.rank)
   row.classList.toggle('boost',event?.actor===r)
  })
  if(animate)order.forEach((r,i)=>{
   const delta=heights[i]-r.row.offsetTop
   if(delta)r.row.animate([{transform:'translateY('+delta+'px)'},{transform:'none'}],{duration:115})
  })
 }
 function syncScreen(){
  const active=document.fullscreenElement===stadium||stadium.classList.contains('expanded')
  full.setAttribute('aria-pressed',active)
  full.title=active?'전체화면 종료 (Esc)':'전체화면 (F)'
  full.setAttribute('aria-label',active?'전체화면 종료':'전체화면')
  full.querySelector('path').setAttribute('d',active?'M3 9H9V3M21 9H15V3M3 15H9V21M21 15H15V21':'M9 3H3V9M15 3H21V9M3 15V21H9M21 15V21H15')
 }
 document.addEventListener('fullscreenchange',syncScreen)
 full.onclick=async()=>{
  if(document.fullscreenElement===stadium)await document.exitFullscreen()
  else if(stadium.classList.contains('expanded'))stadium.classList.remove('expanded')
  else{
   try{await stadium.requestFullscreen()}
   catch{stadium.classList.add('expanded')}
  }
  syncScreen()
 }
 document.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.key==='Escape'&&stadium.classList.contains('expanded'))full.click()
  if(e.code==='KeyF'&&!e.target.matches('input,textarea,select'))full.click()
 })
 screenGo.onclick=()=>go.click()
 let draw
 try{draw=createBroadcast(track)}
 catch(error){
  console.error(error)
  track.textContent='3D 중계에는 WebGL 2가 필요합니다. 브라우저의 그래픽 가속 설정을 확인하세요.'
  draw=()=>{}
 }
 function tone(freq,len=.15,delay=0){
  if(!enabled||!audio)return
  const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+delay
  osc.frequency.value=freq
  gain.gain.setValueAtTime(.07,t)
  gain.gain.exponentialRampToValueAtTime(.0001,t+len)
  osc.connect(gain).connect(audio.destination)
  osc.start(t);osc.stop(t+len)
 }
 function prepareAudio(){
  if(!enabled||!window.AudioContext)return
  try{
   audio??=new AudioContext()
   audio.resume().catch(voiceError)
  }catch(error){voiceError(error)}
 }
 $('#sound').onclick=()=>{
  enabled=!enabled
  localStorage.setItem('rh-sfx',enabled?'on':'off')
  prepareAudio()
  syncSound()
  if(enabled)call(3,.16)
 }
 function reset(keepHats=false){
  board.textContent='경주가 끝나면 순위와 기록이 표시됩니다.'
  $('#phase').textContent='READY'
  $('#leaders').textContent=course+' m   /   개인전'
  $('#commentary').textContent='출발 대기'
  $('time').textContent='0.00 s'
  if(keepHats!==true&&camera.value.startsWith('lane:'))followRunner(null)
  const previous=keepHats===true?runners:[]
  runners=[]
  try{
   const names=raceNames(input.value)
   const hats=previous.length===names.length?previous.map(r=>r.hat):raceHats(names.length)
   runners=names.map((name,i)=>({name,lane:i+1,hat:hats[i]}))
   hint.textContent='쉼표 또는 줄바꿈으로 구분 · 이름*수량 · 생략 시 1마리'
  }catch(e){hint.textContent=e.message}
  draw(runners,-4)
  list.replaceChildren()
  list.scrollTop=0
  for(const r of runners){
   const row=document.createElement('li')
   row.innerHTML='<strong></strong><button type="button"></button><small></small><em></em>'
   row.children[1].onclick=()=>followRunner(r)
   row.children[1].textContent=r.hat.icon+' '+r.name
   row.title=r.lane+'번 레인 · '+r.name+' · '+r.hat.name
   list.append(row)
   r.row=row
  }
  syncCamera()
  updateRanks(runners,-1,0)
  $('#total').textContent=runners.length+'마리'
  screenGo.disabled=go.disabled=!runners.length
  screenGo.textContent=go.textContent='경주 시작'
 }
 function menus(name=''){
  select.replaceChildren(new Option('프리셋 선택',''))
  for(const n of saved.keys())select.add(new Option(n,n))
  select.value=title.value=name
  $('#remove').disabled=!name
 }
 function storePreset(remove){
  const n=remove?select.value:title.value.trim()
  if(!n){title.focus();hint.textContent='프리셋 이름을 입력하세요.';return}
  if(!remove&&!runners.length)return
  if(saved.has(n)&&!confirm(n+(remove?' 프리셋을 삭제할까요?':' 프리셋을 덮어쓸까요?')))return
  if(remove)saved.delete(n)
  else saved.set(n,input.value)
  localStorage.setItem(key,JSON.stringify([...saved]))
  menus(remove?'':n)
  hint.textContent=remove?'삭제했습니다.':'저장했습니다.'
 }
 select.onchange=()=>{
  if(select.value)input.value=saved.get(select.value)
  menus(select.value);reset()
 }
 $('#save').onclick=()=>storePreset(false)
 $('#remove').onclick=()=>storePreset(true)
 input.oninput=reset
 menus();reset()
 go.onclick=()=>{
  reset(!runners.some(r=>r.rank))
  if(!runners.length)return
  $('#setup').inert=true
  ost.pause()
  syncMusic()
  screenGo.disabled=true
  go.textContent='경주 진행 중…'
  $('.stadium').scrollIntoView({block:'center',behavior:reducedMotion.matches?'instant':'smooth'})
  const events=planRace(runners)
  let previous=null
  board.replaceChildren()
  let lastCount=0,lastLead=null,finished=0,lastHud=-1
  prepareAudio()
  duck=1
  call(5,.21)
  const clock=raceClock(ost,runners)
  skip.hidden=false
  skip.onclick=()=>{
   skip.hidden=true
   stopVoice()
   clock.skipIntro()
  }
  let started=false,lastCheer=0,introCall=false
  function tick(now){
   const scene=clock(now)
   const {t,elapsed,since,intro}=scene
   if(since<0){
    const target=currentVoice ? .35 : 1
    duck+=(target-duck)*(target<duck ? .4 : .09)
    if(Math.abs(target-duck)<.002)duck=target
    if(Math.abs(ost.volume-.34*duck)>.0001)ost.volume=.34*duck
   }
   if(intro!==null){
    draw(runners,t,null,scene)
    if(!introCall&&intro>=15&&intro<17){
     introCall=true
     call(2,.15)
    }
    const count=Math.ceil(-elapsed)
    if(count!==lastCount){
     lastCount=count
     if(count<=3)tone(440)
     $('#commentary').textContent=count<=3?count:'침팬지 대경주'
     $('#phase').textContent=count<=3?'START':'INTRO'
     $('time').textContent='T − '+count+' s'
    }
    requestAnimationFrame(tick);return
   }
   if(since>=0)stadium.style.filter=scene.mono?
    `grayscale(${scene.mono}) brightness(${1+.38*scene.mono}) contrast(${1+5*scene.mono})`:''
   if(!started){
    started=true
    skip.hidden=true
    if(elapsed<1)call(4,.26)
   }
   for(const r of runners){
    if(r.rank)continue
    r.progress=distanceAt(r,t)
   }
   const order=[...runners].sort((a,b)=>b.progress-a.progress||(a.progress===1?a.end-b.end:0))
   const lead=order[0]
   const event=events.find(e=>t>=e.start&&t<e.start+4.4)
   if(event&&event!==previous){
    const calls={brain:1,panic:7,gas:5,phone:2,bus:6,office:4,wifi:3,
     heart:9,sale:1,skip:8,parcel:5,peel:4,evo:6}
    call(calls[event.id])
    lastCheer=t
   }
   if(event&&!event.reacted&&event.hits.some(hit=>hit.amount<0&&affected(event,hit.target,t-event.start))){
    event.reacted=true
    call(rand(2)?8:9,.19)
   }
   if(!event&&lastLead&&lead!==lastLead&&t-lastCheer>16&&elapsed<raceSeconds-4){
    call([2,3,9][rand(3)],.14)
    lastCheer=t
   }
   draw(order,t,event,scene)
   if(event&&(previous!==event||t-lastHud>=.1)){
    const place=order.indexOf(event.actor)+1
    const hits=event.hits.filter(hit=>affected(event,hit.target,t-event.start))
    $('#commentary').textContent=hits.length?event.actor.name+' → '+hits.map(hit=>hit.target.name).join(', ')+(hits[0].amount<0?' 감속!':' 가속!'):event.actor.name+'  ·  '+event.position+'위 → '+place+'위'
   }else if(!event&&(previous||lead!==lastLead||t<.4)){
    $('#commentary').textContent=t<.4?'출발!':lead.name+(lastLead?' 선두 탈환!':' 선두!')
    lastLead=t<.4?null:lead
   }
   if(t-lastHud>=.1||previous!==event||(!finished&&lead.progress===1)){
    lastHud=t
    $('#leaders').textContent=order.slice(0,3).map((r,i)=>(i+1)+'위 '+r.name).join('    /    ')
    $('#phase').textContent=scene.mono?'PHOTO':event?'SKILL':lead.progress>.85?'FINAL':'LIVE'
   }
   previous=event
   while(finished<order.length&&order[finished].progress===1){
    const r=order[finished++]
    r.rank=finished
    const row=document.createElement('li')
    for(const value of [finished+'위',r.name+(r.evolveAt<r.end?' (진화)':''),r.record.toFixed(3)+' s']){
     const cell=document.createElement('div')
     cell.textContent=value;row.append(cell)
    }
    board.append(row)
    if(finished===1){
     $('#commentary').textContent='우승  ·  '+r.name
    }
   }
   updateRanks(order,t,finished,event)
   $('time').textContent=Math.min(elapsed,order.at(-1).record).toFixed(2)+' s'
   if(finished<order.length||since<1.8)requestAnimationFrame(tick)
   else{
    stadium.style.filter=''
    if(camera.value.startsWith('lane:'))followRunner(null)
    $('#phase').textContent='WINNER'
    const celebrateAt=Math.max(1.35,(lead.stopAt-t)/scene.finalRate-.18)
    const duration=Math.max(celebrateAt+5.6,...order.map(r=>(r.stopAt-t)/scene.finalRate))
    let cheering=false
    function victory(frame){
     const outro=(frame-now)/1000
     const victoryTime=outro-celebrateAt
     if(!cheering&&victoryTime>=.65){
      cheering=true
      call(10,.19)
     }
     draw(order,t+outro*scene.finalRate,null,{...scene,outro,victoryTime})
     if(outro<duration)return requestAnimationFrame(victory)
     $('#phase').textContent='FINISH'
     screenGo.disabled=false
     screenGo.textContent=go.textContent='다시 경주하기'
     $('#setup').inert=false
    }
    requestAnimationFrame(victory)
   }
  }
  requestAnimationFrame(tick)
 }
}
