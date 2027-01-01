const buffers=new Map()
let audioCtx,monitor,streamNode,sources=[],raf=0,baseTime,basePos,lastVideo,recorder,recStream;
function sound(){
 if(!audioCtx){audioCtx=new AudioContext();monitor=audioCtx.createGain();monitor.connect(audioCtx.destination);streamNode=audioCtx.createMediaStreamDestination()}
 return audioCtx
}
function pick(accept,fn){
 let el=$('picker');el.value='';el.accept=accept;el.onchange=()=>{let f=el.files[0];if(f)Promise.resolve(fn(f)).catch(e=>toast(e.message))};el.click()
}
function readData(file){return new Promise((ok,no)=>{
 if(file.size>40*1024*1024)return no(Error('Use a clip smaller than 40 MB.'))
 const r=new FileReader();r.onload=()=>ok({name:file.name,data:r.result});r.onerror=()=>no(Error('File could not be read.'));r.readAsDataURL(file)
})}
async function loadMedia(asset,type){
 if(!asset)return
 let d=asset.data;if(typeof d!=='string'||!/^data:(image\/(jpeg|png|webp)|audio\/[\w.+-]+|video\/[\w.+-]+)(;codecs=[\w.,-]+)?;base64,/i.test(d))throw Error('Use a JPEG, PNG, WebP or a supported video or audio file.')
 if(type==='audio'){
 if(buffers.has(d))return
 let raw=atob(d.split(',')[1]),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 buffers.set(d,await sound().decodeAudioData(bytes.buffer));return
 }
 if(samples.has(d))return
 if(d.startsWith('data:image/')){let img=new Image();img.src=d;await img.decode();samples.set(d,img)}
 else if(d.startsWith('data:video/')){
 let v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto'
 await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error('Cannot decode this video. Try WebM or MP4.'));v.src=d})
 samples.set(d,v)
 }else throw Error('Choose a photo or video.')
}
function videoSync(i,t){
 let s=project.scenes[i],v=samples.get(s.media?.data)
 if(lastVideo&&lastVideo!==v)lastVideo.pause()
 if(!(v instanceof HTMLVideoElement)){lastVideo=null;return}
 let target=Math.min(t+s.offset,Math.max(0,v.duration-.06))
 if(!Number.isFinite(target))target=t+s.offset
 if(lastVideo!==v||Math.abs(v.currentTime-target)>(playing?.32:.035)){
  v.onseeked=()=>{if(!playing&&current()===s){draw($('preview'),i,t);thumb(i)}}
  v.currentTime=target
 }
 lastVideo=v
 if(playing&&v.paused&&!v.ended&&target<v.duration-.065)v.play().catch(()=>{})
 if(!playing)v.pause()
}
function mediaPanel(){
 let s=current(),v=samples.get(s.media?.data)
 $('panel').innerHTML='<div class="sub"><h3>'+icon('image')+' Scene media</h3><p>'+esc(s.media?.name||(s.shot==='Photo reveal'||project.industry==='Restaurant'?(PHOTO?'Illustrative AI pizza image':'Original pizza illustration'):'Generated layout'))+'</p>'+btn('upload','Import image or video','blue wide')+(s.media?btn('remove','Remove media'):'')+'</div>'+select('visual','Framing',shots,s.shot)+(v instanceof HTMLVideoElement?input('trim','Clip start (seconds)',s.offset,5,'type="number" min="0" step=".1"')+'<p>Video plays muted. The final frame holds for shorter clips.</p>':'')+'<div class="sub"><h3>Website capture</h3><small>'+esc(project.url||'Choose an authorized browser tab.')+'</small><p>Start sharing, then scroll or tap in that tab. Stop sharing to use the recording. Avoid private data.</p>'+btn('snap','Take screenshot')+btn('screen','Record tab')+'<small id="capinfo"></small></div><p>Use only original or authorized media. Import screenshots or screen recordings if sharing is unavailable.</p>'
 on('upload',()=>{stop();pick('image/jpeg,image/png,image/webp,video/*',f=>putVisual(f,s))})
 if(s.media)on('remove',()=>{checkpoint();s.media=null;s.offset=0;s.shot='Kinetic text';refresh()})
 $('visual').onchange=e=>{checkpoint();s.shot=e.target.value;refresh()}
 if($('trim'))$('trim').onchange=e=>{checkpoint();s.offset=clamp(+e.target.value,0,Math.max(0,(v.duration||3600)-.1));refresh()}
 if(!navigator.mediaDevices?.getDisplayMedia){$('screen').disabled=$('snap').disabled=true;$('capinfo').textContent='Tab sharing unavailable here.'}
 on('screen',()=>capture('screen'));on('snap',()=>capture('snap'))
}
async function putVisual(file,s){
 let asset=await readData(file);await loadMedia(asset);checkpoint();s.media=asset;s.offset=0;s.shot='Full frame';refresh();toast('Imported. Use Phone frame for a portrait screenshot.')
}
async function capture(mode){
 stop();let s=current(),mic=mode==='voice',stream
 try{
 stream=mic?await navigator.mediaDevices.getUserMedia({audio:true}):await navigator.mediaDevices.getDisplayMedia({video:true,audio:false})
 if(mode==='snap'){
 let v=document.createElement('video');v.muted=true;v.srcObject=stream;await v.play();await new Promise(r=>setTimeout(r,500))
 let c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0)
 stream.getTracks().forEach(t=>t.stop());return await putVisual(new File([await new Promise(ok=>c.toBlob(ok))],'Website.png',{type:'image/png'}),s)
 }
 const r=new MediaRecorder(stream),chunks=[];r.ondataavailable=e=>chunks.push(e.data)
 r.onstop=async()=>{
 clearTimeout(end);stream.getTracks().forEach(t=>t.stop());hide();$('close').disabled=false;busy=false
 try{let f=new File(chunks,mic?'Recorded voice':'Screen recording',{type:r.mimeType.split(';')[0]})
 if(mic)await putSound(f,'voice');else await putVisual(f,s)}catch(e){toast(e.message)}
 }
 let finish=()=>{if(r.state==='recording')r.stop()}
 stream.getTracks()[0].onended=finish;r.start(500);const end=setTimeout(finish,120000)
 busy=true;modal(mic?'Recording voice':'Recording shared screen','<p>Recording stops automatically after two minutes.</p>'+btn('finish','Stop and use recording','blue'));$('close').disabled=true;on('finish',finish)
 }catch(e){stream?.getTracks().forEach(t=>t.stop());toast('Capture unavailable or cancelled. Import a local file instead.')}
}
function audioPanel(){
 let html=btn('speak','Voice studio','blue wide')+'<p>Audio starts at 00:00 across all scenes. Import only recordings cleared for your use.</p>'
 for(let k of ['voice','music']){
  let a=project[k],dur=buffers.get(a?.data)?.duration,level=k==='voice'?'gain':'bed'
  html+='<div class="sub"><h3>'+icon(k==='voice'?'audio':'music')+' '+(k==='voice'?'Narration':'Music')+'</h3><small>'+esc(a?.name||'No track')+(dur?' · '+dur.toFixed(1)+'s':'')+'</small>'+btn('load'+k,'Import '+k)+(k==='voice'?btn('mic','Record voice'):'')+(a?'<label>Volume<input type="range" min="0" max="1" step=".01" id="'+level+'" value="'+project[level]+'"></label>'+btn('clear'+k,'Remove'):'')+'</div>'
 }
 $('panel').innerHTML=html+check('fx','Transition & tap sounds',project.fx)+btn('read','View narration script')+btn('resetMusic','Use original demo music')
 for(let k of ['voice','music']){
  on('load'+k,()=>{stop();pick('audio/*',f=>putSound(f,k))})
  if(project[k])on('clear'+k,()=>{checkpoint();project[k]=null;refresh()})
 }
 for(let k of ['gain','bed'])if($(k)){$(k).onfocus=checkpoint;$(k).oninput=e=>{stop();project[k]=+e.target.value;save();wave()}}
 $('fx').onchange=e=>{checkpoint();project.fx=e.target.checked;save()}
 on('speak',voiceStudio);on('mic',()=>capture('voice'));on('read',()=>modal('English voice guide','<p>Read the headline and caption for each scene in a confident, conversational voice. Record separately or use Record voice.</p>'+project.scenes.map((s,i)=>'<div><b>'+clock(start(i))+'</b> '+esc(s.narration??(s.title+' '+s.caption))+'</div>').join('')))
 $('resetMusic').hidden=!SCORE;on('resetMusic',async()=>{let a=base().music;await loadMedia(a,'audio');checkpoint();project.music=a;refresh()})
}
async function putSound(file,k){let a=await readData(file);await loadMedia(a,'audio');checkpoint();project[k]=a;if(k==='voice'){project.voiceLayout=voiceLayout(project);project.bed=.21};refresh();toast('Audio ready')}
function wave(){
 let canvas=$('wave').querySelector('canvas'),c=canvas.getContext('2d');canvas.width=1800;canvas.height=56
 let tracks=['music','voice'].filter(k=>project[k]);$('wave').querySelector('span').textContent=tracks.map(k=>project[k].name).join(' + ')||'Add audio'
 for(let k of tracks){
 let b=buffers.get(project[k].data);if(!b)continue
 let a=b.getChannelData(0);c.fillStyle=k==='voice'?'#2255d7':'#749bfc'
 for(let x=0;x<1800;x+=5){let f=Math.floor(x/1800*duration()*b.sampleRate);if(f>=a.length)break;let h=0
 for(let j=0;j<700;j+=11)h=Math.max(h,Math.abs(a[f+j]||0))
 h=Math.min(27,h*62*project[k==='voice'?'gain':'bed']);c.fillRect(x,28-h,3,h*2)}
 }
}
function mix(offset,recording,offline=null){
 let ctx=offline||sound(),master=ctx.createDynamicsCompressor();master.connect(offline?ctx.destination:monitor);if(recording)master.connect(streamNode)
 if(monitor)monitor.gain.value=muted?0:1
 const now=offline?0:ctx.currentTime+.06;let total=duration()
 for(let k of ['voice','music']){
  let b=buffers.get(project[k]?.data);if(!b||offset>=b.duration)continue
  let a=ctx.createBufferSource(),g=ctx.createGain();a.buffer=b;a.connect(g);g.connect(master)
  let end=now+Math.min(b.duration,total)-offset;g.gain.value=k==='voice'?project.gain:project.bed
  g.gain.setValueAtTime(g.gain.value,Math.max(now,end-(k==='music'?.65:.04)));g.gain.linearRampToValueAtTime(0,end)
  a.start(now,offset);if(!offline)sources.push(a)
 }
 // Original non-musical effects: short filtered noise sweeps and mechanical clicks.
 function noise(t,len,hz){
 if(t<offset)return
 let b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*len),ctx.sampleRate),a=b.getChannelData(0)
 for(let j=0;j<a.length;j++)a[j]=(Math.random()*2-1)*Math.sin(j/a.length*Math.PI)**3*.2
 let f=ctx.createBiquadFilter(),src=ctx.createBufferSource();src.buffer=b;src.connect(f);f.connect(master);let time=now+t-offset
 f.type='bandpass';f.frequency.setValueAtTime(hz,time);f.frequency.exponentialRampToValueAtTime(hz*3,time+len);src.start(time);if(!offline)sources.push(src)
 }
 if(project.fx)project.scenes.forEach((s,i)=>{if(i&&project.scenes[i-1].transition==='Sweep')noise(start(i)-.19,.36,400);if(s.shot==='Tap demo')for(let u of [.29,.74])noise(start(i)+s.d*u,.045,950)})
 if(!offline)sources.push(master);return now
}
function stop(){
 playing=false;cancelAnimationFrame(raf);lastVideo?.pause()
 for(let a of sources){try{a.stop?.()}catch{}a.disconnect()}sources=[];$('play').innerHTML=icon('play')
}
async function toggle(){
 if(playing)return stop()
 if(busy)return
 try{await sound().resume();if(pos>=duration()-.01)pos=0;run(false)}catch(e){toast(e.message)}
}
function run(recording,done){
 basePos=pos;baseTime=mix(pos,recording);playing=true;$('play').innerHTML=icon('pause')
 function frame(){
  if(!playing)return
  pos=clamp(basePos+Math.max(0,audioCtx.currentTime-baseTime),0,duration());paint()
  if(recording){$('progress').value=pos/duration();$('status').textContent='Rendering '+Math.round(pos/duration()*100)+'% · '+clock(pos)+' / '+clock(duration())}
  if(pos>=duration()){stop();done?.();return}
  raf=requestAnimationFrame(frame)
 }
 frame()
}
