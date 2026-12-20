const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {runInNewContext}=require('node:vm')

const rig={reducedMotion:{matches:false}}
for(const file of ['chimp-model','gait']){
 runInNewContext(readFileSync(__dirname+'/../js/'+file+'.js','utf8'),rig,{filename:file+'.js'})
}
const bones=runInNewContext('bind',rig)
const keys=Object.keys(bones)
const buffer=new Float32Array(keys.length*12)
function joint(key,point=bones[key]){
 const base=keys.indexOf(key)*12
 return [base,base+4,base+8].map(i=>
  buffer[i]*point[0]+buffer[i+1]*point[1]+buffer[i+2]*point[2]+buffer[i+3])
}
function minus(a,b){return a.map((v,i)=>v-b[i])}
function unit(v){return v.map(x=>x/Math.hypot(...v))}

test('both hands follow the forearms across a full stride and gestures',()=>{
 for(const [up,action] of [[0,''],[.5,''],[1,''],[0,'brain'],[0,'timeStop'],[1,'victory']]){
  for(let i=0;i<100;i++){
   rig.chimpGait(buffer,0,i*3.55/100,0,1,up,action,i*.04)
   for(const side of ['L_','R_']){
    const key=side+'wrist',wrist=joint(key)
    const [x,y,z]=bones[key]
    // Approximate the center of the distal finger vertices in the original mesh.
    const fingers=joint(key,[x+Math.sign(x)*.038,y-.194,z+.011])
    const arm=unit(minus(wrist,joint(side+'elbow')))
    const hand=unit(minus(fingers,wrist))
    assert.ok(Math.hypot(...minus(arm,hand))<.1,side+action+' frame '+i)
    assert.ok(Math.hypot(...minus(wrist,joint(side+'elbow',bones[key])))<.0001)
   }
  }
 }
})

test('knuckles stay planted during ground contact on each side',()=>{
 for(const [side,delay] of [['L_',.55],['R_',.42]]){
  let contact
  for(let i=0;i<=15;i++){
   const distance=(1-delay+i/100)*3.55
   rig.chimpGait(buffer,0,distance,0,1)
   const key=side+'wrist',[x,y,z]=bones[key]
   const [,height,forward]=joint(key,[x+Math.sign(x)*.038,y-.2,z+.01])
   contact??=distance+forward
   assert.ok(Math.abs(height)<.015)
   assert.ok(Math.abs(distance+forward-contact)<.015)
  }
 }
})
