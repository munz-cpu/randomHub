// FBX bind coordinates: +Y up, +Z forward. Each joint occupies three RGBA texels.
const bind=chimpModel.bones
const boneIndex=new Map(Object.keys(bind).map((name,i)=>[name,i]))
const jointCount=boneIndex.size
// Air time, peak height and signed turns for each victory leap.
const victoryLeaps=[[1.55,.66,.56,0],[2.48,.74,.71,1],[3.52,.58,.45,0],[4.38,.82,.86,-1]]
function victoryPose(age){
 let jump=0,spin=0,crouch=0
 if(!reducedMotion.matches)for(const [start,duration,height,turns] of victoryLeaps){
  const u=(age-start)/duration
  if(u>=0&&u<=1){
   jump=4*height*u*(1-u)
   spin=turns*Math.PI*2*u
  }
  const step=age<start?start-age:age-start-duration
  if(step>0&&step<.24)crouch=Math.max(crouch,Math.sin(Math.PI*step/.24)*.14)
 }
 return {jump,spin,crouch}
}
// Rotate all skinned joints (including the hat) toward a world-space target.
function faceRunner(buffer,base,yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw)
 for(let i=base;i<base+jointCount*12;i+=12){
  for(let j=i;j<i+4;j++){
   const x=buffer[j],z=buffer[j+8]
   buffer[j]=c*x-s*z
   buffer[j+8]=s*x+c*z
  }
 }
}
function chimpGait(buffer,row,distance,seed,drive,upright=0,action='',age=0,fall=null,sprint=false,glance=0){
 const down=fall?.down??0
 drive*=1-down
 upright*=1-down
 const ramp=(from,to)=>Math.min(1,Math.max(0,(age-from)/(to-from)))
 const receiving=action.startsWith('react:')
 const gesture=receiving?ramp(0,.16)*(1-ramp(1.04,1.35)):ramp(.06,.46)*(1-ramp(1.55,1.96))
 const gag=action==='gas'?ramp(.08,.65)*(1-ramp(.92,1.34)):0
 const cheer=action==='evo'?ramp(.67,1.29)*(1-ramp(1.62,2.16)):0
 const lag=(action==='wifi'&&age<1.08)||action==='react:wifi'
 if(lag&&age%.48<.27)drive=0
 const win=action==='victory'
 const hail=action==='bus'?ramp(1.36,1.78)*(1-ramp(2.76,3.12)):0
 const kick=action==='busKick'?ramp(2.92,3.16)*(1-ramp(3.52,3.79)):0
 const pose=win?victoryPose(age):null
 const stand=win?ramp(0,.46):0
 const salute=win?ramp(1.31,1.68):0
 const pump=salute*(1-ramp(5.12,5.55))*Math.sin((age-1.5)*13)
 const cast=action==='timeStop'?ramp(0,.44)*(1-ramp(1,1.37)):0
 upright=Math.max(upright,stand,hail,kick,cheer,cast)
 if(receiving||['sale','office','skip','peel','wifi'].includes(action))upright=Math.max(upright,.84*gesture)
 const liftArm=ramp(.12,.72)*(1-ramp(1.6,2.05))
 const grab=action==='brain'||action==='phone'
 const toss=['panic','heart','parcel','sale'].includes(action)
 if(grab||toss)upright=Math.max(upright,liftArm*(grab?.7:.48))
 const base=row*jointCount*12
 const stride=3.55,cycle=distance/stride+seed*.317
 const beat=cycle*Math.PI*2
 const hipY=.421+.033*drive*Math.sin(beat+1.1)*(1-upright)+upright*(.154+.054*drive*Math.sin(beat)**2)-(pose?.crouch??0)
 const tilt=(sprint?.095*drive:0)+1.225+.065*drive*Math.sin(beat-.6)-upright*(1.1-.19*drive)+gag*.32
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
 const neck=torso(bind.neck),nod=.19+.06*drive*Math.sin(beat)-stand*.26+
  (action==='phone'?.24*Math.sin(age*18)*gesture:action==='react:gas'?.28*Math.sin(age*22)*gesture:0)
 for(const key of ['neck','head','nose','headtop']){
  const [x,y,z]=bind[key],dy=y-bind.neck[1],dz=z-bind.neck[2]
  set(key,[x-.095*glance,neck[1]+dy*Math.cos(nod)-dz*Math.sin(nod),neck[2]+dy*Math.sin(nod)+dz*Math.cos(nod)],nod,glance*.45)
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
  if(!front&&pose?.jump){
   endY+=.28*pose.jump
   endZ+=(side==='L_'?.32:-.32)*pose.jump
  }
  if(fall){
   endY+=((fall.roll?.32:front?start[1]+.24:.27)-endY)*fall.down
   endZ+=((fall.roll?0:front?start[2]+.77:-.85)-endZ)*fall.down
  }
  if(front&&upright){
   const swingArm=Math.cos(beat-.42)*(side==='L_'?-1:1)*drive
   endY+=(start[1]-.62+drive*.18+.17*swingArm-endY)*upright
   endZ+=(start[2]+drive*.13+.41*swingArm-endZ)*upright
  }
  if(front&&hail){
   const wave=side==='R_'?Math.sin(age*24):0
   endY+=(start[1]+(side==='R_'?.52+.09*wave:.09)-endY)*hail
   endZ+=(start[2]+.32+.14*wave-endZ)*hail
  }
  if(kick){
   const extend=ramp(3.32,3.5)*(1-ramp(3.5,3.68))
   if(!front&&side==='R_'){
    endY+=(.31+.28*extend-endY)*kick
    endZ+=(hipZ+.14+.49*extend-endZ)*kick
   }else if(front){
    endY+=(start[1]-.16-endY)*kick
    endZ+=(start[2]+(side==='R_'?-.44:.44)-endZ)*kick
   }
  }
  if(front&&side==='R_'&&(grab||toss)){
   const pull=action==='brain'?ramp(.8,1.28):0
   const release=ramp(1,1.36)
   const y=grab?neck[1]+(action==='phone'?.09:.23)+pull*.19:start[1]+.24-.1*release
   const z=grab?neck[2]+.09-.25*pull:start[2]-.39+.9*release
   endY+=(y-endY)*liftArm
   endZ+=(z-endZ)*liftArm
  }
  if(front&&action){
   const right=side==='R_'
   function reachTo(y,z,amount=gesture){
    endY+=(y-endY)*amount
    endZ+=(z-endZ)*amount
   }
   switch(action){
    case 'timeStop':
     reachTo(start[1]+(right?.55:.03),start[2]+(right?.22:.58),cast)
     break
    case 'peel':
     if(right)reachTo(neck[1]+.03,neck[2]+.17,ramp(.05,.4)*(1-ramp(.85,1.25)))
     break
    case 'office':
     if(right)reachTo(start[1]-.32+.58*ramp(.68,1.28),start[2]+.43*Math.sin(age*4))
     else reachTo(start[1]-.07,start[2]+.36,gesture*(1-ramp(.6,.95)))
     break
    case 'skip':
     reachTo(start[1]+.06,start[2]+.23+.32*ramp(.55,.91))
     break
    case 'wifi':case 'react:wifi':
     reachTo(start[1]+(right?.24:-.14),start[2]+.38,gesture*(lag?1:0))
     break
    case 'evo':reachTo(start[1]+.62,start[2]+.12,cheer);break
    case 'heart':
     reachTo(start[1]-.08+.18*Math.sin(age*12),start[2]+.18+.38*ramp(.91,1.3),gesture*(1-ramp(1.3,1.65)))
     break
    case 'parcel':
     reachTo(start[1]-.29+.53*ramp(.58,1.05),start[2]+.32+.24*ramp(1.02,1.31),gesture*(1-ramp(1.3,1.62)))
     break
    case 'panic':
     if(!right)reachTo(hipY+.06,hipZ+.22,gesture)
     break
    case 'react:gas':case 'react:panic':case 'react:phone':case 'react:office':
     reachTo(neck[1]+.08,neck[2]+(action==='react:phone'?.01:.18))
     break
    case 'react:brain':case 'react:evo':
     reachTo(start[1]+.52,start[2]+.22);break
    case 'react:heart':reachTo(start[1],start[2]+.56);break
    case 'react:parcel':reachTo(start[1]-.25,start[2]+.36);break
    case 'react:sale':if(right)reachTo(neck[1]+.04,neck[2]+.2);break
    case 'react:skip':reachTo(start[1]-.2,start[2]-.52);break
   }
  }
  if(front&&win){
   const thump=.5+.5*Math.cos((age-.45)*Math.PI*6)*(side==='L_'?1:-1)
   const reach=ramp(.12,.44)
   const y=start[1]-.15+.22*thump
   const z=start[2]+.13+.44*thump
   const sweep=salute*Math.PI/2
   endY+=reach*(y+(.615+.04*pump+start[1]-y)*Math.sin(sweep)-endY)
   endZ+=reach*(start[2]+(z-start[2])*Math.cos(sweep)+.14*salute-endZ)
  }
  if(front&&action==='float'){
   endY=neck[1]+.25+.31*Math.sin(age*11+(side==='L_'?0:Math.PI))
   endZ=neck[2]+.2
  }
  if(front&&action==='swat'){
   const swing=age*2*Math.PI/.62+seed*.62+(side==='L_'?0:Math.PI)
   const strike=.5+.5*Math.cos(swing)
   const power=ramp(0,.24)*(1-ramp(1.62,1.98))
   endY+=(start[1]+.36-.61*strike-endY)*power
   endZ+=(start[2]+.12+.47*strike-endZ)*power
  }
  // Solve to the knuckles during the quadruped stride. Gestures and upright
  // running still target the wrist, including props attached to that joint.
  const plant=front&&!action&&!fall?1-upright:0
  const palm=.128*plant
  const down=start[1]-endY+palm,forward=endZ-start[2]+.065*plant
  const length=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])
  const l1=length(a,b),l2=length(b,c)
  const distal=l2+palm
  const reach=Math.min(l1+distal-.0001,Math.hypot(down,forward))
  const bend=Math.acos(Math.max(-1,Math.min(1,(l1*l1+reach*reach-distal*distal)/(2*l1*reach))))
  const angle=Math.atan2(forward,down)+(front?-bend:bend)
  const mid=[start[0],start[1]-l1*Math.cos(angle),start[2]+l1*Math.sin(angle)]
  function segment(key,p,q,origin,theta){
   const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2]
   set(key,origin,Math.atan2(dz,Math.hypot(dx,dy))-theta,Math.atan2(-dx,-dy))
  }
  segment(keys[0],a,b,start,angle)
  const lower=Math.atan2(start[2]+forward-mid[2],mid[1]-endY+palm)
  segment(keys[1],b,c,mid,lower)
  const tip=[start[0],mid[1]-l2*Math.cos(lower),mid[2]+l2*Math.sin(lower)]
  if(front){
   // In the FBX bind pose the fingers point slightly outward and forward.
   // Align that axis with the forearm, then curl along it rather than world Y.
   const hand=keys[2],curl=.61+.39*upright
   const outward=side==='L_'?.038:-.038
   const fingerY=.195*curl
   set(hand,tip,Math.atan2(.010,Math.hypot(outward,fingerY))-lower,Math.atan2(-outward,fingerY))
   const offset=base+12*boneIndex.get(hand)
   for(let j=offset;j<offset+12;j+=4){
    const shorten=buffer[j+1]*(1-curl)
    buffer[j+1]-=shorten
    buffer[j+3]+=shorten*c[1]
   }
   if(win){
    // Rotate the entire arm about the animated shoulder for the V pose.
    const a=((side==='L_'?-1:1)*.88+.76*pump)*salute
    const cos=Math.cos(a),sin=Math.sin(a)
    for(const key of keys){
     const index=base+12*boneIndex.get(key)
     for(let j=0;j<4;j++){
      const x=j===3?start[0]:0,y=j===3?start[1]:0
      const dx=buffer[index+j]-x,dy=buffer[index+j+4]-y
      buffer[index+j]=x+dx*cos-dy*sin
      buffer[index+j+4]=y+dx*sin+dy*cos
     }
    }
   }
  }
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
 if(pose?.jump){
  faceRunner(buffer,base,-pose.spin)
  for(let i=base;i<base+jointCount*12;i+=12)buffer[i+7]+=pose.jump
 }
 if(fall){
  // Rotate the posed skeleton together with the headwear, then ground its lowest joint.
  const c=Math.cos(fall.angle),s=Math.sin(fall.angle)
  let low=Infinity
  for(const [key,index] of boneIndex){
   const i=base+index*12
   for(let j=i+4;j<i+8;j++){
    const y=buffer[j],z=buffer[j+4]
    buffer[j]=c*y-s*z
    buffer[j+4]=s*y+c*z
   }
   buffer[i+11]-=.4*s
   const [x,y,z]=bind[key]
   const radius=key==='head'?.16:key.endsWith('wrist')?.11:key==='pelvis'?.13:.055
   low=Math.min(low,buffer[i+4]*x+buffer[i+5]*y+buffer[i+6]*z+buffer[i+7]-radius)
  }
  for(let i=base+7;i<base+jointCount*12;i+=12)buffer[i]+=fall.bounce-low*down
 }
}

