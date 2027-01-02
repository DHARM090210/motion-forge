// Video frames get exact presentation times. Slower machines take longer instead of dropping frames.
const fps=30, opusOptions={codec:'opus',sampleRate:48000,numberOfChannels:2,bitrate:160000}
function videoOptions(w){return {codec:'vp8',width:w,height:w*16/9,bitrate:w===1080?5500000:3000000,framerate:fps,latencyMode:'quality'}}
// EBML encoding for a WebM file with VP8 and Opus. Times are in milliseconds.
function webm(packets,width,ms){
 const str=s=>new TextEncoder().encode(s)
 function uint(n,len=1){while(n>=256**len)len++;let a=new Uint8Array(len);for(let i=len-1;i>=0;i--){a[i]=n%256;n=Math.floor(n/256)}return a}
 function float(n){let a=new Uint8Array(8);new DataView(a.buffer).setFloat64(0,n);return a}
 function el(id,...children){
  let parts=children.map(c=>typeof c==='number'?uint(c):typeof c==='string'?str(c):c)
  let n=parts.reduce((a,b)=>a+(b.size??b.byteLength),0),len=1
  while(n>=128**len-1)len++
  return new Blob([uint(id),uint(128**len+n,len),...parts])
 }
 const head=el(0x1a45dfa3,el(0x4286,1),el(0x42f7,1),el(0x42f2,4),el(0x42f3,8),el(0x4282,'webm'),el(0x4287,4),el(0x4285,2))
 const info=el(0x1549a966,el(0x2ad7b1,1000000),el(0x4489,float(ms)),el(0x4d80,'MotionForge'),el(0x5741,'MotionForge'))
 const v=el(0xae,el(0xd7,1),el(0x73c5,1),el(0x83,1),el(0x86,'V_VP8'),el(0x23e383,Math.round(1e9/fps)),el(0xe0,el(0xb0,width),el(0xba,width*16/9)))
 const priv=new Uint8Array([...str('OpusHead'),1,2,56,1,128,187,0,0,0,0,0])
 const a=el(0xae,el(0xd7,2),el(0x73c5,2),el(0x83,2),el(0x86,'A_OPUS'),el(0x63a2,priv),el(0x56aa,6500000),el(0x56bb,80000000),el(0xe1,el(0xb5,float(48000)),el(0x9f,2)))
 let clusters=[],blocks=[],base=0
 for(let p of packets.sort((x,y)=>x.t-y.t||x.track-y.track)){
  if(p.t-base>=1000&&p.key&&p.track===1){clusters.push(el(0x1f43b675,el(0xe7,base),...blocks));base=p.t;blocks=[]}
  blocks.push(el(0xa3,new Uint8Array([128+p.track]),uint(p.t-base,2),new Uint8Array([p.key?128:0]),p.data))
 }
 clusters.push(el(0x1f43b675,el(0xe7,base),...blocks))
 return new Blob([head,el(0x18538067,info,el(0x1654ae6b,v,a),...clusters)],{type:'video/webm'})
}
async function seekClip(s,t){
 let v=samples.get(s.media?.data)
 if(!(v instanceof HTMLVideoElement))return
 v.pause();v.onseeked=null
 let end=Number.isFinite(v.duration)?Math.max(0,v.duration-.04):Infinity
 let target=Math.min(t+s.offset,end)
 if(Math.abs(v.currentTime-target)<.001&&v.readyState>=2&&!v.seeking)return
 await new Promise((resolve,reject)=>{
  let handle=setTimeout(()=>{v.onseeked=null;reject(Error('The clip could not seek. Use the real-time WebM export.'))},5000)
  v.onseeked=()=>{clearTimeout(handle);v.onseeked=null;resolve()};v.currentTime=target
 })
}
async function offlineRender(w){
 let cancelled=false,error=null,ve,ae,packets=[]
 const abort=()=>{if(cancelled)throw Error('Cancelled');if(error)throw error}
 function options(track){return {error:e=>error=e,output(chunk){
  let data=new Uint8Array(chunk.byteLength);chunk.copyTo(data)
  packets.push({data,track,key:chunk.type==='key',t:Math.max(0,Math.round((chunk.timestamp+(track===2?6500:0))/1000))})
 }}}
 stop();busy=true;$('close').disabled=true
 modal('Rendering locally','<b id="status">Mixing audio…</b><progress id="progress" max="1"></progress><p>Rendering all 30 frames per second. Keep this tab open.</p>'+btn('cancel','Cancel render'))
 on('cancel',()=>{cancelled=true;$('status').textContent='Cancelling…'})
 try{
  const seconds=duration(),count=Math.round(seconds*fps)
  let ac=new OfflineAudioContext(2,Math.ceil(seconds*48000),48000)
  mix(0,false,ac)
  const pcm=await ac.startRendering();abort()
  ae=new AudioEncoder(options(2));ae.configure(opusOptions)
  for(let i=0;i<pcm.length;i+=960){
   const block=new Float32Array(1920)
   for(let k=0;k<2;k++)block.set(pcm.getChannelData(k).subarray(i,i+960),960*k)
   let data=new AudioData({format:'f32-planar',sampleRate:48000,numberOfChannels:2,numberOfFrames:960,timestamp:Math.round(i*1e6/48000),data:block})
   ae.encode(data);data.close()
   if(ae.encodeQueueSize>75){await new Promise(r=>setTimeout(r,5));abort()}
  }
  await ae.flush();abort()
  const surface=document.createElement('canvas');surface.width=w;surface.height=w*16/9
  ve=new VideoEncoder(options(1));ve.configure(videoOptions(w))
  for(let i=0;i<count;i++){
   abort()
   while(ve.encodeQueueSize>6){await new Promise(r=>setTimeout(r,5));abort()}
   let [scene,t]=locate(i/fps);await seekClip(project.scenes[scene],t)
   draw(surface,scene,t)
   let f=new VideoFrame(surface,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps),alpha:'discard'})
   ve.encode(f,{keyFrame:i%60===0});f.close()
   if(i%10===0){
    $('progress').value=i/count;$('status').textContent='Rendering '+Math.floor(i/count*100)+'% · '+i+' / '+count+' frames'
    await new Promise(r=>setTimeout(r,1))
   }
  }
  await ve.flush();abort()
  if(packets.filter(p=>p.track===1).length!==count||!packets.some(p=>p.track===2))throw Error('Incomplete output. Try a smaller resolution.')
  let file=webm(packets,w,seconds*1000)
  if(lastURL)URL.revokeObjectURL(lastURL)
  lastBlob=file;lastURL=URL.createObjectURL(file);lastName=fname()+'.webm'
  modal('Video ready','<video id="result" controls playsinline src="'+lastURL+'"></video><p>'+w+' × '+w*16/9+' · '+count+' frames · '+(file.size/1048576).toFixed(1)+' MB</p><a class="blue wide" href="'+lastURL+'" download="'+lastName+'">'+icon('download')+' Download WEBM</a>')
  storeRender(file,lastName,seconds)
 }catch(e){
  jobFinished(renderJob,cancelled?'Cancelled':e.message)
  if(cancelled)hide()
  else modal('Render stopped','<p>'+esc(e.message)+'</p><p>Try 720p or a real-time recording option.</p>'+btn('retry','Back to export'))
 }finally{
  for(let enc of [ve,ae])if(enc&&enc.state!=='closed')enc.close()
  busy=false;$('close').disabled=false;paint()
 }
}
