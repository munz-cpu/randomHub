const http=require('http'),fs=require('fs'),cp=require('child_process'),path=require('path')
const file=fs.readdirSync('.').find(f=>f.endsWith('.mp3')&&f.startsWith('Yaya'))
const hook=`<script>
window.onerror=(m,s,l)=>fetch("/log-"+encodeURIComponent(m));createBroadcast=()=>()=>{};
let decoded=0, starts=0
window.AudioContext=class {
 constructor(){this.state='running';this.reset()}
 reset(){this.ctx=new OfflineAudioContext(1,24000,16000);this.destination=this.ctx.destination}
 resume(){return Promise.resolve()}
 decodeAudioData(b){return this.ctx.decodeAudioData(b)}
 createGain(){return this.ctx.createGain()}
 createBufferSource(){
 const src=this.ctx.createBufferSource(),ctx=this.ctx
 const start=src.start.bind(src)
 src.start=async()=>{
  start()
  const pcm=(await ctx.startRendering()).getChannelData(0)
  const peak=pcm.reduce((p,n)=>Math.max(p,Math.abs(n)),0)
  document.title='clip '+(++starts)+' peak '+peak+' decoded '+decoded
  if(starts===1){
   await fetch('/samples',{method:'POST',body:Int16Array.from(pcm,x=>x*32000)})
   this.reset()
   document.querySelector('#skipIntro').click()
   nextFrame(performance.now()+50)
  }
 }
 return src
 }
}
let nextFrame
window.requestAnimationFrame=cb=>{nextFrame=cb}
</script>`
const page=fs.readFileSync('play.html','utf8').replace('<script src="app.js">',hook+'<script src="app.js">').replace('</html>',`<script>
const q=s=>document.querySelector(s)
q('#ost').muted=true
q('#go').click()

const offline=new OfflineAudioContext(1,1,44100)
raceClips.forEach(s=>offline.decodeAudioData(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer).then(()=>decoded++))
</script><img src="/wait"></html>`)
const server=http.createServer((req,res)=>{
 const route=decodeURIComponent(req.url.slice(1).split('?')[0])
 if(route==='wait')return setTimeout(()=>res.end(),3200)
 if(route==='samples'){
 const parts=[];req.on('data',d=>parts.push(d));req.on('end',()=>{
 const pcm=Buffer.concat(parts),head=Buffer.from('524946600000000057415645666d74201000000001000100803e0000007d0000020010006461746100000000','hex')
 head.writeUInt32LE(pcm.length+36,4);head.writeUInt32LE(pcm.length,40)
 fs.writeFileSync('voice-check.wav',Buffer.concat([head,pcm]));res.end()
 });return
 }
 if(route==='play.html'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(page)}
 if(route!==file&&!/^[\w-]+\.(js|css)$/.test(route)){res.writeHead(404);return res.end()}
 let data=fs.readFileSync(route)
 res.setHeader('Content-Type',route===file?'audio/mpeg':route.endsWith('css')?'text/css':'application/javascript')
 if(req.headers.range){
 const from=Number(req.headers.range.split('=')[1].split('-')[0])
 res.statusCode=206;res.setHeader('Content-Range','bytes '+from+'-'+(data.length-1)+'/'+data.length)
 data=data.subarray(from)
 }
 res.setHeader('Content-Length',data.length);res.end(data)
})
server.listen(0,'127.0.0.1',()=>{
 cp.execFile('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--no-first-run','--disable-background-networking','--disable-extensions','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--mute-audio','--user-data-dir='+fs.mkdtempSync(path.join(require('os').tmpdir(),'rh-edge-')),'--dump-dom','http://127.0.0.1:'+server.address().port+'/play.html?game=race'],{windowsHide:true,timeout:18000},(err,out)=>{console.log(err?.code,out.match(/<title>.*?<\/title>/)?.[0]);server.close()})
})


