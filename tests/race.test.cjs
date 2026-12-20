const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {runInNewContext}=require('node:vm')

// Load the same classic scripts as play.html, with a controllable frame clock.
const game={rand:()=>0,performance:{now:()=>0}}
for(const file of ['race-items','race-events','terrain','race-clock','presets','race']){
 runInNewContext(readFileSync(__dirname+'/../js/'+file+'.js','utf8'),game,{filename:file+'.js'})
}

test('automatic numbering never takes an explicitly entered name',()=>{
 assert.deepEqual([...game.raceNames('망고*2, 망고 #1\n키위, 키위')],['망고 #2','망고 #3','망고 #1','키위 #1','키위 #2'])
 assert.equal(game.raceNames('선수*200').length,200)
 assert.throws(()=>game.raceNames('선수*201'))
})

test('blocking a drain prevents the boost in either lane order',()=>{
 for(const attackerFirst of [true,false]){
  const drain={id:'drain',land:.65,use:0,end:2.7}
  const attacker={items:[],held:drain,incoming:[]}
  const defender={items:[],held:{id:'shield',use:0,end:5},incoming:[drain]}
  game.stepItems(attackerFirst?[attacker,defender]:[defender,attacker],.7)
  assert.equal(attacker.itemSpeed,0)
  assert.equal(defender.itemSpeed,1)
 }
})

test('fall protection works on banana peels as well as obstacles',()=>{
 for(const safe of [true,false]){
  const target={safe,falls:[],reactions:[]}
  const hit={target,amount:-8,land:2}
  game.skillSpeed({id:'peel',start:0,actor:{},hits:[hit]},target,2)
  assert.equal(target.falls.length,safe?0:1)
 }
})

function race(seconds){
 const song={pause(){},async play(){},playbackRate:1}
 const runners=[{lane:1,end:225,finishSpeed:10},{lane:2,end:226,finishSpeed:9}]
 return {song,runners,clock:game.raceClock(song,runners,seconds)}
}

test('skipping an intro on a non-seekable track starts immediately',()=>{
 const {song,clock}=race()
 clock.skipIntro()
 song.currentTime=.5
 assert.equal(clock(500).elapsed,.5)
 song.playbackRate=2
 assert.equal(clock(1000).elapsed,1.5)
})

test('countdown cue offsets use the bundled start sound without replacing time stop',()=>{
 const clips=runInNewContext(readFileSync(__dirname+'/../js/race-clips.js','utf8')+'\nraceClips')
 for(const [index,name] of [[10,'time stop'],[11,'countdown']]){
  const original=readFileSync(__dirname+'/../source/audio/'+name+'.mp3')
  assert.ok(Buffer.from(clips[index],'base64').equals(original))
 }
 const cues=runInNewContext('countdownCues',game)
 assert.deepEqual([3,2,1,0].map(count=>cues[count]),[1.09,2.1,3.1,4.15])
})

test('the finish transition keeps time past the cue on a late frame',()=>{
 const {song,clock}=race()
 song.currentTime=257.2
 const scene=clock(257200)
 assert.equal(scene.since,.5)
 assert.ok(scene.t>225)
})

test('photo camera holds for nearby finishers and releases for a distant group',()=>{
 const course=runInNewContext('course',game)
 const approach=meters=>({progress:1-meters/course})
 const field=[approach(0),approach(26),approach(50)]
 assert.equal(game.holdFinishCamera(field,1.8),true)
 assert.equal(game.holdFinishCamera(field,3),false)
 field[1]=approach(25)
 assert.equal(game.holdFinishCamera(field,3),true)
 field[1]=approach(1)
 assert.equal(game.holdFinishCamera(field,6),true)
 field[1]=approach(0)
 assert.equal(game.holdFinishCamera(field,6),false)
})

test('photo pause resumes the soundtrack once and leaves it playing',()=>{
 const {song,clock}=race()
 const calls=[]
 song.pause=()=>calls.push('pause')
 song.play=async()=>calls.push('play')
 song.currentTime=256.7
 for(const ms of [0,500,900,1200,1900,15000])clock(256700+ms)
 assert.deepEqual(calls,['pause','play'])
 assert.equal(song.volume,.34)
})

