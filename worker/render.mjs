// Offline PC renderer. Only project JSON is read. Never execute a command or fetch a URL from a project.
import fs from 'node:fs'
import path from 'node:path'
import {spawn,spawnSync} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {createCanvas,loadImage,GlobalFonts} from '@napi-rs/canvas'
const digest=b=>createHash('sha256').update(b).digest('hex')
const read=p=>fs.readFileSync(p)
function probe(p){
 const q=spawnSync('ffprobe',['-v','error','-show_entries','format=duration:stream=codec_name,width,height,sample_rate,channels','-of','json',p],{encoding:'utf8'})
 if(q.status!==0)throw Error('FFprobe could not verify the file')
 return JSON.parse(q.stdout)
}
function execute(args,feed){
 const child=spawn('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y',...args],{stdio:['pipe','ignore','inherit']})
 const done=new Promise((ok,no)=>{child.on('error',no);child.on('close',n=>n===0?ok():no(Error('FFmpeg failed ('+n+')')))})
 child.stdin.on('error',()=>{})
 if(!feed){child.stdin.end();return done}
 return Promise.all([done,feed(child.stdin).catch(e=>{child.kill();throw e})])
}
const imageType=/^data:image\/(jpeg|png|webp);base64,/
const data=(d,pattern)=>{if(!pattern.test(d))throw Error('Unsupported media. Render clips in the browser and convert the WebM.');return Buffer.from(d.slice(d.indexOf(',')+1),'base64')}
function verify(p,duration){
 const info=probe(p),v=info.streams.find(s=>s.codec_name==='h264'),a=info.streams.find(s=>s.codec_name==='aac')
 if(!a||!v||v.width!==1080||v.height!==1920||Math.abs(+info.format.duration-duration)>.18)throw Error('Output failed duration or codec checks')
 return info
}
async function run(input,out){
 if(!input||input==='--health'){
  const checks=['ffmpeg','ffprobe'].map(name=>spawnSync(name,['-version'],{encoding:'utf8'}).status===0)
  const enc=spawnSync('ffmpeg',['-hide_banner','-encoders'],{encoding:'utf8'}).stdout||''
  if(!checks.every(Boolean)||!enc.includes('libx264')||!enc.includes(' aac '))throw Error('Install FFmpeg with libx264 and AAC plus FFprobe')
  console.log('Ready · FFmpeg, FFprobe, H.264, AAC and Canvas');return
 }
 const source=read(input),id=digest(source),dir=path.join(path.resolve(out||'renders'),id)
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 const target=n=>path.join(dir,n),state=target('status.json')
 const status=(stage,extra={})=>{const value={id,stage,updated:new Date().toISOString(),...extra};fs.writeFileSync(state+'.tmp',JSON.stringify(value));fs.renameSync(state+'.tmp',state);console.log(stage,extra.progress||'')}
 const save=(secs,hasVoice)=>{
  const info=verify(target('movie.mp4'),secs)
  fs.writeFileSync(target('receipt.json'),JSON.stringify({inputSHA256:id,outputSHA256:digest(read(target('movie.mp4'))),info,hasVoice},null,2))
  status('complete');console.log(target('movie.mp4'))
 }
 if(fs.existsSync(target('receipt.json'))&&fs.existsSync(target('movie.mp4'))){
  const old=JSON.parse(read(target('receipt.json')))
  if(old.outputSHA256!==digest(read(target('movie.mp4'))))throw Error('Previous render changed. Use a new output directory.')
  console.log('Verified existing output',target('movie.mp4'));return
 }
 let permit=target('running')
 try{fs.writeFileSync(permit,String(process.pid),{flag:'wx'})}catch{throw Error('Job locked. If the previous process has stopped, remove its running file and retry.')}
 try{
  status('validating')
  if(/\.webm$/i.test(input)){
   const p=path.resolve(input),d=Number(probe(p).format.duration)
   if(!Number.isFinite(d)||d<=0||d>720)throw Error('WebM needs a valid duration')
   await execute(['-protocol_whitelist','file,pipe','-f','webm','-i',p,'-vf','scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,fps=30,format=yuv420p','-c:v','libx264','-crf','18','-preset','veryfast','-c:a','aac','-ar','48000','-movflags','+faststart',target('movie.mp4')])
   return save(d,null)
  }
  const project=JSON.parse(source)
  const scenes=project.scenes
  if(project.version!==1||!Array.isArray(scenes)||!scenes.length||scenes.length>24||scenes.some(s=>!Number.isFinite(s.d)||s.d<2||s.d>30||typeof s.title!=='string'||typeof s.caption!=='string'))throw Error('Invalid project')
  const seconds=scenes.reduce((a,s)=>a+s.d,0)
  if(!project.voice)throw Error('Attach authorized narration in the editor before starting a PC job.')
  for(const key of ['voice','music'])if(project[key])fs.writeFileSync(target(key),data(project[key].data,/^data:audio\/[\w.+-]+(;codecs=[\w.,-]+)?;base64,/))
  const font=['/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'].find(f=>fs.existsSync(f))
  if(font)GlobalFonts.registerFromPath(font,'Arial')
  const local=name=>read(new URL('../src/'+name+'.js',import.meta.url)).toString()
  const doc={createElement:()=>createCanvas(1,1)}
  const fallback=new Function('document',local('illustration')+';return supper()')(doc)
  const oven=await loadImage(Buffer.from(fallback.split(',')[1],'base64'))
  const samples=new Map()
  // Only the installed renderer is compiled here. JSON remains untrusted data.
  const draw=new Function('project','samples','oven',local('draw').replace(/^const samples=.*$/m,'')+';return draw')(project,samples,oven)
  const width=1080,height=1920,surface=createCanvas(width,height)
  let frame=0,t=0,files=[]
  for(const [i,s] of scenes.entries()){
   const tag='scene-'+i+'.mp4',file=target(tag)
   files.push("file '"+tag+"'")
   t+=s.d
   const n=Math.round(t*30)-frame;frame+=n
   if(fs.existsSync(file)&&Math.abs(+probe(file).format.duration-n/30)<.05)continue
   if(s.media&&!samples.has(s.media.data))samples.set(s.media.data,await loadImage(data(s.media.data,imageType)))
   if(!s.media&&['Full frame','Phone frame'].includes(s.shot))throw Error('Scene needs a screenshot or clip')
   for(let attempt=1;attempt<=3;attempt++){
    status('rendering',{progress:(i+1)+'/'+scenes.length,attempt})
    try{
     const tmp=target('working.mp4')
     await execute(['-f','rawvideo','-pix_fmt','rgba','-s','1080x1920','-r','30','-i','pipe:0','-an','-c:v','libx264','-threads','4','-preset','veryfast','-crf','18','-pix_fmt','yuv420p',tmp],async stream=>{
      for(let f=0;f<n;f++){
       draw(surface,i,f/30)
       if(!stream.write(Buffer.from(surface.data())))await once(stream,'drain')
      }
      stream.end()
     })
     if(Math.abs(+probe(tmp).format.duration-n/30)>.05)throw Error('Scene duration mismatch')
     fs.renameSync(tmp,file);break
    }catch(e){if(attempt===3)throw e}
   }
  }
  fs.writeFileSync(target('parts.txt'),files.join('\n'))
  const mix=['-f','concat','-safe','1','-i',target('parts.txt'),'-protocol_whitelist','file,pipe','-i',target('voice')]
  const volume=n=>Number.isFinite(n)?Math.min(1,Math.max(0,n)):1
  let filter='[1:a]volume='+volume(project.gain)+',apad[voice];'
  if(project.music){
   mix.push('-protocol_whitelist','file,pipe','-i',target('music'))
   filter+='[2:a]volume='+volume(project.bed)+'[bed];[voice][bed]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.92:level=0[a]'
  }else filter+='[voice]anull[a]'
  status('mixing')
  await execute([...mix,'-filter_complex',filter,'-map','0:v:0','-map','[a]','-t',String(seconds),'-c:v','copy','-c:a','aac','-ac','2','-ar','48000','-b:a','160k','-movflags','+faststart',target('movie.mp4')])
  save(seconds,true)
 }catch(e){status('failed',{message:e.message.slice(0,160)});throw e}
 finally{fs.unlinkSync(permit)}
}
run(process.argv[2],process.argv[3]).catch(e=>{console.error(e.message);process.exitCode=1})
