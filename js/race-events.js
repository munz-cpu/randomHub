const course=2270
const skills=[
 ['바나나 부스터','껍질은 뒤로 양보합니다',null,'#ffda32','peel'],
 ['엄마한테 전화 옴','스피커폰으로 동네 전체 혼나는 중',null,'#78ffad','phone'],
 ['방귀 추진 기관','뒤 주자는 숨을 참으세요',null,'#aaff47','gas'],
 ['월요일 삭제','금요일까지 직행합니다',null,'#69e4ff','skip'],
 ['막차다!!!!','기사님! 잠깐만요!!',null,'#ff9856','bus'],
 ['뇌 빼고 달려','생각을 버리니 빨라졌다',null,'#ff8bcd','brain'],
 ['퇴근 본능','남은 업무는 옆 레인에 인계합니다',null,'#67faff','office'],
 ['와이파이 터졌다','옆 레인 데이터 끌어다 쓰는 중',null,'#67abff','wifi'],
 ['분노의 고백','우리 그냥 친구로 지내자',null,'#ff6565','heart'],
 ['급똥의 호흡','제1형 · 뒤처리는 너희 몫',null,'#ffbc6a','panic'],
 ['바나나 반값','1인당 한 송이 한정',null,'#ffde53','sale'],
 ['내 택배다!!','문 앞에 두고 갑니다',null,'#ffb561','parcel']
]
const evolution=['진화!!','손이 두 개나 남는다?!',null,'#ffdf52','evo']
const stepHz=10
const busTiming={stop:1.7,resume:2.9,contact:3.1,kick:3.5}
function resolveBus(e,runners,now){
 const age=now-e.start
 if(age<busTiming.stop-1e-6||e.stopX!=null)return
 e.stopX=e.actor.meters
 const behind=runners.filter(r=>{
  const gap=e.stopX-r.meters
  return Math.abs(r.lane-e.actor.lane)===1&&gap>1.5&&gap<=36&&
   !(r.falls.at(-1)?.end>now)&&r.end===Infinity
 })
 e.kicker=behind.sort((a,b)=>b.meters-a.meters)[0]
 e.busLane=e.kicker?.lane??(e.actor.lane>1?e.actor.lane-1:2)
}
function busDelta(e,r,now,delta){
 const age=Math.round((now-e.start)*stepHz)/stepHz
 if(r===e.actor&&age>=busTiming.stop&&age<busTiming.resume){
  r.speed=0
  return 0
 }
 if(r===e.kicker&&age<busTiming.kick){
  // Arrive at the rear bumper, then plant the supporting foot for the kick.
  const gap=Math.max(0,e.stopX-1.32-r.meters)
  const steps=Math.max(1,Math.round((busTiming.contact-age)*stepHz))
  r.speed=gap*stepHz/steps
  return gap/steps
 }
 return delta
}
function fallPose(r,t){
 const f=r.falls?.find(f=>t>=f.start&&t<f.end)
 if(!f)return null
 const age=t-f.start,left=f.end-t
 const smooth=v=>{const u=Math.min(1,v);return u*u*(3-2*u)}
 const down=smooth(age/.35)*smooth(left/.58)
 const roll=f.roll&&!reducedMotion.matches
 const turn=Math.min(1,age/1.28)
 const angle=roll?Math.PI*2*(1-(1-turn)**2)+.36*down:.36*down
 const bounce=roll?.09*Math.abs(Math.sin(angle*2))*down:0
 return {down,roll,angle,bounce,jump:f.height*(1-smooth(age/.32)),label:left<.58?'기상':roll&&turn<1?'구르기':'넘어짐'}
}
// Simulate in fixed steps so camera frame rate never affects the finishing order.
function registerImpact(r,hit,start,release,item=false){
 if(hit.reaction)return
 const reaction={start,release,end:release+(r.trait==='다혈질'?3.2:1.6),item}
 if(hit.owner)r.attacker=hit.owner
 hit.reaction=reaction
 r.reactions.push(reaction)
}
function reactionAt(r,t){
 return r.reactions?.findLast(a=>a.start<=t&&t<a.end)
}
// Reserve a continuous shot through the first burst of acceleration.
function reactionShots(runners,events=[]){
 const hits=runners.flatMap(r=>r.reactions.map(a=>({...a,runner:r})))
 hits.sort((a,b)=>a.start-b.start)
 const shots=[]
 const cooldown=runners.length>=12?10:7
 for(const hit of hits){
  const last=shots.at(-1)
  const start=hit.start-.22,end=hit.release+.94
  // Drop competing item cutaways rather than replaying them after impact.
  if(hit.item){
   if(last&&start<last.end+cooldown)continue
   if(events.some(e=>start<e.start+7&&end>e.start-3))continue
  }
  // Keep a single frontal subject even for multi-target hits.
  if(last&&start<last.end)continue
  shots.push({runner:hit.runner,item:hit.item,start,end})
 }
 return shots
}
// Leave breathing room around skills and impacts instead of resuming interrupted cutaways.
function fieldShots(events,shots,finish,seconds=defaultRaceSeconds,rate=1){
 const duration=seconds/rate
 if(duration<22)return []
 const at=s=>finish*racePace(s/duration)/racePace(1)
 const last=at(duration-Math.min(14,duration*.14))
 const busy=shots.concat(events.map(e=>({start:e.start,end:e.start+eventDuration(e)})))
  .sort((a,b)=>a.start-b.start)
 const windows=[]
 let free=at(Math.min(8,duration*.17))
 // Fill gaps between cutaways instead of reserving empty time on both sides.
 // Use viewing seconds for the shot lengths, including on accelerated races.
 const unit=finish/duration
 for(const block of [...busy,{start:last,end:last}]){
  const until=Math.min(last,block.start)
  while(until-free>=3.6*unit){
   // Avoid a brief cut to the leader just before the next event.
   const end=until-free<9*unit?until:free+7*unit
   windows.push({start:free,end,index:windows.length})
   free=end+9*unit
  }
  if(block.start>=last)break
  free=Math.max(free,block.end)
 }
 return windows
}

