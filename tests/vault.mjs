import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { handle } from '../netlify/functions/vault.mjs'
const origin='https://example.org',email='studio@example.org',context={user:{email:'owner@example.org'}}
const hash=s=>createHash('sha256').update(s).digest('hex')
let stored=null
const open=()=>({get:async()=>stored,setJSON:async(k,v,options)=>{assert.equal(options.onlyIfNew,true);if(stored)return {modified:false};stored=v;return {modified:true}}})
const request=(action,more={},ctx=context,source=origin)=>handle(new Request(origin+'/vault',{method:'POST',headers:{origin:source,'X-Motion-Vault':'1','Content-Type':'application/json'},body:JSON.stringify({email,action,...more})}),ctx,hash(context.user.email),hash(email),open)
assert.equal((await request('status',{},{})).status,403)
assert.equal((await request('status',{},{user:{email}})).status,403)
assert.equal((await request('status',{},context,'https://example.com')).status,403)
assert.equal((await request('unlock',{email:'wrong@example.org'})).status,403)
assert.equal((await request('setup',{record:{}})).status,400)
assert.deepEqual(await (await request('status')).json(),{setup:true})
const record={iv:'a'.repeat(24),data:'b'.repeat(96),salt:'c'.repeat(32)}
assert.equal((await request('setup',{record})).status,201)
assert.equal((await request('setup',{record})).status,409)
assert.deepEqual(await (await request('status')).json(),{setup:false})
assert.deepEqual(await (await request('unlock')).json(),{record})
console.log('Private site owner, origin, login ID, validation, single setup and encrypted envelope checks passed.')
