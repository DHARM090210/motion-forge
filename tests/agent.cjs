const {batch}=require('../agent.cjs'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'mf-agent-'))
try{
 const cmd=source=>[process.execPath,'-e',source]
 const a=batch(20799,path.join(tmp,'a'))
 const b=batch(20799,path.join(tmp,'b'),cmd("process.stdin.resume();console.log(JSON.stringify(Array(6).fill({title:'Test fixture',caption:'Test import.'})))"))
 const c=batch(20799,path.join(tmp,'c'),cmd("console.log('invalid')"))
 assert.equal(a.length,6)
 assert.ok(b.every(p=>p.mode==='model draft'))
 assert.ok(c.every(p=>p.mode==='template after model failure'))
 assert.equal(fs.readFileSync(path.join(tmp,'a',a[0].file),'utf8'),fs.readFileSync(path.join(tmp,'c',c[0].file),'utf8'))
 assert.throws(()=>batch(20799,path.join(tmp,'a')),/EEXIST/)
 console.log('Batch, local runner contract, rejection, template fallback and overwrite protection passed.')
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
