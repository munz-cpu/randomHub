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
const circle=(x,y,r,c='#25233b')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const wheel = '<path fill="#9371ff" d="M90 94h20l15 38H75Z"/>'+circle(100,67,54,'white')+
 ['#ffa0bf','#ffdb58','#85ebd0','#ac97ff','#ffa0bf','#ffdb58','#85ebd0','#ac97ff'].map((c,i)=>`<path transform="rotate(${45*i} 100 67)" fill="${c}" d="M100 67V21A46 46 0 01132.53 34.47Z"/>`).join('')+circle(100,67,10,'white')+'<path fill="#ff6868" d="M89 9h22l-11 25Z"/>'
const card=(angle,c,s)=>`<g transform="rotate(${angle} 100 120)"><rect x="66" y="24" width="68" height="96" rx="9" fill="${c}"/><text x="100" y="88" text-anchor="middle" font-size="46" fill="#282339" stroke="none">${s}</text></g>`
const coin=x=>circle(x,72,45,'#ffad36')+circle(x+6,69,45,'#ffdd54')+circle(x+6,69,35,'#ffc441')+`<path transform="translate(${x+6} 69)" fill="white" d="M0-23 7-8 24-6 12 6 15 23 0 15-15 23-12 6-24-6-7-8Z"/>`
const games=[
 {id:'brawl',name:'브롤스타즈 브롤러 뽑기',desc:'역할군을 고르고 브롤러를 뽑아보세요',bg:'#ffedbc',logo:'brawl.png'},
 {id:'lol',name:'롤 챔피언 뽑기',desc:'포지션을 고르고 챔피언을 뽑아보세요',bg:'#d9e6ff',logo:'lol.png'},
 {id:'wheel',name:'돌림판',desc:'돌림판을 돌려 하나를 골라보세요',bg:'#eae4ff',art:wheel,items:'치킨, 피자, 떡볶이, 초밥'},
 {id:'ticket',name:'제비뽑기',desc:'제비를 뽑아 당첨자를 정해보세요',bg:'#ffebd9',art:'<g fill="white"><path d="M68 85L45 39 74 26 97 80Z"/><path fill="#ffcc49" d="M83 80L93 12 124 17 114 80Z"/><path d="M105 80L134 29 161 45 137 88Z"/></g><path fill="#ff9069" d="M43 61H157L150 129H50Z"/><path fill="#ffda54" d="M100 72l7 14 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2Z"/>',items:'민수, 지우, 하늘, 유진'},
 {id:'dice',name:'주사위 굴리기',desc:'주사위를 굴려 운을 시험해 보세요',bg:'#d8f8ed',art:'<g transform="rotate(15 100 70)"><path fill="white" d="M47 43L104 13Q109 10 115 14L155 34V103L106 132 47 111Z"/><path fill="#68dcbc" d="M106 63L155 34V103L106 132Z"/><path fill="#b8f6e3" d="M47 43L110 12 155 34 106 63Z"/>'+circle(62,66,5)+circle(90,107,5)+circle(76,86,5)+'<ellipse cx="103" cy="37" rx="10" ry="5" fill="#25233b"/>'+circle(120,75,5)+circle(141,96,5)+'</g>',pick:()=>1+rand(6)},
 {id:'number',name:'숫자 뽑기',desc:'원하는 범위에서 숫자를 뽑아보세요',bg:'#dfeeff',art:card(-26,'#89bdff','3')+card(21,'#ffe067','5')+card(-5,'white','7'),range:true},
 {id:'coin',name:'동전 던지기',desc:'앞면과 뒷면 중 하나를 뽑아보세요',bg:'#fff3cd',art:'<g transform="rotate(-18 100 70)">'+coin(97)+'</g>',pick:()=>['앞면','뒷면'][rand(2)]},
 {id:'cards',name:'카드 뽑기',desc:'52장의 카드 중 한 장을 뽑아보세요',bg:'#ffe2ee',art:card(-27,'#ff89af','♥')+card(22,'white','♠'),pick:()=>['♥','♦','♠','♣'][rand(4)]+' '+['A',2,3,4,5,6,7,8,9,10,'J','Q','K'][rand(13)]}
]

