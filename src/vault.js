// Team login authenticates hosted requests. Web Crypto unlocks the private files.
// The server receives only the ID and an encrypted key envelope, never the password.
const offlineSite=location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname)
const utf=new TextEncoder(), readUTF=new TextDecoder()
const random=n=>crypto.getRandomValues(new Uint8Array(n))
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
const bytes=s=>Uint8Array.from(s.match(/../g),v=>parseInt(v,16))
let vaultKey,settingUp=false,writing=Promise.resolve(),archiveURL=null,locked=true,archiving=0
const cipher=(iv,label)=>({name:'AES-GCM',iv,additionalData:utf.encode('MotionForge/v1/'+label)})
const jsonBytes=p=>utf.encode(JSON.stringify(p))
async function seal(data,label){
 const iv=random(12)
 return {iv,body:await crypto.subtle.encrypt(cipher(iv,label),vaultKey,data)}
}
async function unseal(obj,label){return crypto.subtle.decrypt(cipher(obj.iv,label),vaultKey,obj.body)}
async function derive(password,salt){
 const raw=await crypto.subtle.importKey('raw',utf.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,hash:'SHA-256',iterations:600000},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
function storage(store,method,...args){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(store,['get','getAllKeys'].includes(method)?'readonly':'readwrite')
  const r=tx.objectStore(store)[method](...args)
  tx.oncomplete=()=>resolve(r.result)
  tx.onabort=()=>reject(tx.error||Error('Storage unavailable'))
 })
}
function openDB(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open('motionforge-v1',2)
  r.onupgradeneeded=()=>{for(const name of ['projects','access','videos'])if(!r.result.objectStoreNames.contains(name))r.result.createObjectStore(name)}
  r.onblocked=()=>$('accessState').textContent='Close any older Motion Forge tabs and reload.'
  r.onerror=()=>reject(Error('Browser storage unavailable.'))
  r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)}
 })
}
async function account(action,email,record){
 if(offlineSite){
  if(action==='setup'){await storage('access','add',record,'owner');return {}}
  const saved=await storage('access','get','owner')
  return {setup:!saved,record:saved}
 }
 const res=await fetch('/.netlify/functions/vault',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json','X-Motion-Vault':'1'},body:JSON.stringify({action,email,record})})
 if(!res.ok)throw Error(res.status===409?'Setup changed. Reload to sign in.':res.status===403?'Check your login ID and Netlify owner account.':'Account unavailable. Reload and try again.')
 return res.json()
}
async function access(){
 $('scope').textContent=offlineSite?'Local profile':'Private Netlify site'
 try{
  if(!window.crypto?.subtle)throw Error('Use HTTPS or localhost.')
  db=await openDB()
  const status=await account('status')
  if(typeof status.setup!=='boolean')throw Error('Invalid response')
  settingUp=status.setup
  $('accessState').textContent=''
  $('confirmLabel').hidden=!settingUp
  $('accountConfirm').required=settingUp
  $('accountPass').autocomplete=settingUp?'new-password':'current-password'
  $('accessHeading').textContent=settingUp?'Set your password':'Welcome back'
  $('accessHint').textContent=(offlineSite?'This profile is separate from the hosted account. ':'Use your HAXIONTECH email. ')+(settingUp?'Choose at least 15 characters. Save it in a password manager. Lost passwords cannot recover encrypted files.':'Enter your password to unlock saved projects and videos.')
  $('enter').textContent=settingUp?'Create password & open':'Unlock studio'
  $('accessForm').hidden=false
 }catch(e){
  $('accessHeading').textContent='Studio locked'
  $('accessHint').textContent=offlineSite?'Enable browser storage and use a modern browser on localhost or open the HTML file.':'Sign in as the Netlify owner and allow browser storage, then reload. Your files have not been changed.'
  $('reopen').hidden=false
 }
}
on('reopen',()=>location.reload())
$('accessForm').onsubmit=async e=>{
 e.preventDefault()
 if($('enter').disabled||!locked)return
 const email=$('accountEmail').value.trim().toLowerCase(),pass=$('accountPass').value
 const message=$('accessState')
 if(pass.length<15||pass.length>256||!pass.trim()){message.textContent='Use at least 15 characters.';return}
 if(settingUp&&pass!==$('accountConfirm').value){message.textContent='The passwords do not match.';return}
 $('enter').disabled=true;message.textContent='Opening your studio…'
 try{
  let seed
  if(settingUp){
   const salt=random(16),iv=random(12),k=await derive(pass,salt)
   seed=random(32)
   const data=await crypto.subtle.encrypt(cipher(iv,'owner/'+email),k,seed)
   await account('setup',email,{salt:hex(salt),iv:hex(iv),data:hex(data)})
   settingUp=false
  }else{
   const {record}=await account('unlock',email)
   const k=await derive(pass,bytes(record.salt))
   seed=new Uint8Array(await crypto.subtle.decrypt(cipher(bytes(record.iv),'owner/'+email),k,bytes(record.data)))
  }
  vaultKey=await crypto.subtle.importKey('raw',seed,'AES-GCM',false,['encrypt','decrypt'])
  seed.fill(0)
  $('accessForm').reset()
  locked=false
  document.body.classList.remove('locked')
  await init()
  try{await startStudio()}catch(err){toast('Studio records unavailable. Editor remains open.')}
 }catch(err){
  if(locked){
   $('accountPass').value='';$('accountConfirm').value=''
   message.textContent=/^(Check your|Setup changed|Account unavailable)/.test(err.message)?err.message:'Could not unlock. Check your ID, password and connection.'
   $('enter').disabled=false
  }else toast('Unable to open the last project. Reload and try again.')
 }
}
function persistProject(ticket){
 writing=writing.then(async()=>{
  if(ticket!==rev||!vaultKey)return
  const data=await seal(jsonBytes(project),'latest')
  if(ticket!==rev)return
  await storage('projects','put',data,'latest')
  if(ticket===rev)$('saved').innerHTML=icon('save')+'Saved locally'
 }).catch(()=>{$('saved').textContent='Save project file';$('saved').title='Local save failed. Save a project file before leaving.'})
 return writing
}
function save(){
 if(locked||!vaultKey)return
 $('saved').textContent='Saving…'
 const ticket=++rev
 setTimeout(()=>{if(ticket===rev)persistProject(ticket)},500)
}
function clearPlayer(){
 $('archivePlayer')?.pause()
 if(archiveURL)URL.revokeObjectURL(archiveURL)
 archiveURL=null
}
$('modal').addEventListener('close',()=>{if(!$('modal').open)clearPlayer()})
on('lock',async()=>{
 if(locked||busy)return
 if(archiving){toast('Finishing the video save. Try again in a moment.');return}
 stop();locked=true
 $('accessForm').hidden=true;$('accessHeading').textContent='Locking…';$('accessHint').textContent='';$('accessState').textContent=''
 document.body.classList.add('locked')
 await saveDesk
 await persistProject(++rev)
 if($('saved').textContent==='Save project file'&&!confirm('Local save failed. Lock anyway and lose unsaved edits?')){
  locked=false;document.body.classList.remove('locked');return
 }
 vaultKey=null;db.close();location.reload()
})
window.addEventListener('pagehide',()=>{document.body.classList.add('locked');vaultKey=null})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('beforeunload',e=>{if(archiving||busy){e.preventDefault();e.returnValue=true}})
async function storeRender(blob,name,seconds,snapshot=structuredClone(project),job=renderJob){
 renderJob=null
 const state=document.createElement('p')
 state.id='archiveMsg';state.setAttribute('role','status');state.textContent='Saving encrypted video…'
 $('content').prepend(state);archiving++
 try{
  const id=Date.now()+'-'+hex(random(8))
  await ensureSpace(blob.size+jsonBytes(snapshot).length)
  const meta=await seal(jsonBytes({name,type:blob.type,seconds}),'info/'+id)
  const video=await seal(await blob.arrayBuffer(),'video/'+id)
  await storage('videos','add',{meta,video},id)
  state.textContent='Saved in Videos on this device.'
  try{
   await putSecret('version/'+id,snapshot)
   const item={id,name,seconds,ref:snapshot.slot?.ref||'',meta:versionData(snapshot,settings(),await hashOf(blob),today().day),status:'In review',history:[],projectHash:await hashOf(snapshot)}
   desk.items.unshift(item)
   await commitDesk()
   await jobFinished(job)
   if(state.isConnected){const b=document.createElement('button');b.textContent='Review version';b.onclick=()=>{studioPage('Review');review(item)};state.after(b)}
  }catch{await jobFinished(job,'Snapshot failed. Save the project separately.').catch(()=>{});state.textContent='Movie saved in Videos. Project snapshot failed. Save your project manually.'}
  if(!state.isConnected)toast(state.textContent)
 }catch{
  await jobFinished(job,'Storage failure. Download the output.')
  state.textContent='Video not saved. Storage may be full. Download it now.'
  if(!state.isConnected)toast(state.textContent)
 }finally{archiving--}
}
async function library(){
 clearPlayer()
 modal('Saved videos','<p>Finished exports save automatically in this browser. Clearing site data or closing a private window removes them. Download important videos for backup.</p><div id="archiveList">Loading…</div>')
 const list=$('archiveList')
 try{
  const ids=(await storage('videos','getAllKeys')).reverse()
  if(!list.isConnected)return
  list.textContent=ids.length?'':'No saved videos yet. Export a video to add it here.'
  ids.forEach((id,i)=>{
   const row=document.createElement('div');row.className='videoRow'
   const caption=document.createElement('b');caption.textContent='Export '+(ids.length-i)+' · '+new Date(Number(id.split('-')[0])).toLocaleString()
   const button=document.createElement('button');button.textContent='Open video'
   button.onclick=async()=>{
    button.disabled=true
    try{
     const data=await storage('videos','get',id)
     const meta=JSON.parse(readUTF.decode(await unseal(data.meta,'info/'+id)))
     const file=new Blob([await unseal(data.video,'video/'+id)],{type:meta.type})
     if(!list.isConnected)return
     clearPlayer();archiveURL=URL.createObjectURL(file)
     modal('Saved video','<video controls playsinline id="archivePlayer" src="'+archiveURL+'"></video><p>'+esc(meta.name)+' · '+meta.seconds.toFixed(1)+'s · '+(file.size/1048576).toFixed(1)+' MB</p><a class="blue wide" href="'+archiveURL+'" download="'+esc(meta.name)+'">Download video</a>'+btn('toLibrary','All videos')+btn('deleteVideo','Delete this saved copy'))
     on('toLibrary',library)
     on('deleteVideo',async()=>{
      if(!confirm('Permanently delete this saved copy from this browser?'))return
      try{await storage('videos','delete',id);desk.items=desk.items.filter(v=>v.id!==id);await storage('projects','delete','version/'+id);await commitDesk();library()}catch{toast('Could not delete the saved copy.')}
     })
    }catch{button.disabled=false;button.textContent='Unable to open this copy'}
   }
   row.append(caption,button);list.append(row)
  })
 }catch{list.textContent='Local video storage is unavailable.'}
}
on('library',library)
