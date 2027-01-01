'use strict';
const $=id=>document.getElementById(id), on=(id,fn)=>$(id).onclick=fn;
const paths={
 folder:'M2 6q0-2 2-2h6l3 3h7q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM2 10h20',
 export:'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6', plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',portrait:'M6 3h12v18H6zM10 18h4',
 play:'M6 4v16l13-8z',pause:'M6 5h4v14H6zM14 5h4v14h-4z',prev:'M5 5v14M19 5 8 12l11 7z',next:'M19 5v14M5 5l11 7-11 7z',
 speaker:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',muted:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
 copy:'M8 8h13v13H8zM4 16H3V3h13v1',trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
 image:'M3 4h18v16H3zM4 17l6-6 4 4 3-3 4 4M16 8h.2v.2H16z',
 sliders:'M3 7h3m4 0h11M3 17h11m4 0h3M6 5h4v4H6zM14 15h4v4h-4z',audio:'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
 music:'M9 17V5l12-2v12M9 9l12-2M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 film:'M3 4h18v16H3zM8 4v16m8-16v16M3 9h5m-5 6h5m8-6h5m-5 6h5',undo:'M8 5 3 10l5 5M4 10h10q7 0 7 8',redo:'M16 5l5 5-5 5M20 10H10q-7 0-7 8',
 close:'M6 6l12 12M18 6 6 18',pen:'m4 16-1 5 5-1L21 7l-4-4zM14 6l4 4',save:'M5 13l4 4L19 7',
 drag:'M9 6h.3M9 12h.3M9 18h.3M15 6h.3M15 12h.3M15 18h.3',
 wand:'M3 18 17 4l3 3L6 21zM13 8l3 3M6 3v5M3.5 5.5h5M18 14v5m-2.5-2.5h5',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5'
};
function icon(name){return '<svg aria-hidden="true" viewBox="0 0 24 24"><path style="'+(['play','pause','prev','next'].includes(name)?'fill:currentColor':name==='drag'?'stroke-width:3':'')+'" d="'+paths[name]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)))
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=n=>String(n).padStart(2,'0'), clock=t=>num(Math.floor(t/60))+':'+num(Math.floor(t%60))
const btn=(id,name,cls='')=>'<button class="'+cls+'" id="'+id+'">'+name+'</button>'
const input=(id,label,value,max=55,attrs='')=>'<label>'+label+'<input id="'+id+'" maxlength="'+max+'" value="'+esc(value)+'" '+attrs+'></label>'
const area=(id,label,v,max=125)=>'<label>'+label+'<textarea rows="2" maxlength="'+max+'" id="'+id+'">'+esc(v)+'</textarea></label>'
const select=(id,label,opts,v)=>'<label>'+label+'<select id="'+id+'">'+opts.map(x=>'<option '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>'
const check=(id,label,v)=>'<label class="check"><input type="checkbox" id="'+id+'" '+(v?'checked':'')+'>'+label+'</label>'
let project=base(),sel=0,tabName='Edit',pos=0,playing=false,busy=false,muted=false,timer,db,rev=0,undo=[],redo=[]
let current=()=>project.scenes[sel]
function toast(msg){$('toast').hidden=false;$('toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4200)}
function modal(name,html){stop();$('result')?.pause();$('heading').textContent=name;$('content').innerHTML=html;$('modal').showModal()}
function hide(){studioCleanup?.();studioCleanup=null;$('modal').close();$('result')?.pause();$('content').replaceChildren()}
on('close',hide)
function openDB(){return new Promise(resolve=>{try{
 let r=indexedDB.open('motionforge-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('projects');r.onerror=()=>resolve();r.onsuccess=()=>resolve(r.result)
}catch{resolve()}})}
function save(){
 $('saved').textContent='Saving…';let ticket=++rev
 setTimeout(()=>{
 if(ticket!==rev)return
 let fail=()=>{$('saved').textContent='Use project file';$('saved').title='Local storage unavailable. Save a project file.'}
 try{const tx=db.transaction('projects','readwrite');tx.objectStore('projects').put(project,'latest');tx.oncomplete=()=>{if(ticket===rev)$('saved').innerHTML=icon('save')+'Saved locally'};tx.onabort=fail}catch{fail()}
 },350)
}
function checkpoint(){
 stop()
 // Imported assets are immutable. Keep references instead of copying megabytes per keystroke.
 undo.push({project:{...project,scenes:project.scenes.map(s=>({...s}))},sel})
 if(undo.length>15)undo.shift()
 redo=[];buttons()
}
function pruneMedia(){
 const active=[project,...undo.map(u=>u.project),...redo.map(u=>u.project)]
 const used=new Set(active.flatMap(p=>[p.music?.data,p.voice?.data,...p.scenes.map(s=>s.media?.data)]))
 for(const key of samples.keys())if(!used.has(key))samples.delete(key)
 for(const key of buffers.keys())if(!used.has(key))buffers.delete(key)
}
function buttons(){$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;$('del').disabled=project.scenes.length===1}
function restore(from,to){if(!from.length)return;stop();to.push({project,sel});({project,sel}=from.pop());refresh()}
on('undo',()=>restore(undo,redo));on('redo',()=>restore(redo,undo))
function choose(i,t=null){
 stop();sel=clamp(i,0,project.scenes.length-1);pos=clamp(t??(start(sel)+(sel?.72:0)),0,duration());highlight();paint();panel()
}
function highlight(){
 for(let id of ['scenes','clips'])Array.from($(id).children).forEach((b,i)=>b.classList.toggle('active',sel===i))
 $('sname').textContent='Scene '+num(sel+1)
}
function paint(){
 const [i,t]=locate(pos);videoSync(i,t);draw($('preview'),i,t)
 $('now').textContent=clock(pos);$('needle').style.left='min(calc(100% - 2px),'+100*pos/duration()+'%)'
 if(playing&&i!==sel){sel=i;highlight();if(!busy)panel()}
 if(playing){let a=pos/duration()*$('tracks').clientWidth;if(a>$('scroll').scrollLeft+$('scroll').clientWidth||a<$('scroll').scrollLeft)$('scroll').scrollLeft=a}
}
function refresh(){stop();pruneMedia();pos=start(sel)+(sel?.72:0);timeline();panel();paint();save()}
function timeline(){
 $('title').innerHTML='<span>'+esc(project.name)+'</span>'+icon('pen')
 $('count').textContent=project.scenes.length;$('length').textContent=clock(duration())
 $('scenes').replaceChildren();$('clips').replaceChildren()
 project.scenes.forEach((s,i)=>{
  let b=document.createElement('button');b.className='scene';b.draggable=true
  b.innerHTML='<span class="num">'+num(i+1)+'</span><canvas width="90" height="160"></canvas><span><b>'+esc(s.name)+'</b><small>'+s.d.toFixed(1)+'s</small></span>'+icon('drag')
  $('scenes').append(b);b.onclick=()=>choose(i)
  b.ondragstart=e=>e.dataTransfer.setData('text/plain','scene'+i);b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();let v=e.dataTransfer.getData('text/plain');if(/^scene\d+$/.test(v))reorder(+v.slice(5),i)}
  let clip=document.createElement('button');clip.style.flex=s.d;clip.title=s.name
  clip.innerHTML='<canvas width="396" height="120"></canvas><span>'+num(i+1)+' · '+esc(s.name)+'</span>'
  $('clips').append(clip);clip.onclick=e=>choose(i,start(i)+clamp((e.clientX-clip.getBoundingClientRect().left)/clip.offsetWidth,0,.999)*s.d)
  thumb(i)
 })
 let ticks=Math.min(Math.floor(duration()),$('tracks').offsetWidth<550?4:8)
 $('ticks').innerHTML=Array.from({length:ticks+1},(_,i)=>'<span>'+clock(Math.round(duration()*i/ticks))+'</span>').join('')
 wave();buttons();highlight()
}
function thumb(i){
 let a=$('scenes').children[i]?.querySelector('canvas'),b=$('clips').children[i]?.querySelector('canvas')
 if(!a||!b)return;draw(a,i,project.scenes[i].d*.54);let c=b.getContext('2d')
 for(let j=0;j<6;j++){draw(a,i,project.scenes[i].d*(j+1)/7);c.drawImage(a,j*66,0,67,120)}
 draw(a,i,project.scenes[i].d*.55)
}
function reorder(i,j){if(j<0||j>=project.scenes.length||!project.scenes[i])return;checkpoint();project.scenes.splice(j,0,project.scenes.splice(i,1)[0]);sel=j;refresh()}
function insert(s){if(project.scenes.length>=24)return toast('24 scenes per project.');checkpoint();project.scenes.splice(++sel,0,s);tabName='Edit';refresh()}
on('copy',()=>insert({...current()}));on('add',()=>insert(scene('New scene','Your headline','Your caption','Kinetic text')))
on('del',()=>{checkpoint();project.scenes.splice(sel,1);sel=Math.min(sel,project.scenes.length-1);refresh()})
function panel(){
 document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',tabName===b.dataset.tab);b.onclick=()=>{tabName=b.dataset.tab;panel()}})
 if(tabName==='Media')return mediaPanel()
 if(tabName==='Audio')return audioPanel()
 const s=current()
 $('panel').innerHTML=input('headline','Headline',s.title,50)+area('caption','Animated caption',s.caption)+select('shot','Visual style',shots,s.shot)+'<div class="split">'+input('seconds','Duration (s)',s.d,5,'type="number" min="2" max="30" step=".5"')+select('transition','Transition',['Sweep','Fade','Cut'],s.transition)+'</div>'+input('label','Scene name',s.name,30)+'<div class="split">'+btn('earlier','Move earlier')+btn('later','Move later')+'</div>'+btn('site','Edit website details')+btn('newplan','Create storyboard','tinted')
 for(let [id,k] of Object.entries({headline:'title',caption:'caption',label:'name',shot:'shot',transition:'transition',seconds:'d'})){
  let el=$(id);el.onfocus=()=>checkpoint()
  el.oninput=()=>{stop();if(k==='d'&&(!el.value||el.value<2||el.value>30))return;s[k]=k==='d'?+el.value:el.value
   if(k==='caption'||k==='title'&&!s.caption)delete s.narration
   if(k==='shot'||k==='d'||k==='caption'&&pos-start(sel)<.65)pos=start(sel)+.85
   if(k==='shot'&&!s.media&&['Full frame','Phone frame'].includes(s.shot))toast('Add your screenshot or clip under Media.')
   if(k==='name'||k==='d')timeline();else thumb(sel);paint();save()}
  if(k==='d')el.onchange=()=>el.value=s.d
 }
 $('earlier').disabled=!sel;$('later').disabled=sel===project.scenes.length-1
 on('earlier',()=>reorder(sel,sel-1));on('later',()=>reorder(sel,sel+1));on('site',details);on('newplan',planner)
}
function details(){
 let keys={name:'Project title',brand:'Website name',topic:'Page headline',detail:'Selection',time:'Option',action:'Button',result:'Confirmation'}
 modal('Project & website',Object.entries(keys).map(([k,v])=>input('p'+k,v,project[k])).join('')+check('demo','Label all scenes as fictional',project.demo)+'<p>Only clear this for authorized portfolio footage. Concept screens always carry a demo label.</p>'+btn('update','Save details','blue'))
 on('update',()=>{checkpoint();for(let k in keys)project[k]=$('p'+k).value.trim()||project[k];project.demo=$('demo').checked;hide();refresh()})
}
on('title',details)
function planner(){
 modal('Create storyboard','<p>Offline planner · No API or credits. Start with a business, a topic, a script or a website address.</p>'+input('industry','Business or industry','',44,'placeholder="e.g. Lotus Salon"')+input('topic','Topic','',48,'placeholder="Evening appointments"')+select('format','Format',formats,formats[project.format])+area('script','Script · optional','',3000)+input('url','Website · reference only','',300,'placeholder="https://…"')+'<small>Only the public hostname is used. Import authorized screens under Media. Creating a storyboard replaces the current edit. Undo restores it.</small><p id="problem"></p>'+btn('go','Build scenes','blue wide')+'<h3>Today’s six ideas · IST</h3><div id="choices"></div>')
 for(let {v,f} of daily()){
  let b=document.createElement('button');b.innerHTML='<b>'+verticals[v][0]+' · '+verticals[v][10]+'</b><small>'+formats[f]+'</small>'
  b.onclick=()=>{$('industry').value=verticals[v][0];$('topic').value='';$('format').value=formats[f];$('script').value=$('url').value='';$('modal').scrollTop=0};$('choices').append(b)
 }
 on('go',async()=>{try{let [i,t,a,u]=['industry','topic','script','url'].map(id=>$(id).value.trim())
 if(!i&&!t&&!a&&!u)throw Error('Add a brief or choose an idea below.')
 if(u){let x=new URL(u.includes('://')?u:'https://'+u);if(!['https:','http:'].includes(x.protocol)||!x.hostname||x.username||x.password)throw Error('Use a public http or https URL.');u=x.origin}
 let next=makeProject(i,t,a,u,$('format').selectedIndex);if(next.music)await loadMedia(next.music,'audio')
 checkpoint();project=next;sel=0;tabName='Edit';hide();refresh()
 }catch(e){$('problem').textContent=e.message}})
}
on('plan',planner)
on('prev',()=>choose(Math.max(0,sel-1)));on('next',()=>choose(Math.min(project.scenes.length-1,sel+1)))
on('big',()=>$('stage').classList.toggle('large'))
on('mute',()=>{muted=!muted;$('mute').innerHTML=icon(muted?'muted':'speaker');if(monitor)monitor.gain.value=muted?0:1})
on('audTrack',()=>{tabName='Audio';panel()});on('vidTrack',()=>{tabName='Edit';panel()});on('wave',$('audTrack').onclick)
function seek(e){let r=$('tracks').getBoundingClientRect(),t=clamp((e.clientX-r.x)/r.width)*duration();choose(locate(t)[0],t)}
$('ticks').onpointerdown=e=>{$('ticks').setPointerCapture(e.pointerId);seek(e)}
$('ticks').onpointermove=e=>{if($('ticks').hasPointerCapture(e.pointerId))seek(e)}
$('zoom').oninput=()=>{$('tracks').style.width=100*$('zoom').value+'%';timeline();paint()}
for(let k of ['less','more'])on(k,()=>{$('zoom').value=+$('zoom').value+(k==='more'?.25:-.25);$('zoom').oninput()})
document.onkeydown=e=>{if($('modal').open||/INPUT|TEXTAREA|BUTTON|SELECT/.test(e.target.tagName))return
 if(e.key==='Escape')$('stage').classList.remove('large')
 if(e.code==='Space'){e.preventDefault();toggle()}
}
on('play',toggle);on('preview',toggle)
