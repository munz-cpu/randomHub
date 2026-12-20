const islandColors=[0x1262df,0xd22d43,0x008464,0x8537c8,0xc45206,0x036a86,0xb32f88,0x57572a,
 0x083973,0x8b1427,0x49810d,0x583084,0x945118,0x187c77,0x9e345e,0x344354,
 0x454ec5,0xb14834,0x16633a,0x99409a,0x806416,0x005372,0x734359,0x322b2e]
function islandColor(i){
 return '#'+islandColors[i%islandColors.length].toString(16).padStart(6,'0')
}

function islandCollapse(age){
 const ease=(a,b)=>{
  const t=Math.max(0,Math.min(1,(age-a)/(b-a)))
  return t*t*(3-2*t)
 }
 const stumble=ease(0,.36),down=ease(.33,.86)
 const hit=Math.max(0,age-.86)
 const recoil=hit<.28?Math.sin(hit/.28*Math.PI):0
 return {
  down,roll:false,
  angle:.39*down-.13*stumble*(1-down)-.09*recoil,
  bounce:.095*recoil,
  sway:.23*Math.sin(12*age)*stumble*(1-down),
  stand:.15+.78*stumble*(1-down),
  slide:.22*stumble+.28*ease(.55,1.12),
  fade:ease(1.92,islandFallSeconds)
 }
}

