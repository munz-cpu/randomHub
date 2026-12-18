// 포지션 기호는 탑 T, 정글 J, 미드 M, 원딜 A, 서폿 S. 소문자는 똥픽 포함 시 추가.
const championPool=`
Aatrox T 아트록스
Ahri M 아리
Akali TM 아칼리
Akshan MT 아크샨
Alistar St 알리스타
Ambessa Tj 암베사
Amumu JS 아무무
Anivia Ms 애니비아
Annie Ms 애니
Aphelios A 아펠리오스
Ashe As 애쉬
AurelionSol M 아우렐리온 솔
Aurora MT 오로라
Azir Mt 아지르
Bard St 바드
Belveth J 벨베스
Blitzcrank Sjt 블리츠크랭크
Brand SMJa 브랜드
Braum St 브라움
Briar Jt 브라이어
Caitlyn Am 케이틀린
Camille Ts 카밀
Cassiopeia MTa 카시오페아
Chogath Tmsa 초가스
Corki AM 코르키
Darius Tj 다리우스
Diana JM 다이애나
Draven At 드레이븐
DrMundo Tj 문도 박사
Ekko JM 에코
Elise Js 엘리스
Evelynn J 이블린
Ezreal Amj 이즈리얼
Fiddlesticks Jmst 피들스틱
Fiora T 피오라
Fizz Mt 피즈
Galio Mst 갈리오
Gangplank Tm 갱플랭크
Garen Tm 가렌
Gnar T 나르
Gragas TJMs 그라가스
Graves Jtm 그레이브즈
Gwen TJ 그웬
Hecarim J 헤카림
Heimerdinger TMas 하이머딩거
Hwei Mas 흐웨이
Illaoi T 일라오이
Irelia TM 이렐리아
Ivern Js 아이번
Janna St 잔나
JarvanIV Jts 자르반 4세
Jax Tj 잭스
Jayce TM 제이스
Jhin As 진
Jinx A 징크스
KSante T 크산테
Kaisa Am 카이사
Kalista At 칼리스타
Karma Stm 카르마
Karthus Jam 카서스
Kassadin M 카사딘
Katarina M 카타리나
Kayle Tm 케일
Kayn Jt 케인
Kennen Tm 케넨
Khazix J 카직스
Kindred Jam 킨드레드
Kled Tm 클레드
KogMaw Am 코그모
Leblanc Ms 르블랑
LeeSin Jtm 리 신
Leona St 레오나
Lillia Jt 릴리아
Lissandra Ms 리산드라
Lucian Amt 루시안
Lulu St 룰루
Lux MSa 럭스
Malphite Tms 말파이트
Malzahar M 말자하
Maokai SJt 마오카이
MasterYi Jtm 마스터 이
Mel Mas 멜
Milio S 밀리오
MissFortune As 미스 포츈
MonkeyKing JT 오공
Mordekaiser Tj 모데카이저
Morgana Sjm 모르가나
Naafiri MJ 나피리
Nami S 나미
Nasus Tjs 나서스
Nautilus Sjt 노틸러스
Neeko MSa 니코
Nidalee Jts 니달리
Nilah A 닐라
Nocturne Jm 녹턴
Nunu Jm 누누와 윌럼프
Olaf Tj 올라프
Orianna Ms 오리아나
Ornn T 오른
Pantheon TSMj 판테온
Poppy TJS 뽀삐
Pyke Sm 파이크
Qiyana Mj 키아나
Quinn Tm 퀸
Rakan S 라칸
Rammus Jt 람머스
RekSai Jt 렉사이
Rell Sj 렐
Renata S 레나타 글라스크
Renekton Tm 레넥톤
Rengar Jt 렝가
Riven T 리븐
Rumble Tmj 럼블
Ryze MT 라이즈
Samira A 사미라
Sejuani Jt 세주아니
Senna Sa 세나
Seraphine SAm 세라핀
Sett Ts 세트
Shaco Jst 샤코
Shen Tsj 쉔
Shyvana Jt 쉬바나
Singed Tm 신지드
Sion Tj 사이온
Sivir A 시비르
Skarner Jt 스카너
Smolder Amt 스몰더
Sona Sa 소나
Soraka St 소라카
Swain SMAt 스웨인
Sylas Mjs 사일러스
Syndra Ma 신드라
TahmKench TS 탐 켄치
Taliyah MJ 탈리야
Talon MJ 탈론
Taric Sj 타릭
Teemo Tjs 티모
Thresh Sta 쓰레쉬
Tristana AM 트리스타나
Trundle TJ 트런들
Tryndamere Tm 트린다미어
TwistedFate Mta 트위스티드 페이트
Twitch Ajs 트위치
Udyr JT 우디르
Urgot T 우르곳
Varus Amt 바루스
Vayne AT 베인
Veigar Mas 베이가
Velkoz MS 벨코즈
Vex M 벡스
Vi Jm 바이
Viego Jm 비에고
Viktor Mt 빅토르
Vladimir MT 블라디미르
Volibear TJ 볼리베어
Warwick JT 워윅
Xayah A 자야
Xerath MS 제라스
XinZhao Jt 신 짜오
Yasuo MTa 야스오
Yone MT 요네
Yorick Tj 요릭
Yunara A 유나라
Yuumi S 유미
Zac Jts 자크
Zed Mj 제드
Zeri Am 제리
Ziggs AM 직스
Zilean Sm 질리언
Zoe Ms 조이
Zyra SJ 자이라
Zaahen Tj 자헨
`.trim().split('\n').map(line=>{
 const [id,roles,...words]=line.trim().split(' ')
 return {id,roles,name:words.join(' ')}
})

