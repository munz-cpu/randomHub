const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {runInNewContext}=require('node:vm')

// Load the same classic scripts as play.html, with a controllable frame clock.
const game={rand:()=>0,performance:{now:()=>0}}
for(const file of ['race-items','race-events','terrain','race-clock','race']){
 runInNewContext(readFileSync(__dirname+'/../'+file+'.js','utf8'),game,{filename:file+'.js'})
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

function race(){
 const song={pause(){},async play(){},playbackRate:1}
 const runners=[{lane:1,end:225,finishSpeed:10},{lane:2,end:226,finishSpeed:9}]
 return {song,runners,clock:game.raceClock(song,runners)}
}

test('skipping an intro on a non-seekable track starts immediately',()=>{
 const {song,clock}=race()
 clock.skipIntro()
 song.currentTime=.5
 assert.equal(clock(500).elapsed,.5)
 song.playbackRate=2
 assert.equal(clock(1000).elapsed,1.5)
})

test('the finish transition keeps time past the cue on a late frame',()=>{
 const {song,clock}=race()
 song.currentTime=257.2
 const scene=clock(257200)
 assert.equal(scene.since,.5)
 assert.ok(scene.t>225)
})