// Samples are already fixed. Pick a battle once, without steering the race.
function chaseSubject(order,shot,previous){
 const middle=shot.index%4===1,n=order.length
 const start=Math.max(1,Math.floor(n*(middle ? .28 : .62)))
 const end=middle?Math.max(start+1,Math.ceil(n*.69)):n
 const later=order.map(r=>distanceAt(r,shot.end))
 let best=-Infinity,runner=order[start]
 for(let i=start;i<end;i++){
  const r=order[i]
  const gap=(order[i-1].progress-r.progress)*course
  const pass=later[i]>later[i-1]
  const closing=gap+(later[i]-later[i-1])*course
  const nearby=Math.abs(order[i-1].lane-r.lane)<=3
  const score=(pass?8:0)+(nearby?4:0)+Math.min(4,closing)-Math.min(8,gap*.5)-(previous===r?6:0)
  if(score>best){best=score;runner=r}
 }
 return runner
}
// A field event, independent of each runner's single personal skill.
const timeStop={windup:1,seconds:2.7,skill:['시간 정지','나만 출근하는 세상',null,'#ffe493','timeStop']}
function timeFrozen(event,t){
 return event?.id==='timeStop'&&t>=event.freeze&&t<event.thaw
}
function tryTimeStop(runners,now){
 // Wait for a clear stretch so no one loses an item or a recovery while frozen.
 if(runners.some(r=>r.held?.end>now||r.reactions.at(-1)?.end>now||
  r.falls.at(-1)?.end>now||(r.items[r.itemIndex]?.x??Infinity)-r.meters<60||
  r.layout.some(s=>r.meters<s.start+120&&r.meters+18>s.start)))return null
 const order=[...runners].sort((a,b)=>b.meters-a.meters)
 const candidates=order.slice(1).filter(r=>!r.layout.some(s=>r.meters<s.start+120&&r.meters+55>s.start))
 if(!candidates.length)return null
 const actor=candidates[rand(candidates.length)]
 const freeze=Math.round((now+timeStop.windup)*stepHz)/stepHz
 return {id:'timeStop',skill:timeStop.skill,actor,start:now,freeze,
  thaw:Math.round((freeze+timeStop.seconds)*stepHz)/stepHz,hits:[],position:order.indexOf(actor)+1}
}
const traits=['초반충','대기만성','다혈질','유리몸','관종','평화주의자','복수귀','상남자']
const wrongMom={burst:1.9,reveal:4.15,duration:6.9}
function eventDuration(e){
 return e.id==='wrongMom'?wrongMom.duration:4.4
}
function momCall(name){
 const who=name.replace(/\s+#\d+$/,'').trim()||name
 const last=who.charCodeAt(who.length-1)-0xac00
 const suffix=last<0||last>=11172?'':last%28?'아':'야'
 return who+suffix+'… 엄마다.'
}
const spectacles={
 rex:['공룡 출현','꼴찌는 점심 메뉴입니다'],
 truck:['바나나 트럭 전복','도로 위에 과일이 쏟아졌다!'],
 float:['무중력 구간','착륙 방법은 안 배웠는데?'],
 herd:['침팬지 대이동','야생 친구들 무단횡단 중'],
 ufo:['UFO 납치','목적지를 다시 설정합니다'],
 rope:['단체 줄넘기','점프 타이밍을 맞춰라!'],
 stone:['거대 바위','납작해져도 다시 달린다'],
 feud:['갑자기 의견 불일치','야, 네가 먼저 밀었잖아!'],
 mom:['엄마가 보고 있다','아들아, 카메라 보고 웃어!'],
 wrongMom:['모성애 오배송','죄송해요. 마저 각성하세요.'],
 memory:['전생의 기억','나, 국가대표였잖아?'],
 fury:['분노 5단계','더 이상 참지 않겠다'],
 feast:['마지막 바나나','비상식량 전량 투입'],
 spotlight:['관종 모드','지금 저 찍고 계신가요?']
}
function raceSchedule(n,allowStop){
 const pool=Object.keys(spectacles).slice(0,8)
 if(n<2)pool.splice(7)
 const major=allowStop&&n>1?['timeStop']:[]
 const count=2+rand(2)
 while(major.length<count)major.splice(rand(major.length+1),0,pool.splice(rand(pool.length),1)[0])
 const events=major.includes('timeStop')?
  [{id:'timeStop',at:965},...major.filter(id=>id!=='timeStop').map((id,i)=>({id,at:i?1120:810}))].sort((a,b)=>a.at-b.at):
  major.map((id,i)=>({id,at:810+i*(count===2?310:155)}))
 const miracles=['mom','memory','fury','feast','wrongMom']
 if(n>1&&Math.random()<.43)events.push({id:miracles[rand(miracles.length)],at:1430,miracle:true})
 return events
}
function startSpectacle(entry,runners,start){
 const {id,miracle}=entry
 if(id==='timeStop')return tryTimeStop(runners,start)
 const order=[...runners].sort((a,b)=>b.meters-a.meters)
 const pool=miracle?order.slice(Math.floor(order.length*.7)):order
 let actor=entry.actor??pool[rand(pool.length)],rival=null
 if(id==='feud'){
  // Pick the closest adjacent pair so the confrontation stays in frame.
  let best=Infinity
  for(let i=1;i<runners.length;i++){
   const gap=Math.abs(runners[i].meters-runners[i-1].meters)
   if(gap<best){best=gap;actor=runners[i];rival=runners[i-1]}
  }
 }
 const victims=new Set()
 for(const r of runners){
  if(id==='feud'?r===actor||r===rival:Math.random()<.34)victims.add(r)
 }
 const warp=Math.random()<.75?21:-9
 if(id==='stone'){
  victims.clear()
  victims.add(actor)
  for(const r of runners)if(Math.abs(r.lane-actor.lane)===1&&Math.abs(r.meters-actor.meters)<2)victims.add(r)
 }
 return {id,actor,origin:actor.meters,rival,victims,warp,start,miracle,world:true,hits:[],
  skill:[...spectacles[id],null,miracle?'#ffce56':'#7fffe8',id]}
}
function eventSpeed(e,r,now){
 const a=now-e.start,hit=e.victims.has(r)
 if(e.miracle){
  if(r!==e.actor||a<.5)return 0
  switch(e.id){
   case 'mom':return 6+Math.min(5,a*1.5)
   case 'wrongMom':
    if(a<wrongMom.burst)return -1
    if(a<wrongMom.reveal)return 14
    return a<wrongMom.reveal+.55?-4:3
   case 'memory':return 8
   case 'fury':return 3*Math.min(5,Math.ceil(a))
   case 'feast':return a<1.5?1:12
  }
 }
 switch(e.id){
  case 'rex':return a>.45?(hit?8:4):0
  case 'float':return hit?-3:2
  case 'ufo':return r===e.actor&&a>=1&&a<3?e.warp/2:0
  case 'feud':return hit&&a>.4&&a<3.5?-7:0
  case 'stone':return hit&&a>=2&&a<3.3?-10:0
  case 'spotlight':return r===e.actor?4:0
  default:
   if(hit&&a>=1.59&&a<1.69&&r.trait!=='상남자'&&!r.safe){
    r.falls.push({start:now,end:now+1.8,roll:e.id!=='rope',height:.2,key:e.id})
    e.victims.delete(r)
   }
   return 0
 }
}
function traitSpeed(r,step){
 switch(r.trait){
  case '초반충':return step<420?2.3:-.44
  case '대기만성':return step>1500?1.25:-.55
  case '유리몸':return .55
  default:return 0
 }
}
function planRace(runners,allowStop=Math.random()<.65){
 const schedule=raceSchedule(runners.length,allowStop)
 const bagTraits=[]
 const events=[],bag=[]
 const layout=newCourse()
 let active=null
 for(const r of runners){
  if(!bagTraits.length)bagTraits.push(...traits)
  r.attacker=null
  r.trait=bagTraits.splice(rand(bagTraits.length),1)[0]
  r.layout=layout
  r.form=Object.fromEntries(layout.map(s=>[s.id,Array.from({length:6},()=>Math.random())]))
  r.reactions=[];r.falls=[];r.samples=[0];r.rank=0;r.progress=0;r.end=Infinity;r.evolveAt=Infinity
  r.speed=10;r.pace=10;r.meters=0;r.skill=null
 }
 prepareItems(runners,layout)
 // Keep small races unchanged. Bigger fields get more distinct actors, with
 // enough time between skills for normal racing and item cutaways.
 const n=runners.length
 const eligible=new Set(n<=5?runners.filter(()=>Math.random()<.55):runners)
 const minSkills=Math.min(11,Math.floor(n*.5))
 const maxSkills=Math.min(14,Math.max(4,Math.round(n*.65)))
 const slots=n<=5?Math.min(4,eligible.size):minSkills+rand(maxSkills-minSkills+1)
 const evolveNumber=Math.random()<.7?rand(slots):-1
 const stars=runners.filter(r=>r.trait==='관종')
 if(stars.length)schedule.push({id:'spotlight',at:1660,actor:stars[rand(stars.length)]})
 // Reserve the middle straight for global events, separate from personal skills.
 const times=Array.from({length:slots},(_,i)=>Math.round(95+i*1790/Math.max(1,slots-1))+rand(22))
 for(let i=0;i<times.length;i++){
  let at=Math.max(times[i],(times[i-1]??0)+74)
  for(const e of schedule)if(Math.abs(at-e.at)<72)at=e.at+72
  times[i]=at
 }
 let used=0
 let next=times[0],left=runners.length
 for(let step=0;left;step++){
  const now=step/stepHz
  if(step===next&&step<2010){
   const order=[...runners].sort((a,b)=>b.meters-a.meters)
   const front=order[0].meters
   if(front<course-48){
    const evo=used===evolveNumber
    const candidates=order.filter(r=>eligible.has(r))
    const chasing=candidates.filter(r=>r!==order[0]&&front-r.meters<34)
    const pool=!evo&&chasing.length&&Math.random()<.82?chasing:candidates
    const actor=pool[rand(pool.length)]
    eligible.delete(actor)
    if(!bag.length)bag.push(...skills)
    const skill=evo?evolution:bag.splice(rand(bag.length),1)[0]
    const event={actor,skill,id:skill[4],start:now,evo,hits:[],position:order.indexOf(actor)+1}
    active=event
    actor.skill=event
    if(evo)actor.evolveAt=now+.75
    events.push(event)
    next=times[++used]
   }
  }
  if(active&&now>=active.start+eventDuration(active))active=null
  if(schedule[0]?.at===step){
   const entry=schedule.shift()
   active=startSpectacle(entry,runners,now)
   if(!active){
    const id=['rex','float','herd'].find(id=>![...events,...schedule].some(e=>e.id===id))
    active=startSpectacle({id},runners,now)
   }
   events.push(active)
  }
  if(timeFrozen(active,now)){
   for(const r of runners){
    if(r===active.actor)r.meters+=11/stepHz
    r.samples.push(r.meters)
   }
   continue
  }
  if(active&&!active.world)resolveSkill(active,runners,now)
  stepItems(runners,now)
  // Measure the pack before moving any lane. Ease off the tow near the tape.
  let front=0
  if(step>1430)for(const r of runners)front=Math.max(front,r.meters)
  const chase=Math.max(0,Math.min(1,(step-1430)/340,(course-front)/75))
  for(const r of runners){
   if(r.end!==Infinity)continue
   if(step%20===0)r.pace=8.4+Math.random()*3.2
   const boost=active?.world?eventSpeed(active,r,now):active?skillSpeed(active,r,now):0
   const reaction=r.reactions.at(-1)
   const angry=reaction&&now>=reaction.release&&now<reaction.end
   const surge=angry?5.5*Math.min(1,(reaction.end-now)/.42):0
   const gap=step-r.meters
   const terrain=courseMotion(r,r.meters)
   const tow=chase*Math.min(2.35,Math.max(0,front-r.meters)*.14)
   const speed=r.pace+tow+traitSpeed(r,step)*(1-.45*chase)+r.itemSpeed+surge+Math.max(-1.4,Math.min(1.7,gap*(step>1430?.023:.075)))+boost+(now>=r.evolveAt?.35:0)+(terrain?.speed??0)
   // A hit remains visible even during a speed pad or a self boost.
   const stunned=reaction&&now<reaction.release
   r.speed+=((stunned?Math.min(speed,r.pace*.65):speed)-r.speed)*(stunned?.52:.32)
   let fall=r.falls.at(-1)
   const busMove=active?.id==='bus'&&(r===active.actor||r===active.kicker)
   if(!busMove&&r.trait!=='상남자'&&!r.safe&&terrain?.trip!=null&&fall?.key!==terrain.trip&&(!fall||now>=fall.end+1)){
    const roll=Math.random()<.48
    fall={key:terrain.trip,start:now,end:now+(roll?2.1:1.65),roll,height:terrain.jump}
    r.falls.push(fall)
   }
   let factor=1
   if(active?.id==='wifi'){
    const age=now-active.start
    if((r===active.actor&&age<1.08&&age%.48<.27)||
       (affected(active,r,age)&&(age-1.3)%.48<.21))factor=0
   }
   if(fall&&now<fall.end){
    const age=now-fall.start
    const tumble=fall.roll?.58*Math.max(0,1-age/1.28):.67*Math.max(0,1-age/.48)
    const recover=Math.max(0,1-(fall.end-now)/.65)
    factor=Math.max(tumble,recover*recover)
   }
   const stepDistance=Math.max(.5,r.speed)*factor/stepHz
   const delta=busMove?busDelta(active,r,now,stepDistance):stepDistance
   if(r.meters+delta>=course){
    r.end=now+(course-r.meters)/(delta*stepHz)
    r.finishSpeed=delta*stepHz
    left--
   }
   r.meters+=delta
   r.samples.push(r.meters)
  }
 }
 return events
}
function distanceAt(r,t){
 if(t>=r.end)return 1
 const i=Math.floor(t*stepHz)
 return (r.samples[i]+(r.samples[i+1]-r.samples[i])*(t*stepHz-i))/course
}

function drawSkill(ctx,w,h,event,age,close){
 if(age>3.2)return
 const [title,line,,color]=event.skill
 ctx.save()
 ctx.globalAlpha=Math.min(1,(3.2-age)*4)
 ctx.textAlign='center'
 ctx.lineJoin='round'
 ctx.strokeStyle='#0c1023'
 ctx.lineWidth=6
 ctx.font='900 '+Math.min(35,w*.055,h*.09)+'px "Malgun Gothic",sans-serif'
 ctx.strokeText(title,w/2,h-(close&&w>480?80:48),w*.8)
 ctx.fillStyle=color
 ctx.fillText(title,w/2,h-(close&&w>480?80:48),w*.8)
 if(close&&age>.55&&w>480){
  ctx.font='bold 17px "Malgun Gothic",sans-serif'
  ctx.fillStyle='white'
  ctx.strokeText(line,w/2,h-49,w*.63)
  ctx.fillText(line,w/2,h-49,w*.63)
 }
 ctx.restore()
}

// Select targets at release, using their actual track positions at that instant.
function resolveSkill(e,runners,now){
 if(e.id==='bus')return resolveBus(e,runners,now)
 const age=now-e.start
 if(e.fired||age<1.25)return
 e.fired=true
 const rule={
  panic:[2,21,-7,.72],peel:[1,20,-8,.65],gas:[3,16,-4,.3],
  heart:[1,18,-6,.62],sale:[3,18,5,.48],parcel:[1,22,-7,.68],
  office:[2,18,-5,.55],phone:[2,12,-4,.38],wifi:[2,15,-3,.33],
  skip:[2,24,5,.3],brain:[1,16,-5,.65],evo:[3,13,-4,.38]
 }[e.id]
 if(!rule)return
 const [count,reach,amount,travel]=rule
 const a=e.actor
 const dist=r=>Math.hypot(r.meters-a.meters,1.65*(r.lane-a.lane))
 const candidates=runners.filter(r=>r!==a&&r.meters<course&&dist(r)<=reach&&
  (!['gas','peel'].includes(e.id)||r.meters<a.meters))
 candidates.sort((r,s)=>dist(r)-dist(s))
 for(const [i,target] of candidates.slice(0,count).entries()){
  const launch=age+i*.16
  const hit={owner:a,target,launch,land:launch+travel,amount}
  e.hits.push(hit)
 }
}
function affected(e,r,age){
 return e.hits.find(hit=>hit.target===r&&age>=hit.land&&age<hit.land+1.35)
}
function skillSpeed(e,r,t){
 const a=t-e.start
 if(e.id==='bus'&&e.kicker===r)return a>=busTiming.kick-1e-6?15:0
 if(r!==e.actor){
  const hit=affected(e,r,a)
  if(hit&&e.id==='peel'&&!hit.slipped){
   hit.slipped=true
   if(!r.safe&&!(r.falls.at(-1)?.end>t)){
    r.falls.push({key:'peel',start:t,end:t+1.35,roll:true,height:courseMotion(r,r.meters)?.jump??0})
   }
  }
  if(hit?.amount<0)registerImpact(r,hit,e.start+hit.land,e.start+hit.land+1.35)
  return hit?.amount??0
 }
 switch(e.id){
  case 'brain':return a<1.18?-2:a<3.95?9:0
  case 'panic':return a<1.35?9:a<2.25?1:5
  case 'gas':return a<1?-3:a<2?15:2
  case 'peel':return a<1.25?6:3
  case 'phone':return a<1.4?-5:10
  case 'skip':return a>.86&&a<1.46?26:0
  case 'bus':return a<1.45?19:a<busTiming.resume?0:6
  case 'office':return Math.min(10,a*2.6)
  case 'wifi':return a<1.08?-3:a<2.3?14+e.hits.length*2:4
  case 'heart':return a<1.9?0:e.hits.length?8:4
  case 'sale':return a<3.5?6:0
  case 'parcel':return a<1.3?-3:7
  case 'evo':return a>.75?4:0
 }
 return 0
}

