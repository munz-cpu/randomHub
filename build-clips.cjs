// Embed the short MP3 files so Web Audio can decode them even under file://.
const fs=require('fs')
const clips=Array.from({length:10},(_,i)=>fs.readFileSync('침팬지'+(i+1)+'.mp3').toString('base64'))
fs.writeFileSync('race-clips.js','const raceClips='+JSON.stringify(clips)+';\n')
