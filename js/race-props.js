// Static low-poly props share a vertex buffer and the track's depth buffer.
function createProps(gl,program,custom){
 const shader=program(`
 layout(location=0) in vec3 point;
 layout(location=1) in vec3 paint;
 uniform vec4 placement;
 uniform vec2 spin;
 out vec3 world;
 out vec3 tint;
 void main(){
  vec3 v=point*placement.w;
  v.xy=mat2(cos(spin.x),sin(spin.x),-sin(spin.x),cos(spin.x))*v.xy;
  v.xz=mat2(cos(spin.y),sin(spin.y),-sin(spin.y),cos(spin.y))*v.xz;
  world=placement.xyz+v;
  tint=paint;
  gl_Position=project(world);
 }`,`
 in vec3 world;
 in vec3 tint;
 out vec4 color;
 void main(){
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  float sun=max(0.,dot(n,normalize(vec3(.45,1.,.5))));
  color=vec4(tint*(.69+.44*sun)+.045*sun,1.);
 }`)
 const data=[],ranges={}
 function model(id,build){
  const begin=data.length/6
  build()
  ranges[id]=[begin,data.length/6-begin]
 }
 function tri(a,b,c,rgb){
  for(const p of [a,b,c])data.push(...p,(rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255)
 }
 function box(x,y,z,w,h,d,color){
  const p=Array.from({length:8},(_,i)=>[x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2])
  for(const [a,b,c,d] of [[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]]){
   tri(p[a],p[b],p[c],color);tri(p[a],p[c],p[d],color)
  }
 }
 function surface(n,steps,point,color){
  for(let i=0;i<steps;i++)for(let j=0;j<n;j++){
   const a=j*2*Math.PI/n,b=(j+1)*2*Math.PI/n
   const p=point(i,a),q=point(i,b),r=point(i+1,b),s=point(i+1,a)
   tri(p,q,r,color);tri(p,r,s,color)
  }
 }
 function ball(x,y,z,w,h,d,color){
  surface(12,8,(i,a)=>{
   const b=(i/8-.5)*Math.PI
   return [x+w*Math.cos(a)*Math.cos(b),y+h*Math.sin(b),z+d*Math.sin(a)*Math.cos(b)]
  },color)
 }
 if(custom)custom(model,box,ball,surface,tri)
 else {
 model('panic',()=>{
  ball(0,-.105,0,.227,.093,.205,0x87421b)
  ball(.012,.005,0,.174,.092,.16,0xa65422)
  ball(-.01,.097,0,.119,.08,.11,0xb56029)
  surface(12,6,(i,a)=>[.06*(i/6)**2+(.092-.015*i)*Math.cos(a),.12+i*.02,(.092-.015*i)*Math.sin(a)],0xb56029)
  for(const x of [-.064,.064]){
   ball(x,0,.155,.043,.057,.02,0xffffff)
   ball(x,0,.174,.019,.032,.01,0x241408)
  }
 })
 model('peel',()=>{
  surface(9,12,(i,a)=>{
   const b=(i/12-.5)*2.65,r=.024+.072*Math.sin(Math.PI*i/12)
   return [Math.sin(b)*(.328+r*Math.cos(a)),.21-Math.cos(b)*(.328+r*Math.cos(a)),r*Math.sin(a)]
  },0xffce10)
  ball(.32,.14,0,.035,.064,.037,0x946127)
  ball(-.32,.13,0,.031,.032,.029,0x624621)
 })
 model('parcel',()=>{
  box(0,0,0,.48,.38,.39,0xcf8641)
  box(0,0,0,.089,.384,.395,0xf7c777)
  box(0,0,0,.484,.064,.394,0xa4622f)
  box(.115,.076,.2,.165,.117,.01,0xfff4dd)
  for(let i=0;i<7;i++)box(.058+i*.018,.078,.208,i%2?.006:.011,.064,.004,0x352522)
 })
 model('heart',()=>{
  for(const s of [-1,1])ball(.094*s,.07,0,.126,.126,.103,0xff2554)
  surface(12,5,(i,a)=>[.042*i*Math.cos(a),-.213+.052*i,.02*i*Math.sin(a)],0xff2554)
 })
 model('gas',()=>{
  for(const x of [-1,0,1])ball(x*.13,.09*(1-x*x),0,.164,.135,.14,0xc5df8a)
 })
 model('phone',()=>{
  box(0,0,0,.145,.27,.032,0x141823)
  box(0,0,.018,.12,.224,.01,0x56f4bc)
 })
 model('office',()=>{
  box(0,0,0,.37,.265,.12,0x64331f)
  box(0,.15,0,.14,.068,.05,0x34221b)
  box(0,0,.066,.06,.08,.018,0xffbd44)
 })
 model('bus',()=>{
  box(0,0,0,1.6,.73,.58,0xffb217)
  for(let i=0;i<5;i++)box(i*.295-.59,.12,0,.25,.26,.59,0x234775)
  box(0,.38,0,1.56,.045,.59,0xffefc2)
  box(.805,.12,0,.02,.3,.5,0x16334c)
  box(-.805,.12,0,.02,.28,.48,0x16334c)
  box(0,-.11,0,1.61,.052,.6,0xfff3cf)
  for(const s of [-1,1]){
   box(.48,-.04,s*.304,.26,.58,.026,0x17364f)
   for(const j of [-1,1])box(.48+j*.06,.04,s*.322,.095,.36,.014,0x76c2da)
   box(.81,-.22,s*.21,.035,.086,.096,0xffffbe)
   box(-.81,-.22,s*.21,.035,.086,.096,0xe81924)
  }
  for(const s of [-1,1])ball(.49*s,-.36,0,.17,.17,.33,0x212839)
 })
 model('brakeLights',()=>{
  for(const s of [-1,1])ball(-.84,-.22,s*.21,.025,.062,.061,0xff6741)
 })
 model('skip',()=>{
  box(0,0,0,.38,.4,.05,0xfffcf1)
  box(0,.15,0,.39,.112,.06,0xe42f43)
  for(const x of [-.1,0,.1])for(const y of [-.11,.005])box(x,y,.027,.062,.063,.01,0x164169)
 })
 model('drop',()=>ball(0,0,0,.029,.064,.029,0x59dfff))
 model('sheet',()=>{
  box(0,0,0,.29,.36,.012,0xfffbee)
  for(const side of [-1,1]){
   for(let j=0;j<4;j++)box(-.02,.11-j*.05,side*.009,.19,.013,.006,0x46536b)
   box(.07,-.113,side*.01,.07,.055,.007,0xe3322f)
  }
 })
 model('looseBrain',()=>{
  for(const s of [-1,1])for(let i=-1;i<=1;i++)
   ball(s*.064,.016*(1-i*i),i*.073,.077,.096,.083,0xff82a0)
 })
 model('signal',()=>{
  ball(0,0,0,.037,.037,.037,0x45ffff)
  for(const radius of [.13,.23,.33]){
   for(let i=-5;i<=5;i++)box(radius*Math.sin(i*.16),radius*Math.cos(i*.16),0,.053,.047,.04,0x44edff)
  }
 })
 model('wave',()=>{
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12
   box(Math.cos(a),0,Math.sin(a),.16,.055,.16,0xffe76c)
  }
 })
 model('gate',()=>{
  for(const s of [-1,1])box(0,.86,s*.66,.09,1.72,.09,0x2beafb)
  box(0,1.73,0,.11,.11,1.42,0xfff78d)
 })
 model('splitHeart',()=>{
  ball(0,.065,0,.112,.122,.1,0xff2455)
  box(.03,-.045,0,.13,.15,.1,0xe42345)
 })
 spectacleModels(model,box,ball)
 itemModels(model,box,ball)
 terrainModels(model,box,ball,surface)
 }
 const vao=gl.createVertexArray()
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW)
 for(let i=0;i<2;i++){
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)
 }
 const location=gl.getUniformLocation(shader,'placement'),spin=gl.getUniformLocation(shader,'spin')
 function draw(id,point,rotation=0,size=1,yaw=.3){
  gl.uniform4f(location,...point,size)
  gl.uniform2f(spin,rotation,yaw)
  gl.drawArrays(gl.TRIANGLES,...ranges[id])
 }
 if(custom)return {shader,vao,draw}
 renderItemAtlas(gl,shader,vao,draw)
 return (use,event,age,anchors,lane,section,x,focus,n,t,order)=>{
  use(shader)
  gl.bindVertexArray(vao)
  gl.enable(gl.DEPTH_TEST)
  if(order)drawItems(draw,order,lane,x,focus,t)
  if(section)drawTerrain(draw,section,x,focus,n,t,order)
  if(event?.world)drawSpectacle(draw,event,age,lane,focus,n)
  else if(event)drawProps(draw,event,age,anchors,lane)
 }
}
function spectacleModels(model,box,ball){
 model('saucer',()=>{
  ball(0,.32,0,.77,.65,.77,0x47eae4)
  ball(0,0,0,1.75,.32,1.75,0x59658d)
  for(let i=0;i<12;i++)ball(1.65*Math.cos(i*.524),0,1.65*Math.sin(i*.524),.12,.12,.12,0xfff680)
 })
 model('hoop',()=>{
  for(let i=0;i<16;i++)ball(.8*Math.cos(i*.393),0,.8*Math.sin(i*.393),.07,.04,.07,0x46f7ff)
 })
 model('rex',()=>{
  ball(0,0,0,1.5,1,1,0x55853c)
  ball(1,.82,0,.76,1,.71,0x629944)
  box(1.85,1.55,0,2.06,.8,1.34,0x80b34c)
  box(1.83,.76,0,2,.26,1.25,0x518036)
  for(const s of [-1,1]){
   ball(1.45,1.66,s*.66,.19,.19,.08,0xffbe19)
   ball(1.5,1.66,s*.72,.075,.14,.04,0x161223)
   for(let i=0;i<5;i++)box(1.85+i*.23,1.05,s*.55,.13,.23,.14,0xffffdb)
   box(1.3,-.1,s*.77,.81,.22,.23,0x518036)
  }
  for(let i=0;i<6;i++)ball(-1-i*.5,i*.11,0,.68,.68-i*.09,.68-i*.09,0x55853c)
 })
 model('rexLeg',()=>{
  ball(0,0,0,.53,.86,.42,0x487434)
  box(.22,-.78,0,.95,.31,.65,0x99ac54)
 })
 model('truck',()=>{
  box(-.55,0,0,2.8,1.7,1.85,0xffae15)
  box(1.18,-.12,0,.98,1.44,1.76,0xe73e26)
  box(1.3,.18,0,.8,.54,1.79,0x155172)
  for(const s of [-1,1])ball(1.18*s,-.83,0,.43,.43,1,0x252431)
 })
 model('wild',()=>{
  ball(0,.53,0,.55,.35,.32,0x321d18)
  ball(.4,.78,0,.31,.32,.32,0x261915)
  ball(.6,.75,0,.18,.21,.26,0xd89460)
  for(const s of [-1,1]){
   ball(.68,.85,.19*s,.07,.055,.055,0x151114)
   ball(.35*s,.29,.2,.12,.29,.13,0x321d18)
   ball(.4*s,.29,-.2,.12,.29,.13,0x321d18)
  }
 })
 model('rope',()=>box(0,0,0,.1,.1,1.7,0xffc41e))
}
function drawSpectacle(draw,e,a,lane,focus,n){
 const x=e.actor.progress*course,z=lane(e.actor)
 const spin=a*6
 switch(e.id){
  case 'rex':{
   const p=x-5-Math.max(0,1-a)*6-Math.max(0,a-3)*7
   draw('rex',[p,1.98+.15*Math.sin(spin*2),z],.09*Math.cos(spin),1,0)
   for(const s of [-1,1])draw('rexLeg',[p+.6*s*Math.sin(spin),.92+.47*Math.max(0,s*Math.cos(spin)),z+s*.62],.35*s*Math.sin(spin),1,0)
   break
  }
  case 'truck':{
   const p=e.origin+16
   draw('truck',[p,1.15,z-2],Math.min(1,a)*2.89,1,0)
   for(let i=0;i<36;i++){
    const u=Math.min(1,a/(1+i%6*.16))
    draw('peel',[p+Math.sin(i*23)*u*7,.18+u*(1-u)*(8+i%9),z-2+u*(2+6*Math.cos(i*4))],u*i,1.25,i)
   }
   break
  }
  case 'ufo':
   draw('saucer',[x,4.5+5*Math.max(0,1-a,a-3.45),z],0,1,spin)
   for(let i=0;i<4;i++)draw('hoop',[x,(i+a*2)%4,z],0,1,spin)
   break
  case 'herd':
   for(let i=0;i<15;i++)draw('wild',[e.origin+12+i*.8,.22*Math.abs(Math.sin(spin+i)),z+6*(a-1.7)+Math.sin(i)*4],.16*Math.cos(spin+i),1,1.57)
   break
  case 'rope':
   for(let i=1;i<=n;i++){
    const side=lane({lane:i})
    if(Math.abs(side-focus)<17)draw('rope',[e.origin+16+2*Math.sin((a-1.6)*4),2.1-2*Math.cos((a-1.6)*4),side],0,1,0)
   }
   break
  case 'stone':
   draw('rock',[x+(a-2)*5,1.58,z],-spin,3.8,0)
   break
  case 'wrongMom':{
   if(a>=wrongMom.burst&&a<wrongMom.reveal){
    for(let i=0;i<3;i++)draw('jet',[x-.7-i*.49,.48+.08*Math.sin(spin+i),z],0,1.3,0)
    break
   }
   // She looks away when she spots her own kid.
   const turn=Math.max(0,Math.min(1,(a-wrongMom.reveal)/.45))
   const yaw=1.25-1.65*turn
   const y=.96+.05*Math.sin(spin)
   draw('parcel',[x+.8,.45,z-1.8],0,2.5,0)
   draw('wild',[x+.8,y,z-1.8],0,1.34,yaw)
   const headX=x+.8+.54*Math.cos(yaw),headZ=z-1.8+.54*Math.sin(yaw)
   for(const side of [-1,1])draw('heart',[headX+side*.13,y+1.48,headZ],side*.9,.52,0)
   if(a<wrongMom.burst)draw('heart',[headX,y+2,headZ],0,.9+.14*Math.sin(spin),0)
   break
  }
  case 'mom':
   draw('parcel',[x+2,.45,z-2],0,2.5,0)
   draw('wild',[x+2,1.1+.24*Math.sin(spin),z-2],0,1.45,1.57)
   draw('heart',[x+2,3,z-2],0,1.6,spin)
   break
  case 'feast':
   for(let i=0;i<6;i++)draw('peel',[x+.5,1+.32*Math.sin(spin+i),z+.52*Math.cos(spin+i)],spin,Math.max(0,1-a/3),i)
   break
  case 'fury':
   for(let i=0;i<3;i++)draw('bolt',[x-.45,.5+i*.45,z+Math.sin(i*3+spin)*.4],.3,1,0)
 }
}

