// Each 120 m section has six beats. Physics and rendering share the same markers.
const sectors=[
 {id:'cactus',title:'가시밭 사막',hint:'선인장을 뛰어넘어요',color:[.95,.63,.27],height:1.16},
 {id:'hurdle',title:'허들 지옥',hint:'연속 점프 후 착지',color:[.14,.39,.69],height:.96},
 {id:'log',title:'구르는 통나무',hint:'통나무를 넘으면 반동 가속',color:[.25,.52,.26],height:.89},
 {id:'spring',title:'달나라 발사대',hint:'점프대에서 멀리 도약',color:[.42,.23,.64],height:2.7},
 {id:'mud',title:'진흙 늪',hint:'진흙에 발이 빠져 감속',color:[.47,.29,.18]},
 {id:'ice',title:'빙판 특급',hint:'급가속 후 미끄러짐',color:[.42,.79,.94]},
 {id:'turbo',title:'번개 고속도로',hint:'가속 패드를 밟아 질주',color:[.13,.19,.32]},
 {id:'rock',title:'낙석 협곡',hint:'떨어지는 바위를 피해 점프',color:[.69,.33,.25],height:1.32},
 {id:'water',title:'폭주 간헐천',hint:'물기둥에 튕겨 오릅니다',color:[.09,.56,.62],height:1.85}
]
function newCourse(){
 const pool=sectors.slice(),count=5+rand(2),layout=[]
 // Include at least two different jumping sections.
 for(let i=0;i<count;i++){
  const options=i<2?pool.filter(s=>s.height):pool
  const chosen=options[rand(options.length)]
  pool.splice(pool.indexOf(chosen),1)
  layout.splice(rand(layout.length+1),0,chosen)
 }
 // The central straight remains clear for the group events.
 const starts=count===5?[405,620,1230,1510,1800]:[405,610,1220,1410,1610,1810]
 return layout.map((s,i)=>({...s,start:starts[i]+rand(18)}))
}
function marker(s,lane,i){
 return s.start+10+i*20+(s.id==='hurdle'?0:((lane*5+i*3)%7-3)*.85)
}
function courseMotion(r,x,t){
 const section=r.layout?.find(s=>x>=s.start&&x<s.start+120)
 if(!section)return null
 const i=Math.floor((x-section.start)/20)
 const d=x-marker(section,r.lane,i)
 const luck=r.form[section.id][i]*(r.trait==='유리몸'?.55:1)
 let speed=0,jump=0,slide=0,trip=null
 if(section.height){
  if(r.trait==='상남자'&&!['water','spring'].includes(section.id)){
   return {speed:Math.abs(d)<1?1:0,jump:0,slide:0,trip:null}
  }
  const launch=['spring','water'].includes(section.id)
  const half=launch?6:3.8
  const phase=(d+(launch?0:half))/(half*(launch?1.48:2))
  if(phase>0&&phase<1)jump=section.height*(.92+luck*.21)*4*phase*(1-phase)
  // A missed hurdle catches the feet. Launch pads can cause a bad landing.
  if(luck<(launch?.08:.15)){
   if(!launch)jump*=.67
   // A slow recovery may leave the runner inside the original jump arc.
   if(t!=null&&r.falls?.some(f=>f.key===section.start+i&&t>=f.end))jump=0
   const impact=d-(launch?6:0)
   if(impact>=0&&impact<4)trip=section.start+i
  }
  if(launch){
   if(d>0&&d<7)speed=2+luck*5
  }else if(d>0&&d<5)speed=section.id==='log'?luck*5:luck*5-2.8
 }else if(section.id==='mud'){
  if(Math.abs(d)<4.5)speed=-2-luck*3.8
 }else if(section.id==='turbo'){
  if(d>=-1&&d<7)speed=3+luck*6
 }else if(section.id==='ice'){
  slide=Math.sin(Math.PI*(x-section.start)/120)**.4
  speed=d<2?1+luck*5:-luck*3
 }
 return {speed,jump,slide,trip}
}
function terrainModels(model,box,ball,surface){
 model('hurdle',()=>{
  for(const z of [-.64,.64]){
   box(0,.32,z,.07,.64,.07,0xe4ebff)
   box(0,.04,z,.56,.08,.12,0x16325d)
  }
  box(0,.62,0,.1,.12,1.46,0xfffaf2)
  for(const z of [-.52,0,.52])box(0,.62,z,.108,.126,.24,0xe83b31)
 })
 model('cactus',()=>{
  box(0,.38,0,.21,.76,.23,0x25915b)
  ball(0,.756,0,.105,.1,.116,0x3dc278)
  for(const sign of [-1,1]){
   const y=.34+sign*.09
   box(0,y,.19*sign,.16,.14,.38,0x268357)
   box(0,y+.105,.34*sign,.16,.32,.16,0x36a766)
  }
  box(.01,.865,0,.13,.086,.13,0xff5289)
 })
 model('log',()=>{
  surface(10,1,(i,a)=>[.29*Math.cos(a),.29*Math.sin(a),i*1.44-.72],0x934719)
  for(const z of [-.72,.72])surface(10,1,(i,a)=>[i*.29*Math.cos(a),i*.29*Math.sin(a),z],0xf1b669)
  for(const sign of [-1,1])box(.27*sign,0,0,.055,.06,1.4,0x592b15)
 })
 model('spring',()=>{
  box(0,.065,0,1.6,.13,1.42,0xf053a6)
  box(0,.14,0,1.2,.035,1.14,0xffe973)
  box(0,.17,0,.7,.04,.68,0x7925ce)
 })
 model('rock',()=>{
  surface(7,3,(i,a)=>{
   const r=[.28,.47,.34,0][i]
   return [r*Math.cos(a+i*.28),[0,.33,.73,.93][i],r*Math.sin(a+i*.28)]
  },0x56454c)
 })
 model('water',()=>{
  for(const z of [-.32,0,.32])box(0,.32,z,.26,.64,.21,0x86edff)
 })
 model('mud',()=>{
  for(const z of [-.41,.29])ball(0,0,z,.66,.09,.33,0x5b311d)
 })
 model('ice',()=>{
  surface(5,1,(i,a)=>[.38*(1-i)*Math.cos(a),i*1.5,.38*(1-i)*Math.sin(a)],0xc0f1ff)
 })
 model('turbo',()=>{
  for(const sign of [-1,1])for(let i=0;i<4;i++)box(-i*.16,.02,sign*i*.16,.34,.04,.22,0x57ffbe)
 })
}
function drawTerrain(draw,s,x,focus,n,time,order){
 const breakers=new Map()
 if(s.height&&!['water','spring'].includes(s.id)){
  for(const r of order??[])if(r.trait==='상남자')breakers.set(r.lane,r.progress*course)
 }
 const first=Math.max(1,Math.floor(focus/1.65+(n+1)/2)-5)
 const last=Math.min(n,first+10)
 for(let i=0;i<6;i++){
  const pos=s.start+i*20+10
  if(Math.abs(pos-x)>38)continue
  for(let j=first;j<=last;j++){
   const lane=(j-(n+1)/2)*1.65
   const m=marker(s,j,i)
   const after=breakers.get(j)-m+.55
   if(after>=0){
    if(after<6)for(const dir of [-1,1]){
     draw(s.id,[m+after*.6,.3+after*(6-after)*.11,lane+dir*after*.21],dir*after,.42*(1-after/6),0)
    }
    continue
   }
   if(s.id==='ice'){
    if(j===first||j===last)draw('ice',[m,0,lane+(j===first?-.74:.74)],0,.7,0)
   }else if(s.id==='log')draw('log',[m,.31,lane],time*5,1,0)
   else if(s.id==='rock')draw('rock',[m,Math.max(0,m-x-6)*.7,lane],0,1,0)
   else if(s.id==='water')draw('water',[m,0,lane],0,.58+.38*Math.sin(time*5+i),0)
   else draw(s.id,[m,0,lane],0,1,0)
  }
 }
}

