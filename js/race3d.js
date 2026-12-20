const cameraGLSL=`
uniform vec3 eye,forward,rightDir,upDir;
uniform vec2 lens;
uniform float width;
vec4 project(vec3 p){
 vec3 v=p-eye;
 float d=dot(v,forward);
 // Keep the whole 200-lane field inside the far plane on aerial shots.
 return vec4(dot(v,rightDir)*lens.x,dot(v,upDir)*lens.y,d*1.0001-.1,d);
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
 capPoint=vec3(pos.x,uv.y,.13459*(pos.y-1.364)+.9909*(pos.z-.186));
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
uniform float stopped;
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
 color.rgb=mix(color.rgb,vec3(.66+.42*light+.34*rim,.035,.012)+base*.37,rage*.32);
 if(stopped>0.){
  vec3 ice=vec3(.46,.74,1.)*(.14+dot(color.rgb,vec3(.3,.6,.1)));
  if(buff.y>1.5)color.rgb+=stopped*vec3(1.,.68,.12)*(.18+rim);
  else color.rgb=mix(color.rgb,ice,stopped);
 }
}`
const stadiumFragment=`
in vec2 screen;
uniform vec4 terrain;
uniform int surfaceType,zone;
uniform float dayEnd;
uniform float stopped;
out vec4 color;
float hash(vec2 p){return fract(sin(dot(p,vec2(123.4,71.7)))*4318.27);}
// Integrate the painted width over one pixel, even across multiple distant lanes.
float stripeArea(float x,float duty){
 return floor(x)*duty+min(fract(x),duty);
}
float stripes(float x,float duty,float footprint){
 float a=x+.5*(duty-footprint);
 return clamp((stripeArea(a+footprint,duty)-stripeArea(a,duty))/footprint,0.,1.);
}
float band(float x,float size,float footprint){
 return clamp((.5*(size+footprint)-abs(x))/footprint,0.,min(1.,size/footprint));
}
void main(){
 vec3 ray=normalize(forward+rightDir*screen.x/lens.x+upDir*screen.y/lens.y);
 vec3 col=mix(vec3(.58,.39,.54),vec3(.028,.057,.18),smoothstep(-.1,.49,ray.y));
 if(zone>0){
  vec3 horizon=zone==1?vec3(.5,.78,.93):zone==2?vec3(1.,.78,.44):zone==3?vec3(.45,.8,.69):zone==4?vec3(.81,.42,.29):vec3(.32,.29,.49);
  col=mix(horizon,zone==5?vec3(.015,.027,.10):horizon*.48,smoothstep(.0,.62,ray.y));
  col+=vec3(1.,.68,.19)*pow(max(0.,dot(ray,normalize(vec3(-.7,.21,-.6)))),220.);
 }else if(dayEnd>0.){
  col+=vec3(.32,.13,.04)*sin(dayEnd*3.14159)*(1.-smoothstep(.0,.35,ray.y));
 }
 float nearD=10000.;
 float groundD=eye.y/max(-ray.y,.0001);
 vec3 p=eye+groundD*ray;
 vec2 pixel=max(fwidth(p.xz),vec2(.0001));
 float lanePixel=pixel.y/1.65;
 if(ray.y<-.0001){
  nearD=groundD;
  float lane=(p.z+width)/1.65;
  col=vec3(.047,.32,.22)+.035*mod(floor(p.x/3.),2.);
  if(zone==1||zone==5)col=vec3(.13,.16,.22);
  if(zone==2)col=vec3(.95,.71,.4)+.05*sin(p.x*.6+p.z);
  if(zone==3)col=vec3(.05,.24,.08);
  if(zone==4){
   float seam=abs(sin(p.x*.57+sin(p.z*.73))+cos(p.z*.84+sin(p.x*.24)));
   col=mix(vec3(.18,.095,.10),vec3(.94,.32,.05),1.-smoothstep(.01,.14,seam));
  }
  if(zone>0)col*=.74+.26*smoothstep(width,width+5.,abs(p.z));
  float track=band(p.z,2.*width,pixel.y);
  if(track>0.){
   vec3 grass=col;
   float parity=stripes(lane*.5-.75,.5,lanePixel*.5);
   col=mix(vec3(.68,.225,.15),vec3(.79,.305,.19),parity);
   // Keep the same track material through changes in the surrounding light.
   col*=zone==5?vec3(.65,.74,.92):zone==3?vec3(.80,.92,.82):vec3(.94,.98,1.);
   float along=p.x-terrain.w;
   if(along>=0.&&along<120.){
    col=terrain.rgb*(.93+.07*parity);
    float offset=mod((floor(lane)+1.)*5.+floor(along/20.)*3.,7.)-3.;
    float d=mod(along,20.)-10.-offset*.85;
    if(surfaceType==1&&abs(d)<4.5)col*=.58+.1*cos(d*5.);
    if(surfaceType==2)col+=.09*sin(along*3.+lane*2.)+.08*cos(lane*13.-along);
    if(surfaceType==3&&d>0.&&d<7.)col+=vec3(.01,.25,.17)*(1.-d/7.);
    if(along<.25||along>119.75)col=vec3(1.,.84,.27);
   }
   col+=.016+.032*(hash(floor(p.xz*76.))-.5)*(1.-smoothstep(.008,.035,max(pixel.x,pixel.y)));
   float line=stripes(lane,.038,lanePixel);
   float finishX=p.x-${course}.;
   float crossLine=band(min(abs(p.x),abs(finishX)),.09,pixel.x);
   col=mix(col,vec3(.99,.93,.81),max(line,crossLine));
   float checker=band(finishX-.32,.56,pixel.x);
   if(checker>0.){
    float a=stripes(finishX*3.5-.75,.5,pixel.x*3.5);
    float b=stripes(p.z*3.5-.75,.5,pixel.y*3.5);
    col=mix(col,vec3(.08+.9*(a+b-2.*a*b)),checker);
   }
   float tick=stripes(p.x*.1-.00425,.0085,pixel.x*.1)*stripes(lane-.5,.36,lanePixel);
   col=mix(col,vec3(1.,.81,.48),tick);
   col=mix(grass,col,track);
  }
  // The same curb and service strip continue through every landscape.
  float edge=abs(p.z)-width;
  float edgeAA=max(.015,pixel.y);
  float curb=band(edge-.23,.40,edgeAA);
  float paint=stripes(p.x*.25,.5,pixel.x*.25);
  col=mix(col,mix(vec3(.54,.20,.13),vec3(.9,.85,.70),paint),curb);
  float verge=smoothstep(.42,.46+edgeAA,edge)*(1.-smoothstep(2.8,3.1+edgeAA,edge));
  col=mix(col,vec3(.20,.24,.25)+.015*cos(p.x*1.6),verge);
  col*=.98+.02*cos(p.x*.52);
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
  if(zone>0){
   if(d>0.&&d<nearD&&wall.y>=0.){
    // Project two independent ridgelines so the far layer moves more slowly.
    float farD=d+24./delta;
    float farU=u+(side?ray.x:ray.z)*(farD-d);
    float farY=(eye.y+ray.y*farD)*1.65;
    float block=floor(u/8.),k=hash(vec2(block,signD)),y=wall.y;
    float dx=abs(mod(u,8.)-4.);
    vec3 fog=zone==5?vec3(.22,.23,.41):zone==4?vec3(.67,.33,.27):zone==2?vec3(.98,.76,.55):vec3(.64,.78,.81);
    vec3 backdrop=fog;
    bool city=zone==1||zone==5;
    float ridge=city?12.+hash(vec2(floor(farU/10.),signD))*21.:
     10.+4.*sin(farU*.08)+2.*sin(farU*.19)+.7*sin(farU*.43);
    if(farY<ridge)backdrop=fog*vec3(.73,.78,.82);
    float base=1.1+.35*sin(u*.42);
    if(city){
     float roof=5.+k*17.;
     if(y<roof&&dx<3.75){
      vec2 grid=vec2(u*.85,y*.48);
      vec2 aa=clamp(vec2(d*.0014),vec2(.012),vec2(.27));
      vec2 pane=1.-smoothstep(vec2(.30)-aa,vec2(.30)+aa,abs(fract(grid)-.5));
      vec3 glass=zone==1?vec3(.47,.65,.77):mix(vec3(.13,.15,.26),vec3(1.,.76,.43),step(.76,hash(floor(grid))));
      backdrop=mix(vec3(.08,.11,.19)+k*(zone==1?.29:.055),glass,pane.x*pane.y*(1.-smoothstep(50.,140.,d)));
      backdrop*=.62+.38*y/roof;
      if(dx>3.25)backdrop*=.69;
     }
     if(y<1.3)backdrop=vec3(.13,.17,.22);
    }else if(zone==3){
     float top=5.+k*5.;
     float canopy=length(vec2(dx*.82,(y-top)*.75));
     if(dx<.38&&y<top)backdrop=vec3(.23,.15,.08);
     if(canopy<3.9+.22*sin(u*3.))backdrop=mix(vec3(.035,.17,.12),vec3(.21,.46,.24),clamp(.48+(y-top)*.13+k*.17,0.,1.));
     if(y<base+2.+.52*sin(u*1.3))backdrop=vec3(.07,.25,.15)*(.78+.09*y);
    }else{
     float hill=4.8+2.6*sin(u*.128)+1.3*sin(u*.27)+.41*sin(u*.55);
     if(zone==4)hill+=1.8*sin(u*.37)+.54*cos(u*1.3);
     if(y<hill)backdrop=zone==2?mix(vec3(.69,.39,.25),vec3(.98,.73,.46),y/hill):
      mix(vec3(.11,.07,.09),vec3(.38,.17,.13),y/hill);
    }
    col=mix(backdrop,fog,smoothstep(6.,115.,d)*.87);
    nearD=d;
   }
   continue;
  }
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
   col+=(dayEnd>0.?.18+dayEnd:1.)*vec3(.56,.72,1.)*exp(-length(l*vec2(.38,.42)));
  }
 }
 // Keep the foreground side open for the broadcast camera.
 if(abs(ray.z)>.001){
  float railD=(sign(ray.z)*(width+3.)-eye.z)/ray.z;
  vec3 rail=eye+railD*ray;
  if(railD>0.&&railD<nearD&&rail.y>=0.&&rail.y<.84){
   float aa=max(.008,.0016*railD);
   float bar=band(rail.y-.71,.12,aa)+band(rail.y-.36,.055,aa);
   float post=stripes(rail.x*.25,.032,aa*.25);
   vec3 steel=mix(vec3(.14,.19,.24),vec3(.68,.72,.74),smoothstep(.61,.78,rail.y));
   col=mix(col,steel,clamp(max(bar,post),0.,1.)*(1.-smoothstep(35.,85.,railD)));
  }
 }
 if(nearD==10000.)nearD=0.;
 color=vec4(mix(col,vec3(.48,.53,.68),min(.53,nearD*.003)),1.);
 color.rgb=mix(color.rgb,vec3(.29,.54,.84)*dot(color.rgb,vec3(.3,.6,.1)),stopped*.92);
}`

