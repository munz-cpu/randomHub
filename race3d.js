const cameraGLSL=`
uniform vec3 eye,forward,rightDir,upDir;
uniform vec2 lens;
uniform float width;
vec4 project(vec3 p){
 vec3 v=p-eye;
 float d=dot(v,forward);
 return vec4(dot(v,rightDir)*lens.x,dot(v,upDir)*lens.y,d*1.0005-.1,d);
}`
const chimpVertex=`
layout(location=0) in vec3 pos;
layout(location=1) in vec2 uv;
layout(location=2) in vec4 joint;
layout(location=3) in vec4 weight;
layout(location=4) in vec4 runner;
uniform highp sampler2D joints;
uniform float brainAge;
uniform int rowOffset;
out vec2 tex;
out vec3 world;
out vec2 buff;
out vec3 capPoint;
flat out vec2 material;
vec3 pose(int k){
 ivec2 addr=ivec2(k*3,gl_InstanceID+rowOffset);
 vec4 p=vec4(pos,1.);
 return vec3(dot(texelFetch(joints,addr,0),p),
             dot(texelFetch(joints,addr+ivec2(1,0),0),p),
             dot(texelFetch(joints,addr+ivec2(2,0),0),p));
}
void main(){

 bool brain=uv.x == -90.;
 bool actor=mod(runner.z,2.)>0.;
 capPoint=vec3(pos.x,uv.y,pos.z-.194);
 material=uv;
 vec3 v=vec3(0);
 for(int i=0;i<4;i++)if(weight[i]>.0001)v+=pose(int(joint[i]))*weight[i];
 world=vec3(runner.x+v.z,v.y,runner.y-v.x);
 if(brain){
  float fly=max(0.,brainAge-1.44);
  world+=vec3(-fly*4.,fly*(2.-6.*fly),.06);
 }else if(actor&&uv.x < -9.){
  float pop=smoothstep(.26,.67,brainAge)*(1.-smoothstep(1.15,1.48,brainAge));
  world+=vec3(.35,.48,0.)*pop;
 }
 buff=vec2(mod(runner.z,2.),runner.w);
 tex=uv;
 gl_Position=project(world);
}`
const chimpFragment=`
uniform sampler2D fur;
in vec2 tex;
in vec3 world;
in vec2 buff;
in vec3 capPoint;
flat in vec2 material;
out vec4 color;
void main(){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 view=normalize(eye-world);
 float rim=pow(1.-clamp(dot(n,view),0.,1.),3.);
 float light=max(dot(n,normalize(vec3(.5,1.,.35))),0.);
 vec3 base=texture(fur,tex).rgb;
 if(material.x < -9.5-float(${chimpModel.capCount})){
  int rgb=int(material.y);
  vec3 paint=vec3((rgb>>16)&255,(rgb>>8)&255,rgb&255)/255.;
  color=vec4(paint*(.76+.37*light)+.1*rim,1.);
  return;
 }
 if(tex.x < -9.){
  float a=atan(capPoint.z,capPoint.x);
  float spot=fract(a*1.114+.5)-.5;
  float center=.069+.016*cos(3.*a);
  float dist=length(vec2(spot*.154,capPoint.y-center));
  float cream=1.-smoothstep(.030,.035,dist);
  vec3 orange=mix(vec3(.86,.24,.025),vec3(1.,.57,.055),smoothstep(.0,.115,capPoint.y));
  base=mix(orange,vec3(1.,.935,.71),cream);
  if(capPoint.y<.012)base=vec3(1.,.77,.44);
  color=vec4(base*(.82+.35*light)+.085*rim,1.);
  return;
 }
 color=vec4(base*(.97+light*.79)+vec3(.24,.36,.55)*rim+.04*light+vec3(1.,.56,.06)*(buff.x*.85+max(buff.y,0.)*.34)*rim,1.);
 float rage=max(0.,-buff.y);
 color.rgb=mix(color.rgb,vec3(.66+.42*light+.34*rim,.035,.012)+base*.37,rage);
}`
const stadiumFragment=`
in vec2 screen;
uniform vec4 terrain;
uniform int surfaceType;
out vec4 color;
float hash(vec2 p){return fract(sin(dot(p,vec2(123.4,71.7)))*4318.27);}
void main(){
 vec3 ray=normalize(forward+rightDir*screen.x/lens.x+upDir*screen.y/lens.y);
 vec3 col=mix(vec3(.58,.39,.54),vec3(.028,.057,.18),smoothstep(-.1,.49,ray.y));
 float nearD=10000.;
 if(ray.y<-.0001){
  nearD=-eye.y/ray.y;
  vec3 p=eye+nearD*ray;
  float lane=(p.z+width)/1.65;
  col=vec3(.047,.32,.22)+.035*mod(floor(p.x/3.),2.);
  if(abs(p.z)<width){
   col=mix(vec3(.68,.225,.15),vec3(.79,.305,.19),mod(floor(lane),2.));
   float along=p.x-terrain.w;
   if(along>=0.&&along<120.){
    col=terrain.rgb*(.93+.07*mod(floor(lane),2.));
    float offset=mod((floor(lane)+1.)*5.+floor(along/20.)*3.,7.)-3.;
    float d=mod(along,20.)-10.-offset*.85;
    if(surfaceType==1&&abs(d)<4.5)col*=.58+.1*cos(d*5.);
    if(surfaceType==2)col+=.09*sin(along*3.+lane*2.)+.08*cos(lane*13.-along);
    if(surfaceType==3&&d>0.&&d<7.)col+=vec3(.01,.25,.17)*(1.-d/7.);
    if(along<.25||along>119.75)col=vec3(1.,.84,.27);
   }
   col+=.032*hash(floor(p.xz*76.));
   float line=abs(fract(lane+.5)-.5);
   if(line<.019||abs(p.x)<.045||abs(p.x-${course}.)<.045)col=vec3(.99,.93,.81);
   if(abs(p.x-${course}.32)<.28)col=vec3(.08+.9*mod(floor(p.x*7.)+floor(p.z*7.),2.));
   if(mod(p.x,10.)<.085&&abs(fract(lane)-.5)<.18)col=vec3(1.,.81,.48);
  }
  col*=.94+.09*cos(p.x*.52);
 }
 for(int i=0;i<4;i++){
  bool side=i<2;
  float signD=i%2==0?1.:-1.;
  float origin=side?eye.z:eye.x-${course/2}.;
  float delta=(side?ray.z:ray.x)*signD;
  float bound=side?width+15.:${course/2+55}.;
  if(delta<.0001)continue;
  float d=(bound-origin*signD)/delta;
  vec3 wall=eye+ray*d;
  wall.y*=1.65;
  float u=side?wall.x:wall.z;
  if(d>0.&&d<nearD&&wall.y<10.&&wall.y>=0.){
   nearD=d;
   float y=wall.y;
   vec2 seat=vec2(u*2.6,y*2.9);
   float seed=hash(floor(seat));
   col=mix(vec3(.03,.035,.11),vec3(.27,.31,.52),seed);
   if(fract(seat.y)<.25||mod(u,8.)<.6)col*=.35;
   if(seed>.95)col=vec3(1.,.8,.47);
   if(y<1.6)col=mod(u-y,3.)<1.?vec3(1.,.64,.04):vec3(.09,.11,.23);
   if(abs(y-5.)<.21||y>9.55)col=vec3(.35,.8,1.);
  }
  if(d>0.&&d<nearD+.1){
   vec2 l=vec2(mod(u+9.,18.)-9.,wall.y-12.);
   if(abs(l.x)<.13&&wall.y>9.9&&wall.y<12.)col=vec3(.05);
   if(abs(l.x)<2.6&&abs(l.y)<.7)col=vec3(1.)-.28*step(.86,fract(u*2.5));
   col+=vec3(.56,.72,1.)*exp(-length(l*vec2(.38,.42)));
  }
 }
 if(nearD>500.)nearD=0.;
 color=vec4(mix(col,vec3(.48,.53,.68),min(.53,nearD*.003)),1.);
}`

