const kinds=['video/mp4;codecs=avc1.420028,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus'].filter(x=>window.MediaRecorder?.isTypeSupported(x)&&$('preview').captureStream)
const precise='WebM · smooth 30 fps'
async function detect(){
 if(!window.VideoEncoder||!window.AudioEncoder||!window.OfflineAudioContext)return
 try{
 const [v,a]=await Promise.all([VideoEncoder.isConfigSupported(videoOptions(720)),AudioEncoder.isConfigSupported(opusOptions)])
 if(v.supported&&a.supported)kinds.unshift(precise)
 }catch{}
}
let lastURL='',lastName='',lastBlob=null
function fname(){return project.name.replace(/[^\w-]+/g,'_').slice(0,48)||'MotionForge'}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
function files(){
 modal('Projects','<p>The last edit is saved on this browser when storage is available. On shared computers use a private window, save your project file and close all private tabs when finished. It includes imported media and audio.</p>'+btn('library2','Saved videos')+btn('store','Save project file','blue')+btn('open','Open project file')+btn('loadExample','Load pizza example')+btn('newp','Create storyboard')+(lastURL?'<a href="'+lastURL+'" download="'+lastName+'">Download last render</a>':'')+'<div class="sub"><h3>Motion Forge · HAXIONTECH</h3><p>Editing and rendering stay local. Optional voice tools explain each network request. No automatic publishing. Media and browser storage limits apply. Check rights and factual claims before sharing.</p></div>')
 on('store',()=>{download(new Blob([JSON.stringify(project)],{type:'application/json'}),fname()+'.motion.json');hide()})
 on('open',()=>{hide();pick('.json',async f=>{if(f.size>150*1024*1024)throw Error('Project exceeds 150 MB.');await useProject(JSON.parse(await f.text()))})})
 on('library2',library);on('newp',planner);on('loadExample',()=>useProject(base())); 
}
on('files',files)
async function useProject(p,first=false){
 if(typeof p?.demo!=='boolean'||!Number.isInteger(p.format)||p.format<0||p.format>=formats.length||p?.version!==1||!Array.isArray(p.scenes)||!p.scenes.length||p.scenes.length>24||p.scenes.some(s=>s.narration!=null&&(typeof s.narration!=='string'||s.narration.length>240)||!shots.includes(s.shot)||![s.name,s.title,s.caption].every(x=>typeof x==='string'&&x.length<=240)||!Number.isFinite(s.d)||s.d<2||s.d>30||!Number.isFinite(s.offset)||s.offset<0)||!['name','industry','brand','topic','url','action','detail','time','result'].every(k=>typeof p[k]==='string'&&p[k].length<=320)||![p.bed,p.gain].every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw Error('Invalid MotionForge project.')
 if(p.slot!=null){
  const {day,time,zone}=p.slot
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||typeof day!=='string'||typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!zones.includes(zone)||p.slot.ref!==day+'/'+time+'/'+zone)throw Error('Invalid project slot.')
 }
 for(let a of [p.music,p.voice])await loadMedia(a,'audio')
 for(let s of p.scenes)await loadMedia(s.media)
 if(p.voice&&typeof p.voiceLayout!=='string')p.voiceLayout=voiceLayout(p)
 if(!first)checkpoint();project=p;sel=0;tabName='Edit';hide();refresh()
}
function exportMenu(){
 const missing=project.scenes.some(s=>['Phone frame','Full frame'].includes(s.shot)&&!s.media)
 let notes=['Exports save encrypted in Videos on this browser. Download a backup before clearing site data.']
 if(!project.voice||!project.gain)notes.push('No narration. Add a cleared recording under Audio if needed.')
 else if(project.voiceLayout&&project.voiceLayout!==voiceLayout(project))notes.push('You edited the story after adding narration. Check sync or generate a new voice track before exporting.')
 else if(buffers.get(project.voice.data)?.duration>duration()+.05)notes.push('The voice track extends past the end and will be trimmed.')
 if(!project.music&&!project.voice&&!project.fx)notes.push('This export will be silent.')
 if(missing)notes.push('Import media for every Full frame or Phone frame scene first.')
 if(!kinds.length)notes.push('Canvas video recording unavailable. Open this file in desktop Chrome or Edge.')
 modal('Export video','<p>'+esc(project.name)+' · 9:16 · '+clock(duration())+' · Local render</p>'+select('res','Resolution',['1080 × 1920','720 × 1280','540 × 960'],innerWidth<800?'720 × 1280':'1080 × 1920')+select('codec','Browser-supported recording',kinds,kinds[0])+notes.map(v=>'<p class="note">'+v+'</p>').join('')+'<p>Keep this tab visible. Smooth export renders each frame. Real-time formats may skip frames on slower devices. Preview mute does not affect the export. Use the included FFmpeg instructions to convert WebM to MP4.</p>'+btn('begin','Start rendering','blue wide'))
 $('begin').disabled=missing||!kinds.length;on('begin',render)
}
on('export',exportMenu)
$('modal').oncancel=e=>{if(busy)e.preventDefault()}
$('modal').addEventListener('close',()=>{if(!busy&&renderJob&&!$('modal').open)renderJob=null})
async function render(){
 if(renderJob){
  const j=desk.jobs.find(x=>x.id===renderJob)
  if(!j||j.tries>=3||settings().paused){renderJob=null;hide();return}
  j.tries++;j.state='Rendering';j.reason='';commitDesk().catch(()=>{})
 }
 const canvas=$('preview'),w=parseInt($('res').value),mime=$('codec').value,blobs=[]
 if(mime===precise)return offlineRender(w)
 let stream,r,cancelled=false,finished=false,problem=''
 busy=true;$('begin').disabled=true;$('close').disabled=true
 function finish(){
  if(finished)return;finished=true;stop();busy=false;$('close').disabled=false
  stream?.getVideoTracks().forEach(t=>t.stop())
  canvas.width=720;canvas.height=1280;sel=0;pos=0;highlight();panel();paint()
  if(problem||cancelled||!blobs.length)jobFinished(renderJob,problem||'No completed movie');if(problem)return modal('Render stopped','<p>'+esc(problem)+'</p>'+btn('retry','Back to export'))
  if(cancelled)return hide()
  let file=new Blob(blobs,{type:mime.split(';')[0]})
  if(!file.size)return modal('Empty recording','<p>Try WebM or a lower resolution.</p>')
  if(lastURL)URL.revokeObjectURL(lastURL)
  lastBlob=file;lastURL=URL.createObjectURL(file);lastName=fname()+'.'+(mime.startsWith('video/mp4')?'mp4':'webm')
  modal('Video ready','<video id="result" controls playsinline src="'+lastURL+'"></video><p>'+w+' × '+w*16/9+' · '+(file.size/1048576).toFixed(1)+' MB · Review before sharing.</p><a class="blue wide" href="'+lastURL+'" download="'+lastName+'">'+icon('download')+' Download '+lastName.split('.').pop().toUpperCase()+'</a>')
  storeRender(file,lastName,duration())
 }
 try{
 await sound().resume();stop();canvas.width=w;canvas.height=w*16/9;pos=0;sel=0;highlight();paint()
 stream=canvas.captureStream(30);stream.addTrack(streamNode.stream.getAudioTracks()[0])
 r=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:w===1080?8000000:4000000,audioBitsPerSecond:160000})
 r.ondataavailable=e=>{if(e.data.size)blobs.push(e.data)}
 r.onerror=e=>{problem=e.error?.message||'Encoder error. Try WebM at 720p.';finish()}
 r.onstop=finish
 modal('Rendering locally','<b id="status"></b><progress id="progress" max="1"></progress><p>Keep this tab in front until the download is ready.</p>'+btn('cancel','Cancel render'))
 on('cancel',()=>{cancelled=true;stop();if(r.state!=='inactive')r.stop();else finish()})
 r.start(1000);run(true,()=>{if(r.state!=='inactive')r.stop()})
 }catch(e){problem=e.message;if(r?.state==='recording')r.stop();finish()}
}
$('content').addEventListener('click',e=>{if(e.target.id==='retry')exportMenu()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){if(busy&&$('cancel')){$('cancel').click();toast('Render cancelled because the tab was hidden.')}else stop()}})
async function init(){
 await Promise.all([oven.decode(),detect()])
 const stored=await storage('projects','get','latest')
 // Adopt the unencrypted v2 draft only after a successful first unlock.
 // A failed decrypt must never replace an existing project with the demo.
 const p=stored?.body?JSON.parse(readUTF.decode(await unseal(stored,'latest'))):stored
 await useProject(p||project,true)
}
access()

