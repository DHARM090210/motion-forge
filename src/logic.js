// Shared policy. No API calls or timers publish anything.
function productionDefaults(){
 return {count:6,create:'20:30',zone:'Asia/Kolkata',slots:['02:00','06:00','10:00','14:00','18:00','22:00'],mode:'Automatic suggestions',dimension:'Alternate 2D / 3D',seconds:35,language:'English',voice:'am_michael',pace:'1.05',theme:'Royal blue',platform:'YouTube + Instagram',topic:'',context:'India',format:'Daily rotation',paused:true,engine:'Local stories',character:'Business owner',gender:'Male',age:'Adult',emotion:'Confident',fishVoice:''}
}
function localParts(date,zone){
 const fields=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).map(x=>[x.type,x.value]))
 return {day:[fields.year,fields.month,fields.day].join('-'),time:fields.hour+':'+fields.minute}
}
function planSlots(pref,day){
 const n=Date.parse(day+'T00:00:00Z')/86400000
 const ideas=daily(n)
 return pref.slots.map((time,i)=>{
  let {v,f}=ideas[i%6];if(i>=6)f=(f+6)%formats.length
  if(pref.format!=='Daily rotation')f=formats.indexOf(pref.format)
  const row=verticals[v],kind=pref.dimension==='Alternate 2D / 3D'?(i%2?'3D':'2D'):pref.dimension
  return {day,time,ref:day+'/'+time+'/'+pref.zone,v,f,kind,topic:pref.mode==='Manual topic'?pref.topic:row[10],industry:row[0],hook:row[2]}
 })
}
function versionData(p,pref,hash,day){
 return {title:String(p.seo||p.name).slice(0,100),description:p.scenes.map(s=>s.caption).join(' ').slice(0,1500),tags:String(p.tags||[p.industry,p.topic,'HAXIONTECH'].join(', ')).slice(0,450),date:p.slot?.day||day,time:p.slot?.time||pref.slots[0],zone:p.slot?.zone||pref.zone,platform:pref.platform,disclosure:'Review needed',sha:hash}
}
function canApprove(meta,checks){
 return !!(meta.title.trim()&&meta.description.trim()&&meta.sha&&meta.date&&meta.time&&meta.platform&&meta.disclosure!=='Review needed'&&checks.playback&&checks.rights&&checks.audio&&checks.claims)
}
function mockDispatch(item,approved,seen,now){
 if(!approved||item.signature!==approved||item.status!=='Approved')return 'Needs reapproval'
 if(seen.has(approved))return 'Duplicate blocked'
 const at=item.meta.date+' '+item.meta.time,here=localParts(now,item.meta.zone),current=here.day+' '+here.time
 if(current>at)return 'Missed · blocked'
 if(current<at)return 'Waiting · simulation only'
 seen.add(approved);return 'Mock accepted · no upload'
}
function styleAdvice(x){
 if(x.views>=10000)return 'Preferred template · try another topic'
 if(x.views>=5000||x.leads>0)return 'Test this style with a new buyer problem'
 return 'Review the first two seconds, offer and CTA'
}
