const fs=require('fs'),z=require('zlib'),path=require('path')
const root=path.resolve(__dirname,'..')
function loadFBX(path){
const b=fs.readFileSync(path)
let p=27
function read(n){p+=n;return b.subarray(p-n,p)}
const int=()=>read(4).readUInt32LE()
function prop(){
 const type=read(1).toString()
 if(type==='S'||type==='R')return read(int()).toString().split('\0')[0]
 if(type==='L')return Number(read(8).readBigInt64LE())
 if(type==='I')return int()
 if(type==='C')return read(1)[0]
 if(type==='D')return read(8).readDoubleLE()
 if(type==='F')return read(4).readFloatLE()
 const T={i:Int32Array,d:Float64Array,f:Float32Array,b:Uint8Array}[type]
 if(!T)throw Error(type+p)
 const len=int(),enc=int(),data=read(int())
 return [...new T(Uint8Array.from(enc?z.inflateSync(data):data).buffer)]
}
function parse(){
 const end=int(),n=int();int()
 const key=read(read(1)[0]).toString()
 if(!end)return
 const a=Array.from({length:n},prop),c=[]
 while(p<end){let child=parse();if(!child)break;c.push(child)}
 return {key,a,c,get:k=>c.find(t=>t.key===k)?.a[0]}
}
const root=[]
for(let t;t=parse();)root.push(t)
const obj=root.find(t=>t.key==='Objects').c,links=root.find(t=>t.key==='Connections').c.map(t=>t.a)
return {obj,links}
}
const {obj,links}=loadFBX(path.join(root,'source/chimp-rig/source/11_Bryan_Chimp.fbx'))
const geo=obj.find(t=>t.key==='Geometry'),verts=geo.get('Vertices'),idx=geo.get('PolygonVertexIndex')
const clusters=obj.filter(t=>t.a[2]==='Cluster')
const name=t=>obj.find(k=>k.a[0]===links.find(l=>l[2]===t.a[0])?.[1])?.a[1]
const uvLayer=geo.c.find(t=>t.key==='LayerElementUV'),uv=uvLayer.get('UV'),ui=uvLayer.get('UVIndex')
const bones={},points=Array.from({length:verts.length/3},(_,i)=>({v:verts.slice(i*3,i*3+3),weights:[]}))
// FBX vertices are mesh-local, while the bind joints and hats are in scene space.
const mesh=obj.find(t=>t.key==='Model'&&t.a[2]==='Mesh')
const translation=mesh.c.find(t=>t.key==='Properties70').c.find(p=>p.a[0]==='Lcl Translation').a.slice(-3)
for(const point of points)for(let i=0;i<3;i++)point.v[i]+=translation[i]
for(const t of clusters){
 const k=name(t).slice(0,-2)
 bones[k]=t.get('TransformLink').slice(12,15)
 t.get('Indexes')?.forEach((j,i)=>points[j].weights.push([k,t.get('Weights')[i]]))
}