function drawProps(draw,e,age,anchors,lane){
 const {actor,id}=e
 const pose=anchors.get(actor)
 const at=(r,y)=>[r.progress*course,y,lane(r)]
 const shift=([x,y,z],a,b,c=0)=>[x+a,y+b,z+c]
 const head=pose?.head||at(actor,.9),hip=pose?.hip||at(actor,.45)
 const hand=pose?.hand||head
 const grip=pose?hand.map((v,k)=>(v+pose.left[k])/2):hand
 const kind=({sale:'peel',office:'sheet',brain:'looseBrain',phone:'signal'})[id]??id
 const from=['gas','peel'].includes(id)?hip:['heart','parcel'].includes(id)?grip:hand
 const ground=at(actor,.04)
 const fade=(u)=>Math.max(0,1-u)
 if(id==='wifi'||id==='phone'){
  const u=(age*2)%1
  if(age<(id==='phone'?1.65:3.2))draw('signal',shift(head,0,.35+u*.17),0,.58+u*.4,-.78)
 }
 if(id==='wifi'){
  for(const hit of e.hits){
   const u=(age-hit.launch)/1.2
   if(u<0||u>1)continue
   const source=at(hit.target,1.3)
   const end=at(actor,1.4)
   for(let i=0;i<3;i++){
    const step=(u*2+i/3)%1
    draw('iceShot',source.map((v,k)=>v+(end[k]-v)*step),age*6,.22)
   }
  }
  return
 }
 if(id==='evo'){
  const u=(age-1.29)/.7
  if(u>0&&u<1)draw('wave',ground,0,.28+u*2.55)
  return
 }
 if(id==='skip'){
  for(const ts of [.94,1.68]){
   if(age>ts-.55&&age<ts+.54)draw('gate',[distanceAt(actor,e.start+ts)*course,0,lane(actor)],0,1,0)
  }
  if(age<.95)draw('skip',shift(hand,.05,.1,-.12),0,.85,-.65)
  else if(age<1.87)for(let i=0;i<4;i++){
   const u=(age-.95)/.92
   draw('skip',shift(hip,-u*(2+i),.8*Math.sin(u*Math.PI),u*(i-1.5)),i+u*7,fade(u))
  }
  for(const hit of e.hits){
   const u=age-hit.land
   if(u>=0&&u<1)draw('jet',shift(at(hit.target,.38),-.65),0,1,0)
  }
  return
 }
 if(id==='gas'&&age>=1&&age<2.55){
  for(let i=0;i<3;i++){
   const u=((age-1)*1.8+i/3)%1
   draw('gas',shift(hip,-.42-u*2,.25*u),u,1.1*(1-u))
  }
 }
 if(id==='sale'&&age<2.25){
  for(let i=-1;i<2;i++)draw('peel',shift(pose?.left??hip,0,.06+i*.06,-.07),i*.46,.58)
 }
 if(id==='panic'&&age<2&&!reducedMotion.matches){
  for(let i=0;i<4;i++){
   const u=(age*2+i*.25)%1
   draw('drop',shift(head,-.08-u*.28,.11-.3*u*u,.135+.047*i),-.55,1-u*.55)
  }
 }
 if(id==='office'){
  draw(id,shift(hand,0,-.11),.3)
  if(age>.85&&age<2.14)for(let j=0;j<4;j++){
   const u=(age-.85)/1.29
   draw('sheet',shift(hand,-u*(2+j),Math.sin(u*Math.PI)*.84,u*(j-1.5)),u*9+j,fade(u),j)
  }
 }
 if(id==='phone'&&age<1.65)draw(id,shift(hand,0,0,.05),.1)
 if(id==='bus'&&e.stopX!=null){
  const {stop,resume,kick}=busTiming
  const chase=Math.max(0,1-age/stop)
  const depart=Math.max(0,age-(e.kicker?kick:resume))
  const fly=e.kicker&&!reducedMotion.matches?depart:0
  const x=age<stop?actor.progress*course+5.5*chase:e.stopX
  const point=[x+.9+(e.kicker?23*depart:16*depart*depart),
   1.14+fly*(12-10*fly),lane({lane:e.busLane})]
  draw(id,point,fly*6,2.15,0)
  if(age>=stop-.24&&!depart)draw('brakeLights',point,0,2.15,0)
 }
 if(id==='peel'&&age<1.3){
  draw('peel',shift(hand,0,.06),age*2,.65)
  return
 }
 if(!['panic','heart','parcel','peel','sale','gas','office','phone','brain'].includes(id))return
 if(age<1.3){
  if(['gas','office','phone','brain'].includes(id))return
  draw(kind,shift(from,.04,.04),0,id==='heart'?.92+.16*Math.sin(age*18):.76)
  return
 }
 if(!e.hits.length&&['brain','phone','office','gas'].includes(id))return
 if(!e.hits.length&&age<2.1){
  const u=(age-1.3)/.8
  draw(kind,shift(from,-4*u,.08+2*u-3*u*u),-u*7,1-u*.55)
 }
 for(const hit of e.hits){
  const {target,land,launch}=hit
  if(age<launch||age>land+1.18)continue
  const receiver=anchors.get(target)
  const face=receiver?.head||at(target,.88)
  const goal=id==='peel'?at(target,.085):id==='parcel'?shift(receiver?.hip??at(target,.5),.44,.18):
   id==='sale'?receiver?.hand??face:shift(face,.16,0)
  const u=Math.min(1,(age-launch)/(land-launch))
  const point=from.map((v,i)=>v+(goal[i]-v)*u)
  const release=distanceAt(actor,e.start+launch)*course
  const impact=distanceAt(target,e.start+land)*course
  point[0]=release+(impact-release)*u+(from[0]-actor.progress*course)*(1-u)+(goal[0]-target.progress*course)*u
  point[1]+=(id==='gas'||id==='phone'?.45:4.8)*u*(1-u)
  if(age>land){
   const dt=age-land,fall=dt/.48
   const size=Math.min(1,(1.18-dt)*4)
   if(id==='heart'){
    for(const s of [-1,1])draw('splitHeart',shift(goal,.06,.25*fall-.34*fall*fall,s*(.08+.14*fall)),s*fall,fade(dt))
   }else if(id==='office')draw(kind,goal,.1,size,-1.57)
   else if(id==='parcel')draw(kind,goal,0,size)
   else if(id==='sale')draw(kind,goal,dt*4,.62*size)
   else if(id==='gas'||id==='panic'||id==='brain')draw(kind,shift(goal,0,.08,.05),dt*2,.83*size)
   else if(id==='phone')draw(kind,shift(face,0,.34+dt*.26),0,.65*size,-1.4)
   else if(id==='peel'&&dt<.58)draw(kind,[impact,.08,lane(target)],.2,.75)
   else if(fall<1)draw(kind,shift(goal,-.45*fall,-.65*fall*fall,.17),fall*4,1-fall)
  }else draw(kind,point,u*6.28,.8+.55*Math.sin(u*Math.PI),u*3)
 }
}