// Provide another explicit way to save when a browser or embedded viewer blocks anchor downloads.
const watchResult=new MutationObserver(()=>{
 const link=$('content').querySelector('a[download]')
 if(!link||!$('result')||link.dataset.hooked)return
 link.dataset.hooked='yes'
 const data=lastBlob,filename=lastName
 if(!data)return
 const extra=(label,fn)=>{let button=document.createElement('button');button.textContent=label;button.onclick=async()=>{try{await fn()}catch(e){if(e.name!=='AbortError')button.textContent='Unavailable here. Use Download.'}};$('content').append(button)}
 if(filename.endsWith('.webm')){
  const note=document.createElement('details')
  note.innerHTML='<summary>Need MP4 for Android?</summary><p>Download the WebM. On a computer with FFmpeg, rename it to input.webm and run this in the same folder.</p><code style="display:block;white-space:normal;overflow-wrap:anywhere;user-select:all">ffmpeg -n -i input.webm -vf "fps=30,format=yuv420p" -c:v libx264 -crf 18 -preset veryfast -c:a aac -b:a 160k -ar 48000 -movflags +faststart output.mp4</code>'
  $('content').append(note)
 }
 if(window.showSaveFilePicker)extra('Save as…',async()=>{const file=await window.showSaveFilePicker({suggestedName:filename});let writable=await file.createWritable();await writable.write(data);await writable.close()})
 else if(navigator.canShare){let files=[new File([data],filename,{type:data.type})];if(navigator.canShare({files}))extra('Save or share file',()=>navigator.share({files}))}
})
watchResult.observe($('content'),{childList:true})
