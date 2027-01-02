import {connect} from '../netlify/functions/connections.mjs'
import {createHash,randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const origin='https://studio.example.org',email='test@example.org',ctx={user:{email}}
const key=()=>randomBytes(32).toString('hex'),digest=createHash('sha256').update(email).digest('hex')
const env={MOTION_ORIGIN:origin,MOTION_SEAL:key(),MOTION_GOOGLE_ID:key(),MOTION_GOOGLE_SECRET:key(),MOTION_INSTAGRAM_ID:key(),MOTION_INSTAGRAM_SECRET:key()}
const secret=key(),db=new Map(),url=origin+'/.netlify/functions/connections'
let requests=0
const request=async(target,options)=>{
 requests++
 if(options.method==='POST')return Response.json({access_token:secret})
 assert.equal(options.headers.Authorization,'Bearer '+secret)
 return Response.json({items:[{snippet:{title:'test'}}],username:'test',storageQuota:{usage:500,limit:2000}})
}
const run=(req,who=ctx)=>connect(req,who,digest,env,()=>db,request)
for(const provider of ['Drive','YouTube','Instagram']){
 const op=(action,who)=>run(new Request(url,{method:'POST',headers:{origin,'x-motion-service':'1'},body:JSON.stringify({action,provider})}),who)
 assert.equal((await op('start',{})).status,403)
 const start=await op('start')
 const cookie=start.headers.get('set-cookie').split(';')[0]
 const state=new URL((await start.json()).target).searchParams.get('state')
 const callback=v=>run(new Request(url+'?code=mock&state='+v,{headers:{cookie}}))
 const prev=requests
 assert.equal((await callback('bad')).headers.get('location'),'/#connection-cancelled')
 assert.equal(requests,prev)
 assert.equal((await callback(state)).headers.get('location'),'/#connection-saved')
 assert(!db.get(provider).includes(secret))
 const result=await op('test')
 assert.equal(result.status,200);assert(!(await result.text()).includes(secret))
 await op('disconnect');assert(!db.has(provider))
}
console.log('Three OAuth flows with mocked exchanges, state, encrypted storage, read test, disconnect passed')
