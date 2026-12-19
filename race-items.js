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
function itemFrame(r,t){
 const item=r.items?.find(i=>t>=i.pick&&t<i.end)
 const hit=r.incoming?.find(i=>t>=i.land&&t<i.end&&!i.blocked)
 if(hit)return '피격'
 if(!item)return ''
 return t<item.use?'◇ '+raceItems[item.original][0]:'◆ '+raceItems[item.id][0]
}
function stepItems(runners,now){
 for(const r of runners){
  const next=r.items[r.itemIndex]
  if(next&&r.meters>=next.x){
   const behind=runners.some(o=>o.meters>r.meters+4)
   const pool=['turbo','pulse','boots','shield','tonic']
   if(behind)pool.push('rocket','magnet','rocket')
   if(runners.length>1)pool.push('ice','nut','honey','parcel','drain')
   const previous=r.items[r.itemIndex-1]?.id
   const options=pool.filter(id=>id!==previous)
   next.id=options[rand(options.length)]
   next.original=next.id
   next.pick=now
   next.ready=now+.7+Math.random()*3.8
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
    const score=dist+((rear?dx>0:dx<0)?12:0)
    if(score<best&&dist<=(urgent?45:19)){best=score;a.target=o}
   }
   if(!a.target){
    if(!urgent)continue
    a.id='turbo'
   }else{
    a.launch=r.meters
    a.land=now+.65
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
  if(struck&&(id==='shield'||id==='tonic'))hit.blocked=true
  r.safe=id==='shield'||id==='boots'
  let speed=0
  switch(id){
   case 'turbo':speed=5;break
   case 'rocket':speed=11;break
   case 'pulse':speed=(now-a.use)%1<.5?8:0;break
   case 'magnet':speed=runners.some(o=>o.meters>r.meters&&o.meters-r.meters<24)?6:2;break
   case 'boots':speed=2;break
   case 'tonic':speed=3;break
   case 'shield':speed=1;break
   case 'drain':if(now>=a.land&&!a.blocked)speed=4;break
  }
  r.itemSpeed=speed+(struck&&!hit.blocked?raceItems[hit.id][3]:0)
 }
}

function itemModels(model,box,ball){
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
   draw(impact.blocked?'guard':raceItems[impact.id][2],[p+.2-f,.76+f,z+.35],f*5,1-f,t)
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
    const hit=r.incoming.find(h=>h.land<=t&&h.end>t&&!h.blocked)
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