test('the original recording still sets the default 223.7 second record',()=>{
 const {song,clock,runners}=race()
 song.currentTime=256.7
 const frame=clock(256700)
 assert.equal(frame.t,225)
 assert.equal(frame.since,0)
 assert.equal(runners[0].record,223.7)
})

test('changing duration leaves the 33 second intro and photo cuts in place',()=>{
 const {clock,runners,song}=race(60)
 song.currentTime=32
 assert.equal(clock(32000).intro,32)
 song.currentTime=33
 assert.equal(clock(33000).t,0)
 assert.equal(clock(92000).portrait.beat,3)
 assert.ok(clock(92999).t<225)
 const finish=clock(93000)
 assert.equal(finish.t,225)
 assert.equal(finish.elapsed,60)
 assert.equal(finish.since,0)
 assert.equal(runners[0].record,60)
 assert.ok(runners[1].record>60)
})

test('a speed change affects viewing time but not the finishing record',()=>{
 const {clock,runners,song}=race(30.5)
 clock.skipIntro()
 assert.equal(clock(10500).elapsed,10.5)
 song.playbackRate=2
 assert.ok(clock(20499).t<225)
 assert.equal(clock(20500).t,225)
 assert.equal(runners[0].record,30.5)
})

test('a race longer than the music finishes with or without audio',()=>{
 for(const error of [null,{}]){
  const {clock,runners,song}=race(600)
  song.error=error
  clock.skipIntro()
  for(const sec of [1,200,300,480,599]){
   const frame=clock(sec*1000)
   assert.equal(frame.elapsed,sec)
   assert.ok(frame.t<225)
  }
  assert.equal(clock(600000).t,225)
  assert.equal(runners[0].record,600)
 }
})

test('short races keep the winner in the finish shot and scale the other records',()=>{
 const {clock,runners}=race(10)
 clock.skipIntro()
 const photo=clock(11000)
 assert.ok(photo.t>=225&&photo.t<226)
 assert.ok(photo.elapsed<runners[1].record)
 const after=clock(12000)
 assert.ok(after.t>226)
 assert.ok(after.elapsed>runners[1].record)
 assert.ok(runners[1].record<10.1)
})

test('time stop only advances one challenger and leaves solo races alone',()=>{
 const runners=Array.from({length:5},(_,i)=>({lane:i+1}))
 const restore=runInNewContext('(()=>{const old=Math.random;Math.random=()=>.4;return ()=>Math.random=old})()',game)
 try{
  const stops=game.planRace(runners,true).filter(e=>e.id==='timeStop')
  assert.equal(stops.length,1)
  const [e]=stops
  assert.ok(e.position>1)
  assert.equal(game.timeFrozen(e,e.thaw),false)
  const start=Math.round(e.freeze*10),end=Math.round(e.thaw*10)
  assert.equal(end-start,27)
  for(const r of runners){
   const distance=r.samples[end]-r.samples[start]
   assert.ok(Math.abs(distance-(r===e.actor?29.7:0))<1e-6)
  }
  assert.ok(!game.planRace([{}],true).some(e=>e.id==='timeStop'))
 }finally{restore()}
})

test('race phases keep group events separate and reserve the final sprint',()=>{
 const rs=Array.from({length:19},(_,i)=>({lane:i+1}))
 for(const stop of [true,false]){
  const events=game.planRace(rs,stop)
  const group=events.filter(e=>e.start>=81&&e.start<=112&&(e.world||e.id==='timeStop'))
  assert.ok(group.length===2||group.length===3)
  assert.equal(new Set(group.map(e=>e.id)).size,group.length)
  assert.equal(new Set(rs.map(r=>r.trait)).size,8)
  assert.ok(events.every((e,i)=>!i||e.start-events[i-1].start>=4.4))
  const first=Math.min(...rs.map(r=>r.end))
  assert.ok(events.every(e=>e.start+4.4<first-15))
  for(const r of rs){
   assert.ok(Number.isFinite(r.end))
   assert.ok(r.items.every(item=>item.end<first-15))
   if(r.trait==='평화주의자')assert.ok(r.items.every(item=>!item.target))
  }
 }
})