function islandModels(model,box,ball,surface,tri){
 const {sin,cos,PI}=Math
 function ring(name,color,radius){
  model(name,()=>surface(32,1,(i,a)=>[(radius+i*.105)*cos(a),0,(radius+i*.105)*sin(a)],color))
 }
 islandColors.forEach((color,i)=>ring('ring'+i,color,.49))
 ring('highlight',0xfff9dc,.605)
 model('island',()=>{
  surface(72,3,(i,a)=>{
   const r=[0,5.6,6.1,6.6][i]+(i?.18*sin(7*a):0)
   return [r*cos(a),[0,0,-.24,-.63][i],r*sin(a)]
  },0xffda91)
  for(let i=0;i<95;i++){
   const r=2+3.4*Math.abs(sin(i*31))
   box(r*cos(i),0,r*sin(i),.06+i%5*.04,.008,.07,i%2?0xf2bf75:0xffefb5)
  }
  for(const [x,z,h] of [[-4,-2,3.4],[-3,-4,2.5],[4,-2,3],[3.2,-3.5,4],[5,1,2.2],[-5,.6,2.2]]){
   for(let i=0;i<7;i++){
    ball(x+.1*i,0,z+sin(i),.48,.27+i%3*.16,.48,i%2?0x449855:0x81c340)
    box(x+.05*i,(i+.5)*h/7,z,.29,h/7+.02,.29,i%2?0x915130:0xb36a39)
   }
   for(let j=0;j<10;j++){
    const a=j*PI/5,r=j%2?1.8:1.4
    const p=(d,y,w)=>[x+.34+r*d*cos(a)-w*sin(a),h+y,z+r*d*sin(a)+w*cos(a)]
    const tip=p(1,j%2?-.59:.28,0),mid=p(.48,j%2?.24:.56,0)
    for(const side of [-1,1]){
     const edge=p(.49,j%2?.07:.38,side*.35)
     tri(p(0,0,0),edge,mid,side===1?0x28af62:0x168450)
     tri(mid,edge,tip,j%2?0x3ab459:0x88d33d)
    }
   }
   for(let i=0;i<3;i++)ball(x+.16+i*.21,h-.18,z+.22,.16,.18,.16,0x733a1f)
  }
  for(let i=0;i<12;i++)ball(.58*cos(i*.524),.1,-1.9+.58*sin(i*.524),.2,.17,.2,0x756866)
  for(let i=0;i<5;i++)box(0,.15+i*.06,-2.32+i*.2,1,.14,.17,0x78351d)
  for(let i=0;i<8;i++)ball(-3+i*.83,0,-4.7,.85,.42+i%3*.25,.66,0x697882)
 })
 model('fire',()=>{
  for(let i=0;i<6;i++)surface(6,1,(k,a)=>[.25*cos(i)+.23*cos(a)*(1-k),k*(.68+.27*sin(i*3.6)),.21*sin(i)+.23*sin(a)*(1-k)],i%2?0xff6821:0xffce30)
 })
 model('sandPuff',()=>ball(0,0,0,.19,.14,.17,0xffebc3))
 model('dizzyStar',()=>{
  for(let i=0;i<10;i++){
   const tip=j=>{
    const r=j%2?.085:.195,a=j*Math.PI/5+Math.PI/2
    return [r*Math.cos(a),r*Math.sin(a)*.7,-r*Math.sin(a)*.7]
   }
   tri([0,.045,.045],tip(i),tip(i+1),i%2?0xffc311:0xffec50)
  }
 })
 model('shadow',()=>ball(0,0,0,.58,.008,.4,0xc69e68))
 model('nut',()=>{ball(0,0,0,.25,.27,.25,0x934621);ball(0,.22,0,.17,.07,.17,0xfff0c8)})
 model('fruit',()=>surface(9,10,(i,a)=>{
  const x=(i-5)*.085,r=.035+.108*sin(PI*i/10)
  return [x,1.5*x*x+r*cos(a),r*sin(a)]
 },0xffc400))
}
function createIslandScene(canvas,redraw){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true})
 if(!gl)throw Error('WebGL 2')
 const program=(v,f)=>sceneProgram(gl,v,f)
 const sea=program(`
 out vec2 uv;
 void main(){
  uv=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=vec4(uv,0.,1.);
 }`,`
 in vec2 uv;
 uniform float time;
 out vec4 color;
 void main(){
  vec3 dir=forward+rightDir*uv.x/lens.x+upDir*uv.y/lens.y;
  vec3 c=mix(vec3(1.,.91,.68),vec3(.25,.76,1.),smoothstep(0.,.38,dir.y));
  if(dir.y<0.){
   vec2 p=eye.xz-dir.xz*(eye.y+.41)/dir.y;
   float d=length(p);
   float w=sin(p.x*3.+time)+sin(p.y*6.-time)+sin(p.y*9.+p.x*2.+time);
   c=mix(vec3(.26,.93,.83),vec3(.015,.42,.74),smoothstep(6.,18.,d+.25*w));
   c+=.34*smoothstep(2.4,2.9,w);
   c+=.53*(1.-smoothstep(.04,.22,abs(d-6.42-.14*sin(time*2.+p.x)-.085*w)));
   c=mix(c,vec3(1.,.91,.68),smoothstep(35.,120.,d));
  }
  color=vec4(c,1.);
 }`)
 const props=createProps(gl,program,islandModels)
 const {rig,palette,mesh,instances,rows}=chimpBuffers(gl,program,redraw)
 const loc=(p,key)=>gl.getUniformLocation(p,key)
 const {sin,cos,PI}=Math
 return (game,t,hats,tags,intro,falls)=>{
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,1.6)
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  }
  gl.viewport(0,0,canvas.width,canvas.height)
  const win=!intro&&game.alive.length===1&&!falls.size
  const active=game.focus&&game.time-game.focus.time<1.65?game.focus:null
  const a=active?.id,b=active?.other
  const wide=!win
  const angle=wide?(intro?.55:.82):.23,zoom=wide?Math.max(intro?10.7:10.5,10.9*h/w):Math.max(3.8,5*h/w)
  const y=wide?.7:1,eye=[0,y+sin(angle)*zoom,cos(angle)*zoom]
  const lens=1.87
  function use(p){
   gl.useProgram(p)
   gl.uniform3fv(loc(p,'eye'),eye)
   gl.uniform3f(loc(p,'rightDir'),1,0,0)
   gl.uniform3f(loc(p,'upDir'),0,cos(angle),-sin(angle))
   gl.uniform3f(loc(p,'forward'),0,-sin(angle),-cos(angle))
   gl.uniform2f(loc(p,'lens'),lens*h/w,lens)
  }
  gl.clear(gl.DEPTH_BUFFER_BIT)
  gl.disable(gl.DEPTH_TEST)
  use(sea)
  gl.uniform1f(loc(sea,'time'),t)
  gl.drawArrays(gl.TRIANGLES,0,3)
  gl.enable(gl.DEPTH_TEST)
  use(props.shader)
  gl.bindVertexArray(props.vao)
  const draw=props.draw
  draw('island',[0,0,0],0,1,0)
  draw('fire',[0,.24,-1.9],0,1+.12*sin(9*t),t)
  const visible=[...game.alive.map(p=>p.id),...falls.keys()]
  const anchors=new Map(),labels=[]
  if(!win)for(const f of game.ground){
   draw('shadow',[f.x,.018,f.z],0,.7,0)
   draw(f.kind,[f.x,f.kind==='fruit'?.16:.28,f.z],0,1.06,0)
  }
  for(const tag of tags)tag.hidden=true
  visible.forEach((id,k)=>{
   const p=game.players[id],fallen=falls.has(id),focus=fallen||id===a||id===b||!!p.held
   const elapsed=falls.get(id)
   const fall=fallen?islandCollapse(elapsed):null
   let {x,z,distance,drive,yaw}=win?{x:0,z:0,distance:0,drive:0,yaw:PI/2}:p
   const action=win?'victory':p.held?'phone':''
   const age=win?(t-game.time)%5.4:p.held?Math.min(1.28,t-p.grabbed):0
   if(fall){
    x+=fall.slide*cos(yaw)
    z+=fall.slide*sin(yaw)
    distance+=fall.slide
    drive*=1-fall.down
    yaw+=fall.sway
    const dust=elapsed-.86
    if(dust>0&&dust<.58)for(let j=0;j<9;j++){
     const u=dust/.58,r=.34+.92*u,theta=j*2.4
     draw('sandPuff',[x+r*cos(theta),.08+.36*4*u*(1-u),z+r*sin(theta)],0,(1-u)*(.66+j%3*.17),0)
    }
   }
   chimpGait(palette,k,distance,id,drive,fall?fall.stand:win?1:p.held?.75:.15,action,age,fall)
   const base=k*jointCount*12
   faceRunner(palette,base,yaw)
   if(fall?.fade)for(let i=base+7;i<base+jointCount*12;i+=12)palette[i]-=fall.fade*1.05
   rows.set([x,z,0,0],4*k)
   draw('shadow',[x,.012,z],0,fall?1-fall.fade:1,0)
   if(!intro&&!win){
    if(!fallen)draw('ring'+id%islandColors.length,[x,.033,z],0,focus?1.12:.82,0)
    if(focus&&!fallen)draw('highlight',[x,.034,z],0,1.12,0)
    const dy=(fall?2.15+.35*fall.down:focus?2.03:1.38)-y,depth=zoom-dy*sin(angle)-z*cos(angle)
    labels.push({id,focus,px:w/2+x*h*lens/(2*depth),py:h/2-(dy*cos(angle)-z*sin(angle))*h*lens/(2*depth)})
   }
   if(!win&&!intro){
    const joint=fallen?'head':'R_wrist'
    const offset=base+boneIndex.get(joint)*12
    const point=[...bind[joint],1]
    const [dx,dy,dz]=[0,4,8].map(j=>point.reduce((sum,v,i)=>sum+v*palette[offset+j+i],0))
    if(!fallen)anchors.set(id,[x+dz,dy+.08,z-dx])
    else if(elapsed>.91)for(let j=0;j<3;j++){
     const theta=elapsed*5+j*2*PI/3
     const star=[x+dz+.48*cos(theta),dy+.51+.08*sin(2*theta),z-dx+.4*sin(theta)]
     draw('dizzyStar',star,0,1.15*(1-fall.fade),0)
    }
   }
  })
  if(!intro&&!win)for(const p of game.alive){
   if(!p.held)continue
   const start=anchors.get(p.from)||[p.held.x,.2,p.held.z]
   const end=anchors.get(p.id),u=Math.min(1,(t-p.grabbed)/.3)
   const point=start.map((v,i)=>v+(end[i]-v)*u)
   point[1]+=.32*sin(PI*u)
   draw(p.held.kind,point,0,Math.min(1.04,(p.eatAt-t)*5),0)
  }
  // Prioritize carriers and the most recent encounter.
  const placed=[]
  for(const {id,focus,px,py} of labels.sort((l,r)=>Number(r.focus)-Number(l.focus))){
   const tag=tags[id]
   if(px<0||px>w||py>h)continue
   const full=focus||visible.length<=6&&w>540
   const width=full?Math.min(114,w*.31,(focus?52:34)+tag.dataset.name.length*13):24
   const shift=focus&&b!=null&&w<540?(id===a?-12:12):0
   const left=Math.min(w-width/2-2,Math.max(width/2+2,px+shift))
   let top=Math.max(65,py)
   const overlaps=()=>placed.some(p=>Math.abs(left-p.left)<(width+p.width)/2+3&&Math.abs(top-p.top)<25)
   if(overlaps())top-=26
   if(top<58||overlaps())top+=52
   if(overlaps()&&!focus)continue
   placed.push({left,top,width})
   const p=game.players[id]
   const effect=falls.has(id)?' 탈락':t-p.ate<1?' +'+p.gain:''
   const label=full?(id+1)+' '+tag.dataset.name+effect:String(id+1)
   if(tag.textContent!==label)tag.textContent=label
   tag.hidden=false
   tag.className=falls.has(id)?'isDown':focus?'isFocus':''
   tag.style.left=left+'px'
   tag.style.top=top+'px'
  }
  gl.bindVertexArray(mesh)
  gl.bindBuffer(gl.ARRAY_BUFFER,instances)
  gl.bufferSubData(gl.ARRAY_BUFFER,0,rows)
  gl.activeTexture(gl.TEXTURE1)
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,jointCount*3,visible.length,gl.RGBA,gl.FLOAT,palette)
  gl.activeTexture(gl.TEXTURE0)
  use(rig)
  const offset=loc(rig,'rowOffset'),ranges=chimpModel.ranges
  gl.uniform1i(offset,0)
  gl.enableVertexAttribArray(4)
  gl.drawElementsInstanced(gl.TRIANGLES,ranges.body[1],gl.UNSIGNED_SHORT,0,visible.length)
  gl.disableVertexAttribArray(4)
  visible.forEach((id,k)=>{
   gl.uniform1i(offset,k)
   gl.vertexAttrib4f(4,rows[4*k],rows[4*k+1],0,0)
   const [start,count]=ranges[hats[id].id]
   gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,start)
  })
 }
}
