// Library only. No timer, HTTP route, credentials or default transport.
// A trusted worker must supply a server-authenticated owner decision, file and
// an atomic permanent claim store shared by all workers. Never trust a client flag.
import {createHash,randomBytes} from 'node:crypto'
const sha=b=>createHash('sha256').update(b).digest('hex')
const yt='https://www.googleapis.com/youtube/v3/',ig='https://graph.instagram.com/v27.0/'
export function fingerprint(meta,projectHash){return sha(JSON.stringify({meta,project:projectHash}))}
export async function dispatch(id,network,ctx){
 if(!['Instagram','YouTube'].includes(network))throw Error('Invalid network')
 const record=await ctx.approvedRecord(id)
 if(record?.role!=='owner'||record.decision!=='approved'||record.checked!==true)throw Error('Owner approval required')
 const {meta:m,projectHash,signature}=record
 if(![network,'YouTube + Instagram'].includes(m.platform)||!m.title||!m.description||!['Disclose synthetic media','Disclosure not required after review'].includes(m.disclosure))throw Error('Incomplete platform approval')
 if(signature!==fingerprint(m,projectHash))throw Error('Changed metadata')
 const channels=await ctx.verifiedCapabilities(network)
 if(!channels?.free||!channels.quotaAvailable||!channels.accountVerified||!channels.officialAccess||!channels.disclosureVerified||!channels.campaignEnabled)throw Error('Campaign, account, rights or quota unverified')
 const movie=await ctx.privateMP4(id)
 if(sha(movie)!==m.sha)throw Error('Changed file')
 function exact(){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:m.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(ctx.now())
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value]))
  if([p.year,p.month,p.day].join('-')!==m.date||p.hour+':'+p.minute!==m.time)throw Error('Outside approved minute')
 }
 exact()
 const key=network+'-'+m.sha
 // Atomic claim also rechecks the decision and current campaign. Never release
 // it automatically. A timeout may mean the provider accepted the write.
 if(!await ctx.claimIfCurrent(id,signature,key))throw Error('Duplicate or approval revoked')
 const call=async(url,options={})=>{
  const response=await ctx.authorizedRequest(network,url,{...options,redirect:'error'})
  if(!response.ok)throw Error('Provider HTTP '+response.status)
  return response.json()
 }
 const verify=async()=>{exact();if(!await ctx.stillCurrent(id,signature))throw Error('Approval revoked')}
 let receipt
 try{
  if(network==='YouTube'){
   const boundary=randomBytes(18).toString('hex')
   const resource={snippet:{title:m.title,description:m.description,tags:m.tags.split(',').map(t=>t.trim()).filter(Boolean)},status:{privacyStatus:'public',containsSyntheticMedia:m.disclosure==='Disclose synthetic media'}}
   const body=Buffer.concat([Buffer.from('--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(resource)+'\r\n--'+boundary+'\r\nContent-Type: video/mp4\r\n\r\n'),movie,Buffer.from('\r\n--'+boundary+'--\r\n')])
   await verify()
   const result=await call('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status&notifySubscribers=false',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body})
   if(!/^[\w-]{11}$/.test(result.id||''))throw Error('Missing native receipt')
   receipt=result.id
   await ctx.record(key,'processing',receipt)
   const status=(await call(yt+'videos?part=status&id='+receipt)).items?.find(x=>x.id===receipt)?.status
   if(status?.privacyStatus!=='public'||status.uploadStatus!=='processed')return {receipt,state:'processing or restricted'}
  }else{
   if(!/^\d+$/.test(channels.userId))throw Error('Missing professional account')
   const lease=await ctx.temporaryApprovedURL(movie,m.sha)
   try{
    if(!lease.url.startsWith('https://')||lease.sha!==m.sha||!lease.expires||lease.expires<=+ctx.now()||lease.expires>+ctx.now()+300000)throw Error('Unverified temporary media')
    const endpoint=ig+channels.userId
    const post=(url,params)=>call(url,{method:'POST',body:new URLSearchParams(params)})
    await verify()
    const container=await post(endpoint+'/media',{media_type:'REELS',video_url:lease.url,caption:m.description})
    if(!/^\d+$/.test(container.id))throw Error('Missing container')
    await ctx.record(key,'container',container.id)
    let ready=false
    for(let i=0;i<6;i++){
     await verify()
     const progress=await call(ig+container.id+'?fields=status_code')
     if(progress.status_code==='FINISHED'){ready=true;break}
     if(progress.status_code!=='IN_PROGRESS')break
     await ctx.wait(5000)
    }
    if(!ready)throw Error('Instagram processing incomplete')
    await verify()
    const result=await post(endpoint+'/media_publish',{creation_id:container.id})
    if(!/^\d+$/.test(result.id))throw Error('Missing native receipt')
    receipt=result.id
    await ctx.record(key,'processing',receipt)
    const native=await call(ig+receipt+'?fields=id,permalink')
    if(native.id!==receipt||!native.permalink)return {receipt,state:'unconfirmed'}
   }finally{await lease.revoke()}
  }
  await ctx.record(key,'confirmed',receipt)
  return {receipt,state:'confirmed'}
 }catch(e){await ctx.record(key,'needs reconciliation',receipt);throw e}
}