// Store the view relative to the moving front so a pan never stops the race.
function subjectCamera(){
 let last,pan
 return (now,x,center,offset,runner,angle)=>{
  const target=[center[0]-x,center[1],center[2],...offset]
  if(!last?.runner||!runner||now<last.time||now-last.time>.55)pan=null
  else if(last.runner!==runner){
   const gap=Math.hypot(last.pose[0]-target[0],last.pose[2]-target[2])
   const lift=Math.max(0,Math.min(18,gap*.53)-Math.max(0,last.pose[4]-target[4]))
   pan={from:last.pose,start:now,duration:Math.min(.82,.38+gap*.035),lift}
  }else if(pan&&last.angle!==angle){
   // Cut the angle immediately, even during an unfinished subject pan.
   pan.cut=true
  }
  if(pan){
   const u=Math.min(1,(now-pan.start)/pan.duration)
   const mix=u*u*(3-2*u)
   for(let i=0;i<(pan.cut?3:6);i++)target[i]=pan.from[i]+(target[i]-pan.from[i])*mix
   // Open up the frame between the two subjects, then settle on first place.
   const lift=pan.cut?0:pan.lift*4*mix*(1-mix)
   target[4]+=lift
   target[5]+=lift*.65
   if(u===1)pan=null
  }
  last={time:now,runner,angle,pose:target}
  center[0]=x+target[0]
  for(let i=1;i<3;i++)center[i]=target[i]
  return target.slice(3)
 }
}

function fitRaceName(ctx,text,width){
 if(ctx.measureText(text).width<=width)return text
 const chars=Array.from(text)
 let lo=0,hi=chars.length
 while(lo<hi){
  const mid=Math.ceil((lo+hi)/2)
  if(ctx.measureText(chars.slice(0,mid).join('')+'…').width<=width)lo=mid
  else hi=mid-1
 }
 return chars.slice(0,lo).join('')+'…'
}