function drawTimeStop(ctx,w,h,event,t,rank){
 const left=event.thaw-t, charge=t<event.freeze
 const radius=Math.min(w,h)*.38
 ctx.save()
 ctx.translate(w/2,h/2)
 ctx.globalAlpha=Math.min(1,(t-event.start)*6,Math.max(0,1+left/.65))
 ctx.strokeStyle='#ffe391'
 ctx.lineWidth=2
 for(let i=0;i<60;i++){
  if(charge||reducedMotion.matches||i<60*left/timeStop.seconds){
   ctx.beginPath()
   ctx.moveTo(0,-radius)
   ctx.lineTo(0,-radius+(i%5?4:12))
   ctx.stroke()
  }
  ctx.rotate(Math.PI/30)
 }
 const wave=t-(left>0?event.freeze:event.thaw)
 if(!reducedMotion.matches&&wave>=0&&wave<.42){
  ctx.strokeStyle=left>0?'#c2faff':'#fff2ae'
  ctx.lineWidth=6*(1-wave/.42)
  ctx.beginPath()
  ctx.arc(0,0,wave*Math.hypot(w,h)*1.2,0,Math.PI*2)
  ctx.stroke()
 }
 ctx.textAlign='center'
 ctx.shadowColor='#000'
 ctx.shadowBlur=5
 ctx.lineWidth=4
 ctx.strokeStyle='#101629'
 const title=charge?'시간 정지!':left>0?'시간 정지  '+left.toFixed(1)+'s':'정지 해제'
 ctx.font='900 23px sans-serif'
 ctx.fillStyle='#ffe391'
 ctx.strokeText(title,0,h*.28)
 ctx.fillText(title,0,h*.28)
 ctx.font='700 15px sans-serif'
 ctx.fillStyle='white'
 const caption=fitRaceName(ctx,event.actor.name,w*.4)+(rank==null?'':'   '+event.position+'위 → '+rank+'위')
 ctx.strokeText(caption,0,h*.28+23)
 ctx.fillText(caption,0,h*.28+23)
 ctx.restore()
}

