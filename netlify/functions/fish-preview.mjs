// Personal development audition only. No stored credential, logging, model selection or retries.
const headers={'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
const fail=status=>new Response(null,{status,headers})
export default async function handler(req){
 if(req.method!=='POST')return fail(405)
 const url=new URL(req.url)
 if(url.protocol!=='https:'||req.headers.get('origin')!==url.origin||req.headers.get('x-motion-test')!=='1')return fail(403)
 if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>4096)return fail(400)
 try{
  let {key,text,voice,consent}=await req.json()
  if(consent!==true||typeof key!=='string'||!/^\S{12,512}$/.test(key)||typeof text!=='string'||text.length>240||!text.trim()||typeof voice!=='string'||!/^([a-f0-9]{32})?$/i.test(voice))return fail(400)
  const payload={text:text.trim(),format:'mp3'}
  if(voice)payload.reference_id=voice
  const response=await fetch('https://api.fish.audio/v1/tts',{method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),headers:{'Content-Type':'application/json',Authorization:'Bearer '+key,model:'s3-pro-free'},body:JSON.stringify(payload)})
  if(!response.ok)return fail([400,401,402,403,429].includes(response.status)?response.status:502)
  if(!/^audio\/(mp3|mpeg)|^application\/octet-stream/i.test(response.headers.get('content-type')||''))return fail(502)
  let bytes=await response.arrayBuffer()
  if(!bytes.byteLength||bytes.byteLength>4000000)return fail(502)
  return new Response(bytes,{headers:{...headers,'Content-Type':'audio/mpeg'}})
 }catch{return fail(502)}
}