const rand=n=>Math.floor(Math.random()*n)
const favorites=new Set(JSON.parse(localStorage.getItem('rh-stars')||'[]'))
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
 ${g.logo ? `<img class="game-logo ${g.id}" src="${g.logo}" alt="">` : `<svg viewBox="0 0 200 145" aria-hidden="true">
 <ellipse cx="100" cy="131" rx="58" ry="6" fill="#302355" opacity=".11"/>
 <g stroke="#25233b" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
 ${g.art}
 <path fill="white" stroke-width="2.5" d="M30 75q1 11 10 12-9 1-10 12-1-11-10-12 9-1 10-12M171 28q1 10 9 11-8 1-9 11-1-10-9-11 8-1 9-11"/>
 <path d="M31 30l7 8m4-16 2 8m122 77 9-6" />
 </g></svg>`}</div>
 <div class="info"><strong>${g.name}</strong>${icon('arrow')}<p>${g.desc}</p></div></a>
 <button class="star" data-id="${g.id}" aria-label="${g.name} 즐겨찾기" aria-pressed="${favorites.has(g.id)}">${icon('star')}</button></article>`).join('')||`<p>${query?'검색 결과가 없어요.':'카드의 별을 눌러 즐겨찾기에 추가해 보세요.'}</p>`
}
function parseItems(value){
 const entries=[]
 let total=0
 for(const part of value.split(/[,\n]/)){
  if(!part.trim()) continue
  const [name,amount,...extra]=part.split('*').map(s=>s.trim())
  const count=amount===undefined?1:Number(amount)
  if(!name||extra.length||(amount!==undefined&&!/^\d+$/.test(amount))||count<1)
   throw Error('이름 또는 이름*수량으로 입력해 주세요. 수량은 1 이상의 정수입니다.')
  total+=count
  if(!Number.isSafeInteger(total)) throw Error('전체 수량이 너무 큽니다.')
  entries.push({name,end:total})
 }
 if(!total) throw Error('후보를 입력해 주세요.')
 return {entries,total}
}
function setupPresets(initial){
 const key='rh-presets-v1'
 const list=$('#presets'), title=$('#presetName'), area=$('textarea'), status=$('#summary')
 const read=()=>new Map(JSON.parse(localStorage.getItem(key)||'[]'))
 function refresh(data,selected=''){
  list.replaceChildren(new Option('프리셋 불러오기',''))
  for(const name of data.keys()) list.add(new Option(name,name))
  list.value=selected
  $('#removePreset').disabled=!selected
 }
 function validate(){
  $('output').textContent='?'
  try{
   const data=parseItems(area.value)
   status.textContent='총 '+data.total.toLocaleString()+'개'
   return data
  }catch(error){status.textContent=error.message}
 }
 function changePreset(remove){
  const name=remove?list.value:title.value.trim()
  if(!name){status.textContent='프리셋 이름을 입력해 주세요.';title.focus();return}
  if(!remove&&!validate())return
  const data=read()
  if(remove){
   if(!confirm('‘'+name+'’ 프리셋을 삭제할까요?'))return
   data.delete(name)
  }else{
   if(data.has(name)&&!confirm('‘'+name+'’ 프리셋을 덮어쓸까요?'))return
   data.set(name,area.value)
  }
  try{localStorage.setItem(key,JSON.stringify([...data]))}
  catch{status.textContent='브라우저 저장 공간을 확인해 주세요.';return}
  title.value=remove?'':name
  refresh(data,title.value)
  status.textContent=remove?'삭제했습니다.':'저장했습니다.'
 }
 list.onchange=()=>{
  const data=read(), name=list.value
  refresh(data,data.has(name)?name:'')
  title.value=list.value
  area.value=data.get(name)??initial
  validate()
 }
 $('#savePreset').onclick=()=>changePreset(false)
 $('#removePreset').onclick=()=>changePreset(true)
 area.oninput=validate
 area.value=initial
 refresh(read())
 validate()
 return validate
}
function start(game){
 const fields=$('#fields'), result=$('output')
 $('.game h1').textContent=game.name
 $('.controls p').textContent=game.items?'예시  사과*3, 배, 포도*2  (수량 생략 시 1개)':game.range?'최솟값과 최댓값을 입력해 주세요.':game.desc
 fields.innerHTML=game.items?$('#presetUI').innerHTML:game.range?'<input type="number" aria-label="최솟값" value="1"> ~ <input type="number" aria-label="최댓값" value="100">':''
 const picker={lol:championPicker,brawl:brawlPicker}[game.id]
 const effect=picker?picker(fields,$('#stage')):createEffect(game,$('#stage'))
 const validate=game.items&&setupPresets(game.items)
 if(game.items){
  const refresh=()=>{
   try{ effect.update?.(parseItems($('textarea').value)) }
   catch{ effect.update?.(null) }
  }
  $('textarea').addEventListener('input',refresh)
  $('#presets').addEventListener('change',refresh)
  refresh()
 }
 result.textContent='?'
 $('#draw').textContent=game.id==='wheel'?'돌리기':game.id==='dice'?'굴리기':game.id==='coin'?'던지기':'뽑기'
 const button=$('#draw'), label=button.textContent
 button.onclick=async()=>{
  if(button.disabled)return
  let value, data, ticket
  if(game.items){
   data=validate()
   if(!data)return
   ticket=rand(data.total)
   value=data.entries.find(item=>ticket<item.end).name
  }else if(game.range){
   const [a,b]=Array.from(fields.children,i=>i.valueAsNumber)
   if(![a,b,b-a+1].every(Number.isSafeInteger)||a>b){
    result.textContent='정수 범위를 확인해 주세요.'
    return
   }
   data={a,b}
   value=a+rand(b-a+1)
  }else if(effect.pick){
   data=effect.pick()
   value=data.name
  }else value=game.pick()
  fields.inert=button.disabled=true
  button.textContent='뽑는 중…'
  result.textContent='···'
  try{
   await effect.play(value,data,ticket)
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
  localStorage.setItem('rh-stars',JSON.stringify([...favorites]))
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
 localStorage.setItem('rh-theme',String(dark))
 theme(dark)
}
theme(localStorage.getItem('rh-theme')==='true')
if($('#grid')) setupHome()
else {
 const id=new URLSearchParams(location.search).get('game')
 const game=games.find(item=>item.id===id)
 if(game) start(game)
 else location.replace('index.html')
}