function createBroadcast(track){
 const canvas=track.querySelector('canvas'),hud=track.querySelector('.overlay'),ctx=hud.getContext('2d')
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false})
 if(!gl)throw Error('WebGL 2')
 function program(v,f){
  const p=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
   const s=gl.createShader(type)
   gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+cameraGLSL+src)
   gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(p,s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  return p
 }
 const ground=program(`out vec2 screen;
 void main(){
  screen=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=vec4(screen,0.,1.);
 }`,stadiumFragment)
 const shadow=program(`
 layout(location=4) in vec4 runner;
 out vec2 point;
 void main(){
  point=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=project(vec3(runner.x+point.x*.85,.008,runner.y+point.y*.39));
 }`,`in vec2 point;out vec4 color;
 void main(){color=vec4(.07,.015,.025,.68*(1.-smoothstep(.16,1.,length(point))));}`)
 const props=createProps(gl,program)
 const rig=program(chimpVertex,chimpFragment)
 gl.useProgram(rig)
 gl.uniform1i(gl.getUniformLocation(rig,'joints'),1)
 const palette=new Float32Array(200*jointCount*12)
 gl.activeTexture(gl.TEXTURE1)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,jointCount*3,200)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
 gl.activeTexture(gl.TEXTURE0)
 const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 const mesh=gl.createVertexArray()
 gl.bindVertexArray(mesh)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,decode(chimpModel.vertices),gl.STATIC_DRAW)
 let offset=0
 ;[3,2,4,4].forEach((size,i)=>{
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,size,gl.FLOAT,false,52,offset)
  offset+=size*4
 })
 const indices=decode(chimpModel.indices)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
 const instances=gl.createBuffer()
 const rows=new Float32Array(200*4)
 gl.bindBuffer(gl.ARRAY_BUFFER,instances)
 gl.bufferData(gl.ARRAY_BUFFER,rows.byteLength,gl.DYNAMIC_DRAW)
 gl.enableVertexAttribArray(4)
 gl.vertexAttribPointer(4,4,gl.FLOAT,false,16,0)
 gl.vertexAttribDivisor(4,1)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([48,37,34,255]))
 const img=new Image()
 img.onload=()=>{
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
  // Keep the palette rows in instance order after flipping the fur texture.
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
  gl.generateMipmap(gl.TEXTURE_2D)
  redraw()
 }
 img.src='data:image/jpeg;base64,'+chimpModel.texture
 const norm=a=>a.map(v=>v/Math.hypot(...a))
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
 const minus=(a,b)=>a.map((v,i)=>v-b[i])
 let packRunner,packSlot=-1
 const followSubject=subjectCamera()
 let current=[],time=-4,active,scene
 const mode=track.querySelector('select')
 const locations=new Map()
 function location(p,k){
  if(!locations.has(p))locations.set(p,new Map())
  const cache=locations.get(p)
  if(!cache.has(k))cache.set(k,gl.getUniformLocation(p,k))
  return cache.get(k)
 }
 const redraw=()=>draw(current,time,active,scene)
 new ResizeObserver(redraw).observe(track)
 mode.onchange=redraw
 function draw(order,t,event,direction){
  scene=direction
  active=event
  current=order;time=t
  const w=track.clientWidth,h=track.clientHeight
  if(!w||!h)return
  const scale=Math.min(devicePixelRatio,1.2,1280/w,800/h)
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
   canvas.width=hud.width=Math.round(w*scale)
   canvas.height=hud.height=Math.round(h*scale)
   gl.viewport(0,0,canvas.width,canvas.height)
   ctx.setTransform(scale,0,0,scale,0,0)
  }
  const n=order.length,lead=order[0],x=(lead?.progress||0)*course
  const intro=scene?.intro
  const selected=mode.value.startsWith('lane:')?order.find(r=>r.lane===Number(mode.value.slice(5))):null
  const locked=selected&&scene?.outro==null&&!(scene?.since>=0&&scene.since<1.5)
  const opening=intro!=null&&!locked
  const finish=scene?.since>=0
  const victory=scene?.victoryTime??-1
  const eased=value=>{
   const u=Math.max(0,Math.min(1,value))
   return u*u*(3-2*u)
  }
  const braking=r=>!finish||t<=r.end?0:Math.min(1,(t-r.end)/(r.stopAt-r.end))
  const coast=r=>{
   if(!finish||t<=r.end)return 0
   const u=braking(r)
   return r.finishSpeed*(r.stopAt-r.end)*(1-(1-u)**3)/3
  }
  const age=event?t-event.start:0
  const automatic=mode.value==='auto'&&!reducedMotion.matches
  const portrait=automatic&&scene?.portrait
  const victim=automatic&&!opening&&!finish&&!portrait&&scene?.reaction?.runner
  const close=!victim&&!portrait&&event&&mode.value==='auto'&&!reducedMotion.matches&&age<3.15
  // Hold a particular runner for the entire shot even as places change.
  const elapsed=scene?.elapsed??-1,slot=Math.floor(elapsed/14)
  const pack=!victim&&automatic&&!opening&&!finish&&!portrait&&!close&&n>1&&elapsed%14>=9&&x<course-80
  if(!pack)packSlot=-1
  else if(slot!==packSlot){
   packSlot=slot
   packRunner=order[slot%3===2?Math.floor(n/2):n-1]
  }
  const aerial=pack&&slot%3===1
  const subject=victim|| (portrait?portrait.runner:locked?selected:close?event.actor:pack?packRunner:lead)
  const rise=r=>Math.min(1,Math.max(0,(t-(r?.evolveAt??Infinity))/.55))
  const lane=r=>(r.lane-(n+1)/2)*1.65
  const focus=t<=0||!lead?0:lane(lead)
  const wide=mode.value==='wide'||reducedMotion.matches
  const overview=t<0||wide
  const zoom=Math.max(1,1.35*h/w)
  const span=Math.max(4,Math.min(13,n*1.05))*zoom
  let offsetCam=[4.6,2.35,4.4],shot='TRACKING'
  if(overview){offsetCam=[span*1.3,span*.82,Math.min(6,span*.53)];shot='WIDE'}
  else if(mode.value==='auto'){
   if(x<25){offsetCam=[6.5,1.1,2.15];shot='FRONT'}
   else if(x<course-60&&x%95<56)offsetCam=[3.2,1.55,4.8]
   else if(x<course-60){offsetCam=[-3,5.7,6];shot='AERIAL'}
   else if(x<course-10){offsetCam=[3.25,.68,2.25];shot='SPRINT'}
   else{
    const a=Math.max(0,Math.min(1,(t-lead.end-.25)/1.45))
    const blend=a*a*(3-2*a)
    offsetCam=[course+1.8-x+1.55*blend,2.9-2.55*blend,5.8-4.94*blend]
    shot=blend>.55?'WINNER':'FINISH'
   }
  }
  if(close){
   const swing=Math.min(1,age/2.65)
   const radius=(3.65-1.16*Math.sin(Math.PI*swing)+.65*rise(subject))*Math.max(1,1.1*h/w)
   const angle=.26+swing*1.02
   offsetCam=[radius*Math.cos(angle),.33+.25*Math.cos(swing*6),radius*Math.sin(angle)]
   if(event.id==='brain')offsetCam=[1.55,.44,2.95]
   if(event.id==='gas')offsetCam=[-2.2,1.1,3.2]
   if(event.id==='skip')offsetCam=[.2,1.2,5.4]
   if(event.id==='bus')offsetCam=[.6,.9,5]
   shot=event.evo?'EVOLUTION':'SKILL'
  }
  const center=[close?subject.progress*course:x,.54+.22*rise(subject),close?lane(subject):focus]
  if(locked){
   center[0]=(selected.progress||0)*course+coast(selected)
   center[2]=lane(selected)
   offsetCam=[2.1,1.35,3.6].map(v=>v*zoom)
   shot='LANE '+selected.lane
  }
  if(pack){
   const tail=order[n-1].progress*course
   if(aerial){
    // Fit the full length and width of the field on screen.
    const radius=Math.max(9,n*1.25,(x-tail+7)*h/w*1.55)
    center[0]=(x+tail)/2
    center[2]=0
    offsetCam=[-.12*radius,radius,.54*radius]
    shot='FIELD'
   }else{
    center[0]=subject.progress*course+.65
    center[2]=lane(subject)*.88
    center[1]=1.05
    offsetCam=[-6.5,4.1,3.6].map(v=>v*zoom)
    shot=slot%3===2?'MID PACK':'CHASE'
   }
  }
  if(portrait){
   // Track the animated head, including the upright gait, without moving the race clock.
   const p=subject.progress*course
   chimpGait(palette,0,p,subject.lane,1,rise(subject))
   const j=boneIndex.get('head')*12,point=[...bind.head,1]
   center[0]=p+dot(point,palette.subarray(j+8,j+12))
   center[1]=dot(point,palette.subarray(j+4,j+8))+.025
   center[2]=lane(subject)
   const side=portrait.beat===4?0:portrait.beat%2?-.22:.22
   offsetCam=[2.58-.23*portrait.phase,.02,side]
  }
  if(victim){
   const reaction=reactionAt(victim,t)
   const push=reaction?eased((t-reaction.release)/.56):0
   center[0]=victim.progress*course+.1
   center[1]=.73+.24*rise(victim)
   center[2]=lane(victim)
   offsetCam=[2.62+push,.65,1.45+push*.72].map(v=>v*zoom)
   const group=scene.reaction.group
   if(group.length>1){
    const xs=group.map(r=>r.progress*course),zs=group.map(lane)
    const dx=Math.max(...xs)-Math.min(...xs),dz=Math.max(...zs)-Math.min(...zs)
    const spread=Math.min(11,Math.hypot(dx,dz))
    center[0]=Math.min(...xs)+dx/2
    center[2]=Math.min(...zs)+dz/2
    offsetCam=[3+spread*.28,1.4+spread*.62,2+spread*.62].map(v=>v*zoom)
   }
   shot=push?'RAGE':'IMPACT'
  }
  let viewX=center[0]
  const sectionAt=pos=>lead?.layout?.find(s=>pos>=s.start-42&&pos<=s.start+162)
  let section=sectionAt(viewX)
  if(section&&!victim&&!pack&&!portrait&&!opening&&!finish&&!close&&!wide&&mode.value==='auto'){
   offsetCam=[2.6,2.25,6.2]
   center[1]=section.height>1.5?1.68:.92
   if(section.height>1.5)offsetCam=[3,2.45,7.3]
  }
  if((victim&&scene.reaction.group.length===1)||locked||close)center[1]+=fallPose(subject,t)?.jump??courseMotion(subject,viewX,t)?.jump??0
  if(close&&['brain','phone'].includes(event.id))center[1]+=.36
  if(close&&['panic','parcel','heart'].includes(event.id))center[1]=.8
  if(close&&event.hits.length){
   const widen=Math.min(1,Math.max(0,(age-.82)/.7))
   const target=event.hits[0].target
   const dx=(target.progress-subject.progress)*course,dz=lane(target)-lane(subject)
   const span=Math.max(4,Math.hypot(dx,dz)*Math.max(.86,h/w*1.3))
   center[0]+=dx*.5*widen
   center[2]+=dz*.5*widen
   const view=[.4*span,.84*span,.94*span]
   offsetCam=offsetCam.map((v,i)=>v+(view[i]-v)*widen)
  }
  let caption='',subtitle=''
  if(opening){
   const sweep=Math.min(9,(n-1)*.825)
   const ease=f=>f*f*(3-2*f)
   const s=reducedMotion.matches?0:intro
   if(s<7){
    const f=ease(s/7)
    center[0]=22*(1-f)
    offsetCam=[23-12*f,14-10*f,9-5*f]
    caption='CHIMP CUP'
    subtitle=course.toLocaleString()+' M   /   '+n+' RUNNERS'
   }else if(s<15){
    const f=ease((s-7)/8)
    center[2]=sweep*(1-2*f)
    offsetCam=[3.6,.29,1.45]
    caption='STARTING GRID'
    subtitle='출전 선수  ·  '+n+'마리'
   }else if(s<24){
    const i=Math.min(n-1,Math.floor((s-15)/3)*Math.max(1,Math.floor(n/3)))
    const a=((s-15)%3)/3
    center[2]=lane(order[i])
    offsetCam=[2.75-.68*a,.14+.24*a,.98-a*1.52]
    caption=order[i].name
    subtitle='LANE '+order[i].lane+'   /   '+order[i].hat.name
   }else{
    const f=ease((s-24)/(introSeconds-24))
    offsetCam=[span*1.15+6*(1-f),span*.57+4*(1-f),span*.45]
    caption=s<introSeconds-3?'READY':String(Math.ceil(introSeconds-s))
    subtitle=s<introSeconds-3?'출발선에 서세요':''
   }
  }else if(finish&&!locked){
   const remaining=order.filter(r=>r.progress<1)
   const chase=scene.since>2.1&&remaining.length>=Math.max(2,Math.ceil(n*.25))
   if(scene.outro!=null){
    const pan=reducedMotion.matches?1:eased(scene.outro/1.65)
    const pose=eased(victory/.75)
    center[0]=course+coast(lead)*eased(scene.outro/.48)
    center[1]=.61+.22*rise(lead)+pose*(.39-.22*rise(lead))
    center[2]=lane(lead)
    const orbit=reducedMotion.matches?0:eased((victory+.2)/5)
    const angle=1.56*(1-pan)+pan*(.34-.65*orbit)
    const radius=5.8-2.52*pan-.46*pose
    offsetCam=[radius*Math.cos(angle),2.45-2.22*pan-.25*pose,radius*Math.sin(angle)]
    shot='WINNER'
   }else if(chase&&!reducedMotion.matches){
    const pack=remaining[Math.floor(remaining.length/2)]
    center[0]=pack.progress*course
    center[2]=lane(pack)
    offsetCam=[4.8,3.2,5.6]
    shot='TRACKING'
   }else{
    center[0]=course
    center[1]=.61
    center[2]=lane(lead)
    offsetCam=[.06,2.45,5.8]
    shot='PHOTO FINISH'
   }
  }
  const tracking=t>0&&!opening&&!finish&&!wide&&!portrait&&!aerial
  const angle=[mode.value,shot,section?.id].join('/')
  offsetCam=followSubject(scene?.elapsed??t,x,center,offsetCam,tracking?subject:null,angle)
  if(viewX!==center[0]){
   viewX=center[0]
   section=sectionAt(viewX)
  }
  const eye=center.map((v,i)=>v+offsetCam[i])
  const forward=norm(minus(center,eye)),rightDir=norm([-forward[2],0,forward[0]])
  const upDir=[-rightDir[2]*forward[1],rightDir[2]*forward[0]-rightDir[0]*forward[2],rightDir[0]*forward[1]]
  const lens=portrait?6.7+portrait.beat*.63:2.18
  function use(p){
   gl.useProgram(p)
   const loc=k=>location(p,k)
   for(const [k,v] of Object.entries({eye,forward,rightDir,upDir}))gl.uniform3fv(loc(k),v)
   gl.uniform2f(loc('lens'),lens*h/w,lens)
   gl.uniform1f(loc('width'),n*.825)
  }
  gl.disable(gl.DEPTH_TEST)
  gl.clear(gl.DEPTH_BUFFER_BIT)
  gl.bindVertexArray(null)
  use(ground)
  gl.uniform4f(location(ground,'terrain'),...(section?.color??[0,0,0]),section?.start??-500)
  gl.uniform1i(location(ground,'surfaceType'),({mud:1,ice:2,turbo:3})[section?.id]??0)
  gl.drawArrays(gl.TRIANGLES,0,3)
  ctx.clearRect(0,0,w,h)
  const labels=[],anchors=new Map()
  let count=0
  for(const r of order){
   const p=(r.progress||0)*course+coast(r),z=lane(r)
   const motion=section?courseMotion(r,p,t):null
   const fall=fallPose(r,t)
   const jump=fall?.jump??motion?.jump??0
   const d=minus([p,1.35+.5*rise(r)+jump,z],eye),depth=dot(d,forward)
   if(depth<1.55||Math.abs(dot(d,rightDir))>depth*w/h/lens+1)continue
   const u=w/2+dot(d,rightDir)*lens*h/(2*depth)
   const v=h/2-dot(d,upDir)*lens*h/(2*depth)
   if(r!==portrait?.runner&&(v>h+30||v< -h*.8))continue
   const power=t<0?0:Math.min(1,t*6,1-braking(r)**3)
   const reaction=reactionAt(r,t)
   const rage=reaction&&t>=reaction.release?Math.min(1,(t-reaction.release)*9,(reaction.end-t)*4):0
   const action=victory>=0&&r===lead?'victory':event?.actor===r?event.id:''
   const base=count*jointCount*12
   const stride=power*(1-.75*(motion?.slide??0))*(1-.66*Math.min(1,jump))
   chimpGait(palette,count,p,r.lane,stride,rise(r),fall?'':action,action==='victory'?victory:age,fall)
   if(jump)for(let j=base+7;j<base+jointCount*12;j+=12)palette[j]+=jump
   if(!fall&&reaction&&t-reaction.start<.72&&!reducedMotion.matches){
    // Recoil the whole rig around the feet, keeping the runner in its lane.
    const elapsed=t-reaction.start
    const angle=.42*Math.sin(elapsed*14)*Math.exp(-elapsed*3)
    const c=Math.cos(angle),s=Math.sin(angle)
    for(let i=base;i<base+jointCount*12;i+=12){
     for(let j=i+4;j<i+8;j++){
      const y=palette[j],z=palette[j+4]
      palette[j]=c*y-s*z
      palette[j+4]=s*y+c*z
     }
     palette[i+7]+=.55*Math.abs(s)
    }
   }
   if(event&&(action||event.hits.some(hit=>hit.target===r))){
    function jointPoint(key){
     const offset=base+boneIndex.get(key)*12
     const point=[...bind[key],1]
     const [dx,dy,dz]=[0,4,8].map(j=>dot(point,palette.subarray(offset+j,offset+j+4)))
     return [p+dz,dy,z-dx]
    }
    anchors.set(r,{hand:jointPoint('R_wrist'),head:jointPoint('head'),hip:jointPoint('pelvis')})
   }
   const cap=r.hat.id
   rows.set([p,z,2*cap+(action?1:0),rage?-rage:rise(r)],count++*4)
   let body=null
   if(scene?.pass&&(r===scene.pass.from||r===scene.pass.to)){
    const point=minus([p,.47+.24*rise(r)+jump,z],eye)
    const scale=lens*h/(2*dot(point,forward))
    body=[w/2+dot(point,rightDir)*scale,h/2-dot(point,upDir)*scale]
   }
   let mark=null
   if(reaction){
    const j=base+boneIndex.get('head')*12,point=[...bind.head,1]
    const [dx,dy,dz]=[0,4,8].map(k=>dot(point,palette.subarray(j+k,j+k+4)))
    const rel=minus([p+dz,dy,z-dx],eye),scale=lens*h/(2*dot(rel,forward))
    mark={x:w/2+dot(rel,rightDir)*scale,y:h/2-dot(rel,upDir)*scale,scale,reaction}
   }
   labels.push({r,u,v,fall,body,mark})
  }
  gl.bindVertexArray(mesh)
  gl.bindBuffer(gl.ARRAY_BUFFER,instances)
  if(count){
   gl.bufferSubData(gl.ARRAY_BUFFER,0,rows,0,count*4)
   use(shadow)
   gl.enable(gl.BLEND)
   gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
   gl.drawArraysInstanced(gl.TRIANGLES,0,3,count)
   gl.disable(gl.BLEND)
   gl.enable(gl.DEPTH_TEST)
   gl.activeTexture(gl.TEXTURE1)
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,jointCount*3,count,gl.RGBA,gl.FLOAT,palette)
   gl.activeTexture(gl.TEXTURE0)
   use(rig)
   gl.uniform1f(location(rig,'brainAge'),event?.id==='brain'?age:-1)
   const ranges=chimpModel.ranges,offset=location(rig,'rowOffset')
   gl.uniform1i(offset,0)
   gl.drawElementsInstanced(gl.TRIANGLES,ranges.body[1],gl.UNSIGNED_SHORT,0,count)
   gl.disableVertexAttribArray(4)
   for(let i=0;i<count;i++){
    const r=labels[i].r
    gl.uniform1i(offset,i)
    gl.vertexAttrib4f(4,rows[i*4],rows[i*4+1],rows[i*4+2],rows[i*4+3])
    const [start,size]=ranges[r.hat.id]
    gl.drawElements(gl.TRIANGLES,size,gl.UNSIGNED_SHORT,start)
    if(event?.id==='brain'&&event.actor===r&&age>=.74&&age<=1.97){
     gl.drawElements(gl.TRIANGLES,ranges.brain[1],gl.UNSIGNED_SHORT,ranges.brain[0])
    }
   }
   gl.enableVertexAttribArray(4)
   const items=!portrait&&t>=0&&!finish&&lead?.items
   if(event||section||items)props(use,event,age,anchors,lane,section,viewX,center[2],n,t,items?order:null)
  }


  ctx.textAlign='center'
  ctx.font='bold 13px Arial, sans-serif'
  if(portrait){
   ctx.fillStyle='#000'
   ctx.fillRect(0,0,w,h*.095)
   ctx.fillRect(0,h*.905,w,h*.095)
   ctx.fillStyle='#ffda58'
   ctx.font='900 '+Math.min(20,h*.058)+'px sans-serif'
   ctx.fillText(fitRaceName(ctx,subject.lane+' · '+subject.name,w*.68),w/2,h*.965)
   return
  }
  const boxes=[]
  // Give the featured runner first choice of space when several heads overlap.
  const featured=locked||victim||close||finish||pack&&!aerial
  const priority=featured?labels.find(label=>label.r===subject):null
  const tags=priority?[priority,...labels.filter(label=>label!==priority)]:labels
  for(const {r,u,v,fall} of tags){
   if(opening&&intro>=15&&intro<24)continue
   const main=featured&&r===subject
   if(locked&&!main)continue
   if(!main&&(u<0||u>w||v>h||v< -20))continue
   const first=t>0&&r===lead
   const item=itemFrame(r,t)
   const prefix=featured||opening?'':fall?fall.label+' ':item?item+' ':rise(r)===1?'진화 ':''
   const text=fitRaceName(ctx,prefix+(first?'1위  ':'')+r.lane+' · '+r.name,main?164:132)
   const length=ctx.measureText(text).width+18
   const minY=opening?h*.088+18:30
   const y=Math.max(minY,Math.min(h-46,v-15))
   const left=length/2+8
   const tx=Math.min(w-left,Math.max(left,u))
   if(!main&&boxes.some(b=>Math.abs(b.y-y)<25&&Math.abs(b.u-tx)<(b.length+length)/2))continue
   boxes.push({u:tx,y,length})
   ctx.fillStyle=first||main?'#ffda58':'#0c1224dd'
   ctx.beginPath()
   ctx.roundRect(tx-length/2,y-12,length,24,7)
   ctx.fill()
   ctx.fillStyle=first||main?'#181827':'white'
   ctx.fillText(text,tx,y+4)
  }
  if(!finish&&!opening)for(const {r,mark} of labels){
   if(mark&&(!victim||scene.reaction.group.includes(r)))drawReaction(ctx,mark,t,(r===victim&&scene.reaction.group.length===1)||r===selected,r.name,w,h)
  }
  if(!victim&&scene?.pass&&!finish&&!event&&!reducedMotion.matches){
   const pair=labels.filter(label=>label.body).map(label=>label.body)
   if(pair.length===2&&pair.every(([x,y])=>x>0&&x<w&&y>0&&y<h)){
    const [[ax,ay],[bx,by]]=pair
    const x=(ax+bx)/2,y=(ay+by)/2,age=t-scene.pass.start
    if(Math.hypot(ax-bx,ay-by)>56&&y<h-42){
     ctx.save()
     ctx.globalAlpha=Math.min(1,age*12,(.86-age)*5)
     ctx.font='italic 900 17px sans-serif'
     ctx.strokeStyle='#16121b'
     ctx.lineWidth=4
     ctx.lineJoin='round'
     ctx.strokeText('추월!',x,y+6)
     ctx.fillStyle='#ffdf52'
     ctx.fillText('추월!',x,y+6)
     ctx.restore()
    }
   }
  }
  if(opening){
   const bar=Math.round(h*.088)
   ctx.fillStyle='#000'
   ctx.fillRect(0,0,w,bar)
   ctx.fillRect(0,h-bar,w,bar)
   const centered=intro<7||intro>=24
   ctx.textAlign=centered?'center':'left'
   const px=centered?w/2:24,py=centered?h*.49:h*.73
   ctx.fillStyle='#fff'
   ctx.shadowColor='#000'
   ctx.shadowBlur=12
   ctx.font='italic 1000 '+Math.min(w*.097,h*(centered?.16:.085))+'px Arial, sans-serif'
   ctx.fillText(fitRaceName(ctx,caption,w*.8),px,py)
   ctx.fillStyle='#ffda58'
   ctx.font='bold '+Math.min(20,w*.04)+'px Arial, sans-serif'
   ctx.fillText(subtitle,px,py+32,w*.77)
   ctx.shadowBlur=0
   return
  }
  if(victory>=0){
   ctx.save()
   ctx.globalAlpha=eased(victory/.5)
   ctx.shadowColor='#000'
   ctx.shadowBlur=7
   ctx.fillStyle='#ffda58'
   ctx.font='italic 900 16px Arial'
   const titleX=w>500?w*.22:w/2
   const titleY=w>500?h*.72:h-51
   ctx.fillText('CHIMP CUP   /   CHAMPION',titleX,titleY,w*.37)
   ctx.font='900 '+Math.min(32,w*.065)+'px Arial, sans-serif'
   ctx.fillStyle='white'
   ctx.fillText(fitRaceName(ctx,lead.name,w>500?w*.36:w*.72),titleX,titleY+30)
   ctx.restore()
   return
  }
  ctx.fillStyle='#091325df'
  ctx.fillRect(12,h-37,184,26)
  ctx.fillStyle='#ffda58'
  const distance=victim?victim.progress*course:locked?Math.min(course,viewX):pack&&!aerial?subject.progress*course:x
  ctx.fillText(shot+'   /   '+Math.floor(distance)+' m',104,h-19)
  ctx.fillRect(0,h-4,w*distance/course,4)
  if(section&&!event&&viewX>section.start-24&&viewX<section.start+120){
   ctx.fillStyle='#081329db'
   ctx.fillRect(12,12,192,56)
   ctx.textAlign='left'
   ctx.fillStyle='#ffda58'
   ctx.font='bold 17px sans-serif'
   ctx.fillText(section.title,24,35)
   ctx.fillStyle='white'
   ctx.font='13px sans-serif'
   ctx.fillText(viewX<section.start?Math.ceil(section.start-viewX)+'m 앞':section.hint,24,55)
  }
  if(!victim&&event&&(!locked||event.actor===selected))drawSkill(ctx,w,h,event,age,close)
 }
 return draw
}




