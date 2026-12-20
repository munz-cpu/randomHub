const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const context=vm.createContext({})
for(const file of ['presets','race','island3d','island']){
 vm.runInContext(fs.readFileSync(require.resolve('../js/'+file+'.js'),'utf8'),context)
}
const {islandNames}=context

test('island accepts 2–24 entries and respects explicit suffixes',()=>{
 assert.deepEqual([...islandNames('a*2, a #1\nb')],['a #2','a #3','a #1','b'])
 assert.equal(islandNames('바나나*24').length,24)
 for(const text of ['', 'a','a*0,b','a*25','a*201','a*1.5,b'])assert.throws(()=>islandNames(text))
})

function seeded(seed){
 return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32)
}
const {createIslandGame,stepIsland,resolveIslandFood}=context
function finish(g){
 while(g.alive.length>1&&g.time<150)stepIsland(g)
 assert.equal(g.alive.length,1)
 return g.alive[0]
}

test('moving a single meal after start changes who survives',()=>{
 for(const side of [0,1]){
  const g=createIslandGame(['A','B'],seeded(5))
  assert.equal(g.exits.length,0)
  assert.equal(g.log.length,0)
  g.nextFood=Infinity
  for(const p of g.players){
   p.hp=11
   p.x=p.id?3:-3
   p.z=0
  }
  g.ground=[{kind:'fruit',x:side?2:-2,z:0}]
  assert.equal(finish(g).id,side)
  assert.equal(g.exits[0].hp,0)
 }
})

test('a contested meal transfers once and heals only the eater',()=>{
 const g=createIslandGame(['A','B','C'],seeded(8))
 const [a,b,c]=g.players
 a.x=.4;b.x=.1;c.x=2
 a.z=b.z=c.z=0
 const meal={kind:'nut',x:0,z:0}
 g.ground=[meal]
 resolveIslandFood(g)
 assert.equal(b.held,meal)
 assert.equal(g.ground.length,0)
 assert.equal(b.hp,75)
 g.time=.8
 resolveIslandFood(g)
 assert.equal(a.held,meal)
 assert.equal(b.held,null)
 assert.equal(a.hp,75)
 g.time=a.eatAt
 resolveIslandFood(g)
 assert.equal(a.held,null)
 assert.equal(a.hp,97)
 assert.equal(b.hp,75)
 assert.equal(g.log.filter(e=>e.kind==='eat').length,1)
})

test('starvation drops held food; no life is lost above zero',()=>{
 const g=createIslandGame(['A','B','C'],seeded(4))
 const p=g.players[0]
 g.ground=[]
 p.hp=.001
 p.held={kind:'fruit'}
 p.eatAt=1
 p.safeUntil=1
 stepIsland(g)
 assert.equal(p.hp,0)
 assert.equal(p.place,3)
 assert.equal(g.ground[0].kind,'fruit')
 assert.ok(g.alive.every(q=>q.hp>0))
})

test('seeded survival finishes by depletion, including a full island',()=>{
 for(const count of [2,6,24]){
  const g=createIslandGame(islandNames('A*'+count),seeded(count))
  assert.ok(g.ground.length>=2)
  const winner=finish(g)
  assert.ok(winner.hp>0&&winner.hp<=100)
  assert.equal(g.exits.length,count-1)
  assert.equal(new Set([winner,...g.exits]).size,count)
  g.exits.forEach((p,i)=>{
   assert.equal(p.place,i+2)
   assert.equal(p.hp,0)
   if(i)assert.ok(p.exit<=g.exits[i-1].exit)
  })
  const time=g.time
  stepIsland(g)
  assert.equal(g.time,time)
 }
})

test('an eliminated player stops competing immediately but finishes a single collapse',()=>{
 const g=createIslandGame(['A','B'],seeded(7))
 const falls=new Map()
 g.players[1].hp=.001
 stepIsland(g)
 const {updateIslandFalls,islandCollapse}=context
 updateIslandFalls(g,falls,.1)
 assert.equal(g.alive.length,1)
 assert.equal(falls.get(1),0)
 assert.equal(islandCollapse(0).down,0)
 assert.ok(islandCollapse(.6).down>0&&islandCollapse(.6).down<1)
 assert.equal(islandCollapse(.86).down,1)
 assert.ok(islandCollapse(1).bounce>0)
 assert.equal(islandCollapse(1.5).bounce,0)
 updateIslandFalls(g,falls,2)
 assert.equal(falls.get(1),2)
 updateIslandFalls(g,falls,.36)
 updateIslandFalls(g,falls,.1)
 assert.equal(falls.size,0)
 assert.equal(g.alive[0].id,0)
})

test('skipping animation clears concurrent falls without changing elimination order',()=>{
 const g=createIslandGame(['A','B','C'],seeded(8))
 g.players[1].hp=.001
 g.players[2].hp=.02
 const falls=new Map()
 stepIsland(g)
 context.updateIslandFalls(g,falls,0)
 assert.equal(falls.size,2)
 context.updateIslandFalls(g,falls,0,true)
 assert.equal(falls.size,0)
 assert.deepEqual([...g.exits.map(p=>p.place)],[2,3])
})
