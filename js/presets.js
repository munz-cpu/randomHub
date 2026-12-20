// Both games edit the original [title, roster] entries in insertion order.
function bindRosterPresets({input,hint,validate,load,options={},remember=()=>{}}){
 const key='rh-presets-v1'
 const controls=document.querySelector('.saves')
 controls.replaceChildren(document.querySelector('#presetUI').content.cloneNode(true))
 const select=controls.querySelector('select'),title=controls.querySelector('input')
 const remove=controls.querySelector('#remove')
 function read(){
  const entries=readJSON(key)
  return new Map(Array.isArray(entries)?entries.filter(pair=>
   Array.isArray(pair)&&typeof pair[0]==='string'&&typeof pair[1]==='string'):[])
 }
 function refresh(name,draft){
  const saved=read()
  select.replaceChildren(new Option('프리셋',''))
  for(const n of saved.keys())select.add(new Option(n,n))
  select.value=saved.has(name)?name:''
  title.value=typeof draft==='string'?draft:select.value
  remove.disabled=!select.value
 }
 function selection(){
  return {preset:select.value,title:title.value}
 }
 function store(deleting){
  const name=deleting?select.value:title.value.trim()
  if(!name){title.focus();hint.textContent='프리셋 이름을 입력하세요.';return}
  if(!deleting){
   try{
    if(!validate(input.value).length)throw Error('참가 명단을 입력하세요.')
   }catch(e){hint.textContent=e.message;return}
  }
  const saved=read()
  if(saved.has(name)&&!confirm(name+' 프리셋을 '+(deleting?'삭제':'덮어쓰기')+'할까요? 두 게임에 모두 적용됩니다.'))return
  if(deleting)saved.delete(name)
  else saved.set(name,input.value)
  if(!writeSetting(key,JSON.stringify([...saved]))){
   hint.textContent='프리셋 변경을 저장할 수 없어요. 브라우저 저장 공간을 확인하세요.'
   return
  }
  refresh(deleting?'':name)
  remember(selection())
  hint.textContent=deleting?'프리셋을 삭제했습니다.':'프리셋을 저장했습니다.'
 }
 select.onchange=()=>{
  const name=select.value,saved=read()
  refresh(name)
  if(saved.has(name))input.value=saved.get(name)
  load(selection())
 }
 controls.querySelector('#save').onclick=()=>store(false)
 remove.onclick=()=>store(true)
 title.oninput=()=>remember({title:title.value})
 refresh(options.preset,options.title)
 window.addEventListener('storage',event=>{
  if(event.key===key||event.key===null)refresh(select.value,title.value)
 })
 window.addEventListener('pageshow',event=>{
  if(event.persisted)refresh(select.value,title.value)
 })
 return selection
}
