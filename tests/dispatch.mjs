import {dispatch,fingerprint} from '../worker/publish.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const movie=Buffer.from('fixture'),hash=createHash('sha256').update(movie).digest('hex')
const meta={title:'Test',description:'Private mock',tags:'test',date:'2027-01-02',time:'02:00',zone:'Asia/Kolkata',platform:'YouTube + Instagram',sha:hash,disclosure:'Disclose synthetic media'}
const approval={role:'owner',decision:'approved',checked:true,meta,projectHash:'fixture',signature:fingerprint(meta,'fixture')}
const claimed=new Set(),requests=[],logs=[]
let removed=false
const ctx={approvedRecord:()=>approval,verifiedCapabilities:()=>({free:true,quotaAvailable:true,accountVerified:true,officialAccess:true,disclosureVerified:true,campaignEnabled:true,userId:'123'}),
 privateMP4:()=>movie,now:()=>new Date('2027-01-01T20:30:00Z'),stillCurrent:()=>true,claimIfCurrent:(id,s,key)=>!claimed.has(key)&&claimed.add(key),
 temporaryApprovedURL:()=>({url:'https://example.org/fixture',sha:hash,expires:+ctx.now()+10000,revoke(){removed=true}}),
 record:(...args)=>logs.push(args),authorizedRequest:(network,url,opts)=>{
  requests.push(url)
  if(url.includes('/upload/')){assert(opts.body.includes(movie));return Response.json({id:'01234567890'})}
  if(network==='YouTube')return Response.json({items:[{id:'01234567890',status:{privacyStatus:'public',uploadStatus:'processed'}}]})
  if(url.endsWith('/media'))return Response.json({id:'555'})
  if(url.endsWith('status_code'))return Response.json({status_code:'FINISHED'})
  if(url.endsWith('media_publish'))return Response.json({id:'333'})
  return Response.json({id:'333',permalink:'https://example.org/mock'})
 }}
const go=(patch={},network='YouTube')=>dispatch('sample',network,{...ctx,...patch})
for(const patch of [{approvedRecord:()=>({...approval,role:'creator'})},{approvedRecord:()=>({...approval,meta:{...meta,date:'2030-01-01'}})},{privateMP4:()=>Buffer.from('edit')},{now:()=>new Date('2027-01-01T20:31Z')},{verifiedCapabilities:()=>null}])await assert.rejects(go(patch))
assert.equal(requests.length,0)
assert.equal((await go()).state,'confirmed')
await assert.rejects(go(),/Duplicate/)
assert.equal((await go({},'Instagram')).state,'confirmed')
assert(removed);assert.equal(requests.length,6)
claimed.clear()
await assert.rejects(go({authorizedRequest:()=>{throw Error('timeout')}}))
await assert.rejects(go(),/Duplicate/)
assert.equal(logs.at(-1)[1],'needs reconciliation')
console.log('Simulated native transports passed. Zero network traffic.')