test('scenery fades over five viewing seconds and settles before the finish',()=>{
 const route=game.scenicRoute(220,1)
 assert.equal(route(0).zone,0)
 assert.equal(route(.17).nextZone,1)
 assert.equal(route(.17).blend,.5)
 assert.equal(route(.17+3/220).zone,1)
 assert.equal(route(.95).zone,0)
 for(const duration of [60,100,150,170,224,600]){
  const path=game.scenicRoute(duration,1)
  for(let i=0;i<=100;i++){
   const frame=path(i/100)
   assert.ok(frame.blend>=0&&frame.blend<=1)
  }
  assert.equal(path(1).zone,0)
 }
 const fast=game.scenicRoute(75,2)
 for(let i=0;i<=100;i++){
  assert.equal(fast(i/100).zone,0)
  assert.equal(fast(i/100).blend,0)
 }
})

test('automatic coverage fits pursuit shots around skills, impacts and the finish',()=>{
 const events=Array.from({length:13},(_,i)=>({start:12+14*i}))
 const hits=[{start:53,end:56},{start:97,end:102}]
 const busy=hits.concat(events.map(e=>({start:e.start,end:e.start+4.4})))
 for(const rate of [1,2]){
  const windows=game.fieldShots(events,hits,220,224,rate)
  assert.ok(windows.length>=4)
  for(const [i,w] of windows.entries()){
   assert.ok(!busy.some(b=>b.start<w.end&&b.end>w.start))
   assert.ok(w.end<=206)
   assert.ok(i===0||windows[i-1].end<w.start)
  }
 }
})

test('a passing runner in the rear gets priority over a stationary ranking',()=>{
 const order=Array.from({length:10},(_,i)=>({
  lane:i+1,progress:(100-i)/2270,end:100,samples:[0,120-i+(i===8?2:0),130-i]
 }))
 assert.equal(game.chaseSubject(order,{index:0,end:.1}),order[8])
 assert.ok(order.indexOf(game.chaseSubject(order,{index:1,end:.1}))<7)
})

test('mistaken cheering addresses the runner and reserves the full punchline',()=>{
 assert.equal(game.momCall('망고 #2'),'망고야… 엄마다.')
 assert.equal(game.momCall('수빈'),'수빈아… 엄마다.')
 const rs=[{meters:200},{meters:190}]
 const e=game.startSpectacle({id:'wrongMom',miracle:true},rs,143)
 assert.equal(e.actor,rs[1])
 assert.equal(game.eventSpeed(e,rs[0],146),0)
 assert.ok(game.eventSpeed(e,e.actor,146)>10)
 assert.ok(game.eventSpeed(e,e.actor,147.4)<0)
 assert.ok(game.eventSpeed(e,e.actor,148)>0)
 assert.equal(game.eventDuration(e),6.9)
 const shots=game.fieldShots([e],[],224)
 assert.ok(shots.every(s=>s.end<=143||s.start>=149.9))
})

test('miracles pick the bottom field and traits change actual movement',()=>{
 const rs=Array.from({length:10},(_,i)=>({lane:i+1,meters:100-i}))
 for(const id of ['mom','memory','fury','feast']){
  const e=game.startSpectacle({id,miracle:true},rs,140)
  assert.ok(e.actor.meters<=93)
  assert.ok(game.eventSpeed(e,e.actor,142)>0)
  assert.equal(game.eventSpeed(e,rs[0],142),0)
 }
 const r={trait:'다혈질',reactions:[]}
 game.registerImpact(r,{},1,2)
 assert.equal(r.reactions[0].end,5.2)
 assert.ok(game.traitSpeed({trait:'초반충'},10)>game.traitSpeed({trait:'초반충'},1700))
 assert.ok(game.traitSpeed({trait:'대기만성'},10)<game.traitSpeed({trait:'대기만성'},1700))
})
