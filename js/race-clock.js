// Cue points in seconds on the supplied Yaya Orchestra recording.
const introSeconds=33,finishCue=256.70
const defaultRaceSeconds=finishCue-introSeconds
// Integral of a smooth speed increase, normalized to keep the finish cue fixed.
const sprintStart=.65,sprintEnd=.95,gain=.65
function racePace(fraction){
 const span=sprintEnd-sprintStart
 const u=Math.max(0,Math.min(1,(fraction-sprintStart)/span))
 return fraction+gain*(span*u*u*u*(1-u/2)+Math.max(0,fraction-sprintEnd))
}
// Lead the five cuts by one beat. Hold the last close-up until the vocal.
const cutLead=.46
const finishBeats=[254.91,255.38,255.83,256.06,256.30].map(at=>at-cutLead)
// Short races stay in the stadium. Longer broadcasts take a single scenic detour.
function scenicRoute(seconds,rate){
 const duration=seconds/rate
 const nature=2+rand(3)
 const zones=duration<45?[0]:duration<100?[0,nature,0]:
  duration<170?[0,nature,5,0]:[0,1,nature,5,0]
 const changes={1:[],3:[.26,.72],4:[.21,.51,.80],5:[.17,.39,.61,.81]}[zones.length]
 return fraction=>{
  let i=0
  const span=5/duration
  while(i<changes.length&&fraction>=changes[i]+span/2)i++
  const u=i===changes.length?0:Math.max(0,(fraction-changes[i])/span+.5)
  return {zone:zones[i],nextZone:zones[i+1]??zones[i],blend:u*u*(3-2*u)}
 }
}
function raceClock(song,runners,raceSeconds=defaultRaceSeconds){
 const finishAt=introSeconds+raceSeconds
 const custom=raceSeconds!==defaultRaceSeconds
 const cast=[],pool=[]
 for(const beat of finishBeats){
  if(!pool.length)pool.push(...runners)
  let i=rand(pool.length)
  if(pool.length>1&&pool[i]===cast.at(-1))i=(i+1)%pool.length
  cast.push(pool.splice(i,1)[0])
 }
 const first=Math.min(...runners.map(r=>r.end))
 const paceScale=first/racePace(1)
 // Keep the slow-motion finish and celebration at the original viewing speed.
 // Only the official time gaps scale with the chosen race length.
 const finalRate=paceScale*(1+gain)/defaultRaceSeconds
 const timeScale=raceSeconds/defaultRaceSeconds
 for(const r of runners){
  r.record=raceSeconds+(r.end-first)/finalRate*timeScale
  // A quadratic velocity falloff travels v0 * duration / 3.
  const runout=r.end===first?24:18+(r.lane%5)*.55
  r.stopAt=r.end+3*runout/r.finishSpeed
 }
 let source=0,previous=performance.now(),since=-1,stopped=false,resumed=false
 let fallback=false,waiting=0
 let nextSection=introSeconds
 // For a custom race, repeat the middle as needed and line up the final vocal
 // without changing the music's playback speed or waiting for seeks.
 function cueSection(){
  const last=source>=finishAt-defaultRaceSeconds
  const position=last?finishCue-(finishAt-source):introSeconds
  nextSection=last?finishAt:Math.min(source+defaultRaceSeconds,finishAt-defaultRaceSeconds)
  if(!song.error&&song.seekable?.length!==0&&Math.abs(song.currentTime-position)>.1){
   song.currentTime=position
  }
 }
 function play(){
  song.play().catch(error=>{
   if(error.name!=='AbortError')fallback=true
  })
 }
 song.pause()
 song.currentTime=0
 song.volume=.34
 play()
 function clock(now){
  const dt=Math.max(0,(now-previous)/1000)*(song.playbackRate||1)
  previous=now
  if(since<0){
   if(custom&&source>=introSeconds)source+=dt
   else{
    const position=song.currentTime
    waiting=position>source?0:waiting+dt
    // Some servers restart the song at zero after seeking past the intro.
    if(song.error||waiting>3||(source>=introSeconds&&position<introSeconds))fallback=true
    source=fallback?source+dt:Math.max(source,position)
   }
   if(source>=finishAt)since=source-finishAt
   else if(custom&&source>=nextSection)cueSection()
  }else since+=dt
  let elapsed=source-introSeconds,mono=0,t
  if(since>=0){
   // Let the vocal attack through, then duck and hold the original playhead.
   const pauseAt=.46,resumeAt=1.10,fade=.36
   if(since>=pauseAt&&!stopped){
    stopped=true
    song.volume=0
    if(!fallback)song.pause()
   }
   if(since>=resumeAt&&!resumed){
    resumed=true
    if(!fallback)play()
   }
   const ramp=Math.max(0,Math.min(1,(since-resumeAt)/fade))
   const down=Math.max(0,Math.min(1,(pauseAt-since)/.20))
   mono=1-ramp
   if(since<resumeAt+fade+.1)song.volume=.34*(down*down+ramp*ramp)
   else if(song.volume!==.34)song.volume=.34
   // Integral of a continuous speed ramp from 8% to normal speed.
   const after=.08*since+.92*(fade*ramp*ramp/2+Math.max(0,since-resumeAt-fade))
   t=first+after*finalRate
   elapsed=raceSeconds+after*timeScale
  }else t=racePace(elapsed/raceSeconds)*paceScale
  const cue=finishCue-(finishAt-source)
  const beat=since<0?finishBeats.findLastIndex(at=>cue>=at):-1
  const portrait=beat<0?null:{runner:cast[beat],beat,
   phase:(cue-finishBeats[beat])/((finishBeats[beat+1]??finishCue)-finishBeats[beat])}
  return {elapsed,t,since,mono,finalRate,portrait,intro:elapsed<0?source:null}
 }
 clock.skipIntro=()=>{
  if(source>=introSeconds||song.currentTime>=introSeconds)return
  source=introSeconds
  waiting=0
  previous=performance.now()
  if(custom)cueSection()
  else song.currentTime=introSeconds
  if(song.paused&&!song.error){
   fallback=false
   play()
  }
 }
 return clock
}
