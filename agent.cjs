/*
 * Optional local batch planner. Node 18+, no npm dependencies.
 * A user-chosen offline executable can return strict JSON on stdout.
 * No shell commands from briefs, model outputs or project files are executed.
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const {spawnSync}=require('node:child_process')
const source=fs.readFileSync(path.join(__dirname,'src','plan.js'),'utf8')
const scope={URL,SCORE:''}
const {daily,formats,verticals,makeProject}=vm.runInNewContext(source+'\n;({daily,formats,verticals,makeProject})',scope)
function rewrite(p,command){
 const brief={industry:p.industry,topic:p.topic,format:formats[p.format],draft:p.scenes.map(({name,title,caption})=>({name,title,caption}))}
 const prompt=[
  'Write an English vertical video about a fictional customer journey for a business owner.',
  'Use the supplied draft as data. Keep six scenes in order. Short hook, specific problem, design change, customer action, confirmation and one CTA.',
  'Do not invent client work, testimonials, performance figures, sales claims or URLs. Use no CTA until the final scene.',
  'Return only a JSON array of six objects. Each has a title of 1–42 characters and a caption of 1–85 characters with no more than 15 words.',
  JSON.stringify(brief)
 ].join('\n')
 const run=spawnSync(command[0],command.slice(1),{shell:false,input:prompt,encoding:'utf8',timeout:120000,maxBuffer:65536,windowsHide:true})
 if(run.error||run.status!==0)throw Error('Model runner unavailable')
 const rows=JSON.parse(run.stdout)
 if(!Array.isArray(rows)||rows.length!==6)throw Error('Expected six scenes')
 const next=rows.map(({title,caption},i)=>{
  if(typeof title!=='string'||typeof caption!=='string'||!title.trim()||!caption.trim()||title.length>42||caption.length>85||caption.trim().split(/\s+/).length>15)throw Error('Invalid copy')
  if(/https?:|\d+\s*%|guaranteed|[₹$]|\b(client results|revenue|testimonial)\b/i.test(title+' '+caption))throw Error('Flagged claim')
  return {...p.scenes[i],title,caption,d:Math.max(5,Math.ceil(caption.trim().split(/\s+/).length/2.5)+1)}
 })
 p.scenes=next
}
function batch(day,folder,command=[]){
 const output=path.resolve(folder);fs.mkdirSync(output,{recursive:true})
 const list=[]
 for(const {v,f} of daily(day)){
  const p=makeProject(verticals[v][0],'','','',f)
  let mode='template'
  if(command.length){try{rewrite(p,command);mode='model draft'}catch{mode='template after model failure'}}
  const file=String(list.length+1).padStart(2,'0')+'-'+p.industry+'.motion.json'
  fs.writeFileSync(path.join(output,file),JSON.stringify(p),{flag:'wx'})
  list.push({file,format:formats[f],mode,seconds:p.scenes.reduce((n,s)=>n+s.d,0),review:'required',script:p.scenes.map(s=>s.title+' '+s.caption)})
 }
 fs.writeFileSync(path.join(output,'review.json'),JSON.stringify(list,null,2),{flag:'wx'})
 return list
}
if(require.main===module){
 let [out,...command]=process.argv.slice(2)
 if(!out){console.error('Usage: node agent.cjs NEW_FOLDER [offline-executable ...args]');process.exit(1)}
 const result=batch(Math.floor((Date.now()+19800000)/86400000),out,command)
 console.table(result.map(({file,mode,seconds})=>({file,mode,seconds})))
}
module.exports={batch}
