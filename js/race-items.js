// Item decisions run on the race clock, independent of the broadcast camera.
const raceItems={
 turbo:['질주',2.4],rocket:['로켓',1.4],pulse:['삼단부스터',3],
 magnet:['자석',3],shield:['방패',5],boots:['점프화',7],tonic:['해독제',3],
 ice:['얼음탄',2.4,'iceShot',-6],nut:['코코넛',1.6,'coconut',-9],
 honey:['꿀단지',3.3,'honeyPot',-4],parcel:['반송택배',2,'parcel',-7],
 drain:['흡수구',2.7,'drainOrb',-4]
}
function prepareItems(runners,layout){
 const stops=layout.filter((s,i)=>i===0||i===layout.length-1||i===Math.floor(layout.length/2)||i===layout.length-2)
 for(const r of runners){
  r.items=stops.map(s=>({x:s.start-72,pick:Infinity,use:Infinity,end:Infinity}))
  r.itemIndex=0
  r.held=null
  r.incoming=[]
  r.itemSpeed=0
  r.safe=false
 }
}
// The reel uses race time, so reordering rows never restarts it.
const reelIds=Object.keys(raceItems)
const reelSteps=[0,.12,.24,.36,.49,.63,.79,.98,1.21,1.48]
const reelDuration=1.84
function itemFrame(r,t){
 const item=r.items?.find(i=>t>=i.pick&&t<i.end)
 const hit=r.incoming?.find(i=>t>=i.land&&t<i.end&&t<(i.blockedAt??Infinity))
 if(hit)return '피격'
 if(!item)return ''
 if(t<item.reveal)return '?'
 return t<item.use?'◇ '+raceItems[item.original][0]:'◆ '+raceItems[item.id][0]
}
function stepItems(runners,now){
 for(const r of runners){
  const next=r.items[r.itemIndex]
  if(next&&r.meters>=next.x){
   const behind=runners.some(o=>o.meters>r.meters+4)
   const pool=['turbo','pulse','boots','shield','tonic']
   if(behind)pool.push('rocket','magnet','rocket')
   if(r.trait==='평화주의자')pool.splice(0,pool.length,'turbo','rocket','pulse')
   else if(runners.length>1)pool.push('ice','nut','honey','parcel','drain')
   const previous=r.items[r.itemIndex-1]?.id
   const options=pool.filter(id=>id!==previous)
   next.id=options[rand(options.length)]
   next.original=next.id
   next.pick=now
   next.reveal=now+reelDuration
   next.ready=next.reveal+.65+Math.random()*2.5
   r.held=next
   r.itemIndex++
  }
  const a=r.held
  if(!a||a.use!==Infinity||now<a.ready||now<r.falls.at(-1)?.end)continue
  const [,duration,model]=raceItems[a.id]
  const urgent=now-a.pick>7.5
  if(model){
   // Prefer a runner just ahead, or a pursuer for rear-facing traps.
   const rear=a.id==='honey'||a.id==='parcel'
   let best=Infinity
   for(const o of runners){
    if(o===r||o.end!==Infinity||o.incoming.at(-1)?.end>now)continue
    const dx=o.meters-r.meters
    const dist=Math.hypot(dx,(o.lane-r.lane)*1.65)
    const vengeance=r.trait==='복수귀'&&r.attacker===o
    const score=dist-(vengeance?80:0)+((rear?dx>0:dx<0)?12:0)
    if(score<best&&dist<=(urgent?45:19)){best=score;a.target=o}
   }
   if(!a.target){
    if(!urgent)continue
    a.id='turbo'
   }else{
    a.launch=r.meters
    a.land=now+.65
    a.owner=r
    a.target.incoming.push(a)
   }
  }else if(!urgent){
   const danger=r.incoming.at(-1)?.end>now
   const near=r.layout.some(s=>s.height&&s.start-r.meters<24&&s.start+120>r.meters)
   if(a.id==='boots'&&!near)continue
   if(a.id==='shield'&&!danger&&!near)continue
   if(a.id==='tonic'&&!danger&&r.speed>8)continue
   if(['rocket','magnet'].includes(a.id)&&!runners.some(o=>o.meters>r.meters+3))continue
  }
  a.use=now
  a.end=now+(a.id==='turbo'?2.4:duration)
 }
 // Resolve hits after every lane has had a chance to defend.
 for(const r of runners){
  const a=r.held
  const id=a&&now>=a.use&&now<a.end?a.id:null
  const hit=r.incoming.at(-1)
  const struck=hit&&now>=hit.land&&now<hit.end
  if(struck&&!hit.blocked){
   if(id==='shield'||id==='tonic'){
    hit.blocked=true
    hit.blockedAt=now
    if(hit.reaction){
     hit.reaction.release=now
     hit.reaction.end=now+1.6
    }
   }else registerImpact(r,hit,hit.land,hit.end,true)
  }
  r.safe=id==='shield'||id==='boots'
  r.itemSpeed=struck&&!hit.blocked?raceItems[hit.id][3]:0
 }
 // A drain only accelerates its owner after the target has resolved the hit.
 for(const r of runners){
  const a=r.held
  if(!a||now<a.use||now>=a.end)continue
  let speed=0
  switch(a.id){
   case 'turbo':speed=5;break
   case 'rocket':speed=11;break
   case 'pulse':speed=(now-a.use)%1<.5?8:0;break
   case 'magnet':speed=runners.some(o=>o.meters>r.meters&&o.meters-r.meters<24)?6:2;break
   case 'boots':speed=2;break
   case 'tonic':speed=3;break
   case 'shield':speed=1;break
   case 'drain':if(now>=a.land&&!a.blocked)speed=4;break
  }
  r.itemSpeed+=speed
 }
}