function championPicker(fields,stage){
 const lanes={T:'탑',J:'정글',M:'미드',A:'원딜',S:'서폿'}
 fields.innerHTML='<div class="league"><div class="lanes" role="group" aria-label="포지션">'+
  Object.entries(lanes).map(([code,name])=>`<button data-lane="${code}">${name}</button>`).join('')+
  '</div><label><input type="checkbox">똥픽 포함<small></small></label><div class="pool"></div></div>'
 const toggle=fields.querySelector('input')
 const buttons=fields.querySelectorAll('button')
 let lane='T',pool
 const reel=characterReel(stage,
  winner=>'https://ddragon.leagueoflegends.com/cdn/img/champion/loading/'+winner.id+'_0.jpg',
  winner=>lanes[lane]+(winner.roles.includes(lane)?'':' · 똥픽'))
 function update(){
  buttons.forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.lane===lane))
  const normal=championPool.filter(c=>c.roles.includes(lane))
  const extra=championPool.filter(c=>c.roles.includes(lane.toLowerCase()))
  pool=toggle.checked?normal.concat(extra):normal
  fields.querySelector('small').textContent='후보 '+pool.length+'명'
  fields.querySelector('.pool').textContent='비주류 픽 '+extra.length+'명 · '+extra.map(c=>c.name).join(', ')
  $('output').textContent='?'
  reel.show(pool)
 }
 buttons.forEach(btn=>btn.onclick=()=>{lane=btn.dataset.lane;update()})
 toggle.onchange=update
 update()
 return reel
}

function characterReel(stage,imageUrl,describe){
 let pool
 function showWheel(){
  stage.innerHTML='<div class="roulette"></div>'
  const strip=stage.firstElementChild
  const rows=Array.from({length:5},(_,i)=>pool[i%pool.length])
  fill(strip,rows)
 }
 function fill(strip,rows){
  strip.replaceChildren(...rows.map(champ=>{
   const row=document.createElement('div')
   row.textContent=champ.name
   return row
  }))
 }
 return {
  show(list){pool=list;showWheel()},
  pick(){return pool[rand(pool.length)]},
  async play(name,winner){
   const img=new Image()
   img.alt=''
   img.onerror=()=>{img.hidden=true}
   img.src=imageUrl(winner)
   showWheel()
   const strip=stage.firstElementChild
   const rows=pool.slice()
   for(let i=rows.length-1;i>0;i--){
    const j=rand(i+1)
    ;[rows[i],rows[j]]=[rows[j],rows[i]]
   }
   const index=rows.indexOf(winner)
   const steps=32
   const start=(index-(steps+2)%rows.length+rows.length)%rows.length
   fill(strip,Array.from({length:steps+5},(_,i)=>rows[(start+i)%rows.length]))
   await motion(strip,[{transform:'translateY(0)'},{transform:'translateY(-'+steps*52+'px)'}],3050,'cubic-bezier(.13,.58,.16,1)')
   if(!reducedMotion.matches)await new Promise(resolve=>setTimeout(resolve,380))
   const card=document.createElement('div')
   card.className='champion'
   const caption=document.createElement('div')
   caption.textContent=describe(winner)
   const title=document.createElement('strong')
   title.textContent=name
   caption.append(title)
   card.append(img,caption)
   stage.replaceChildren(card)
   await motion(card,[{transform:'rotateY(90deg) scale(.8)'},{transform:'rotateY(0deg) scale(1)'}],400)
  }
 }
}

