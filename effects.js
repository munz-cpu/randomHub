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
