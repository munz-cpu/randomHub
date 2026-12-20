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
  if(counts.get(name)===1)return name
  let n=(seen.get(name)||0)+1
  while(counts.has(name+' #'+n))n++
  seen.set(name,n)
  return name+' #'+n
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
// Offsets in countdown.mp3, indexed by the displayed count. Zero is GO.
const countdownCues=[4.15,3.10,2.10,1.09]
function holdFinishCamera(order,since){
 // Keep the same photo angle while anyone is approaching the line.
 return since<=2.1||order.some(r=>r.progress<1&&r.progress>=1-25/course)
}
function stableCameraLeader(){
 let current,candidate,since,lastChange=-Infinity
 return (leader,seconds)=>{
  if(!current)current=leader
  if(candidate!==leader){
   candidate=leader
   since=seconds
  }else if(current!==leader&&seconds-since>=1&&seconds-lastChange>=4){
   current=leader
   lastChange=seconds
  }
  return current
 }
}
function startRace(){
 document.title='침팬지 대경주 | RandomHub'
 $('.play').className='race'
 $('.game').replaceWith($('#raceUI').content.cloneNode(true))
 const track=$('#track'),input=$('#setup textarea'),go=$('#go'),board=$('#podium'),hint=$('#hint')
 const select=$('.saves select'),title=$('.saves input'),key='rh-presets-v1'
 const presets=readJSON(key)
 let saved=new Map(Array.isArray(presets)?presets.filter(p=>
  Array.isArray(p)&&typeof p[0]==='string'&&typeof p[1]==='string'):[])
 const optionsKey='rh-race-options-v1'
 const stored=readJSON(optionsKey)
 const options=stored&&typeof stored==='object'&&!Array.isArray(stored)?stored:{}
 function remember(changes){
  Object.assign(options,changes)
  writeSetting(optionsKey,JSON.stringify(options))
 }
 let runners=[],audio,enabled=readSetting('rh-sfx')!=='off'
 const skip=$('#skipIntro')
 const decoded=new Map()
 let effectBus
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
 function decodeClip(id){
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
  return decoded.get(id)
 }
 async function call(id,volume=.24,count=null){
  if(!enabled)return
  stopVoice()
  const token=voiceToken
  try{
   if(!audio)throw Error('Web Audio unavailable')
   if(audio.state!=='running')await audio.resume()
   const {buffer,peak}=await decodeClip(id)
   if(token!==voiceToken||!enabled)return
   const source=audio.createBufferSource(),gain=audio.createGain()
   source.buffer=buffer
   source.playbackRate.value=playRate
   gain.gain.value=Math.min(.64,volume*2.4)/peak
   source.connect(gain).connect(audio.destination)
   source.onended=()=>{
    source.disconnect()
    gain.disconnect()
    if(currentVoice===source)currentVoice=null
   }
   currentVoice=source
   if(count>0){
    // Trigger each beep on the race clock, trimming the tail before the next beep.
    const now=audio.currentTime
    gain.gain.setValueAtTime(gain.gain.value,now+.72/playRate)
    gain.gain.linearRampToValueAtTime(0,now+.9/playRate)
    source.start(now,countdownCues[count],.92)
   }else source.start(0,count===0?countdownCues[0]:0)
  }catch(error){
   decoded.delete(id)
   if(count!==null&&token===voiceToken&&audio&&enabled){
    if(count===0)call(4,.26)
    else tone(440)
    return
   }
   if(token===voiceToken)voiceError(error)
  }
 }
 function syncSound(){
  $('#sound').setAttribute('aria-pressed',String(enabled))
  $('#sound').textContent=enabled?'효과음 끄기':'효과음 켜기'
  if(!enabled)stopVoice()
  if(effectBus)effectBus.gain.value=enabled?1:0
 }
 syncSound()
 const ost=$('#ost'),music=$('#music')
 const speedButton=$('#raceSpeed')
 const stadium=$('.stadium'),full=$('#fullscreen'),screenGo=$('#screenGo')
 const timing=$('#raceTiming'),durationInput=$('#raceDuration')
 const choices=timing.querySelectorAll('button')
 if(typeof options.seconds==='number')durationInput.value=options.seconds
 if(!durationInput.validity.valid)durationInput.value=defaultRaceSeconds
 let playRate=options.speed===2?2:1
 function syncDuration(){
  const valid=durationInput.validity.valid,seconds=durationInput.valueAsNumber
  const realSeconds=Math.round(seconds/playRate*10)/10
  const minutes=Math.floor(realSeconds/60),rest=Number((realSeconds%60).toFixed(1))
  const label=(minutes?minutes+'분 ':'')+(rest?rest+'초':'')
  $('#durationHint').textContent=valid?
   '출발부터 1위 도착까지 · '+(playRate===2?'2배속 약 ':'')+label:
   '10~600초 사이로 0.1초 단위로 입력하세요.'
  durationInput.setAttribute('aria-invalid',String(!valid))
  for(const button of choices){
   button.setAttribute('aria-pressed',String(seconds===Number(button.dataset.seconds||defaultRaceSeconds)))
  }
  screenGo.disabled=go.disabled=timing.inert||!valid||!runners.length
 }
 durationInput.oninput=()=>{
  syncDuration()
  if(durationInput.validity.valid)remember({seconds:durationInput.valueAsNumber})
 }
 for(const button of choices)button.onclick=()=>{
  durationInput.value=button.dataset.seconds||defaultRaceSeconds
  durationInput.oninput()
 }
 function syncRate(){
  ost.defaultPlaybackRate=ost.playbackRate=playRate
  if(currentVoice)currentVoice.playbackRate.value=playRate
  speedButton.textContent=playRate+'×'
  speedButton.title=playRate===1?'2배속으로 전환':'기본 속도로 전환'
  speedButton.setAttribute('aria-pressed',String(playRate===2))
  syncDuration()
 }
 speedButton.onclick=()=>{
  playRate=playRate===1?2:1
  syncRate()
  remember({speed:playRate})
 }
 syncRate()
 let musicOn=readSetting('rh-ost')!=='off'
 ost.volume=.34
 function syncMusic(){
  music.textContent=musicOn?'음악 끄기':'음악 켜기'
  music.setAttribute('aria-pressed',musicOn)
  ost.muted=!musicOn
 }
 music.onclick=()=>{
  musicOn=!musicOn
  writeSetting('rh-ost',musicOn?'on':'off')
  syncMusic()
 }
 syncMusic()
 const standings=$('#standings'),list=$('#rankList'),toggle=$('#rankToggle'),leaders=$('#leaders')
 function syncRanks(concealed){
  standings.hidden=concealed||options.hideRanks===true
  toggle.disabled=concealed
  toggle.setAttribute('aria-expanded',String(!standings.hidden))
  board.hidden=concealed
 }
 syncRanks(false)
 toggle.onclick=()=>{
  remember({hideRanks:!standings.hidden})
  syncRanks(false)
 }
 const camera=track.querySelector('select')
 if(['auto','follow','wide'].includes(options.camera))camera.value=options.camera
 function syncCamera(){
  if(!camera.value.startsWith('lane:'))camera.querySelector('option[data-runner]')?.remove()
  for(const r of runners){
   const button=r.row.children[1]
   const active=camera.value==='lane:'+r.lane
   button.setAttribute('aria-pressed',String(active))
   button.title=r.lane+'번 '+r.name+(r.trait?' · '+r.trait:'')+(active?' · 자동 중계로 돌아가기':' 추적')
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
 camera.addEventListener('change',()=>{
  syncCamera()
  remember({camera:camera.value})
 })
 let lastUpdate=-Infinity
 function updateRanks(order,t,finished,event){
  // The row animations take 115 ms of real time at every race speed.
  const now=performance.now()
  if(t>=0&&now-lastUpdate<120&&finished!==order.length)return
  lastUpdate=t<0?-Infinity:now
  const animate=t>=0&&!standings.hidden&&!reducedMotion.matches&&order.length<=40&&order.some((r,i)=>list.children[i]!==r.row)
  const heights=animate?order.map(r=>r.row.offsetTop):[]
  order.forEach((r,i)=>{
   const row=r.row
   if(list.children[i]!==row)list.insertBefore(row,list.children[i])
   const [place]=row.children
   const rank=String(i+1)
   if(place.textContent!==rank)place.textContent=rank
   const reaction=reactionAt(r,t)
   const busAge=event?.id==='bus'?t-event.start:-1
   const busStatus=busAge>=busTiming.stop&&r===event.actor&&busAge<busTiming.resume?'정차':
    busAge>=2.9&&r===event.kicker?'분노':''
   const frozen=timeFrozen(event,t)
   const status=r.rank?'':frozen?(event.actor===r?'독주':'정지'):busStatus||fallPose(r,t)?.label||
    (reaction?(t<reaction.release?'피격':'분노'):t<0?(r.trait??''):'')
   const badge=row.children[1].lastElementChild
   if(badge.textContent!==status){
    badge.textContent=status
    badge.className=status==='분노'?'rage':status==='기상'?'recover':''
   }
   row.classList.toggle('boost',event?.actor===r)
  })
  if(animate)order.forEach((r,i)=>{
   const delta=heights[i]-r.row.offsetTop
   r.rankMove?.cancel()
   if(delta)r.rankMove=r.row.animate([{transform:'translateY('+delta+'px)'},{transform:'none'}],{duration:115})
  })
 }
 function syncScreen(){
  const active=document.fullscreenElement===stadium||stadium.classList.contains('expanded')
  if(active!==(timing.parentElement===stadium)){
   const startRow=active?$('.ticker'):go
   startRow.before(timing)
  }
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
 function effectNote(from,to,delay,length,type='sine'){
  if(!enabled||!audio)return
  if(!effectBus){
   effectBus=audio.createGain()
   effectBus.connect(audio.destination)
  }
  const osc=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+delay/playRate
  length/=playRate
  osc.type=type
  osc.frequency.setValueAtTime(from,at)
  osc.frequency.exponentialRampToValueAtTime(to,at+length)
  gain.gain.setValueAtTime(.0001,at)
  gain.gain.exponentialRampToValueAtTime(.105,at+.008)
  gain.gain.exponentialRampToValueAtTime(.0001,at+length)
  osc.connect(gain).connect(effectBus)
  osc.start(at)
  osc.stop(at+length)
 }
 function skillSound(id){
  // Frequency sweeps, start offsets and durations for each skill.
  const scores={
   brain:[[360,1400,.52,.16],[950,220,.72,.42]],
   panic:[[880,440,0,.19],[880,440,.24,.19],[120,53,1.2,.3]],
   gas:[[154,47,.9,.55],[118,44,1.12,.41]],
   phone:[[790,790,0,.15],[988,988,.16,.15],[790,790,.42,.15],[988,988,.58,.15]],
   bus:[[220,220,.2,.46],[277,277,.2,.46],[196,146,.76,.65]],
   office:[[440,880,.3,.17],[660,1320,.52,.22],[880,1760,.78,.25]],
   wifi:[[1047,1047,.1,.11],[523,523,.31,.13],[262,131,.68,.45]],
   heart:[[523,523,.25,.28],[659,659,.48,.3],[784,1047,.72,.5]],
   sale:[[1319,1319,.1,.3],[1760,1760,.29,.46]],
   skip:[[185,1480,.58,.39],[1480,370,1.06,.24]],
   parcel:[[784,784,.18,.38],[587,587,.55,.53],[140,55,1.82,.22]],
   peel:[[480,1150,1.08,.19],[1250,240,1.3,.34]],
   evo:[[262,523,0,.44],[392,784,.35,.46],[523,1046,.72,.5],[1046,1568,1.14,.65]]
  }
  for(const [from,to,delay,len] of scores[id]??[])
   effectNote(from,to,delay,len,id==='gas'||id==='bus'?'sawtooth':'triangle')
 }
 function itemSound(kind,id){
  const note=effectNote
  if(kind==='pick'){
   for(const [i,hz] of [554,740,932,1109].entries())note(hz,hz*1.08,i*.055,.115,'triangle')
  }else if(kind==='reveal'){
   note(988,988,0,.15)
   note(1480,1480,.075,.24)
  }else if(raceItems[id][2]){
   note(720,85,0,.29,'triangle')
   note(180,55,.06,.23)
  }else if(['shield','tonic','boots'].includes(id)){
   note(659,659,0,.32)
   note(988,1319,.065,.31)
  }else{
   note(180,980,0,.31,'triangle')
   note(370,1470,.07,.27,'triangle')
  }
 }
 function itemAudioTimeline(){
  const cues=[]
  for(const r of runners)for(const item of r.items){
   for(const kind of ['pick','reveal','use'])cues.push({at:item[kind],kind,lane:r.lane,id:item.id})
  }
  cues.sort((a,b)=>a.at-b.at)
  let index=0
  const next={pick:0,reveal:0,use:0}
  return t=>{
   while(index<cues.length&&cues[index].at<=t){
    const {at,kind,lane,id}=cues[index++]
    if(!enabled||audio?.state!=='running'||t-at>.35)continue
    if(camera.value.startsWith('lane:')&&camera.value!=='lane:'+lane)continue
    // Combine simultaneous pickups and volleys into one audible cue.
    if(audio.currentTime<next[kind])continue
    next[kind]=audio.currentTime+(kind==='use'?.29:.54)
    itemSound(kind,id)
   }
  }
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
  writeSetting('rh-sfx',enabled?'on':'off')
  prepareAudio()
  syncSound()
  if(enabled)call(3,.16)
 }
 function reset(keepHats=false){
  board.textContent='경주가 끝나면 순위와 기록이 표시됩니다.'
  $('#phase').textContent='READY'
  $('#leaders').textContent=course+' m   /   개인전'
  $('time').textContent='0.00 s'
  if(input.value!==options.roster&&camera.value.startsWith('lane:'))followRunner(null)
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
   row.innerHTML='<strong></strong><button type="button"><span></span><b></b></button><small hidden role="img"><i></i></small>'
   row.children[1].onclick=()=>followRunner(r)
   row.children[1].firstElementChild.textContent=r.name
   row.title=r.lane+'번 레인 · '+r.name+' · '+r.hat.name
   list.append(row)
   r.row=row
  }
  syncCamera()
  updateRanks(runners,-1,0)
  $('#total').textContent=runners.length+'마리'
  syncDuration()
  screenGo.textContent=go.textContent='경주 시작'
 }
 function menus(name=''){
  select.replaceChildren(new Option('프리셋 선택',''))
  for(const n of saved.keys())select.add(new Option(n,n))
  select.value=title.value=name
  $('#remove').disabled=!name
 }
 function rememberSetup(){
  if(runners.length)remember({roster:input.value,preset:select.value,title:title.value})
 }
 function storePreset(remove){
  const n=remove?select.value:title.value.trim()
  if(!n){title.focus();hint.textContent='프리셋 이름을 입력하세요.';return}
  if(!remove&&!runners.length)return
  if(saved.has(n)&&!confirm(n+(remove?' 프리셋을 삭제할까요?':' 프리셋을 덮어쓸까요?')))return
  const next=new Map(saved)
  if(remove)next.delete(n)
  else next.set(n,input.value)
  if(!writeSetting(key,JSON.stringify([...next]))){
   hint.textContent='프리셋 변경을 저장할 수 없어요. 브라우저 저장 공간을 확인하세요.'
   return
  }
  saved=next
  menus(remove?'':n)
  remember({preset:select.value,title:title.value})
  hint.textContent=remove?'삭제했습니다.':'저장했습니다.'
 }
 select.onchange=()=>{
  if(select.value)input.value=saved.get(select.value)
  menus(select.value);reset();rememberSetup()
 }
 $('#save').onclick=()=>storePreset(false)
 $('#remove').onclick=()=>storePreset(true)
 input.oninput=()=>{reset();rememberSetup()}
 title.oninput=()=>remember({title:title.value})
 menus(saved.has(options.preset)?options.preset:'')
 if(typeof options.title==='string')title.value=options.title
 if(typeof options.roster==='string'){
  try{if(raceNames(options.roster).length)input.value=options.roster}catch{}
 }
 reset()
 const tracked=runners.find(r=>options.camera==='lane:'+r.lane)
 if(tracked)followRunner(tracked)
 go.onclick=()=>{
  if(timing.inert||!durationInput.validity.valid)return
  const raceSeconds=durationInput.valueAsNumber
  reset(!runners.some(r=>r.rank))
  if(!runners.length)return
  rememberSetup()
  timing.inert=$('#setup').inert=true
  ost.pause()
  syncMusic()
  go.disabled=screenGo.disabled=true
  go.textContent='경주 진행 중…'
  $('.stadium').scrollIntoView({block:'center',behavior:reducedMotion.matches?'instant':'smooth'})
  const events=planRace(runners)
  syncCamera()
  updateRanks(runners,-1,0)
  let crowd
  // Filtered crowd noise swells into the finish and cuts at the photo.
  function crowdLevel(level){
   if(!audio||!enabled||level<=0){
    if(crowd){crowd.source.stop();crowd=null}
    return
   }
   if(!crowd){
    const buffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate)
    const data=buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(.75+.16*Math.sin(i*12*Math.PI/data.length))
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),volume=audio.createGain()
    filter.type='bandpass'
    filter.frequency.value=780
    filter.Q.value=.72
    volume.gain.value=0
    source.buffer=buffer
    source.loop=true
    source.connect(filter).connect(volume).connect(audio.destination)
    source.start()
    crowd={source,volume}
   }
   crowd.volume.gain.setTargetAtTime(level*.12,audio.currentTime,.14)
  }
  const shots=reactionShots(runners,events)
  const fields=fieldShots(events,shots,Math.min(...runners.map(r=>r.end)),raceSeconds,playRate)
  const playItems=itemAudioTimeline()
  let previous=null,pass=null
  board.replaceChildren()
  let lastCount=0,lastLead=null,finished=0,lastHud=-Infinity
  let fadeStart=null
  prepareAudio()
  if(enabled&&audio)decodeClip(12).catch(()=>decoded.delete(12))
  duck=1
  call(5,.21)
  const scenery=scenicRoute(raceSeconds,playRate)
  const clock=raceClock(ost,runners,raceSeconds)
  const cameraLeader=stableCameraLeader()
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
    const target=timeFrozen(previous,t) ? .09 : currentVoice ? .35 : 1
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
     if(count<=3)call(12,.22,count)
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
    if(elapsed<1)call(12,.26,0)
   }
   for(const r of runners){
    if(r.rank)continue
    r.progress=distanceAt(r,t)
   }
   const order=[...runners].sort((a,b)=>b.progress-a.progress||(a.progress===1?a.end-b.end:0))
   const lead=order[0]
   const untilHide=raceSeconds-elapsed-15
   scene.concealed=untilHide<=0&&order.at(-1).progress<1
   // Finish fading at the cutoff, so no standings leak into the final 15 seconds.
   if(untilHide>0&&untilHide<=.75*playRate&&fadeStart===null)fadeStart=untilHide
   if(fadeStart!==null&&untilHide>0&&!reducedMotion.matches){
    const u=Math.min(1,untilHide/fadeStart)
    standings.style.opacity=leaders.style.opacity=String(u*u*(3-2*u))
   }
   const changed=scene.concealed!==toggle.disabled
   if(changed){
    syncRanks(scene.concealed)
    standings.style.opacity=leaders.style.opacity=''
    if(!scene.concealed&&!reducedMotion.matches){
     for(const el of [standings,leaders])if(!el.hidden)el.animate([{opacity:0},{opacity:1}],{duration:400,easing:'ease-out'})
    }
   }
   scene.cameraLeader=since<0?cameraLeader(lead,elapsed):lead
   const fraction=elapsed/raceSeconds
   Object.assign(scene,scenery(fraction))
   scene.sprint=fraction>=.82&&since<0
   scene.sunset=Math.min(1,Math.max(0,(fraction-.75)*7))
   crowdLevel(scene.sprint?(fraction-.82)/.18:0)
   scene.quick=raceSeconds/playRate<60
   if(!standings.hidden||since>=0)for(const r of runners)updateReel(r,t)
   playItems(t)
   const event=events.find(e=>t>=e.start&&t<e.start+eventDuration(e))
   if(event?.id==='wrongMom'){
    const age=t-event.start
    const beat=age<wrongMom.burst?0:age<wrongMom.reveal?1:2
    if(event.beat!==beat){
     event.beat=beat
     if(beat===0){
      effectNote(392,392,0,.8)
      effectNote(587,587,.2,.9)
     }else if(beat===1){
      effectNote(165,1320,0,.65,'triangle')
      call(3,.17)
     }else{
      stopVoice()
      effectNote(490,260,0,.21,'triangle')
      effectNote(285,92,.19,.49,'triangle')
     }
    }
   }else if(event?.world){
    if(event!==previous){
     const low=['stone','rex','truck'].includes(event.id)
     effectNote(low?170:380,low?38:1040,0,.7,low?'sawtooth':'triangle')
     effectNote(low?90:660,low?42:1320,.24,.55)
     if(event.miracle||event.id==='herd')call(3,.17)
    }
   }else if(event?.id==='timeStop'){
    if(event!==previous){
     stopVoice()
     effectNote(330,880,0,.42,'triangle')
    }
    if(timeFrozen(event,t)&&!event.sounded){
     event.sounded=true
     call(11,.26)
    }
    if(t>=event.thaw&&!event.released){
     event.released=true
     stopVoice()
     effectNote(880,165,0,.42,'triangle')
     lastCheer=t
    }
   }else if(event&&event!==previous){
    const calls={brain:1,panic:7,gas:5,phone:2,bus:6,office:4,wifi:3,
     heart:9,sale:1,skip:8,parcel:5,peel:4,evo:6}
    skillSound(event.id)
    call(calls[event.id],.17)
    lastCheer=t
   }
   if(event?.id==='bus'){
    const age=t-event.start
    if(age>=busTiming.stop-.16&&!event.braked){
     event.braked=true
     effectNote(1450,285,0,.35,'triangle')
     effectNote(420,84,.12,.3)
    }
    if(event.kicker&&age>=busTiming.kick&&!event.kicked){
     event.kicked=true
     effectNote(250,42,0,.3,'triangle')
     effectNote(330,1120,.04,.5)
     call(8,.21)
    }
   }
   if(event&&!event.reacted&&event.hits.some(hit=>hit.amount<0&&affected(event,hit.target,t-event.start))){
    event.reacted=true
    call(rand(2)?8:9,.19)
   }
   if(!event&&lastLead&&lead!==lastLead&&t-lastCheer>16&&elapsed<raceSeconds-4){
    call([2,3,9][rand(3)],.14)
    lastCheer=t
   }
   if(lastLead&&lead!==lastLead&&t>3&&since<0&&!event&&(!pass||t-pass.start>2)){
    pass={from:lastLead,to:lead,start:t}
   }
   lastLead=lead
   if(!scene.concealed&&!scene.quick&&pass&&pass.to===lead&&t-pass.start<.86)scene.pass=pass
   scene.fieldShot=fields.find(s=>t>=s.start&&t<s.end)
   scene.reaction=shots.find(s=>t>=s.start&&t<s.end)
   draw(order,t,event,scene)
   if(changed||now-lastHud>=100||previous!==event||(!finished&&lead.progress===1)){
    lastHud=now
    leaders.textContent=scene.concealed?'':order.slice(0,3).map((r,i)=>(i+1)+'위 '+r.name).join('    /    ')
    $('#phase').textContent=scene.mono?'PHOTO':event?.id==='timeStop'?'TIME STOP':event?.miracle?'역전 찬스':event?.world?'특별 이벤트':event?'SKILL':scene.sprint?'FINAL':['경기장','도심','사막','정글','용암 지대','야간 도시'][scene.blend>.5?scene.nextZone:scene.zone]
   }
   previous=event
   while(finished<order.length&&order[finished].progress===1){
    const r=order[finished++]
    r.rank=finished
    const row=document.createElement('li')
    for(const value of [finished+'위',r.name+' · '+r.trait+(r.evolveAt<r.end?' (진화)':''),r.record.toFixed(3)+' s']){
     const cell=document.createElement('div')
     cell.textContent=value;row.append(cell)
    }
    board.append(row)
   }
   updateRanks(order,t,finished,event)
   $('time').textContent=Math.min(elapsed,order.at(-1).record).toFixed(2)+' s'
   if(finished<order.length||since<1.8)requestAnimationFrame(tick)
   else{
    stadium.style.filter=''
    $('#phase').textContent='WINNER'
    const celebrateAt=Math.max(1.35,(lead.stopAt-t)/scene.finalRate-.18)
    const mob=order.slice(1).sort((a,b)=>Math.abs(a.lane-lead.lane)-Math.abs(b.lane-lead.lane))
     .slice(0,5).sort((a,b)=>a.lane-b.lane)
    const duration=Math.max(celebrateAt+(mob.length?9.65:5.6),...order.map(r=>(r.stopAt-t)/scene.finalRate))
    let cue=0
    const cues=[4.72,5.66,6.51,6.83,7.14,7.46,7.77]
    let cheering=false,outro=0,lastFrame=now
    function victory(frame){
     outro+=(frame-lastFrame)*playRate/1000
     lastFrame=frame
     const victoryTime=outro-celebrateAt
     if(!cheering&&victoryTime>=.65){
      cheering=true
      call(10,.19)
     }
     while(mob.length&&victoryTime>=cues[cue]){
      const beat=cue++
      if(victoryTime-cues[beat]>.3)continue
      if(beat===0)call(8,.21)
      else if(beat===1)call(7,.24)
      else{
       effectNote(beat===6?310:195,48,0,.21,'triangle')
       if(beat===6)call(2,.23)
      }
     }
     draw(order,t+outro*scene.finalRate,null,{...scene,outro,victoryTime,mob})
     if(outro<duration)return requestAnimationFrame(victory)
     // Leave the OST playing to its natural end. A new race resets it.
     $('#phase').textContent='FINISH'
     timing.inert=$('#setup').inert=false
     syncDuration()
     screenGo.textContent=go.textContent='다시 경주하기'
    }
    requestAnimationFrame(victory)
   }
  }
  requestAnimationFrame(tick)
 }
}
