import assert from 'node:assert/strict'
import team from '../netlify/functions/team.mjs'
import {randomBytes} from 'node:crypto'
const origin='https://studio.example.org',user={email:'member@example.org'},token=randomBytes(24).toString('hex')
process.env.MOTION_SUPABASE_URL='https://example.supabase.co'
process.env.MOTION_SUPABASE_PUBLISHABLE='sb_publishable_'+randomBytes(32).toString('hex')
let role='owner',writes=0
globalThis.fetch=async(url,opts)=>{
 if(url.includes('/auth/v1/token'))return Response.json({access_token:token})
 assert.equal(opts.headers.Authorization,'Bearer '+token)
 if(url.includes('rpc/mf_role'))return Response.json(role)
 if(opts.method==='POST')writes++
 return Response.json([])
}
const send=(action,data={},ctx={user})=>team(new Request(origin+'/team',{method:'POST',body:JSON.stringify({action,...data}),headers:{origin,'x-motion-team':'1',cookie:'__Host-motion-team='+token}}),ctx)
assert.equal((await send('list',{},{})).status,403)
const login=await send('login',{password:randomBytes(16).toString('hex')})
assert.match(login.headers.get('Set-Cookie'),/Secure; HttpOnly; SameSite=Strict/)
assert(!(await login.text()).includes(token))
for(role of ['admin','creator','viewer',null]){
 assert.equal((await send('decide',{checked:true,decision:'approved'})).status,403)
}
role='viewer'
assert.equal((await send('queue',{title:'test'})).status,403)
assert.equal(writes,0)
role='owner'
assert.equal((await send('decide',{checked:false,decision:'approved'})).status,403)
assert.equal((await send('decide',{checked:true,decision:'approved'})).status,200)
assert.equal(writes,1)
console.log('Mocked API owner, creator, admin, viewer, unauthorized user and secure cookie passed')
