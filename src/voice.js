// Runs in a dedicated worker. It only receives the selected text and speed.
async function speechWorker(){
 const send=status=>postMessage({status})
 const cdn='https://cdn.jsdelivr.net/npm/'
 const ort=cdn+'@huggingface/transformers@3.5.1/dist/ort-wasm-simd-threaded.jsep.'
 async function dependency(url,hash,type){
  const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'})
  if(!res.ok)throw Error('Unable to load the speech engine. Check your internet connection.')
  const bytes=await res.arrayBuffer()
  let actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('')
  if(actual!==hash)throw Error('Speech dependency changed. Stopped for verification.')
  return URL.createObjectURL(new Blob([bytes],{type}))
 }
 self.onmessage=async e=>{
  try{
   send('Preparing the local speech engine…')
   const [mod,mjs,wasm]=await Promise.all([
    dependency(cdn+'kokoro-js@1.2.1/dist/kokoro.web.js','6067712fe4c43cdb36c762f860a5ab8d96ea1d9c8882466438eb9f3d0d20be8f','text/javascript'),
    dependency(ort+'mjs','08fb86ec433c78bfb032c5d84a68b8e8e5a8d81268fa39e24314179a5767a5b9','text/javascript'),
    dependency(ort+'wasm','c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39','application/wasm')
   ])
   const {KokoroTTS,env}=await import(mod)
   env.wasmPaths={mjs,wasm}
   send('Loading the English voice model…')
   let engine=await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{device:'wasm',dtype:'q8',progress_callback:v=>{
    if(v.status==='progress'&&v.file.includes('.onnx'))send('Loading voice model · '+(v.loaded/1048576).toFixed(0)+' MB')
   }})
   const clips=[]
   for(let i=0;i<e.data.lines.length;i++){
    send('Speaking scene '+(i+1)+' of '+e.data.lines.length)
    let text=e.data.lines[i]
    let audio=text?(await engine.generate(text,{voice:e.data.voice,speed:e.data.speed})).audio:new Float32Array(0)
    clips.push(audio)
   }
   postMessage({clips},clips.map(a=>a.buffer))
  }catch(err){postMessage({failure:String(err.message||'Generation unavailable').slice(0,185)})}
 }
}
function wavFile(pcm){
 const b=new ArrayBuffer(44+pcm.length*2),v=new DataView(b)
 const txt=(o,s)=>Array.from(s).forEach((ch,i)=>v.setUint8(o+i,ch.charCodeAt(0)))
 const u=(o,n)=>v.setUint32(o,n,true),w=(o,n)=>v.setUint16(o,n,true)
 txt(0,'RIFF');u(4,b.byteLength-8);txt(8,'WAVEfmt ');u(16,16);w(20,1);w(22,1);u(24,24000);u(28,48000);w(32,2);w(34,16);txt(36,'data');u(40,pcm.length*2)
 pcm.forEach((n,i)=>v.setInt16(44+2*i,clamp(n,-1,1)*32767,true))
 return new File([b],'Motion Forge · '+settings().voice+'.wav',{type:'audio/wav'})
}
function alignVoice(clips,scenes){
 if(clips.length!==scenes.length)throw Error('Scene count changed. Generate again.')
 const timings=clips.map((a,i)=>Math.max(scenes[i].d,Math.ceil((a.length/24000+.42)*10)/10))
 if(timings.some(t=>t>30))throw Error('A recording exceeds 30 seconds. Shorten its script.')
 const mix=new Float32Array(Math.ceil(timings.reduce((a,b)=>a+b,0)*24000))
 let start=0
 clips.forEach((a,i)=>{mix.set(a,Math.round(start*24000)+2400);start+=timings[i]})
 return {timings,file:wavFile(mix)}
}
let studioCleanup
$('modal').addEventListener('close',()=>{studioCleanup?.();studioCleanup=null;$('result')?.pause()})
function voiceLayout(p){
 return JSON.stringify(p.scenes.map(s=>[s.d,s.narration??(s.caption||s.title)]))
}
function voiceStudio(){
 const lines=project.scenes.map(s=>s.narration??(s.caption||s.title))
 modal('Voice studio','<div class="sub"><h3>'+esc(settings().voice)+' · English male</h3><p>Generate scene by scene on this device with Kokoro. No API key or per-video fees. The first run downloads about 120 MB from jsDelivr and Hugging Face. Your text stays on this device. Use Wi-Fi and a desktop for best results.</p></div>'+
 lines.map((v,i)=>area('line'+i,'Scene '+num(i+1)+' · '+project.scenes[i].d+'s',v,180)).join('')+
 select('pace','Pace',['0.95','1.05','1.15'],settings().pace)+'<small>Blank lines leave silence. Longer narration automatically extends its scene. Review timing before export.</small>'+
 btn('createVoice','Generate local narration','blue wide')+'<p id="voiceStatus" role="status"></p><div id="listen"></div>'+
 '<details><summary>Fish Audio · personal developer test only</summary><div class="sub"><p>Test s3-pro-free with your own key and an authorized voice. No paid fallback. Fair-use capacity varies. Free output is excluded from projects and exports.</p><p>The HTTPS server forwards your key and test text to Fish Audio. The app clears the key field after submission and never saves it. Fish may retain content. Never submit client data.</p>'+
 '<label>API key<input type="password" id="fishKey" autocomplete="off" maxlength="512" spellcheck="false"></label>'+
 input('fishVoice','Optional authorized voice ID',settings().fishVoice,32)+area('fishText','Personal test text','The morning sun is shining over the hills.',240)+
 check('fishConsent','I have permission and this is a personal test.',false)+btn('fishTest','Test free model')+'<div id="fishResult"></div></div></details>')
 const fishEnabled=location.protocol==='https:'&&location.hostname==='motion-forge-haxiontech.netlify.app'
 if(!fishEnabled){
  for(let id of ['fishKey','fishVoice','fishText','fishConsent','fishTest'])$(id).disabled=true
  $('fishResult').textContent='Available only on the configured Motion Forge HTTPS deployment.'
 }
 let worker,url,preview,fishPreview,controller
 function terminate(){worker?.terminate();worker=null;if(url)URL.revokeObjectURL(url);url=null}
 studioCleanup=()=>{terminate();controller?.abort();for(const u of [preview,fishPreview])if(u)URL.revokeObjectURL(u);if($('fishKey'))$('fishKey').value='';for(let player of $('content').querySelectorAll('audio'))player.pause()}
 const fields=[...lines.map((_,i)=>$('line'+i)),$('pace')]
 for(let field of fields)field.oninput=()=>{if(worker)terminate();$('createVoice').disabled=false;$('listen').querySelector('audio')?.pause();$('listen').replaceChildren();$('voiceStatus').textContent='Script updated. Generate to hear it.'}
 on('createVoice',()=>{
  const script=lines.map((_,i)=>$('line'+i).value.trim())
  let status=$('voiceStatus'),generate=$('createVoice')
  if(script.some(line=>line.length>240)){status.textContent='Shorten the spoken lines.';return}
  if(!script.some(Boolean)){status.textContent='Add a spoken line first.';return}
  if(!window.Worker||!window.WebAssembly||!window.crypto?.subtle){status.textContent='Open this editor on HTTPS or localhost in a modern browser.';return}
  generate.disabled=true;$('listen').querySelector('audio')?.pause();$('listen').replaceChildren()
  status.textContent='Starting… Close to cancel.'
  const error=message=>{terminate();generate.disabled=false;status.textContent='Voice unavailable. '+message+' You can still record or import narration.'}
  try{
   url=URL.createObjectURL(new Blob(['('+speechWorker.toString()+')()'],{type:'text/javascript'}))
   worker=new Worker(url,{type:'module'})
   worker.onerror=()=>error('The speech worker could not start.')
   worker.onmessage=async({data})=>{
    if(data.status){status.textContent=data.status;return}
    if(data.failure)return error(data.failure)
    terminate();generate.disabled=false
    try{
     const {file,timings}=alignVoice(data.clips,project.scenes)
     if(preview)URL.revokeObjectURL(preview)
     preview=URL.createObjectURL(file)
     status.textContent='Ready · '+timings.reduce((a,b)=>a+b,0).toFixed(1)+'s. Check the read before applying.'
     $('listen').innerHTML='<div class="sub"><audio controls src="'+preview+'"></audio>'+btn('useVoice','Apply to timeline','blue')+'<a href="'+preview+'" download="Motion-Forge-Voice.wav">Download WAV</a></div>'
     on('useVoice',async()=>{
      try{
       let voice=await readData(file);await loadMedia(voice,'audio')
       if(!status.isConnected)return
       checkpoint()
       project.scenes.forEach((s,i)=>{s.d=timings[i];s.narration=script[i]})
       project.voice=voice;project.voiceLayout=voiceLayout(project);project.bed=.21;sel=0;hide();refresh();toast('Narration applied')
      }catch(e){status.textContent=e.message}
     })
    }catch(e){error(e.message)}
   }
   worker.postMessage({lines:script,voice:settings().voice,speed:+$('pace').value})
  }catch(e){error(e.message)}
 })
 on('fishTest',async()=>{
  const button=$('fishTest'),target=$('fishResult'),field=$('fishKey')
  if(!fishEnabled||!$('fishConsent').checked||!field.value||!$('fishText').value.trim()){target.textContent='Check the test agreement, key and text.';return}
  const body=JSON.stringify({key:field.value.trim(),text:$('fishText').value.trim(),voice:$('fishVoice').value.trim(),consent:true})
  field.value='';button.disabled=true;target.textContent='Requesting a personal audition…'
  controller=new AbortController()
  try{
   const response=await fetch('/.netlify/functions/fish-preview',{method:'POST',headers:{'Content-Type':'application/json','X-Motion-Test':'1'},body,credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal})
   if(!response.ok||!response.headers.get('content-type')?.startsWith('audio/')){
    target.textContent=({400:'Check the voice ID and test input.',401:'The key was rejected.',402:'Free access unavailable. No paid fallback.',403:'Request not authorized.',429:'Free capacity reached.'})[response.status]||'Free model unavailable. No retry or fallback.';return
   }
   let blob=await response.blob();if(!target.isConnected)return
   if(fishPreview)URL.revokeObjectURL(fishPreview);fishPreview=URL.createObjectURL(blob)
   const player=document.createElement('audio');player.controls=true;player.controlsList?.add('nodownload');player.src=fishPreview;target.replaceChildren(player)
  }catch{target.textContent='No preview received. No fallback requested.'}finally{button.disabled=false}
 })
}
on('studio',voiceStudio)
