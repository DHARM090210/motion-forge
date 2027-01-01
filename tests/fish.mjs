import handler from '../netlify/functions/fish-preview.mjs'
import assert from 'node:assert/strict'
const origin='https://example.org'
const data={key:'invalid-example',text:'Example.',voice:'',consent:true}
const req=(fields={},from=origin)=>new Request(origin+'/test',{method:'POST',headers:{origin:from,'Content-Type':'application/json','X-Motion-Test':'1'},body:JSON.stringify({...data,...fields})})
let count=0,code=200
globalThis.fetch=async(url,init)=>{
 count++
 assert.equal(url,'https://api.fish.audio/v1/tts')
 assert.equal(init.headers.model,'s3-pro-free')
 assert.equal(init.redirect,'error')
 assert.deepEqual(JSON.parse(init.body),{text:'Example.',format:'mp3'})
 return new Response('mock',{status:code,headers:{'Content-Type':'audio/mpeg'}})
}
assert.equal((await handler(new Request(origin))).status,405)
assert.equal((await handler(req({},'https://example.net'))).status,403)
for(const fields of [{consent:false},{voice:'x'},{key:''},{text:'a'.repeat(241)}])assert.equal((await handler(req(fields))).status,400)
assert.equal(count,0)
const ok=await handler(req({model:'other'}))
assert.equal(ok.status,200)
assert.match(ok.headers.get('cache-control'),/no-store/)
for(code of [401,402,429,500]){
 const result=await handler(req())
 assert.equal(result.status,code===500?502:code)
 assert.equal(await result.text(),'')
}
assert.equal(count,5)
console.log('Mock transport passed. No paid model, retries or live API use.')