// Split vertices at UV seams, retaining the four strongest joint influences.
const joints=Object.keys(bones),data=[],indices=[],cache=new Map()
idx.forEach((raw,i)=>{
 const j=raw<0?~raw:raw,key=j+':'+ui[i]
 if(!cache.has(key)){
  cache.set(key,cache.size)
  const {v,weights}=points[j]
  const w=weights.slice().sort((a,b)=>b[1]-a[1]).slice(0,4)
  while(w.length<4)w.push(['COG',0])
  const sum=w.reduce((n,a)=>n+a[1],0)
  data.push(...v,uv[ui[i]*2],uv[ui[i]*2+1],...w.map(a=>joints.indexOf(a[0])),...w.map(a=>a[1]/sum))
 }
 indices.push(cache.get(key))
})
// The six source meshes each have one basal ring at Z=0. Drop the entire
// stem and normalize the remaining cap around the chimp's head joint.
const pack=loadFBX(path.join(root,'source/Free Low Poly Mushroom Pack/FBX/Low Poly Mushroom Pack.fbx'))
const caps=pack.obj.filter(t=>t.key==='Geometry')
caps.forEach((cap,variant)=>{
 const v=cap.get('Vertices'),map=new Map(),rings=[]
 for(let i=0;i<v.length;i+=3)if(v[i+2]>.001)rings.push(i/3)
 const radius=Math.max(...rings.map(i=>Math.hypot(v[i*3],v[i*3+1])))
 const floor=Math.min(...rings.map(i=>v[i*3+2]))
 for(const i of rings){
  map.set(i,data.length/13)
  const scale=.19/radius
  const height=(v[i*3+2]-floor)*scale*.64
  // Negative U encodes the accessory variant, V is cap height.
  data.push(bones.head[0]+v[i*3]*scale,1.351+height,.194+v[i*3+1]*scale,
   -10-variant,height,joints.indexOf('head'),0,0,0,1,0,0,0)
 }
 let face=[]
 for(const raw of cap.get('PolygonVertexIndex')){
  face.push(map.get(raw<0?~raw:raw))
  if(raw>=0)continue
  if(!face.includes(undefined)){
   for(let j=2;j<face.length;j++)indices.push(face[0],face[j-1],face[j])
  }
  face=[]
 }
})
// Head-local geometry. Each section is a ring, with optional center and depth.
const hats=[{name:'주황버섯',icon:'🍄'}]
let fit
function hat(name,icon,scale=.8,base=1.353){
 hats.push({name,icon})
 fit={scale,origin:[bones.head[0],base,.194]}
}
function shape(color,sections,n=16,prop=false){
 const first=data.length/13
 const id=caps.length+hats.length-2
 for(const [y,r,x=0,z=0,depth=r] of sections){
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n
   const h=typeof y==='function'?y(i):y
   const origin=prop?bones.R_wrist:fit.origin,scale=prop?1:fit.scale
   data.push(origin[0]+scale*(x+r*Math.cos(a)),origin[1]+scale*h,origin[2]+scale*(z+depth*Math.sin(a)),
    prop?-90:-10-id,color,joints.indexOf(prop?'R_wrist':'head'),0,0,0,1,0,0,0)
  }
 }
 for(let row=1;row<sections.length;row++){
  for(let i=0;i<n;i++){
   const a=first+(row-1)*n+i,b=first+(row-1)*n+(i+1)%n
   indices.push(a,b,b+n,a,b+n,a+n)
  }
 }
}
function oval(color,x,y,z,w,h,d=w,prop=false){
 shape(color,Array.from({length:7},(_,i)=>{
  const a=Math.PI*(i/6-.5)
  return [y+Math.sin(a)*h,w*Math.cos(a),x,z,d*Math.cos(a)]
 }),12,prop)
}
function band(color,y,h,r){
 shape(color,[[y,0],[y,r],[y+h,r],[y+h,0]])
}
function dome(color,w,h,d=w){
 shape(color,Array.from({length:7},(_,i)=>{
  const a=i*Math.PI/12
  return [h*Math.sin(a),w*Math.cos(a),0,0,d*Math.cos(a)]
 }),24)
}
const gold=0xffc11d,white=0xfff8e5,red=0xef2344,black=0x252339
hat('황금 왕관','👑')
shape(gold,[[0,.145],[.07,.156],[i=>i%2?.095:.217,.19],[i=>i%2?.095:.217,.173],[.055,.136]],12)
band(0xffe462,.002,.028,.159)
for(let i=0;i<6;i++){
 const a=i*Math.PI/3
 oval(0xffda38,.182*Math.cos(a),.218,.182*Math.sin(a),.024,.024)
 oval(red,.154*Math.cos(a),.068,.154*Math.sin(a),.022,.03)
}
hat('마법사 모자','🧙')
band(0x6234ce,0,.023,.237)
shape(0x8544eb,[[.02,.15],[.18,.097],[.304,.05,.048],[.345,0,.132]])
band(gold,.05,.033,.145)
hat('산타 모자','🎅')
shape(red,[[0,.152],[.105,.13],[.21,.072,.055],[.229,.047,.145],[.162,0,.221]])
band(white,-.01,.061,.163)
oval(white,.217,.15,0,.057,.057)
hat('신사 모자','🎩')
band(black,0,.027,.204)
shape(black,[[.024,.128],[.247,.151],[.25,0]])
band(red,.047,.047,.139)
hat('토끼 귀','🐰',.83,1.371)
band(white,-.01,.06,.118)
for(const side of [-1,1]){
 oval(white,side*.087,.148,0,.063,.185,.043)
 oval(0xff77ad,side*.087,.153,.024,.041,.146,.024)
}
hat('새싹','🌱',.81,1.376)
band(0x269a54,0,.14,.018)
for(const s of [-1,1])shape(0x80e536,[[.104,0],[.13,.068,.083*s,0,.041],[.17,.082,.135*s,0,.055],[.233,0,.226*s]],10)
hat('안전모','👷')
band(0xffb205,-.015,.035,.194)
dome(0xffd221,.166,.152,.164)
dome(0xffad0d,.029,.166,.17)
hat('프로펠러 모자','🚁')
dome(0x079bff,.16,.12)
band(0x0876cf,-.008,.025,.162)
band(red,.084,.085,.017)
oval(0x00eaff,0,.17,0,.241,.019,.044)
oval(red,0,.175,0,.038,.033)
hat('바이킹 투구','⚔️')
dome(0x7789a3,.158,.148)
band(0xac602d,-.008,.044,.163)
for(const s of [-1,1])shape(white,[[.037,.04,s*.12],[.091,.064,s*.18],[.155,.043,s*.241],[.245,0,s*.244]],10)

// Lift the front rim away from the brow while retaining the animated head nod.
const pitch=-.135,c=Math.cos(pitch),s=Math.sin(pitch)
for(let i=0;i<data.length;i+=13){
 if(data[i+3]>-10)continue
 const y=data[i+1]-1.353,z=data[i+2]-.194
 data[i+1]=1.364+c*y-s*z
 data[i+2]=.186+s*y+c*z
}
// Cartoon brain prop, bound to the right wrist during the extraction.
for(const side of [-1,1]){
 oval(0xd94379,side*.052,.018,0,.083,.096,.145,true)
 for(let j=-1;j<=1;j++){
  oval(0xff85aa,side*.077,.043,j*.083,.077,.094,.071,true)
  oval(0xffaac7,side*.049,.105,j*.069,.047,.046,.054,true)
 }
}
const encode=arr=>Buffer.from(arr.buffer).toString('base64')
const model={bones,texture:encode(fs.readFileSync(path.join(root,'source/chimp-rig/textures/head_diff_000_a_uni.jpg'))),vertices:encode(new Float32Array(data)),indices:encode(new Uint16Array(indices))}
model.capCount=caps.length
// The base body, each hat and the brain are contiguous index ranges.
model.ranges={}
for(let i=0;i<indices.length;i+=3){
 const u=data[indices[i]*13+3]
 const key=u===-90?'brain':u<-9?-10-u:'body'
 const range=model.ranges[key]??=[i*2,0]
 if(range[0]+range[1]*2!==i*2)throw Error('Non-contiguous mesh '+key)
 range[1]+=3
}
model.hats=hats
fs.writeFileSync(path.join(root,'js/chimp-model.js'),'const chimpModel='+JSON.stringify(model)+';\n')