function itemModels(model,box,ball){
 model('rocket',()=>{
  ball(0,0,0,.135,.248,.135,0xe2f5ff)
  ball(0,.17,0,.11,.12,.11,0xff4137)
  ball(0,.02,.124,.074,.074,.03,0x1489dc)
  for(const side of [-1,1])box(side*.15,-.137,0,.09,.15,.1,0xe83722)
  ball(0,-.24,0,.07,.08,.07,0xffb617)
 })
 model('pulse',()=>{
  for(let i=-1;i<=1;i++)for(let j=0;j<5;j++)
   box(i*.19+.07-.038*Math.abs(j-2),(j-2)*.09,0,.105,.1,.14,0x40ffbb)
 })
 model('bolt',()=>{
  for(let i=-3;i<=3;i++)box(.045*i-(i>0?.09:-.045),i*.072,0,i===0?.34:.135,.095,.14,0xffcd17)
 })
 model('magnet',()=>{
  box(0,-.17,0,.48,.13,.14,0xff334a)
  for(const side of [-1,1]){
   box(side*.177,.005,0,.13,.31,.14,0xff334a)
   box(side*.177,.21,0,.13,.1,.14,0xe4faff)
  }
 })
 model('boots',()=>{
  box(-.07,.05,0,.27,.35,.24,0x9b57fd)
  ball(.04,-.11,0,.247,.114,.144,0xf78222)
  box(.04,-.2,0,.49,.067,.27,0xffea63)
  box(-.07,.213,0,.32,.08,.28,0xffea63)
 })
 model('tonic',()=>{
  ball(0,-.052,0,.213,.2,.21,0x24dd82)
  box(0,.165,0,.16,.13,.16,0xbafff2)
  box(0,.25,0,.21,.074,.21,0xffb244)
  box(0,-.05,.21,.24,.07,.025,0xffffff)
  box(0,-.05,.21,.07,.24,.025,0xffffff)
 })
 model('mystery',()=>{
  box(0,0,0,.74,.74,.74,0x12306b)
  for(const sign of [-1,1]){
   box(.37*sign,0,0,.025,.64,.64,0x0089b8)
   box(0,0,.37*sign,.64,.64,.025,0x0089b8)
   box(0,.37*sign,0,.64,.025,.64,0x32e5e5)
   for(const side of [-1,1])box(.345*sign,0,.345*side,.07,.79,.07,0xffbd39)
   for(const [x,y,w,h] of [[0,.207,.29,.08],[.112,.112,.08,.15],[-.112,.147,.08,.09],[.056,.028,.19,.08],[0,-.047,.08,.12],[0,-.205,.09,.09]]){
    box(x*sign,y,.39*sign,w,h,.025,0xfff7bc)
    box(.39*sign,y,-x*sign,.025,h,w,0xfff7bc)
   }
  }
 })
 model('iceShot',()=>{
  box(0,0,0,.39,.39,.39,0x58caff)
  box(0,0,0,.42,.12,.42,0xe2ffff)
 })
 model('coconut',()=>{
  ball(0,0,0,.22,.24,.22,0x793a17)
  ball(0,.18,0,.16,.07,.16,0xffefbe)
 })
 model('honeyPot',()=>{
  ball(0,0,0,.21,.23,.21,0xff9d06)
  box(0,.18,0,.29,.08,.29,0x934810)
  box(0,0,0,.4,.09,.4,0xffea51)
 })
 model('drainOrb',()=>ball(0,0,0,.21,.21,.21,0xcb4afb))
 model('guard',()=>{
  box(0,0,0,.055,.42,.34,0x52f7ff)
  box(0,0,0,.064,.29,.22,0x147abb)
 })
 model('jet',()=>{
  for(const z of [-.14,.14]){
   box(0,0,z,.43,.055,.055,0xff8031)
   box(.18,0,z,.28,.08,.08,0xffed58)
  }
 })
}
function drawItems(draw,order,lane,x,focus,t){
 for(const r of order){
  if(!r.items)continue
  const z=lane(r),p=r.progress*course
  const impact=r.incoming.find(h=>t>=h.land&&t<h.land+.45)
  if(impact&&Math.abs(p-x)<25){
   const f=(t-impact.land)/.45
   draw(t>=impact.blockedAt?'guard':raceItems[impact.id][2],[p+.2-f,.76+f,z+.35],f*5,1-f,t)
  }
  for(const a of r.items){
   if(Math.abs(a.x-x)<35&&Math.abs(z-focus)<14&&t<a.pick+.24){
    const f=Math.max(0,(t-a.pick)/.24)
    draw('mystery',[a.x,.87+.1*Math.sin(t*3+r.lane)+f*.65,z],.09*Math.sin(t*2),1-f,t*1.8+f*3)
   }
   if(t<a.use||t>=a.end)continue
   if(a.target&&t<a.land){
    const u=(t-a.use)/(a.land-a.use)
    const px=a.launch+(a.target.progress*course-a.launch)*u
    if(Math.abs(px-x)<30)draw(raceItems[a.id][2],[px,.8+6*u*(1-u),z+(lane(a.target)-z)*u],u*9,.89,t*4)
   }else if(Math.abs(p-x)<25&&Math.abs(z-focus)<14){
    const hit=r.incoming.find(h=>h.land<=t&&h.end>t&&t<(h.blockedAt??Infinity))
    if(a.id==='shield'||a.id==='boots'){
     const angle=t*5
     draw('guard',[p+.62*Math.cos(angle),.45,z+.62*Math.sin(angle)],0,1,angle)
    }else if(!a.target&&!hit&&!fallPose(r,t)){
     draw('jet',[p-.71,.36,z],0,.8+.15*Math.sin(t*21),0)
    }
   }
  }
 }
}

