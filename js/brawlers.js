// Brawlify IDs and Korean names, BrawlHub role and tier snapshot.
const brawlers=`
16000000|쉘리|대미지 딜러|B
16000001|콜트|대미지 딜러|A
16000002|불|탱커|B
16000003|브록|저격수|A
16000006|발리|투척수|B
16000008|니타|대미지 딜러|A
16000010|엘 프리모|탱커|A
16000013|포코|서포터|C
16000024|로사|탱커|A
16000004|리코|대미지 딜러|A
16000007|제시|컨트롤러|A
16000009|다이너마이크|투척수|D
16000018|대릴|탱커|B
16000019|페니|투척수|B
16000022|틱|투척수|B
16000025|칼|대미지 딜러|A
16000027|8비트|대미지 딜러|A
16000034|재키|탱커|B
16000061|거스|서포터|B
16000014|보|컨트롤러|S
16000015|파이퍼|저격수|A
16000016|팸|서포터|C
16000020|프랭크|탱커|B
16000026|비비|탱커|S
16000029|비|저격수|C
16000030|엠즈|컨트롤러|S
16000035|게일|컨트롤러|B
16000036|나니|저격수|B
16000039|콜레트|대미지 딜러|A
16000043|에드거|어쌔신|S
16000045|스튜|어쌔신|B
16000046|벨|저격수|B
16000048|그롬|투척수|B
16000050|그리프|컨트롤러|B
16000051|애쉬|탱커|A
16000053|롤라|대미지 딜러|C
16000058|보니|저격수|C
16000060|샘|어쌔신|C
16000065|맨디|저격수|A
16000068|메이지|저격수|C
16000069|행크|탱커|S
16000072|펄|대미지 딜러|A
16000077|래리 & 로리|투척수|B
16000079|안젤로|저격수|A
16000082|베리|서포터|D
16000086|셰이드|어쌔신|D
16000089|미플|컨트롤러|C
16000096|트렁크|탱커|A
16000106|볼트|탱커|A
16000011|모티스|어쌔신|A
16000017|타라|대미지 딜러|A
16000021|진|컨트롤러|C
16000031|미스터 P|컨트롤러|S
16000032|맥스|서포터|B
16000037|스프라우트|투척수|A
16000041|루|컨트롤러|A
16000042|바이런|서포터|C
16000044|러프스|서포터|D
16000047|스퀴크|컨트롤러|B
16000049|버즈|어쌔신|C
16000054|팽|어쌔신|C
16000056|이브|대미지 딜러|B
16000057|자넷|저격수|A
16000059|오티스|컨트롤러|B
16000062|버스터|탱커|B
16000064|그레이|서포터|A
16000066|R-T|대미지 딜러|B
16000067|윌로우|컨트롤러|B
16000071|더그|서포터|B
16000073|척|대미지 딜러|S
16000074|찰리|컨트롤러|C
16000075|미코|어쌔신|B
16000078|멜로디|어쌔신|S
16000081|릴리|어쌔신|C
16000083|클랜시|대미지 딜러|B
16000084|모|대미지 딜러|C
16000087|주주|투척수|A
16000090|올리|탱커|A
16000091|루미|대미지 딜러|D
16000092|핑크스|컨트롤러|C
16000093|재용|서포터|D
16000095|알리|어쌔신|B
16000097|미나|대미지 딜러|B
16000098|지기|컨트롤러|C
16000100|지지|어쌔신|C
16000101|글로이|서포터|C
16000103|나지아|대미지 딜러|B
16000104|데미안|탱커|B
16000105|스타 노바|어쌔신|B
16000108|웬디|서포터|D
16000109|코스모|컨트롤러|D
16000110|빈스|대미지 딜러|A
16000112|레이|저격수|NEW
16000113|루비|대미지 딜러|NEW
16000005|스파이크|대미지 딜러|A
16000012|크로우|어쌔신|D
16000023|레온|어쌔신|B
16000028|샌디|컨트롤러|B
16000038|서지|대미지 딜러|S
16000040|앰버|컨트롤러|A
16000052|메그|탱커|C
16000063|체스터|대미지 딜러|A
16000070|코델리우스|어쌔신|C
16000076|키트|서포터|D
16000080|드라코|탱커|B
16000085|켄지|어쌔신|B
16000099|피어스|저격수|D
16000107|노리|어쌔신|A
16000111|선더 프로그|투척수|A
16000094|카제|어쌔신|B
16000102|시리우스|컨트롤러|B
`.trim().split('\n').map(line=>{
 const [id,name,role,tier]=line.trim().split('|')
 return {id,name,role,tier,offMeta:['C','D'].includes(tier)}
})

function brawlPicker(fields,stage){
 fields.innerHTML='<div class="league"><div class="lanes brawlRoles" role="group" aria-label="역할군"></div><label><input type="checkbox">똥픽 포함<small></small></label><div class="pool"></div></div>'
 const roles=['전체',...new Set(brawlers.map(b=>b.role))]
 const group=fields.querySelector('.lanes')
 const toggle=fields.querySelector('input')
 let selected='전체',pool
 const reel=characterReel(stage,b=>'https://cdn.brawlify.com/brawlers/borderless/'+b.id+'.png',
  b=>b.role+' · '+(b.tier==='NEW'?'신규':b.tier+' 티어'))
 stage.classList.add('brawlStage')
 function update(){
  for(const button of group.children)button.setAttribute('aria-pressed',button.textContent===selected)
  const matches=brawlers.filter(b=>selected==='전체'||b.role===selected)
  pool=matches.filter(b=>toggle.checked||!b.offMeta)
  fields.querySelector('small').textContent='후보 '+pool.length+'명'
  fields.querySelector('.pool').textContent='BrawlHub 기준 C·D 티어 '+matches.filter(b=>b.offMeta).length+'명 '+(toggle.checked?'포함':'제외')+' · 실시간 순위가 아닙니다.'
  $('output').textContent='?'
  reel.show(pool)
 }
 for(const role of roles){
  const button=document.createElement('button')
  button.textContent=role
  button.onclick=()=>{selected=role;update()}
  group.append(button)
 }
 toggle.onchange=update
 update()
 return reel
}
