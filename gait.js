// FBX bind coordinates: +Y up, +Z forward. Each joint occupies three RGBA texels.
const bind=chimpModel.bones
const boneIndex=new Map(Object.keys(bind).map((name,i)=>[name,i]))
const jointCount=boneIndex.size
function chimpGait(buffer,row,distance,seed,drive,upright=0,action='',age=0){
 const ramp=(from,to)=>Math.min(1,Math.max(0,(age-from)/(to-from)))
 const liftArm=ramp(.12,.72)*(1-ramp(1.6,2.05))
 const grab=action==='brain'||action==='phone'
 const toss=['panic','heart','parcel'].includes(action)
 if(grab||toss)upright=Math.max(upright,liftArm*(grab?.7:.48))
 const base=row*jointCount*12
 const stride=3.55,cycle=distance/stride+seed*.317
 const beat=cycle*Math.PI*2
 const hipY=.421+.033*drive*Math.sin(beat+1.1)*(1-upright)+upright*(.154+.054*drive*Math.sin(beat)**2)
 const tilt=1.225+.065*drive*Math.sin(beat-.6)-upright*(1.1-.19*drive)
 const hipZ=-.25+.17*upright
 const hip=bind.L_hip
 // Map a rest joint to its animated origin, rotating first in XY, then YZ.
 function set(key,at,a=0,b=0,stretch=1){
  const start=base+12*boneIndex.get(key)
  const [x,y,z]=bind[key],c=Math.cos(a),s=Math.sin(a),u=Math.cos(b),v=Math.sin(b)
  const m=[u,-v,0,0,c*v*stretch,c*u*stretch,-s*stretch,0,s*v,s*u,c,0]
  for(let i=0;i<3;i++){
   const j=4*i
   m[j+3]=at[i]-m[j]*x-m[j+1]*y-m[j+2]*z
  }
  buffer.set(m,start)
 }
 function torso(point){
  const [x,y,z]=point,dy=y-hip[1],dz=z-hip[2]
  return [x,hipY+dy*Math.cos(tilt)-dz*Math.sin(tilt),hipZ+dy*Math.sin(tilt)+dz*Math.cos(tilt)]
 }
 for(const key of ['COG','waist','chest_lo','chest_hi','L_clavicle','R_clavicle','pelvis'])set(key,torso(bind[key]),tilt)
 const neck=torso(bind.neck),nod=.19+.06*drive*Math.sin(beat)
 for(const key of ['neck','head','nose','headtop']){
  const [x,y,z]=bind[key],dy=y-bind.neck[1],dz=z-bind.neck[2]
  set(key,[x,neck[1]+dy*Math.cos(nod)-dz*Math.sin(nod),neck[2]+dy*Math.sin(nod)+dz*Math.cos(nod)],nod)
 }
 function limb(side,front,delay){
  const keys=(front?['shoulder','elbow','wrist']:['hip','kneel','ankle']).map(k=>side+k)
  const [a,b,c]=keys.map(k=>bind[k])
  const start=front?torso(a):[a[0],hipY,hipZ]
  const phase=(cycle+delay)%1,stance=front?.156:.148-.025*upright
  const swing=Math.max(0,(phase-stance)/(1-stance))
  // During stance the local target moves exactly opposite to the runner.
  // A Hermite return arc matches ground velocity at lift-off and touchdown.
  const path=stride*(stance/2-phase+swing*swing*(3-2*swing))
  const lift=Math.sin(Math.PI*swing)**2*drive
  let endY=(front?.128:.071)+(front?.23:.177)*lift
  let endZ=(front?.205:hipZ)+path*drive
  if(front&&upright){
   const swingArm=Math.cos(beat-.42)*(side==='L_'?-1:1)*drive
   endY+=(start[1]-.62+drive*.18+.17*swingArm-endY)*upright
   endZ+=(start[2]+drive*.13+.41*swingArm-endZ)*upright
  }
  if(front&&side==='R_'&&(grab||toss)){
   const pull=action==='brain'?ramp(.8,1.28):0
   const release=ramp(1,1.36)
   const y=grab?neck[1]+(action==='phone'?.09:.23)+pull*.19:start[1]+.24-.1*release
   const z=grab?neck[2]+.09-.25*pull:start[2]-.39+.9*release
   endY+=(y-endY)*liftArm
   endZ+=(z-endZ)*liftArm
  }
  const down=start[1]-endY,forward=endZ-start[2]
  const length=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])
  const l1=length(a,b),l2=length(b,c)
  const reach=Math.min(l1+l2-.0001,Math.hypot(down,forward))
  const bend=Math.acos(Math.max(-1,Math.min(1,(l1*l1+reach*reach-l2*l2)/(2*l1*reach))))
  const angle=Math.atan2(forward,down)+(front?-bend:bend)
  const mid=[start[0],start[1]-l1*Math.cos(angle),start[2]+l1*Math.sin(angle)]
  function segment(key,p,q,origin,theta){
   const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2]
   set(key,origin,Math.atan2(dz,Math.hypot(dx,dy))-theta,Math.atan2(-dx,-dy))
  }
  segment(keys[0],a,b,start,angle)
  const lower=Math.atan2(endZ-mid[2],mid[1]-endY)
  segment(keys[1],b,c,mid,lower)
  const tip=[start[0],mid[1]-l2*Math.cos(lower),mid[2]+l2*Math.sin(lower)]
  if(front)set(keys[2],tip,.1-.38*lift-.55*upright,0,.61+.39*upright)
  else{
   const roll=.76*lift
   for(const part of ['ankle','ballfoot','feet','toe']){
    const k=side+part,[x,y,z]=bind[k],dy=y-c[1],dz=z-c[2]
    set(k,[tip[0]+x-c[0],tip[1]+dy*Math.cos(roll)-dz*Math.sin(roll),tip[2]+dy*Math.sin(roll)+dz*Math.cos(roll)],roll)
   }
  }
 }
 limb('L_',false,0);limb('R_',false,.87-.37*upright)
 limb('L_',true,.55);limb('R_',true,.42)
}

