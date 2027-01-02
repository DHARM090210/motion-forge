// Each grant is independent. Authorization codes are exchanged only on the server.
import {createHash,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {getStore} from '@netlify/blobs'
import {ownerDigest} from '../lib/account.mjs'
const cookie='__Host-mf-consent',headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}
const scopes={Drive:'https://www.googleapis.com/auth/drive.file',YouTube:'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',Instagram:'instagram_business_basic,instagram_business_content_publish'}
const reply=(status,data,extra={})=>Response.json(data,{status,headers:{...headers,...extra}})
const bounce=result=>new Response(null,{status:303,headers:{...headers,Location:'/#connection-'+result,'Set-Cookie':cookie+'=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'}})
function box(key){
 function enc(label,data){
  const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv)
  c.setAAD(Buffer.from(label))
  return Buffer.concat([iv,c.update(JSON.stringify(data)),c.final(),c.getAuthTag()]).toString('base64url')
 }
 function dec(label,value){
  const b=Buffer.from(value,'base64url'),c=createDecipheriv('aes-256-gcm',key,b.subarray(0,12))
  c.setAAD(Buffer.from(label));c.setAuthTag(b.subarray(-16))
  return JSON.parse(Buffer.concat([c.update(b.subarray(12,-16)),c.final()]).toString())
 }
 return {enc,dec}
}
export async function connect(req,ctx,digest,env,open,request){
 const u=new URL(req.url),callback=req.method==='GET',email=ctx?.user?.email?.trim().toLowerCase()
 if(!email||createHash('sha256').update(email).digest('hex')!==digest||u.protocol!=='https:')return reply(403,{error:'Owner access required.'})
 if(!callback&&(req.method!=='POST'||req.headers.get('origin')!==u.origin||req.headers.get('x-motion-service')!=='1'))return reply(403,{})
 if(u.origin!==env.MOTION_ORIGIN||!/^([a-f0-9]{64})$/i.test(env.MOTION_SEAL||''))return reply(503,{error:'Set MOTION_ORIGIN and MOTION_SEAL privately on the existing site.'})
 try{
  const {enc,dec}=box(Buffer.from(env.MOTION_SEAL,'hex'))
  let provider,action
  if(callback){
   const ticket=req.headers.get('cookie')?.split(/; */).find(c=>c.startsWith(cookie+'='))?.slice(cookie.length+1)
   if(!ticket)return bounce('expired')
   const flow=dec('state',ticket)
   if(flow.until<Date.now()||flow.state!==u.searchParams.get('state')||!u.searchParams.get('code'))return bounce('cancelled')
   provider=flow.provider
  }else{
   const body=await req.text();if(body.length>512)return reply(413,{})
   ;({provider,action}=JSON.parse(body))
  }
  if(!Object.hasOwn(scopes,provider))return reply(400,{error:'Unknown service.'})
  const db=open(),ig=provider==='Instagram',prefix=ig?'MOTION_INSTAGRAM_':'MOTION_GOOGLE_'
  const client_id=env[prefix+'ID'],client_secret=env[prefix+'SECRET'],redirect_uri=u.origin+'/.netlify/functions/connections'
  if(action==='disconnect'){await db.delete(provider);return reply(200,{message:'Grant removed here. Revoke access at the provider too.'})}
  if(!client_id||!client_secret)return reply(503,{error:'Configure '+prefix+'ID and '+prefix+'SECRET privately first.'})
  if(action==='start'){
   const state=randomBytes(32).toString('hex')
   const params=new URLSearchParams({response_type:'code',client_id,redirect_uri,scope:scopes[provider],state,...(ig?{enable_fb_login:'0',force_authentication:'1'}:{access_type:'offline',prompt:'consent select_account'})})
   const target=(ig?'https://www.instagram.com/oauth/authorize':'https://accounts.google.com/o/oauth2/v2/auth')+'?'+params
   return reply(200,{target},{'Set-Cookie':cookie+'='+enc('state',{state,provider,until:Date.now()+600000})+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600'})
  }
  const send=(url,init)=>request(url,{...init,redirect:'error',signal:AbortSignal.timeout(12000)})
  async function tokens(fields){
   const form=ig?new FormData():new URLSearchParams()
   for(const [k,v] of Object.entries({client_id,client_secret,...fields}))form.set(k,v)
   const res=await send(ig?'https://api.instagram.com/oauth/access_token':'https://oauth2.googleapis.com/token',{method:'POST',body:form})
   if(!res.ok)throw Object.assign(Error(),{status:res.status})
   const body=await res.json(),t=body.data?.[0]||body
   if(!t.access_token||(!ig&&t.scope&&!scopes[provider].split(' ').every(s=>t.scope.split(' ').includes(s))))throw Error()
   const data={access:t.access_token,refresh:t.refresh_token||fields.refresh_token,expires:Date.now()+1000*Number(t.expires_in||3600)}
   await db.set(provider,enc(provider,data))
   return data
  }
  if(callback){await tokens({grant_type:'authorization_code',code:u.searchParams.get('code'),redirect_uri});return bounce('saved')}
  const saved=await db.get(provider)
  if(action==='status'||!saved)return reply(200,{message:saved?'Grant stored · test access':'No grant saved'})
  if(action!=='test')return reply(400,{error:'Unknown action.'})
  let t=dec(provider,saved)
  if(t.expires<Date.now()+60000){
   if(!t.refresh||ig)return reply(401,{error:'Expired. Reconnect with consent.'})
   t=await tokens({grant_type:'refresh_token',refresh_token:t.refresh})
  }
  const urls={YouTube:'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',Drive:'https://www.googleapis.com/drive/v3/about?fields=storageQuota',Instagram:'https://graph.instagram.com/v27.0/me?fields=user_id,username'}
  const res=await send(urls[provider],{headers:{Authorization:'Bearer '+t.access}})
  if(!res.ok)return reply(res.status,{error:provider+' HTTP '+res.status+'. Check scopes or reconnect.'})
  const j=await res.json()
  const info=ig?j.username:provider==='YouTube'?j.items?.[0]?.snippet?.title:j.storageQuota?.usage+' bytes used of '+(j.storageQuota?.limit||'unknown')
  if(!info)return reply(409,{error:'No matching account.'})
  return reply(200,{message:'Read access · '+info+'. Publishing permission and API quota unverified.'})
 }catch(e){return callback?bounce('failed'):reply(e.status||502,{error:'Connection failed. Check consent and server configuration.'})}
}
export default (req,ctx)=>connect(req,ctx,ownerDigest,process.env,()=>getStore({name:'motion-forge-oauth',consistency:'strong'}),fetch)