// Render one atlas from the same meshes and lighting used on the track.
function renderItemAtlas(gl,shader,vao,draw){
 const canvas=gl.canvas,w=canvas.width,h=canvas.height
 const atlas=document.createElement('canvas'),size=96
 atlas.width=canvas.width=size
 atlas.height=size*(reelIds.length+1)
 canvas.height=size
 const ctx=atlas.getContext('2d')
 gl.viewport(0,0,size,size)
 gl.useProgram(shader)
 gl.bindVertexArray(vao)
 gl.enable(gl.DEPTH_TEST)
 gl.clearColor(.035,.073,.14,1)
 const loc=k=>gl.getUniformLocation(shader,k)
 gl.uniform3f(loc('eye'),0,.9,2.86)
 gl.uniform3f(loc('forward'),0,-.3,-.954)
 gl.uniform3f(loc('upDir'),0,.954,-.3)
 gl.uniform3f(loc('rightDir'),1,0,0)
 gl.uniform2f(loc('lens'),8.4,8.4)
 const views={
  shield:['guard',1.32,1.22],boots:['boots',1],turbo:['bolt',1],
  rocket:['rocket',1],magnet:['magnet',1],pulse:['pulse',1],tonic:['tonic',1],
  mystery:['mystery',.59],parcel:['parcel',.98],nut:['coconut',1.22],
  honey:['honeyPot',1.2],drain:['drainOrb',1.24],ice:['iceShot',1.12]
 }
 for(const [i,id] of [...reelIds,'mystery'].entries()){
  const [mesh,scale,yaw=.44]=views[id]
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  draw(mesh,[0,0,0],id==='rocket'?-.58:0,scale,yaw)
  ctx.drawImage(canvas,0,i*size)
 }
 document.getElementById('rankList').style.setProperty('--item-atlas','url('+atlas.toDataURL()+')')
 canvas.width=w;canvas.height=h
 gl.viewport(0,0,w,h)
 gl.bindVertexArray(null)
 gl.disable(gl.DEPTH_TEST)
}
function updateReel(r,t){
 const item=r.items?.find(a=>t>=a.pick&&t<a.end)
 const slot=r.row.children[2]
 if(!item){
  if(!slot.hidden)slot.hidden=true
  return
 }
 if(slot.hidden)slot.hidden=false
 const rolling=t<item.reveal,used=t>=item.use
 const state=rolling?'spinning':used?'using':'holding'
 const id=used?item.id:item.original
 if(slot.className!==state||slot.dataset.item!==id){
  slot.className=state
  slot.dataset.item=id
  slot.title=rolling?'아이템 추첨 중':raceItems[id][0]+(used?' 사용 중':' 보유 중')
  slot.setAttribute('aria-label',slot.title)
 }
 const strip=slot.firstElementChild
 let index=reelIds.indexOf(id),next=index,offset=0
 if(rolling&&!reducedMotion.matches){
  const age=t-item.pick,step=reelSteps.findLastIndex(at=>at<=age)
  const span=(reelSteps[step+1]??reelDuration)-reelSteps[step]
  const u=Math.min(1,(age-reelSteps[step])/span)
  index=(index+(step-reelSteps.length)*5+reelIds.length*5)%reelIds.length
  next=(index+5)%reelIds.length
  offset=step===reelSteps.length-1?1-(1-u)**3:u
 }else if(rolling)index=next=reelIds.length
 if(strip.dataset.index!==String(index)){
  strip.dataset.index=index
  strip.style.setProperty('--current',index*100/reelIds.length+'%')
  strip.style.setProperty('--next',next*100/reelIds.length+'%')
 }
 strip.style.transform='translateY('+offset*100+'%)'
}
