// Isolated, invite-only team portal. No sign-up endpoint or service role.
const cookie='__Host-motion-team'
function result(status,data={},session){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
 if(session!==undefined)headers['Set-Cookie']=cookie+'='+session+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(session?3300:0)
 return Response.json(data,{status,headers})
}
export default async function(req,ctx){
 const url=new URL(req.url)
 if(!ctx?.user?.email||url.protocol!=='https:'||req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('x-motion-team')!=='1')return result(403)
 const endpoint=process.env.MOTION_SUPABASE_URL,key=process.env.MOTION_SUPABASE_PUBLISHABLE
 if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(endpoint)||!key?.startsWith('sb_publishable_'))return result(503,{error:'Supabase is not configured. Owner vault remains available.'})
 let jwt=req.headers.get('cookie')?.split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)
 try{
  const raw=await req.text();if(raw.length>39000)return result(413)
  const a=JSON.parse(raw)
  async function api(path,data,prefer){
   const headers={apikey:key,'Content-Type':'application/json'}
   if(jwt)headers.Authorization='Bearer '+jwt
   if(prefer)headers.Prefer=prefer
   const res=await fetch(endpoint+path,{headers,method:data?'POST':'GET',redirect:'error',body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(10000)})
   if(!res.ok)throw Object.assign(Error(),{status:res.status})
   return res.status===204?null:res.json()
  }
  if(a.action==='logout'){if(jwt)await api('/auth/v1/logout?scope=local',{}).catch(()=>{});return result(200,{},'')}
  const signing=['login','invite'].includes(a.action)
  if(signing){
   jwt=null
   if(!a.password||a.password.length>256)return result(400)
   if(a.action==='invite'){
    if(a.password.length<15||!a.token)return result(400)
    jwt=(await api('/auth/v1/verify',{type:'invite',token_hash:a.token})).access_token
    if(!jwt)return result(401)
    const change=await fetch(endpoint+'/auth/v1/user',{method:'PUT',redirect:'error',headers:{apikey:key,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:JSON.stringify({password:a.password})})
    if(!change.ok)return result(400,{error:'Invite verified but password failed. Contact owner.'},'')
   }else jwt=(await api('/auth/v1/token?grant_type=password',{email:a.email,password:a.password})).access_token
  }
  if(!jwt)return result(401)
  const role=await api('/rest/v1/rpc/mf_role',{})
  if(!['owner','admin','creator','viewer'].includes(role))return result(403,{error:'Membership is not enabled.'},'')
  if(role==='viewer'&&['submit','queue'].includes(a.action))return result(403)
  if(a.action==='submit'&&role!=='viewer')await api('/rest/v1/mf_versions',{file_sha:a.hash,details:a.details},'return=representation')
  if(a.action==='queue'&&role!=='viewer')await api('/rest/v1/mf_jobs',{title:a.title},'return=representation')
  if(a.action==='decide'){
   if(role!=='owner'||a.checked!==true&&a.decision==='approved')return result(403)
   await api('/rest/v1/mf_decisions?on_conflict=version_id',{version_id:a.id,decision:a.decision,checked:!!a.checked,updated_at:new Date().toISOString()},'resolution=merge-duplicates,return=representation')
  }
  const [versions,decisions,jobs]=await Promise.all(['mf_versions?order=created_at.desc&limit=24','mf_decisions?order=updated_at.desc&limit=100','mf_jobs?order=created_at.desc&limit=24'].map(x=>api('/rest/v1/'+x)))
  return result(200,{role,versions,decisions,jobs},signing?jwt:undefined)
 }catch(e){return result(e.status||502,{error:'Team request failed. Check invitation, permissions or session.'})}
}
