// Embed the short MP3 files so Web Audio can decode them even under file://.
const fs=require('fs'),path=require('path')
const root=path.resolve(__dirname,'..')
const clips=Array.from({length:10},(_,i)=>fs.readFileSync(path.join(root,'source/audio','침팬지'+(i+1)+'.mp3')).toString('base64'))
clips.push(fs.readFileSync(path.join(root,'source/audio/time stop.mp3')).toString('base64'))
clips.push(fs.readFileSync(path.join(root,'source/audio/countdown.mp3')).toString('base64'))
fs.writeFileSync(path.join(root,'js/race-clips.js'),'const raceClips='+JSON.stringify(clips)+';\n')
