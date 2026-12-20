const $ = selector => document.querySelector(selector)
const paths = {
 star:'M12 2l3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5 1.2-7-5-5 7-1Z',
 moon:'M21 14A9.5 9.5 0 0110 3 9.5 9.5 0 1021 14Z',
 sun:'M17 12a5 5 0 11-10 0 5 5 0 0110 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
 search:'M18 10.5a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0M16 16l5 5',
 shuffle:'M3 6h3q2 0 4 3l4 6q2 3 4 3h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
 arrow:'M4 12h16m-7-7 7 7-7 7'
}
const icon = key => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[key]}"/></svg>`
const games=[
 {id:'island',name:'침팬지 무인도',desc:'무인도에서 마지막까지 살아남을 침팬지는?',bg:'linear-gradient(145deg,#a0f2de,#16aec3)',logo:'assets/images/island.svg'},
 {id:'race',name:'침팬지 대경주',desc:'결승선까지 달려서 순위를 정해보세요',bg:'linear-gradient(120deg,#fff1a1,#ffae51)',logo:'assets/images/chimp.png'},
 {id:'brawl',name:'브롤스타즈 브롤러 뽑기',desc:'역할군을 고르고 브롤러를 뽑아보세요',bg:'#ffedbc',logo:'assets/images/brawl.png'},
 {id:'lol',name:'롤 챔피언 뽑기',desc:'포지션을 고르고 챔피언을 뽑아보세요',bg:'#d9e6ff',logo:'assets/images/lol.png'},
]

const rand=n=>Math.floor(Math.random()*n)
function readSetting(key){
 try{return localStorage.getItem(key)}catch{return null}
}
function readJSON(key){
 try{return JSON.parse(readSetting(key))}catch{return null}
}
function writeSetting(key,value){
 try{localStorage.setItem(key,value);return true}catch{return false}
}
const stars=readJSON('rh-stars')
const favorites=new Set(Array.isArray(stars)?stars:[])
let onlySaved=false
function render(){
 const query=$('input').value.trim().replaceAll(' ','')
 const list=games.filter(g=>(!onlySaved||favorites.has(g.id))&&g.name.replaceAll(' ','').includes(query))
 $('#saved').setAttribute('aria-pressed',onlySaved)
 $('.bar h2').textContent=onlySaved?'즐겨찾기':'전체 뽑기'
 $('#count').textContent=list.length
 $('#grid').innerHTML=list.map(g=>`<article>
 <a class="card" href="play.html?game=${g.id}">
 <div class="art" style="background:${g.bg}">
 <img class="game-logo ${g.id}" src="${g.logo}" alt=""></div>
 <div class="info"><strong>${g.name}</strong>${icon('arrow')}<p>${g.desc}</p></div></a>
 <button class="star" data-id="${g.id}" aria-label="${g.name} 즐겨찾기" aria-pressed="${favorites.has(g.id)}">${icon('star')}</button></article>`).join('')||`<p>${query?'검색 결과가 없어요.':'카드의 별을 눌러 즐겨찾기에 추가해 보세요.'}</p>`
}
function start(game){
 if(game.id==='island')return startIsland()
 if(game.id==='race')return startRace()
 const fields=$('#fields'), result=$('output')
 $('.game h1').textContent=game.name
 $('.controls p').textContent=game.desc
 const picker={lol:championPicker,brawl:brawlPicker}[game.id]
 const effect=picker(fields,$('#stage'))
 result.textContent='?'
 $('#draw').textContent='뽑기'
 const button=$('#draw'), label=button.textContent
 button.onclick=async()=>{
  if(button.disabled)return
  const data=effect.pick(), value=data.name
  fields.inert=button.disabled=true
  button.textContent='뽑는 중…'
  result.textContent='···'
  try{
   await effect.play(value,data)
  }finally{
   fields.inert=button.disabled=false
   button.textContent=label
   result.textContent=value
   if(!reducedMotion.matches){
    result.animate([{transform:'scale(.8)',opacity:.2},{transform:'scale(1.08)',offset:.65},{transform:'scale(1)',opacity:1}],{duration:350})
    celebrate($('#stage'))
   }
  }
 }
 document.title=game.name+' | RandomHub'
 $('.preview').style.background=game.bg
}
function setupHome(){
$('#grid').onclick=e=>{
 const button=e.target.closest('button')
 if(!button)return
 const id=button.dataset.id
 if(button.classList.contains('star')){
  if(favorites.has(id))favorites.delete(id)
  else favorites.add(id)
  writeSetting('rh-stars',JSON.stringify([...favorites]))
  render()
  $(`.star[data-id="${id}"]`)?.focus({preventScroll:true})
 }
}
$('#saved').onclick=()=>{onlySaved=!onlySaved;$('input').value='';render()}
$('#surprise').onclick=()=>location.assign('play.html?game='+games[rand(games.length)].id)
$('input').oninput=render
for(const [selector,key] of [['label','search'],['#saved','star'],['#surprise','shuffle']]) $(selector).insertAdjacentHTML('afterbegin',icon(key))
 render()
}
function theme(dark){
 document.body.classList.toggle('dark',dark)
 $('#theme').innerHTML=icon(dark?'sun':'moon')
}
$('#theme').onclick=()=>{
 const dark=!document.body.classList.contains('dark')
 writeSetting('rh-theme',String(dark))
 theme(dark)
}
theme(readSetting('rh-theme')==='true')
if($('#grid')) setupHome()
else {
 const id=new URLSearchParams(location.search).get('game')
 const game=games.find(item=>item.id===id)
 if(game) start(game)
 else location.replace('index.html')
}
