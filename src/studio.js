// Encrypted production records are additive. Keep v3's existing key, project and movie stores.
let desk={prefs:productionDefaults(),items:[],jobs:[],metrics:[]},page='Home',batchDay='',saveDesk=Promise.resolve(),renderJob=null
const hashOf=async value=>hex(await crypto.subtle.digest('SHA-256',value instanceof Blob?await value.arrayBuffer():typeof value==='string'?utf.encode(value):jsonBytes(value)))
const putSecret=async(key,value)=>storage('projects','put',await seal(jsonBytes(value),key),key)
async function getSecret(key){const v=await storage('projects','get',key);return v?JSON.parse(readUTF.decode(await unseal(v,key))):null}
function commitDesk(){
 const snapshot=structuredClone(desk)
 const next=saveDesk.then(()=>putSecret('studio-v1',snapshot))
 saveDesk=next.catch(()=>toast('Changes not saved. Check browser storage.'))
 return next
}
function today(){return localParts(new Date(),desk.prefs.zone)}
const safeText=e=>e?.name==='QuotaExceededError'?'Storage limit reached. Download a backup.':e?.message||'Unable to complete the action.'
const act=(id,fn)=>on(id,async e=>{try{await fn(e)}catch(err){toast(safeText(err))}})
const dic={Home:'M3 11 12 3 21 11v10h-6v-7H9v7H3z',Editor:paths.film,Queue:'M4 5h16v4H4zM4 13h16v6H4z',Review:'M4 5h16v15H4zM8 12l3 3 5-6',Insights:'M4 20V9m8 11V4m8 16v-7',Settings:paths.sliders}
Object.assign(paths,dic,{people:'M3 20v-2a6 6 0 0 1 12 0v2M9 4a3 3 0 1 0 .1 0M16 5a3 3 0 0 1 0 6M18 14q4 1 4 6',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',arrow:'M4 12h15m-6-6 6 6-6 6',clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',alert:'M12 3 2 21h20zM12 9v5m0 3v.1'})
const pill=(txt,cls='')=>'<span class="statusPill '+cls+'">'+esc(txt)+'</span>'
const smallTime=t=>{if(typeof t!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t))return 'Invalid time';let [h,m]=t.split(':');return (+h%12||12)+':'+m+' '+(+h>=12?'PM':'AM')}
const fmtDay=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'})
const empty=(h,s)=>'<div class="void"><b>'+esc(h)+'</b><p>'+esc(s)+'</p></div>'
const setMsg=(id,s)=>{if($(id))$(id).textContent=s}
const settings=()=>desk.prefs
const grid=(...xs)=>'<div class="fieldGrid">'+xs.join('')+'</div>'
const view=(name,sub,action='')=>'<div class="sectionHead"><div><h1>'+esc(name)+'</h1><p>'+esc(sub)+'</p></div>'+action+'</div>'
const card=(title,body)=>'<section class="sheet"><h2>'+esc(title)+'</h2>'+body+'</section>'
const navActions={Home:homeScreen,Queue:queueScreen,Review:gallery,Insights:insights,Settings:settingsScreen,Editor:editorScreen}
function editorScreen(){
 document.body.classList.remove('hub');$('desk').replaceChildren();window.scrollTo(0,0)
 requestAnimationFrame(()=>{timeline();paint()})
}
function studioPage(which='Home'){
 if(locked||busy)return
 stop();clearPlayer();releaseThumbs();if($('modal').open)hide()
 page=which
 if(which==='Editor')return editorScreen()
 document.body.classList.add('hub')
 $('desk').innerHTML='<div class="studioSide"><div class="studioBrand">'+document.querySelector('.identity').innerHTML+'</div><div class="eyebrow">WORKSPACE</div><div class="studioNav">'+Object.keys(dic).map(k=>btn('nav'+k,icon(k)+'<span>'+k+'</span>',which===k?'chosen':'')).join('')+'</div><div class="sidebarTail">'+btn('goTeam',icon('people')+'Team space')+btn('signOut',icon('lock')+'Lock studio')+'</div></div><div class="studioMain"><div class="studioBar"><div class="studioBrand">'+document.querySelector('.identity').innerHTML+'</div><b>HAXIONTECH</b>'+pill(offlineSite?'Local vault':'Private studio')+'<div class="spacer"></div>'+btn('mobileTeam',icon('people')+' Team')+btn('lockNow',icon('lock')+' Lock')+'</div><div id="deskContent"></div></div>'
 for(const name of Object.keys(dic))on('nav'+name,()=>studioPage(name))
 for(const k of ['lockNow','signOut'])on(k,()=>$('lock').click())
 for(const k of ['goTeam','mobileTeam'])on(k,teamLogin)
 $('desk').scrollTop=0;window.scrollTo(0,0)
 Promise.resolve(navActions[which]()).catch(e=>{$('deskContent').innerHTML=empty('Could not load this view',safeText(e))})
}
async function startStudio(){
 const old=await getSecret('studio-v1')
 if(old)desk=old
 if(/^#connection-(saved|cancelled|failed|expired)$/.test(location.hash)){
  toast('Connection '+location.hash.slice(12)+' · verify in Settings')
  history.replaceState(null,'',location.pathname)
 }
 batchDay=today().day
 let interrupted=false
 for(let j of desk.jobs)if(j.state==='Rendering'){j.state='Interrupted';j.reason='Reopen the job to resume.';interrupted=true}
 if(interrupted)await commitDesk()
 studioPage()
}
function homeScreen(){
 const p=settings(),n=today(),rows=planSlots(p,batchDay),next=planSlots(p,n.day).find(r=>r.time>n.time)
 const current=rows.map(r=>desk.items.find(v=>v.ref===r.ref))
 const ready=current.filter(Boolean).length,approved=current.filter(v=>v?.status==='Approved').length
 const due=desk.items.filter(v=>v.status==='In review').length
 const blockers=[p.paused?'Queue paused':'Manual rendering', 'Publishing off']
 if(desk.jobs.some(j=>j.state==='Failed'))blockers.push('Render failed')
 $('deskContent').innerHTML=view('Production studio',fmtDay(n.day)+'  /  '+p.zone,btn('newStory',icon('plus')+'New video','blue'))+
 '<div class="overview"><section class="hero"><div><div class="eyebrow">TODAY’S PRODUCTION</div><div class="bigNum">'+(batchDay===n.day?ready:planSlots(p,n.day).filter(r=>desk.items.some(v=>v.ref===r.ref)).length)+' <span>/ '+rows.length+'</span></div><span>Videos rendered</span></div><div class="progressDial" id="dial"><span>'+Math.round(100*(batchDay===n.day?ready:planSlots(p,n.day).filter(r=>desk.items.some(v=>v.ref===r.ref)).length)/rows.length)+'%</span></div></section>'+
 '<section class="tile"><div>'+icon('clock')+' Next planned slot</div><strong>'+smallTime(next?.time||p.slots[0])+'</strong><small>'+(next?'Today':'Tomorrow')+' · No upload scheduled</small></section>'+
 '<button id="openReview" class="tile"><div>'+icon('Review')+' Awaiting review</div><strong>'+due+'</strong><small>'+desk.items.filter(x=>x.status==='Approved').length+' approved · Review</small></button></div>'+
 '<div class="notice">'+icon('alert')+'<div>'+blockers.join(' &nbsp;·&nbsp; ')+'<small>Existing campaign is separate. No uploads will run here.</small></div>'+btn('config','Settings')+'</div>'+
 '<section class="sheet schedule"><div class="between"><div><h2>Production plan</h2><small>'+approved+' approved · Creation at '+smallTime(p.create)+'</small></div><input type="date" id="planDay" aria-label="Plan date" value="'+batchDay+'"></div>'+
 '<div class="planGrid">'+rows.map((r,i)=>{
 const v=current[i],job=desk.jobs.find(j=>j.ref===r.ref&&j.state!=='Complete'),late=r.day+' '+r.time<n.day+' '+n.time
 return '<button id="slot'+i+'" class="slot"><span class="slotTime">'+smallTime(r.time)+'</span><span class="slotIcon c'+r.v+'">'+icon(['clock','wand','image','sliders','people','film'][r.v])+'</span><span class="slotCopy"><b>'+esc(v?.meta.title||job?.title||r.topic||'Choose a topic')+'</b><small>'+esc(r.industry)+' · '+esc(formats[r.f])+'</small></span><span class="modeTag">'+r.kind+' brief</span>'+pill(v?.status||job?.state||(late?'Past slot':'Planned'),v?'ok':'')+icon('arrow')+'</button>'
 }).join('')+'</div></section><div class="footLine">3D is a creative direction. Import a real 3D render to use it. The built-in renderer is 2D.</div>'
 $('dial').style.setProperty('--done',$('dial').innerText.trim())
 $('planDay').onchange=e=>{if(e.target.value){batchDay=e.target.value;homeScreen()}}
 on('newStory',()=>{studioPage('Editor');planner()});on('config',()=>studioPage('Settings'));on('openReview',()=>studioPage('Review'))
 rows.forEach((r,i)=>act('slot'+i,()=>current[i]?review(current[i]):brief(r)))
}
function brief(r){
 const p=settings()
 modal('Plan a video',pill(smallTime(r.time)+' · '+r.kind)+'<h3>'+esc(r.hook)+'</h3>'+input('bIndustry','Business',r.industry)+input('bTopic','Topic',r.topic||'')+select('bFormat','Format',formats,formats[r.f])+area('bScript','Script or leave blank for suggestions','',3000)+input('bLocal','Local context',p.context)+input('bUrl','Authorized website (optional)','',280)+
 '<p>Opens a new storyboard. The current edit remains in Undo. No upload is scheduled.</p>'+(p.engine==='Gemini Flash-Lite'?check('consentAI','Send this non-confidential brief to Google’s unbilled service for generation.',false):'')+'<p role="status" id="briefState"></p>'+btn('buildStory','Build storyboard','blue'))
 on('buildStory',async()=>{
  $('buildStory').disabled=true
  try{
   const topic=$('bTopic').value.trim(),industry=$('bIndustry').value.trim(),f=$('bFormat').selectedIndex,manual=$('bScript').value.trim(),context=$('bLocal').value.trim()
   if(!topic&&!manual&&p.mode==='Manual topic')throw Error('Enter a topic or a script.')
   let url=$('bUrl').value.trim()
   if(url){const u=new URL(url.includes('://')?url:'https://'+url);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error('Use a public URL without account credentials.');url=u.origin}
   const draft=makeProject(industry,topic,manual,url,f)
   if(!manual&&p.engine==='Gemini Flash-Lite'){
    if(!$('consentAI').checked)throw Error('Consent required. Use Local stories for an offline draft.')
    setMsg('briefState','Generating script…')
    const answer=await service('gemini','generate',{consent:true,brief:JSON.stringify({topic,industry,format:formats[f],context,language:p.language})})
    if(!answer.draft)throw Error('Connect an unbilled key in Settings.')
    draft.scenes.forEach((s,i)=>Object.assign(s,{title:answer.draft.scenes[i].title,caption:answer.draft.scenes[i].caption}))
    draft.seo=String(answer.draft.seo||draft.name).slice(0,100);draft.tags=String(answer.draft.tags||'').slice(0,450)
   }else if(!manual&&context){draft.scenes[0].caption=(context+' · '+draft.scenes[0].caption).slice(0,125)}
   draft.slot={...r,zone:p.zone};draft.localContext=context;draft.theme=p.theme
   const total=draft.scenes.reduce((a,s)=>a+s.d,0)
   draft.scenes.forEach(s=>s.d=Math.min(30,Math.max(2,Math.round(s.d*p.seconds/total*10)/10,Math.ceil(s.caption.split(/\s+/).length/3))))
   if(!$('buildStory'))return
   await useProject(draft);studioPage('Editor')
  }catch(e){setMsg('briefState',safeText(e));if($('buildStory'))$('buildStory').disabled=false}
 })
}
function queueScreen(){
 const p=settings(),local=kinds.includes(precise)
 $('deskContent').innerHTML=view('Render queue','This browser or an authorized PC must stay awake.',btn('enqueue',icon('plus')+'Queue current edit','blue'))+
 card('Render availability','<p>'+pill(local?'Smooth WebM ready':kinds.length?'Real-time export only':'No browser encoder',kinds.length?'ok':'')+' '+pill('PC · manual handoff')+'</p><p>Queue snapshots stay encrypted here. For MP4, save a job, run the worker on your PC, then import its receipt and movie. No background PC connection is assumed.</p><code>node worker/render.mjs --health</code><code>node worker/render.mjs job.motion.json</code>'+btn('pauseJobs',p.paused?'Resume queue':'Pause queue'))+
 card('Jobs','<div id="jobList"></div>')+card('Website capture','<p>Use Media in the editor for an authorized tab. For a PC capture, run the command below on a website you control and import the resulting files.</p><code>node worker/capture.mjs https://your-site.example --authorized</code>')
 if(!desk.jobs.length)$('jobList').innerHTML=empty('Queue is empty','Queue the open project to preserve its script, assets and timing.')
 on('enqueue',()=>enqueue());act('pauseJobs',async()=>{p.paused=!p.paused;await commitDesk();queueScreen()})
 for(const j of desk.jobs){
  const box=document.createElement('div');box.className='job'
  box.innerHTML='<b>'+esc(j.title)+'</b>'+pill(j.state)+'<small>'+new Date(j.when).toLocaleString()+' · '+j.tries+'/3 attempts</small><p>'+esc(j.reason||'')+'</p>'
  function action(name,fn,disabled=false){const b=document.createElement('button');b.textContent=name;b.disabled=disabled;b.onclick=async()=>{try{await fn()}catch(e){setMsg('jobError',safeText(e));toast(safeText(e))}};box.append(b)}
  const snapshot=()=>getSecret('job/'+j.id)
  action('Open edit',async()=>{await useProject(await snapshot());studioPage('Editor')})
  if(j.state!=='Complete'){
   action('Render here',async()=>{
    if(p.paused||j.tries>=3)return
    await useProject(await snapshot());studioPage('Editor');renderJob=j.id;exportMenu()
   },p.paused||j.tries>=3||!kinds.length)
   action('Save PC job',async()=>{
    const s=await snapshot()
    if(!s.voice)throw Error('Add narration and queue a new version first.')
    if(s.scenes.some(s=>s.media?.data.startsWith('data:video')))throw Error('Render video clips here, then convert WebM with the worker.')
    download(new Blob([JSON.stringify(s)],{type:'application/json'}),'job.motion.json')
    j.state='Awaiting PC';await commitDesk();queueScreen()
   },p.paused)
   action('Import PC result',()=>importMovie(j),p.paused)
  }
  $('jobList').append(box)
 }
}
async function enqueue(){
 if(locked||busy)return
 try{
  const id=crypto.randomUUID(),copy=structuredClone(project)
  await ensureSpace(jsonBytes(copy).length)
  await putSecret('job/'+id,copy)
  desk.jobs.unshift({id,when:Date.now(),title:project.name,tries:0,state:'Queued',ref:project.slot?.ref||''})
  await commitDesk();studioPage('Queue')
 }catch(e){toast(safeText(e))}
}
async function jobFinished(id,reason=''){
 const j=desk.jobs.find(j=>j.id===id)
 if(!j)return
 j.state=reason?'Failed':'Complete';j.reason=reason
 if(id===renderJob)renderJob=null
 await commitDesk()
}
async function ensureSpace(cost){
 const est=await navigator.storage?.estimate?.()
 if(est?.quota&&est.usage+cost*1.2>est.quota*.9)throw Error('Storage guard · keep 10% free. Download backups before making space.')
}
function importMovie(j){
 modal('Import PC render','<p>Select the original receipt.json and movie.mp4 together. Both file fingerprints must match the encrypted job.</p><input type="file" multiple id="returned" accept=".json,.mp4"><p id="verification"></p>'+btn('verifyMovie','Verify & save','blue'))
 on('verifyMovie',async()=>{
  const [m,r]=['.mp4','.json'].map(ext=>Array.from($('returned').files).find(f=>f.name.endsWith(ext)))
  try{
   if(!m||!r||r.size>20000||m.size>200*1048576)throw Error('Choose a receipt and MP4 up to 200 MB.')
   $('verifyMovie').disabled=true;setMsg('verification','Checking both files…')
   const receipt=JSON.parse(await r.text()),s=await getSecret('job/'+j.id)
   if(receipt.inputSHA256!==await hashOf(s)||receipt.outputSHA256!==await hashOf(m))throw Error('Receipt does not match this job and video.')
   const v=document.createElement('video'),url=URL.createObjectURL(m)
   try{await new Promise((ok,no)=>{v.onloadedmetadata=ok;v.onerror=()=>no(Error('This browser cannot decode the MP4.'));v.src=url})
    if(v.videoWidth!==1080||v.videoHeight!==1920||Math.abs(v.duration-s.scenes.reduce((a,b)=>a+b.d,0))>.25)throw Error('Unexpected size or duration.')
    await storeRender(m,'movie.mp4',v.duration,s,j.id)
   }finally{URL.revokeObjectURL(url)}
  }catch(e){setMsg('verification',safeText(e));if($('verifyMovie'))$('verifyMovie').disabled=false}
 })
}
let galleryDay='',thumbURLs=[],watcher
function releaseThumbs(){
 watcher?.disconnect()
 for(let url of thumbURLs)URL.revokeObjectURL(url)
 thumbURLs=[]
}
async function videoFile(id){
 const data=await storage('videos','get',id)
 if(!data)throw Error('This video is no longer in this browser.')
 const meta=JSON.parse(readUTF.decode(await unseal(data.meta,'info/'+id)))
 return new Blob([await unseal(data.video,'video/'+id)],{type:meta.type})
}
async function gallery(){
 releaseThumbs()
 const ids=(await storage('videos','getAllKeys')).reverse(),local=desk.items.filter(v=>ids.includes(v.id))
 if(page!=='Review')return
 const rows=local.filter(v=>!galleryDay||galleryDay===v.meta.date)
 $('deskContent').innerHTML=view('Review room','Review by planned date. Approved versions stay private.',btn('allLibrary','All saved videos'))+
 '<div class="between filter"><input aria-label="Review date" type="date" id="filterDay" value="'+galleryDay+'">'+btn('clearFilter','All dates')+'</div><div id="screenings" class="screenings"></div>'
 on('allLibrary',library);on('clearFilter',()=>{galleryDay='';gallery()});$('filterDay').onchange=e=>{galleryDay=e.target.value;gallery()}
 if(!rows.length)$('screenings').innerHTML=empty('No versions for review','Export a movie to start review. Earlier exports are under All saved videos.')
 watcher=new IntersectionObserver(entries=>entries.forEach(async({target,isIntersecting})=>{
  if(!isIntersecting||target.hasAttribute('src'))return
  watcher.unobserve(target)
  try{const file=await videoFile(target.dataset.key);if(!target.isConnected)return
   const url=URL.createObjectURL(file);thumbURLs.push(url);target.src=url+'#t=0.7'
  }catch{target.replaceWith('Preview unavailable')}
 }))
 for(const v of rows){
  const tile=document.createElement('section');tile.className='sheet screening'
  tile.innerHTML='<video muted playsinline controls preload="metadata"></video><div>'+pill(v.status,v.status==='Approved'?'ok':'')+'<h3>'+esc(v.meta.title)+'</h3><p>'+esc(fmtDay(v.meta.date))+' · '+smallTime(v.meta.time)+'<br>'+esc(v.meta.zone)+'<br>'+esc(v.meta.platform)+'</p><button>Review version</button></div>'
  $('screenings').append(tile);const video=tile.querySelector('video');video.dataset.key=v.id;watcher.observe(video)
  tile.querySelector('button').onclick=()=>review(v)
 }
}
async function review(v){
 try{
 clearPlayer();stop();document.querySelectorAll('#desk video').forEach(x=>x.pause())
 const file=await videoFile(v.id),snap=await getSecret('version/'+v.id)
 if(await hashOf(file)!==v.meta.sha||await hashOf(snap)!==v.projectHash)throw Error('Verification failed. Export a new version.')
 const m=v.meta,signature=await hashOf({meta:m,project:v.projectHash})
 if(v.approval&&signature!==v.approval){v.approval=null;v.status='In review';await commitDesk()}
 archiveURL=URL.createObjectURL(file)
 const zoneSet=Array.from(new Set([m.zone,...zones]))
 modal('Review version',pill(v.status)+'<video id="archivePlayer" playsinline controls src="'+archiveURL+'"></video><p>'+esc(v.name)+' · '+v.seconds.toFixed(1)+'s · '+m.sha.slice(0,12)+'…</p>'+
 '<div class="pair"><a download="'+esc(v.name)+'" href="'+archiveURL+'">Download video</a>'+btn('saveSnapshot','Project file')+'</div>'+
 '<details><summary>Script and version history</summary>'+snap.scenes.map(s=>'<p>'+esc(s.narration??s.caption)+'</p>').join('')+v.history.map(h=>'<p>'+esc(h.status+' · '+new Date(h.at).toLocaleString()+' · '+h.meta.title)+'</p>').join('')+'</details>'+
 input('seoTitle','Title',m.title,100)+area('seoCopy','Final description / caption',m.description,1500)+input('seoTags','Tags',m.tags,450)+grid(input('seoDate','Date',m.date,10,'type="date"'),input('seoTime','Slot',m.time,5,'type="time"'))+
 select('seoZone','Time zone',zoneSet,m.zone)+select('seoPlatform','Platform',platforms,m.platform)+select('seoAI','AI disclosure',['Review needed','Disclose synthetic media','Disclosure not required after review'],m.disclosure)+
 check('seen','I reviewed the complete video and mobile layout.',false)+check('heard','I checked narration, sync and audio levels.',false)+check('licensed','I verified commercial rights for every asset and voice.',false)+check('facts','I verified claims, CTA and platform disclosure.',false)+
 '<p id="reviewMessage">Editing metadata cancels approval. Approval does not upload anything.</p>'+btn('saveMeta','Save metadata')+btn('approve',offlineSite?'Simulate approval':'Approve exact version','blue')+btn('reject','Reject & edit')+btn('simulate','Test publish gate')+btn('submitTeam','Share metadata with team'))
 const read=()=>({title:$('seoTitle').value.trim(),description:$('seoCopy').value.trim(),tags:$('seoTags').value.trim(),date:$('seoDate').value,time:$('seoTime').value,zone:$('seoZone').value,platform:$('seoPlatform').value,disclosure:$('seoAI').value,sha:m.sha})
 async function update(status){
  const next=read(),checks={playback:$('seen').checked,audio:$('heard').checked,rights:$('licensed').checked,claims:$('facts').checked}
  if(!next.date||!next.time||!next.title)throw Error('Choose a title, date and time.')
  const approve=status==='Approved'
  if(approve&&!canApprove(next,checks))throw Error('Complete all checks, description and AI disclosure first.')
  if(approve&&next.date+' '+next.time<=Object.values(localParts(new Date(),next.zone)).join(' '))throw Error('This slot has passed or started. Choose a future time yourself.')
  const sig=await hashOf({meta:next,project:v.projectHash})
  v.history.push({at:Date.now(),meta:v.meta,status:v.status,approval:v.approval})
  v.meta=next;v.ref=next.date+'/'+next.time+'/'+next.zone;v.status=approve&&offlineSite?'Simulated':status;v.approval=approve?sig:null;v.checks=checks
  await commitDesk()
 }
 function bind(id,fn){on(id,async()=>{try{await fn()}catch(e){setMsg('reviewMessage',safeText(e))}})}
 bind('saveMeta',async()=>{await update('In review');studioPage('Review')})
 bind('approve',async()=>{await update('Approved');studioPage('Review');toast(offlineSite?'Simulation only':'Approved locally · no upload')})
 bind('reject',async()=>{await update('Rejected');await useProject(snap);studioPage('Editor')})
 bind('simulate',async()=>{
  const now=read()
  const simulated=new Set(desk.simulated||[])
  const result=mockDispatch({...v,status:v.status==='Simulated'?'Approved':v.status,meta:now,signature:await hashOf({meta:now,project:v.projectHash})},v.approval,simulated,new Date())
  desk.simulated=Array.from(simulated);await commitDesk()
  setMsg('reviewMessage',result)
 })
 bind('submitTeam',async()=>{
  if(JSON.stringify(m)!==JSON.stringify(read()))throw Error('Save the revised metadata first.')
  if(!confirm('Send this version’s script, metadata and fingerprints to invited team members? No video will be uploaded.'))return
  await teamRequest('submit',{hash:m.sha,details:{...m,projectHash:v.projectHash,script:snap.scenes.map(s=>s.narration??s.caption)}})
  setMsg('reviewMessage','Shared this exact version with the team.')
 })
 on('saveSnapshot',()=>download(new Blob([JSON.stringify(snap)],{type:'application/json'}),'version.motion.json'))
 }catch(e){toast(safeText(e))}
}
const zones=Intl.supportedValuesOf?['UTC','Asia/Kolkata',...Intl.supportedValuesOf('timeZone').filter(t=>t!=='Asia/Kolkata')]:['Asia/Kolkata','UTC','Asia/Dubai','Europe/London','America/New_York']
const platforms=['YouTube + Instagram','YouTube','Instagram']
async function service(provider,action,payload={}){
 if(offlineSite)throw Error('This integration needs the private hosted app.')
 const endpoint=['Drive','YouTube','Instagram'].includes(provider)?'connections':'services'
 const res=await fetch('/.netlify/functions/'+endpoint,{method:'POST',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json','X-Motion-Service':'1'},body:JSON.stringify({action,provider,...payload})})
 if(res.ok&&res.headers.get('content-type')?.startsWith('audio/'))return res.blob()
 const v=await res.json().catch(()=>({}))
 if(!res.ok)throw Error(v.error||'HTTP '+res.status)
 return v
}
function settingsScreen(){
 const p=settings()
 $('deskContent').innerHTML=view('Settings','Saved encrypted in this browser. No schedule runs automatically.',btn('savePrefs','Save settings','blue'))+
 '<div class="settingsGrid">'+card('Production schedule',grid(input('numDaily','Videos per day',p.count,2,'type="number" min="1" max="12"'),input('createAt','Creation reminder',p.create,5,'type="time"'))+select('tz','Time zone',zones,p.zone)+input('times','Slots in order · 24-hour, comma separated',p.slots.join(', '),100)+grid(input('durationPref','Target seconds',p.seconds,3,'type="number" min="10" max="180"'),select('dimension','Direction',['Alternate 2D / 3D','2D','3D'],p.dimension))+select('channels','Publishing targets',platforms,p.platform)+check('suspend','Pause render queue',p.paused)+'<small>Planning only. Owner review is mandatory. Missed slots remain missed.</small>')+
 card('Story and voice',grid(select('strategy','Topics',['Automatic suggestions','Manual topic'],p.mode),select('engine','Writer',['Local stories','Gemini Flash-Lite'],p.engine))+input('fixedTopic','Manual topic',p.topic,80)+input('localMarket','Local context',p.context,65)+select('storyFormat','Format',['Daily rotation',...formats],p.format)+grid(input('lang','Script language',p.language,40),select('theme','Title accent',['Royal blue','Deep royal','Cobalt'],p.theme))+grid(select('vox','English Kokoro voice',['am_michael','am_adam','bm_george'],p.voice),select('speed','Pace',['0.95','1.05','1.15'],p.pace))+grid(input('char','Character',p.character,40),input('mood','Emotion',p.emotion,40),input('age','Age range',p.age,30),input('gender','Gender',p.gender,30))+input('fishID','Authorized Fish voice ID · testing only',p.fishVoice,32)+'<small>Local scripts are English templates. Casting notes guide the speaker. For other languages or character performances, import an authorized recording.</small>')+
 card('Connected services','<div id="providers"></div><small>Only use keys for unbilled projects. Google may review unpaid data. Never submit personal or client details. Fish free audio stays outside exports. Exact remaining quota is unavailable without provider data.</small>')+
 card('Worker and storage','<p>Browser · '+esc(kinds.join(' / ')||'Checking codecs')+'</p><p id="storageInfo">Checking local storage…</p><p>PC mode · manual handoff. Run the health check in Queue. Sleeping devices cannot render.</p><p>Supabase and hosting usage are not connected to this meter. Cloud media uploads are disabled.</p>'+btn('workerLink','Open queue')+btn('accountLink','Team login'))+
 card('Publishing and Drive','<p>Connect a professional account for access tests. Uploads and scheduling are disabled.</p><div id="socials"></div><p>Save edits before consent. Returning from a provider locks your studio. No campaign switch is active.</p>')+'</div><p id="prefState" role="status"></p>'
 for(const name of ['YouTube','Instagram','Drive']){
  const el=document.createElement('div');el.className='provider'
  el.innerHTML='<b>'+name+'</b><small id="'+name+'State">Checking…</small>'+btn(name+'Manage','Manage')
  $('socials').append(el)
  service(name,'status').then(x=>setMsg(name+'State',x.message)).catch(e=>setMsg(name+'State',safeText(e)))
  on(name+'Manage',()=>{
   const permission={YouTube:'View your YouTube channel and upload videos',Instagram:'Read professional account details and publish media',Drive:'Read and manage only files opened with or created by this app'}[name]
   modal(name+' access','<p>'+permission+'. Consent is separate from publication approval. This build only checks access. Removing the stored grant disconnects this app. Revoke the authorization separately in your provider account.</p>'+btn('oauthGo','Connect or replace','blue')+btn('oauthTest','Test access')+btn('oauthDrop','Disconnect')+'<p role="status" id="oauthState"></p>')
   for(const [id,action] of [['oauthGo','start'],['oauthTest','test'],['oauthDrop','disconnect']])on(id,async()=>{
    if(action==='disconnect'&&!confirm('Remove the stored '+name+' grant?'))return
    if(action==='start'&&!confirm('Leave Motion Forge for '+name+' consent? Save your work first.'))return
    const control=$(id);control.disabled=true;setMsg('oauthState','Checking private connection…')
    try{
     const x=await service(name,action)
     if(x.target){await persistProject(++rev);await saveDesk;if($('saved').textContent==='Save project file')throw Error('Save your project before connecting.');location.assign(x.target);return}
     setMsg('oauthState',x.message);setMsg(name+'State',x.message)
    }catch(err){setMsg('oauthState',safeText(err))}finally{control.disabled=false}
   })
  })
 }
 on('workerLink',()=>studioPage('Queue'));on('accountLink',teamLogin)
 navigator.storage?.estimate?.().then(x=>setMsg('storageInfo','Browser storage · '+(x.usage/1048576).toFixed(1)+' MB used of '+(x.quota/1048576).toFixed(0)+' MB estimated. Saves stop at 90%.')).catch(()=>setMsg('storageInfo','Storage estimate unavailable.'))
 if(!navigator.storage?.estimate)setMsg('storageInfo','Storage estimate unavailable.')
 for(const [provider,label] of [['gemini','Gemini 3.1 Flash-Lite'],['fish','Fish s3-pro-free']]){
  const el=document.createElement('div');el.className='provider'
  el.innerHTML='<b>'+label+'</b><small id="'+provider+'Message">Checking…</small>'+btn(provider+'Manage','Manage')
  $('providers').append(el)
  service(provider,'status').then(x=>setMsg(provider+'Message',x.stored?'Key •••• saved':'No key saved')).catch(e=>setMsg(provider+'Message',safeText(e)))
  on(provider+'Manage',()=>manage(provider,label))
 }
 on('savePrefs',async()=>{
  const val=id=>$(id).value.trim(),count=+val('numDaily'),slots=val('times').split(',').map(x=>x.trim()),seconds=+val('durationPref')
  if(!Number.isInteger(count)||count<1||count>12||count!==slots.length||slots.some((x,i)=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(x)||i>0&&x<=slots[i-1])||!val('createAt'))return toast('Use 1–12 ordered, distinct HH:MM slots matching your count.')
  if(!Number.isInteger(seconds)||seconds<10||seconds>180||!val('lang')||!/^([a-f0-9]{32})?$/i.test(val('fishID')))return toast('Check duration, language and voice ID.')
  const old=desk.prefs
  desk.prefs={...old,count,slots,seconds,paused:$('suspend').checked}
  for(const [key,id] of Object.entries({create:'createAt',zone:'tz',mode:'strategy',dimension:'dimension',language:'lang',voice:'vox',pace:'speed',theme:'theme',platform:'channels',topic:'fixedTopic',context:'localMarket',format:'storyFormat',engine:'engine',character:'char',emotion:'mood',age:'age',gender:'gender',fishVoice:'fishID'}))desk.prefs[key]=val(id)
  try{await commitDesk();batchDay=today().day;toast('Settings saved · existing versions unchanged')}catch{desk.prefs=old}
 })
}
function manage(provider,label){
 modal(label,'<p>Hosted owner only. Use a free-only project. Saving replaces the previous key. Remove deletes the stored copy. Revoke the original at the provider.</p>'+input('serviceKey','New key','',512,'type="password" autocomplete="off"')+check('freeOnly','I verified no billing and consent to this request.',false)+(provider==='fish'?area('audition','Personal test text','A quiet morning in the hills.',240):'')+btn('saveKey','Save or replace','blue')+btn('testKey',provider==='fish'?'Audition free model':'Test model access')+btn('dropKey','Remove key')+'<p id="serviceStatus" role="status"></p><div id="audioTest"></div>')
 for(const [id,cmd] of [['saveKey','save'],['testKey','test'],['dropKey','disconnect']])on(id,async()=>{
  if(cmd==='disconnect'&&!confirm('Remove this saved key from Motion Forge?'))return
  const key=$('serviceKey').value.trim();$('serviceKey').value=''
  if(cmd!=='disconnect'&&!$('freeOnly').checked)return setMsg('serviceStatus','Confirm the free-only project first.')
  try{
   $(id).disabled=true;setMsg('serviceStatus','Contacting the private service…')
   const res=await service(provider,cmd,{key:cmd==='save'?key:undefined,consent:true,text:$('audition')?.value,voice:settings().fishVoice})
   if(!$('serviceStatus'))return
   if(res instanceof Blob){clearPlayer();archiveURL=URL.createObjectURL(res);$('audioTest').innerHTML='<audio controls src="'+archiveURL+'"></audio>';setMsg('serviceStatus','Personal test only.')}
   else setMsg('serviceStatus',res.accessible?'Model accessible. Billing and quota not verified.':res.stored?'Stored on server.':'No key stored.')
   if(page==='Settings')setMsg(provider+'Message',cmd==='disconnect'?'No key saved':res.stored?'Key •••• saved':'Check provider quota directly.')
  }catch(e){setMsg('serviceStatus',safeText(e))}finally{if($(id))$(id).disabled=false}
 })
}
function insights(){
 const opts=desk.items.map((x,i)=>(i+1)+' · '+x.meta.title)
 $('deskContent').innerHTML=view('Insights','Use verified native reports at 24 or 48 hours. Missing metrics stay blank.')+
 (opts.length?card('Record a native snapshot',select('statItem','Video',opts,opts[0])+grid(select('statSite','Platform',['YouTube','Instagram'],'YouTube'),select('statAge','Window',['24 h','48 h'],'24 h'))+input('statID','Native post ID','',120)+grid(...['Views','Reach','Retention %','Engagements','Inquiries','Qualified leads'].map((n,i)=>input('metric'+i,n,'',15,'type="number" min="0"')))+check('verifiedStat','Copied from a verified report or inquiry log.',false)+btn('saveStat','Record snapshot','blue')):empty('No measured videos','Your exported versions will appear here. No sample performance is shown.'))+'<div id="trends"></div>'
 const peak=Math.max(1,...desk.metrics.map(x=>x.views||0))
 for(const v of desk.metrics){
  const div=document.createElement('section');div.className='sheet'
  div.innerHTML='<b>'+esc(v.title)+'</b><p>'+esc(v.site+' · '+v.age+' · '+v.native)+' · Manual entry</p>'+(v.views!==null?'<div class="chartBar"><span style="width:'+v.views/peak*100+'%"></span></div>':'')+
  '<p>'+['views','reach','retention','engagements','inquiries','leads'].filter(k=>v[k]!=null).map(k=>esc(k)+' '+v[k]+(k==='retention'?'%':'')).join(' · ')+'</p><b>'+esc(v.views===null&&!v.leads?'Views unavailable':styleAdvice(v))+'</b>'
  $('trends').append(div)
 }
 if(opts.length)act('saveStat',async()=>{
  const item=desk.items[$('statItem').selectedIndex],site=$('statSite').value,age=$('statAge').value,native=$('statID').value.trim()
  const nums=Array.from({length:6},(_,i)=>$('metric'+i).value===''?null:+$('metric'+i).value)
  if(!native||!$('verifiedStat').checked||nums.every(x=>x===null)||nums.some((x,i)=>x!==null&&(x<0||!Number.isFinite(x)||(i===2?x>100:!Number.isInteger(x)))))throw Error('Check the post ID, metrics and source.')
  let [views,reach,retention,engagements,inquiries,leads]=nums
  desk.metrics.unshift({id:item.id,title:item.meta.title,site,age,native,views,reach,retention,engagements,inquiries,leads})
  await commitDesk();insights()
 })
}
async function teamRequest(action,body={}){
 if(offlineSite)throw Error('Team sign-in requires the private Netlify site.')
 const res=await fetch('/.netlify/functions/team',{method:'POST',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json','X-Motion-Team':'1'},body:JSON.stringify({action,...body})})
 const data=await res.json().catch(()=>({}))
 if(!res.ok)throw Error(data.error||'Team session unavailable · HTTP '+res.status)
 return data
}
function teamLogin(){
 if(offlineSite){if(locked)setMsg('accessState','Team access is on the private Netlify site.');else toast('Team access is on the private Netlify site.');return}
 modal('Team space','<p>Invite-only Supabase account. The owner vault remains separate. Never enter the owner vault password here.</p>'+input('tMail','Invited email','',254,'type="email" autocomplete="username"')+input('tPass','Team password','',256,'type="password" autocomplete="current-password"')+btn('tLogin','Sign in','blue')+'<details><summary>Accept an invitation</summary><p>Enter the invitation token from your email and choose a team password of at least 15 characters above.</p>'+input('tToken','Invitation token','',512,'type="password" autocomplete="off"')+btn('tAccept','Accept invitation')+'</details>'+btn('resumeTeam','Open signed-in team space')+'<p id="tStatus"></p>')
 for(const [id,cmd] of [['tLogin','login'],['tAccept','invite'],['resumeTeam','list']])on(id,async()=>{
  const data={email:$('tMail').value.trim(),password:$('tPass').value,token:$('tToken').value}
  $('tPass').value=$('tToken').value=''
  setMsg('tStatus','Checking team access…')
  try{const answer=await teamRequest(cmd,cmd==='list'?{}:data);if($('tStatus'))teamBoard(answer)}catch(e){setMsg('tStatus',safeText(e))}
 })
}
function teamBoard(data){
 const {role,versions,decisions,jobs}=data
 modal('Team space',pill(role)+'<p>Private metadata only. Use the encrypted local copy to play a matching movie. No native upload is connected.</p>'+btn('tOut','Sign out of team space')+
 (role!=='viewer'?input('taskTitle','Request a render','',120)+btn('requestJob','Add team job'):'')+
 '<p id="teamNote"></p><h3>Job requests</h3>'+jobs.map(j=>'<p>'+esc(j.title)+' · '+esc(j.stage)+'</p>').join('')+'<h3>Latest versions</h3><div id="teamVersions"></div>')
 on('tOut',async()=>{try{await teamRequest('logout');hide()}catch(e){setMsg('teamNote',safeText(e))}})
 async function command(action,body){try{teamBoard(await teamRequest(action,body))}catch(e){setMsg('teamNote',safeText(e))}}
 if($('requestJob'))on('requestJob',()=>command('queue',{title:$('taskTitle').value.trim()}))
 for(const v of versions){
  const el=document.createElement('div'),m=v.details
  const match=desk.items.find(i=>i.meta.sha===v.file_sha&&i.projectHash===m.projectHash&&Object.keys(i.meta).every(k=>i.meta[k]===m[k]))
  el.className='job';el.innerHTML='<b>'+esc(m.title)+'</b>'+pill(decisions.find(d=>d.version_id===v.id)?.decision||'In review')+'<p>'+esc([m.description,m.tags,m.platform,m.date,m.time,m.zone,m.disclosure].join(' · '))+'</p><small>'+esc(v.file_sha)+'</small><details><summary>Script</summary><p>'+esc(String(m.script||''))+'</p></details>'
  if(match&&!locked){const b=document.createElement('button');b.textContent='Play local version';b.onclick=()=>review(match);el.append(b)}
  if(role==='owner'){
   for(let decision of ['approved','rejected']){
    if(decision==='approved'&&(!match||match.status!=='Approved'||locked))continue
    let b=document.createElement('button');b.textContent=decision==='approved'?'Confirm reviewed version':'Reject version'
    b.onclick=()=>{if(confirm('Record this version as '+decision+'? No upload.'))command('decide',{id:v.id,decision,checked:decision==='approved'})}
    el.append(b)
   }
  }
  $('teamVersions').append(el)
 }
 if(!versions.length)$('teamVersions').textContent='No team versions shared.'
}
on('accessTeam',teamLogin)
on('dashboard',()=>studioPage())
on('addQueue',enqueue)
