const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
const colors=['#ff98b6','#ffda62','#75e1bf','#a593ff','#ffa377','#88cafa','#f59ee5']
async function motion(el,frames,duration,easing='ease-in-out'){
 if(!reducedMotion.matches) await el.animate(frames,{duration,easing}).finished
 Object.assign(el.style,frames.at(-1))
}
function celebrate(stage){
 for(let i=0;i<22;i++){
  const piece=document.createElement('i')
  piece.className='confetti'
  piece.style.background=colors[i%colors.length]
  stage.append(piece)
  const angle=i*2.4, x=Math.sin(angle)*125,y=Math.cos(angle)*95
  piece.animate([{transform:'scale(0)'},{transform:`translate(${x}px,${y-30}px) rotate(220deg)`,offset:.55},
   {transform:`translate(${x*1.2}px,${y+32}px) rotate(430deg)`,opacity:0}],{duration:650+rand(300)}).finished.then(()=>piece.remove())
 }
}
function createEffect(game,stage){
 const mount=(markup)=>{stage.innerHTML=markup;return stage.firstElementChild}
 const settle='cubic-bezier(.12,.64,.16,1)'
 if(game.id==='wheel'){
  const disk=mount('<canvas width="720" height="720"></canvas><i class="pointer"></i>')
  const ctx=disk.getContext('2d')
  ctx.translate(360,360)
  function update(data){
   disk.style.transform='rotate(0deg)'
   ctx.clearRect(-360,-360,720,720)
   if(!data)return
   let start=0
   const count=data.entries.length
   for(const [i,item] of data.entries.entries()){
    const end=item.end/data.total*2*Math.PI
    ctx.save()
    ctx.rotate(-Math.PI/2)
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.arc(0,0,360,start,end)
    ctx.closePath()
    ctx.fillStyle=colors[i===count-1&&i%7===0?3:i%7]
    ctx.fill()
    ctx.clip()
    ctx.rotate((start+end)/2)
    ctx.fillStyle='#25233b'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    const size=Math.min(44,(end-start)*170)
    ctx.font='bold '+size+'px sans-serif'
    const chars=Array.from(item.name)
    if(size>=16)ctx.fillText(chars.length>7?chars.slice(0,6).join('')+'…':item.name,210,0,245)
    ctx.restore()
    start=end
   }
  }
  return {update,play(value,data,ticket){
   update(data)
   const angle=360*(5-(ticket+.5)/data.total)
   return motion(disk,[{transform:'rotate(0deg)'},{transform:'rotate('+angle+'deg)'}],3200,settle)
  }}
 }
 if(game.id==='dice'){
  const faces=['Y0','Y90','X90','X-90','Y-90','Y180']
  const dots=[[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]]
  const cube=mount('<div class="cube">'+faces.map((f,i)=>
   `<div style="transform:rotate${f[0]}(${f.slice(1)}deg) translateZ(55px)">${dots[i].map(n=>`<i style="grid-area:${Math.ceil(n/3)}/${(n-1)%3+1}"></i>`).join('')}</div>`).join('')+'</div>')
  const pose=(x,y,h=0,z=0)=>`translateY(${h}px) rotateZ(${z}deg) rotateX(${x}deg) rotateY(${y}deg)`
  let x=-20,y=-32
  cube.style.transform=pose(x,y)
  return {play(value){
   const face=faces[value-1],angle=-Number(face.slice(1))
   const a=face[0]==='X'?angle:0,b=face[0]==='Y'?angle:0
   const frames=[pose(x,y),pose(210,255,-43,38),pose(415,490,20,-22),pose(555,645,-14,14),pose(720+a,720+b,8,-4),pose(720+a,720+b)]
   x=a;y=b
   return motion(cube,frames.map(transform=>({transform})),1650,'cubic-bezier(.28,.42,.25,1)')
  }}
 }
 if(game.id==='coin'){
  const coin=mount('<div class="toss"><div>★</div><div>☾</div></div>')
  let angle=0
  const pose=(a,h)=>`translateY(${h}px) rotateX(${a}deg)`
  return {play(value){
   const start=angle
   angle=value==='앞면'?0:180
   return motion(coin,[{transform:pose(start,0)},{transform:pose(1100,-65),offset:.43},{transform:pose(2160+angle,24),offset:.84},{transform:pose(2160+angle,0)}],1550,'linear')
  }}
 }
 if(game.id==='cards'){
  const deck=mount('<div class="deck"><div class="reverse"></div><div class="suit"></div></div>')
  return {async play(value){
   const back='rotateY(0deg)'
   if(deck.style.transform)await motion(deck,[{transform:deck.style.transform},{transform:back}],260)
   deck.lastElementChild.textContent=value
   deck.lastElementChild.style.color='♥♦'.includes(value[0])?'#ed4260':'#25233b'
   await motion(deck,[back,'translateX(-58px) rotateZ(-18deg)','translateX(52px) rotateZ(15deg)',back,'translateY(-16px) rotateY(180deg) scale(1.1)','rotateY(180deg)'].map(transform=>({transform})),1350)
  }}
 }
 if(game.id==='ticket'){
  const box=mount('<div class="box"><div class="slip">?</div><svg viewBox="0 0 200 145" stroke="#25233b" stroke-width="3.5" stroke-linejoin="round">'+game.art.slice(game.art.indexOf('<path fill="#ff9069"'))+'</svg></div>')
  const slip=box.firstElementChild
  return {async play(value){
   slip.textContent='?'
   slip.style.transform='translateY(0)'
   await motion(box,[0,-10,9,-8,7,-5,0].map(a=>({transform:'rotate('+a+'deg)'})),760,'linear')
   slip.textContent=value
   await motion(slip,[{transform:'translateY(0)'},{transform:'translateY(-78px) rotate(-6deg)'},{transform:'translateY(-66px)'}],580)
  }}
 }
 const reel=mount('<div class="reel">?</div>')
 return {async play(value,{a,b}){
  for(let i=0;i<15&&!reducedMotion.matches;i++){
   reel.textContent=a+rand(b-a+1)
   await motion(reel,[{transform:'translateY(-15px)',opacity:.3},{transform:'translateY(0)',opacity:1}],40+i*i*.85,'linear')
  }
  reel.textContent=value
  await motion(reel,[{transform:'scale(.8)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],260)
 }}
}
