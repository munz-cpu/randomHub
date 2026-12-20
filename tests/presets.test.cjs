const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const code=fs.readFileSync(require.resolve('../js/presets.js'),'utf8')

test('shared roster presets preserve legacy entries, drafts and other tabs',()=>{
 let data=[['기존','망고*25']],allow=true,writable=true
 function mount(max){
  const select={replaceChildren(option){this.label=option.text;this.items=[]},add(option){this.items.push(option.value)}}
  const nodes={select,input:{},'#save':{},'#remove':{}}
  const events={}
  const controls={replaceChildren(){},querySelector:key=>nodes[key]}
  const ctx={
   document:{querySelector:key=>key==='.saves'?controls:{content:{cloneNode(){}}}},
   window:{addEventListener:(key,fn)=>events[key]=fn},
   Option:class{constructor(text,value){this.text=text;this.value=value}},
   readJSON:key=>{assert.equal(key,'rh-presets-v1');return data},
   writeSetting(key,value){
    assert.equal(key,'rh-presets-v1')
    if(writable)data=JSON.parse(value)
    return writable
   },
   confirm:()=>allow
  }
  vm.runInNewContext(code,ctx)
  const input={},hint={}
  ctx.bindRosterPresets({input,hint,load(){},validate(text){
   if(Number(text.split('*')[1])>max)throw Error('too many')
   return [text]
  }})
  return {input,hint,select,events,remove:nodes['#remove'].onclick,
   save(name){nodes.input.value=name;nodes['#save'].onclick()},
   load(name){select.value=name;select.onchange()}}
 }
 const race=mount(200),island=mount(24)
 assert.equal(island.select.label,'프리셋')
 island.load('기존')
 assert.equal(island.input.value,'망고*25')
 island.save('초과')
 assert.equal(island.hint.textContent,'too many')
 race.input.value='밤*3'
 race.save('경주')
 island.input.value='코코*2'
 island.save('섬')
 assert.deepEqual(data,[['기존','망고*25'],['경주','밤*3'],['섬','코코*2']])
 race.events.storage({key:'rh-presets-v1'})
 assert.equal(race.input.value,'밤*3')
 assert.ok(race.select.items.includes('섬'))
 race.load('섬')
 assert.equal(race.input.value,'코코*2')
 allow=false
 race.remove()
 assert.equal(data.length,3)
 allow=true
 writable=false
 race.remove()
 assert.equal(data.length,3)
 writable=true
 race.remove()
 island.events.pageshow({persisted:true})
 assert.deepEqual(island.select.items,['기존','경주'])
 assert.equal(island.input.value,'코코*2')
})