// Project the impact and anger marks at the animated head, including jumps.
function drawReaction(ctx,mark,t,featured,name,w,h){
 const {x,y,scale,reaction}=mark
 const age=t-reaction.start,angry=t>=reaction.release
 const size=Math.max(10,Math.min(32,scale*.14))
 const side=x>w*.57?-1:1
 const px=x+side*size*1.95,py=Math.max(size+5,y-size*1.55)
 ctx.save()
 ctx.globalAlpha=Math.min(1,(reaction.end-t)*4)
 ctx.lineJoin='round'
 ctx.lineCap='round'
 if(featured){
  ctx.font='900 '+Math.min(20,w*.043)+'px sans-serif'
  ctx.textAlign='center'
  ctx.strokeStyle='#240d0a'
  ctx.fillStyle=angry?'#ff7355':'#ffe762'
  ctx.lineWidth=5
  const suffix=angry?'  분노 질주!':'  피격!'
  const label=fitRaceName(ctx,name,w*.55-ctx.measureText(suffix).width)+suffix
  ctx.strokeText(label,w/2,h-52,w*.55)
  ctx.fillText(label,w/2,h-52,w*.55)
 }
 ctx.translate(px,py)
 if(angry){
  const pulse=reducedMotion.matches?1:1+.14*Math.sin((t-reaction.release)*15)
  ctx.scale(size*pulse,size*pulse)
  ctx.rotate(.22)
  ctx.beginPath()
  for(let i=0;i<4;i++){
   ctx.moveTo(.15,-.85)
   ctx.quadraticCurveTo(.19,-.19,.85,-.15)
   ctx.rotate(Math.PI/2)
  }
  ctx.strokeStyle='white'
  ctx.lineWidth=.32
  ctx.stroke()
  ctx.strokeStyle='#ff2016'
  ctx.lineWidth=.2
  ctx.stroke()
 }else{
  const radius=size*(reducedMotion.matches?1:1+.65*Math.exp(-age*9))
  ctx.beginPath()
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,d=radius*(i%2?.48:1)
   ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d)
  }
  ctx.closePath()
  ctx.fillStyle='#ffe55b'
  ctx.strokeStyle='#902213'
  ctx.lineWidth=2
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle='#551511'
  ctx.font='italic 1000 '+size+'px sans-serif'
  ctx.textAlign='center'
  ctx.fillText('!',0,size*.35)
 }
 ctx.restore()
}