function drawMomCall(ctx,w,h,event,age){
 const twist=age>=wrongMom.reveal,burst=age>=wrongMom.burst&&!twist
 const size=Math.max(14,Math.min(29,w*.042,h*.066))
 ctx.save()
 ctx.textAlign='center'
 ctx.lineJoin='round'
 ctx.lineWidth=5
 ctx.strokeStyle='#131322'
 ctx.font='900 '+size+'px "Malgun Gothic",sans-serif'
 const name=fitRaceName(ctx,event.actor.name,w*.4)
 const lines=twist?['…어머. 우리 애는 옆 레인이네?',event.skill[1]]:
  burst?['고개 들어. 넌 아직 더 달릴 수 있어!', '각성!']:
  [momCall(name),'']
 const y=h-Math.max(54,h*.15)
 function line(text,at,color){
  ctx.fillStyle=color
  ctx.strokeText(text,w/2,at,w*.78)
  ctx.fillText(text,w/2,at,w*.78)
 }
 line(lines[0],y-size,'white')
 line(lines[1],y+4,twist?'#ffb7ce':'#ffe477')
 if(twist){
  ctx.font='800 '+Math.round(size*.68)+'px sans-serif'
  line(event.skill[0],y-size*2.2,'#ffb7ce')
 }
 ctx.restore()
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

// Project the entrance onto the track view. When it's outside the frame,
// keep its bearing and pin a chevron to the nearest unobstructed edge.
function courseMarker(ctx,w,h,standings,title,meters,side,up,depth,lens){
 const compact=w<620
 const font=compact?13:17
 ctx.save()
 ctx.textAlign='center'
 ctx.textBaseline='middle'
 ctx.font='900 '+font+'px sans-serif'
 const half=ctx.measureText(title).width/2+8
 const right=w-(standings.hidden?0:standings.offsetWidth+8)
 const scale=h*lens/(2*Math.max(.01,depth))
 const sx=w/2+side*scale,sy=h/2-up*scale
 const margin=half+21
 const x=Math.max(margin,Math.min(right-margin,sx))
 const y=Math.max(33,Math.min(h-83,sy-54))
 const outside=depth<=0||sx<half||sx>right-half||sy<54||sy>h-45
 const angle=outside?Math.atan2(sy-y,sx-x):Math.PI/2
 ctx.globalAlpha=Math.min(1,(60-meters)/6,meters/1.5)
 ctx.lineJoin='round'
 ctx.lineWidth=4
 ctx.strokeStyle='#10131de6'
 ctx.shadowColor='#0009'
 ctx.shadowBlur=4
 function line(text,dy,color){
  ctx.strokeText(text,x,y+dy)
  ctx.fillStyle=color
  ctx.fillText(text,x,y+dy)
 }
 line(title,-font*.63,'#fff')
 ctx.font='900 '+(font+2)+'px Arial,sans-serif'
 line(Math.ceil(meters)+'m',font*.66,'#ffdc53')
 const dx=Math.cos(angle),dy=Math.sin(angle)
 const reach=Math.min((half+8)/Math.abs(dx),(font+13)/Math.abs(dy))
 ctx.translate(x+dx*reach,y+dy*reach)
 ctx.rotate(angle)
 ctx.beginPath()
 ctx.moveTo(-5,-8)
 ctx.lineTo(6,0)
 ctx.lineTo(-5,8)
 ctx.lineTo(-1,0)
 ctx.closePath()
 ctx.stroke()
 ctx.fill()
 ctx.restore()
}

// Post-race choreography only. Never write back to progress or finish records.
function podiumBrawl(mob,lead,age,lane,coast,ease){
 const actors=new Map()
 const x=course+coast(lead),z=lane(lead)
 const calm=reducedMotion.matches
 const launch=age-7.77
 const roll=ease(launch/1.18)
 const hit=age>=6.51&&launch<0
 const wobble=hit&&!calm?Math.sin((age-6.51)*20):0
 const down=ease(launch/.24)
 actors.set(lead,{
  x:x+(calm?.75:2.1)*roll,z:z+.09*wobble,yaw:0,stand:1,
  jump:calm?0:Math.abs(wobble)*.13,
  impact:hit,fall:launch>=0?{down,roll:!calm,angle:(calm?0:2*Math.PI*roll)+.36*down,
   bounce:calm?0:.25*Math.sin(Math.PI*roll)+.07*Math.abs(Math.sin(roll*Math.PI*4))}:null
 })
 mob.forEach((r,i)=>{
  const angle=mob.length===1?.94:(i/(mob.length-1)-.5)*2.68
  const a=Math.cos(angle),b=Math.sin(angle)
  const approach=ease((age-1.15)/2.04)
  const rush=ease((age-5.58-i*.055)/.85)
  const retreat=ease((age-7.85)/.72)
  const anger=4.58+i*.115
  const rage=ease((age-anger)/.22)*(1-ease((age-7.8)/.75))
  const startX=course+coast(r),startZ=lane(r)
  const dx=x-3.45*a-startX,dz=z+3.45*b-startZ
  const lunge=calm?0:.095*Math.sin(age*20+i)*rush*(1-retreat)
  const travel=2.76*rush+lunge-.58*retreat
  const px=startX+dx*approach+a*travel,pz=startZ+dz*approach-b*travel
  const face=Math.atan2(z-pz,x-px)
  const walk=Math.atan2(dz,dx)
  const move=Math.sin(Math.PI*approach)+Math.sin(Math.PI*rush)
  actors.set(r,{x:px,z:pz,yaw:walk*ease(approach*4)*(1-ease((approach-.7)/.3))+face*ease((approach-.7)/.3),
   stride:move,steps:Math.hypot(dx,dz)*approach+travel,
   stand:ease((age-2.9)/.56)*(1-Math.sin(Math.PI*rush)),rage,anger,
   jump:calm?0:.26*Math.sin(Math.PI*rush),swat:age>=6.23&&age<8.23})
 })
 return actors
}

// Only blend consecutive leader shots. Both runners keep moving during the pan.
function leaderPan(){
 let previous,mode,from,start,duration
 return (runner,view,now,center,lane,rise)=>{
  if(!runner||view!==mode||now<start)from=null
  else if(previous&&previous!==runner){
   from=previous
   start=now
   duration=Math.min(.85,.4+.035*Math.abs(lane(from)-lane(runner)))
  }
  previous=runner
  mode=view
  if(!from)return
  const u=Math.min(1,(now-start)/duration)
  const remaining=1-u*u*(3-2*u)
  center[0]+=(from.progress-runner.progress)*course*remaining
  center[1]+=.22*(rise(from)-rise(runner))*remaining
  center[2]+=(lane(from)-lane(runner))*remaining
  if(u===1)from=null
 }
}

function sceneProgram(gl,v,f){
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
function chimpBuffers(gl,program,redraw){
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
 return {rig,palette,mesh,instances,rows}
}
function createBroadcast(track){
 const standings=document.getElementById('standings')
 const canvas=track.querySelector('canvas'),hud=track.querySelector('.overlay'),ctx=hud.getContext('2d')
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true})
 if(!gl)throw Error('WebGL 2')
 const program=(v,f)=>sceneProgram(gl,v,f)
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
 const {rig,palette,mesh,instances,rows}=chimpBuffers(gl,program,()=>redraw())
 const norm=a=>a.map(v=>v/Math.hypot(...a))
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
 const minus=(a,b)=>a.map((v,i)=>v-b[i])
 let packRunner,packSlot=-1
 const panLeader=leaderPan()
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
  const scale=Math.min(devicePixelRatio,1.5,1920/w,1080/h)
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
   canvas.width=hud.width=Math.round(w*scale)
   canvas.height=hud.height=Math.round(h*scale)
   gl.viewport(0,0,canvas.width,canvas.height)
   ctx.setTransform(scale,0,0,scale,0,0)
  }
  const n=order.length,lead=order[0],x=(lead?.progress||0)*course
  const intro=scene?.intro
  const selected=mode.value.startsWith('lane:')?order.find(r=>r.lane===Number(mode.value.slice(5))):null
  const holdLine=scene?.since>=0&&scene.outro==null&&holdFinishCamera(order,scene.since)
  const locked=selected&&scene?.outro==null&&!holdLine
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
  const clockEvent=event?.id==='timeStop'
  const stopped=clockEvent?eased((t-event.freeze+.14)/.22)*(1-eased((t-event.thaw)/.48)):0
  const automatic=mode.value==='auto'&&!reducedMotion.matches
  const portrait=automatic&&scene?.portrait
  // At high speed an entire skill cutaway can last only a few frames.
  const cutaways=automatic&&!scene?.quick&&!opening&&!finish&&!portrait
  const mistaken=event?.id==='wrongMom'
  const victim=cutaways&&!mistaken&&scene?.reaction?.runner
  const bus=event?.id==='bus'&&event.stopX!=null
  const kickShot=bus&&event.kicker&&age>=busTiming.resume
  const close=!victim&&event&&(clockEvent?automatic&&!portrait&&!finish:cutaways&&(mistaken||age<(bus||event.world?4.35:3.15)))
  // Hold a particular runner for the entire shot even as places change.
  const slot=scene?.fieldShot
  const pack=automatic&&!opening&&!finish&&!portrait&&!victim&&!event&&slot!=null&&n>1
  if(t<=0)packRunner=null
  if(!pack)packSlot=-1
  else if(slot!==packSlot){
   packSlot=slot
   packRunner=chaseSubject(order,slot,packRunner)
  }
  const aerial=pack&&slot.index%4===3&&n>=4
  const tracked=scene?.cameraLeader??lead
  const subject=victim|| (portrait?portrait.runner:locked?selected:close?(kickShot?event.kicker:event.actor):pack?packRunner:tracked)
  const rise=r=>Math.min(1,Math.max(0,(t-(r?.evolveAt??Infinity))/.55))
  const lane=r=>(r.lane-(n+1)/2)*1.65
  const brawl=scene?.mob?.length&&victory>=1.15?podiumBrawl(scene.mob,lead,victory,lane,coast,eased):null
  const groupShot=brawl&&victory>=3.25
  const focus=t<=0||!tracked?0:lane(tracked)
  const wide=mode.value==='wide'||reducedMotion.matches
  const overview=t<0||wide
  const zoom=Math.max(1,1.35*h/w)
  const span=Math.max(4,Math.min(13,n*1.05))*zoom
  let offsetCam=[4.6,2.35,4.4],shot='TRACKING'
  if(overview){offsetCam=[span*1.3,span*.82,Math.min(6,span*.53)];shot='WIDE'}
  else if(mode.value==='auto'){
   if(scene?.quick)offsetCam=[6.5,4.1,7.6]
   else if(x<25){offsetCam=[6.5,1.1,2.15];shot='FRONT'}
   else if(scene?.sprint&&x<course-60&&!reducedMotion.matches){offsetCam=[3.8,.26,3.4];shot='SPRINT'}
   else if(x<course-60)offsetCam=[3.2,2.05,5.8]
   else if(x<course-10){offsetCam=[3.25,.68,2.25];shot='SPRINT'}
   else{
    const a=Math.max(0,Math.min(1,(t-lead.end-.25)/1.45))
    const blend=a*a*(3-2*a)
    offsetCam=[course+1.8-x+1.55*blend,2.9-2.55*blend,5.8-4.94*blend]
    shot=blend>.55?'WINNER':'FINISH'
   }
  }
  if(close){
   offsetCam=[2.35,.54,2.25].map(v=>v*zoom)
   if(event.id==='brain')offsetCam=[1.55,.44,2.95]
   if(event.id==='gas')offsetCam=[-2.2,1.1,3.2]
   if(event.id==='skip')offsetCam=[.2,1.2,5.4]
   if(bus){
    const side=event.busLane>event.actor.lane?-1:1
    offsetCam=[-1.25,1.38,side*6.35].map(v=>v*zoom)
   }
   shot=event.evo?'EVOLUTION':'SKILL'
   if(clockEvent){
    offsetCam=(age<timeStop.windup?[2.74,.28,1.3]:[3.1,2.35,5.3]).map(v=>v*zoom)
    shot='TIME STOP'
   }
  }
  const center=[(subject?.progress||0)*course,.54+.22*rise(subject),close?lane(subject):focus]
  if(close&&bus){
   center[0]+=kickShot?1.08:.95+2.6*Math.max(0,1-age/busTiming.stop)
   center[1]=1.04
   center[2]=(lane(subject)+lane({lane:event.busLane}))/2
  }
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
    const radius=Math.max(9,n*1.95,(x-tail+7)*h/w*1.55)
    center[0]=(x+tail)/2
    center[2]=0
    offsetCam=[0,radius,.22*radius]
    shot='FIELD'
   }else{
    center[0]=subject.progress*course+1.25
    center[2]=lane(subject)
    center[1]=1.05
    const middle=slot.index%4===1&&n>2
    const side=subject.lane>(n+1)/2?1:-1
    offsetCam=(middle?[3.6,3.4,side*7.4]:[-6.5,3.35,side*4.2]).map(v=>v*zoom)
    shot=middle?'중위권':'후미 추격'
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
   // Look straight down the victim's lane, without orbiting or zooming on release.
   center[0]=victim.progress*course+.12
   center[1]=.68+.24*rise(victim)
   center[2]=lane(victim)
   offsetCam=[2.65*zoom,.12,0]
   shot=reaction&&t>=reaction.release?'RAGE':'IMPACT'
  }
  const following=t>0&&!opening&&!finish&&!locked&&!wide&&!portrait&&!victim&&!close&&!pack
  panLeader(following?tracked:null,mode.value,scene?.elapsed??t,center,lane,rise)
  const viewX=center[0]
  const sectionAt=pos=>lead?.layout?.find(s=>pos>=s.start-42&&pos<=s.start+162)
  const section=sectionAt(viewX)
  if(section&&cutaways&&!victim&&!pack&&!close){
   offsetCam=[2.6,2.25,6.2]
   center[1]=section.height>1.5?1.68:.92
   if(section.height>1.5)offsetCam=[3,2.45,7.3]
  }
  if(close&&event.world){
   offsetCam=(event.miracle||event.id==='spotlight'?[3,.7,3.1]:event.id==='rex'?[6,2.4,6]:[3.8,3.1,8]).map(v=>v*zoom)
   center[1]=['float','ufo'].includes(event.id)?2:.9
   shot=event.miracle?'COMEBACK':'SPECIAL'
   if(mistaken){
    const burst=age>=wrongMom.burst&&age<wrongMom.reveal
    center[0]+=burst?0:.38
    center[1]=burst ? .68 : .91
    center[2]-=burst?0:.75
    offsetCam=(burst?[2.55,.1,1.35]:[1.2,.5,5.6]).map(v=>v*zoom)
   }
  }
  if(close&&clockEvent)center[1]=.88
  if(close&&!bus&&!clockEvent&&!event.world){
   const lift={panic:.21,parcel:.25,heart:.25,phone:.44,wifi:.48,skip:.64,evo:.72,
    sale:.4,peel:.36,office:.38,gas:.22,brain:.42}[event.id]??0
   center[1]=.54+.22*rise(subject)+lift
  }
  if(victim||locked||(close&&!bus&&!mistaken))center[1]+=fallPose(subject,t)?.jump??courseMotion(subject,viewX,t)?.jump??0
  if(victim&&event?.hits.some(hit=>hit.target===victim))center[1]+=.22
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
   const chase=!holdLine&&remaining.length>0
   if(scene.outro!=null){
    const pose=eased(victory/.75)
    center[0]=course+coast(lead)
    center[1]=.61+.22*rise(lead)+pose*(.57-.22*rise(lead))
    center[2]=lane(lead)
    offsetCam=[3.58*zoom,.1,.56*zoom]
    if(groupShot){
     const wideShot=victory<5.6
     center[0]+=wideShot?-1.2:.68
     center[1]=wideShot?1.06:.67
     offsetCam=(wideShot?[6.5,2.65,2.3]:[4.25,1.92,2.35]).map(v=>v*zoom)
    }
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
  gl.uniform1i(location(ground,'zone'),scene?.zone??0)
  gl.uniform1f(location(ground,'dayEnd'),scene?.sunset??0)
  gl.uniform1f(location(ground,'stopped'),stopped)
  gl.uniform4f(location(ground,'terrain'),...(section?.color??[0,0,0]),section?.start??-500)
  gl.uniform1i(location(ground,'surfaceType'),({mud:1,ice:2,turbo:3})[section?.id]??0)
  gl.drawArrays(gl.TRIANGLES,0,3)
  // Blend only the environment. Runners, props and labels are rendered once.
  if(scene?.blend>0){
   gl.enable(gl.BLEND)
   gl.blendColor(0,0,0,scene.blend)
   gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA)
   gl.uniform1i(location(ground,'zone'),scene.nextZone)
   gl.drawArrays(gl.TRIANGLES,0,3)
   gl.disable(gl.BLEND)
  }
  ctx.clearRect(0,0,w,h)
  const labels=[],anchors=new Map()
  let count=0
  for(const r of order){
   const actor=brawl?.get(r)
   const p=actor?.x??(r.progress||0)*course+coast(r),z=actor?.z??lane(r)
   const motion=section?courseMotion(r,p,t):null
   const fall=actor?.fall??fallPose(r,t)
   const kicker=bus&&event.kicker===r&&age>=busTiming.stop
   const hailing=bus&&event.actor===r
   const plant=kicker?eased((age-2.85)/.25)*(1-eased((age-3.5)/.3)):
    hailing?eased((age-1.4)/.3)*(1-eased((age-2.9)/.3)):0
   const impact=event&&affected(event,r,age)
   const sinceHit=impact?age-impact.land:0
   const launch=event?.actor===r?({skip:[.78,.88,.72],gas:[1,.8,.34],evo:[.65,.67,.48],panic:[.38,.65,.39]})[event.id]:null
   const arc=launch?(age-launch[0])/launch[1]:0
   const hop=arc>0&&arc<1?launch[2]*4*arc*(1-arc):
    impact&&['evo','skip','sale'].includes(event.id)?.4*Math.sin(Math.PI*Math.min(1,sinceHit/.52)):0
   const id=event?.world?event.id:''
   const star=event?.actor===r
   const duel=id==='feud'&&(star||event.rival===r)
   const lifted=id==='float'||(id==='ufo'&&star)
   const stretch=eased(age/.9)*(1-eased((age-3.15)/1.15))
   const extra=lifted?stretch*(id==='ufo'?2.7:1.65+.55*Math.sin(age*4+r.lane)):
    id==='rope'&&!fall?Math.max(0,Math.cos((age-1.6)*4))*.83:0
   const jump=extra+(actor?.jump??fall?.jump??Math.max(motion?.jump??0,hop))*(1-plant)
   const tagHeight=victory>=0&&r===lead?
    1.93+victoryPose(victory).jump-1.08*(actor?.fall?.down??0):
    (impact||event?.actor===r||kicker?1.88:1.35+.5*(actor?.stand??rise(r)))+jump
   const d=minus([p,tagHeight,z],eye),depth=dot(d,forward)
   if(depth<1.55||Math.abs(dot(d,rightDir))>depth*w/h/lens+1)continue
   const u=w/2+dot(d,rightDir)*lens*h/(2*depth)
   const v=h/2-dot(d,upDir)*lens*h/(2*depth)
   if(r!==portrait?.runner&&(v>h+30||v< -h*.8))continue
   const power=t<0?0:Math.min(1,t*6,1-braking(r)**3)
   const reaction=reactionAt(r,t)
   const rage=kicker?eased((age-2.75)/.28)*(1-eased((age-4)/.38)):
    actor?.rage??(reaction&&t>=reaction.release?Math.min(1,(t-reaction.release)*9,(reaction.end-t)*4):0)
   const action=duel?'swat':lifted?'float':kicker?'busKick':actor?.swat?'swat':victory>=0&&r===lead?'victory':
    impact?'react:'+event.id:event?.actor===r?event.id:''
   const base=count*jointCount*12
   const stride=power*(1-plant)*(1-.75*(motion?.slide??0))*(1-.66*Math.min(1,jump))
   const poseAge=action==='victory'?victory:actor?.swat?victory-6.23:impact?sinceHit:age
   const rival=scene?.sprint&&!finish&&!portrait?(r===lead?order[1]:order[1]===r?lead:null):null
   const glance=rival&&Math.abs(rival.progress-r.progress)*course<6?Math.sign(rival.lane-r.lane)*Math.max(0,Math.sin(t*1.7))**6:0
   chimpGait(palette,count,actor?.steps??p,r.lane,actor?.stride??stride,Math.max(rise(r),actor?.stand??0,id==='memory'&&star?stretch:0),fall?'':action,duel?age%1.9:poseAge,fall,scene?.sprint&&!finish,glance)
   if(duel)faceRunner(palette,base,Math.sign((star?event.rival:event.actor).lane-r.lane)*stretch*1.35)
   if(id==='stone'&&event.victims.has(r)){
    const scale=1-.8*eased((age-1.8)/.24)*(1-eased((age-2.85)/.7))
    for(let j=base;j<base+jointCount*12;j+=12)for(let k=4;k<8;k++)palette[j+k]*=scale
   }
   if(mistaken&&star&&!fall&&age>=wrongMom.reveal){
    const pause=age-wrongMom.reveal
    faceRunner(palette,base,-.8*eased(pause/.2)*(1-eased((pause-.55)/.32)))
   }
   if(actor?.yaw)faceRunner(palette,base,actor.yaw)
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
    anchors.set(r,{hand:jointPoint('R_wrist'),left:jointPoint('L_wrist'),head:jointPoint('head'),hip:jointPoint('pelvis')})
   }
   const cap=r.hat.id
   const caster=clockEvent&&event.actor===r
   rows.set([p,z,2*cap+(action&&!impact?1:0),caster?1+stopped:rage?-rage:rise(r)],count++*4)
   let body=null
   if(scene?.pass&&(r===scene.pass.from||r===scene.pass.to)){
    const point=minus([p,.47+.24*rise(r)+jump,z],eye)
    const scale=lens*h/(2*dot(point,forward))
    body=[w/2+dot(point,rightDir)*scale,h/2-dot(point,upDir)*scale]
   }
   let mark=null
   if((kicker&&rage>0)||reaction||actor?.impact||(actor?.rage>0&&victory<6.35)){
    const j=base+boneIndex.get('head')*12,point=[...bind.head,1]
    const [dx,dy,dz]=[0,4,8].map(k=>dot(point,palette.subarray(j+k,j+k+4)))
    const rel=minus([p+dz,dy,z-dx],eye),scale=lens*h/(2*dot(rel,forward))
    mark={x:w/2+dot(rel,rightDir)*scale,y:h/2-dot(rel,upDir)*scale,scale,reaction:reaction??{
     start:kicker?event.start+2.75:t-(victory-6.51)%.31,release:actor?.impact?Infinity:t-1,end:t+1}}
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
   gl.uniform1f(location(rig,'stopped'),stopped)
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
    if(event?.id==='brain'&&event.actor===r&&age>=.74&&age<(event.hits[0]?.launch??1.97)){
     gl.drawElements(gl.TRIANGLES,ranges.brain[1],gl.UNSIGNED_SHORT,ranges.brain[0])
    }
   }
   gl.enableVertexAttribArray(4)
   const items=!portrait&&t>=0&&!finish&&lead?.items
   if(event||section||items)props(use,event,age,anchors,lane,section,viewX,center[2],n,timeFrozen(event,t)?event.freeze:t,items?order:null)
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
  // On a crowded aerial shot, labels would cover the entire field.
  const compactField=aerial&&h/n<12
  if(compactField)for(const {r,u,v} of labels){
   const highlight=r===lead&&!scene?.concealed
   ctx.fillStyle=highlight?'#ffda58':'#fff'
   ctx.beginPath()
   ctx.arc(u,v,highlight?4:1.6,0,Math.PI*2)
   ctx.fill()
   ctx.strokeStyle='#0c1224'
   ctx.lineWidth=1
   ctx.stroke()
  }
  // Give the featured runner first choice of space when several heads overlap.
  const featured=locked||victim||close||(finish&&!scene?.concealed)||pack&&!aerial
  const priority=featured?labels.find(label=>label.r===subject):null
  const tags=priority?[priority,...labels.filter(label=>label!==priority)]:labels
  for(const {r,u,v,fall} of tags){
   if((groupShot||compactField)&&(r!==lead||scene?.concealed))continue
   if(opening&&intro>=15&&intro<24)continue
   const main=featured&&r===subject
   if(locked&&!main)continue
   if(!main&&(u<0||u>w||v>h||v< -20))continue
   const first=!scene?.concealed&&t>0&&r===lead
   const item=itemFrame(r,t)
   const prefix=opening&&r.trait?r.trait+' ':featured||opening?'':fall?fall.label+' ':item?item+' ':rise(r)===1?'진화 ':''
   const rank=scene?.concealed?'':pack?(order.indexOf(r)+1)+'위  ':first?'1위  ':''
   const text=fitRaceName(ctx,prefix+rank+r.lane+' · '+r.name,main?164:132)
   const length=ctx.measureText(text).width+18
   const minY=opening?h*.088+18:30
   const y=Math.max(minY,Math.min(h-46,v-15))
   const left=length/2+8
   const tx=Math.min(w-left,Math.max(left,compactField?u-left:u))
   if(!main&&boxes.some(b=>Math.abs(b.y-y)<25&&Math.abs(b.u-tx)<(b.length+length)/2))continue
   boxes.push({u:tx,y,length})
   ctx.fillStyle=first||main?'#ffda58':'#0c1224dd'
   ctx.beginPath()
   ctx.roundRect(tx-length/2,y-12,length,24,7)
   ctx.fill()
   ctx.fillStyle=first||main?'#181827':'white'
   ctx.fillText(text,tx,y+4)
  }
  if(groupShot||(!finish&&!opening))for(const {r,mark} of labels){
   if(mark&&(!victim||victim===r))drawReaction(ctx,mark,t,r===victim||r===selected,r.name,w,h)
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
   const subtitleSize=intro<7?Math.min(32,w*.065,h*.08):Math.min(20,w*.04)
   ctx.font='bold '+subtitleSize+'px Arial, sans-serif'
   ctx.fillText(subtitle,px,py+(intro<7?subtitleSize+16:32),w*.77)
   ctx.shadowBlur=0
   return
  }
  if(victory>=0){
   if(groupShot&&victory<9.05)return
   ctx.save()
   ctx.globalAlpha=eased(victory/.5)
   ctx.shadowColor='#000'
   ctx.shadowBlur=7
   ctx.fillStyle='#ffda58'
   const titleSize=Math.min(22,w*.042,h*.05)
   const nameSize=Math.min(48,w*.1,h*.105)
   const titleX=w>500?w*.22:w/2
   const titleY=w>500?h*.7:h-18-nameSize-7
   ctx.font='italic 900 '+titleSize+'px Arial'
   ctx.fillText('CHIMP CUP   /   CHAMPION',titleX,titleY,w>500?w*.4:w*.82)
   ctx.font='900 '+nameSize+'px Arial, sans-serif'
   ctx.fillStyle='white'
   ctx.fillText(fitRaceName(ctx,lead.name,w>500?w*.4:w*.82),titleX,titleY+nameSize+7)
   ctx.restore()
   return
  }
  ctx.fillStyle='#091325df'
  ctx.fillRect(12,h-37,184,26)
  ctx.fillStyle='#ffda58'
  const distance=victim?victim.progress*course:locked?Math.min(course,viewX):pack&&!aerial?subject.progress*course:x
  ctx.fillText(shot+'   /   '+Math.floor(distance)+' m',104,h-19)
  ctx.fillRect(0,h-4,w*distance/course,4)
  const next=lead?.layout?.find(s=>s.start>distance&&s.start-distance<60)
  if(next&&!victim&&!close&&!finish&&t>0&&!aerial&&(!pack||next.start-distance>12)){
   const entrance=minus([next.start,.1,center[2]],eye)
   courseMarker(ctx,w,h,standings,next.title,next.start-distance,
    dot(entrance,rightDir),dot(entrance,upDir),dot(entrance,forward),lens)
  }
  if(clockEvent)drawTimeStop(ctx,w,h,event,t,scene?.concealed?null:order.indexOf(event.actor)+1)
  else if(mistaken&&!scene?.quick&&(!locked||event.actor===selected))drawMomCall(ctx,w,h,event,age)
  else if(!scene?.quick&&!victim&&event&&(!locked||event.actor===selected))drawSkill(ctx,w,h,event,age,close)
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
