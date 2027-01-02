// Netlify team login is the outer authentication boundary. The password stays on the device.
import { getStore } from '@netlify/blobs'
import { createHash } from 'node:crypto'
import { ownerDigest, loginDigest } from '../lib/account.mjs'
const digest=value=>createHash('sha256').update(value.trim().toLowerCase()).digest('hex')
const json=(status,value={})=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
const fixed=(value,length)=>typeof value==='string'&&value.length===length&&/^[a-f0-9]+$/.test(value)
export async function handle(req,context,owner,login,open){
 const url=new URL(req.url)
 if(req.method!=='POST')return json(405)
 if(!context?.user?.email||digest(context.user.email)!==owner||!fixed(login,64))return json(403)
 if(url.protocol!=='https:'||req.headers.get('origin')!==url.origin||req.headers.get('x-motion-vault')!=='1'||req.headers.get('content-type')!=='application/json')return json(403)
 if(Number(req.headers.get('content-length'))>2048)return json(413)
 try{
  const raw=await req.text()
  if(raw.length>2048)return json(413)
  const {action,email,record}=JSON.parse(raw)
  if(!['status','setup','unlock'].includes(action))return json(400)
  if(action!=='status'&&(typeof email!=='string'||digest(email)!==login))return json(403)
  const db=open(),key='owner-v1'
  if(action==='setup'){
   if(!record||!fixed(record.salt,32)||!fixed(record.iv,24)||!fixed(record.data,96))return json(400)
   const {salt,iv,data}=record
   const {modified}=await db.setJSON(key,{salt,iv,data},{onlyIfNew:true})
   return json(modified?201:409)
  }
  const stored=await db.get(key,{type:'json'})
  if(action==='status')return json(200,{setup:stored===null})
  return stored?json(200,{record:stored}):json(409)
 }catch{return json(503)}
}
export default async(req,context)=>handle(req,context,ownerDigest,loginDigest,()=>getStore({name:'motion-forge-access',consistency:'strong'}))
