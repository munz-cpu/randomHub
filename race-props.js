// Static low-poly props share a vertex buffer and the track's depth buffer.
function createProps(gl,program){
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
  for(const s of [-1,1])ball(.49*s,-.36,0,.17,.17,.33,0x212839)
 })
 model('skip',()=>{
  box(0,0,0,.38,.4,.05,0xfffcf1)
  box(0,.15,0,.39,.112,.06,0xe42f43)
  for(const x of [-.1,0,.1])for(const y of [-.11,.005])box(x,y,.027,.062,.063,.01,0x164169)
 })
 model('drop',()=>ball(0,0,0,.029,.064,.029,0x59dfff))
 itemModels(model,box,ball)
 terrainModels(model,box,ball,surface)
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
 renderItemAtlas(gl,shader,vao,draw)
 return (use,event,age,anchors,lane,section,x,focus,n,t,order)=>{
  use(shader)
  gl.bindVertexArray(vao)
  gl.enable(gl.DEPTH_TEST)
  if(order)drawItems(draw,order,lane,x,focus,t)
  if(section)drawTerrain(draw,section,x,focus,n,t)
  if(event)drawProps(draw,event,age,anchors,lane)
 }
}
function drawProps(draw,e,age,anchors,lane){
 const {actor,id}=e
 const pose=anchors.get(actor)
 const at=(r,y)=>[r.progress*course,y,lane(r)]
 const shift=([x,y,z],a,b,c=0)=>[x+a,y+b,z+c]
 const head=pose?.head||at(actor,.9),hip=pose?.hip||at(actor,.45)
 const hand=pose?.hand||head
 const kind=id==='sale'?'peel':id
 const from=['gas','peel','sale'].includes(id)?hip:hand
 if(id==='panic'&&age<2&&!reducedMotion.matches){
  for(let i=0;i<4;i++){
   const u=(age*2+i*.25)%1
   draw('drop',shift(head,-.08-u*.28,.11-.3*u*u,.135+.047*i),-.55,1-u*.55)
  }
 }
 if(id==='office')draw(id,shift(hand,0,-.11),.3)
 if(id==='phone'&&age<1.65)draw(id,shift(hand,0,0,.05),.1)
 if(id==='bus'&&age<3.1)draw(id,shift(hip,2.7-Math.max(0,age-1)*1.5,.11,-.72))
 if(id==='skip'&&age<2)draw(id,shift(head,-.42,.33),age*4)
 if(!['panic','heart','parcel','peel','sale','gas'].includes(id))return
 if(age<1.3){
  if(id==='gas')return
  draw(kind,kind==='peel'?shift(hip,-.23,.05):shift(hand,0,.08,.1),0,.76)
  return
 }
 if(!e.hits.length&&age<2.1){
  const u=(age-1.3)/.8
  draw(kind,shift(from,-4*u,.08+2*u-3*u*u),-u*7,1-u*.55)
 }
 for(const hit of e.hits){
  const {target,land,launch}=hit
  if(age<launch||age>land+.36)continue
  const goal=anchors.get(target)?.head||at(target,.88)
  const u=Math.min(1,(age-launch)/(land-launch))
  const point=from.map((v,i)=>v+(goal[i]-v)*u)
  const release=distanceAt(actor,e.start+launch)*course
  const impact=distanceAt(target,e.start+land)*course
  point[0]=release+(impact-release)*u+(from[0]-actor.progress*course)*(1-u)+(goal[0]-target.progress*course)*u
  point[1]+=4.8*u*(1-u)
  if(age>land){
   const fall=(age-land)/.36
   draw(kind,shift(goal,-.45*fall,-.65*fall*fall,.17),fall*4,1-fall)
  }else draw(kind,point,u*6.28,.8+.55*Math.sin(u*Math.PI),u*3)
 }
}
