// Run only on the authorized PC. No remote job, cookies or credentials accepted.
import {chromium} from 'playwright-core'
import {spawnSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
const args=process.argv.slice(2)
if(!args.includes('--authorized')){console.error('Pass your own HTTPS URL and --authorized after checking rights. Optional --tap=selector taps a non-destructive control on that URL.');process.exit(1)}
const url=new URL(args[0])
if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('Use the public HTTPS page without credentials, query or fragment.')
const tap=args.find(a=>a.startsWith('--tap='))?.slice(6)
const folder=path.resolve('captures',new Date().toISOString().replace(/[:.]/g,'-'))
fs.mkdirSync(folder,{recursive:true,mode:0o700})
const viewport={width:390,height:844},scale=2
const browser=await chromium.launch({...(process.env.MOTION_CHROME?{executablePath:process.env.MOTION_CHROME}:{channel:'chrome'}),headless:true})
try{
 const ctx=await browser.newContext({viewport,deviceScaleFactor:scale,hasTouch:true,isMobile:true,acceptDownloads:false,serviceWorkers:'block'})
 await ctx.route('**/*',route=>{
  const r=route.request(),u=new URL(r.url())
  if(!['GET','HEAD'].includes(r.method())||u.protocol!=='https:'||r.isNavigationRequest()&&u.origin!==url.origin)return route.abort()
  return route.continue()
 })
 const page=await ctx.newPage()
 const response=await page.goto(url.href,{waitUntil:'load',timeout:30000})
 if(!response?.ok())throw Error('Page unavailable. Use an authorized screenshot instead.')
 await page.evaluate(()=>document.fonts.ready)
 await page.screenshot({path:path.join(folder,'viewport.png')})
 await page.screenshot({path:path.join(folder,'page.png'),fullPage:true})
 const end=Math.min(1450,await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight))
 if(!tap&&end<2)throw Error('Page does not scroll. Screenshot saved.')
 const journal=[]
 for(let i=0;i<150;i++){
  const t=Math.min(1,Math.max(0,(i-12)/80))
  if(i<95)await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),Math.round(end*t*t*(3-2*t)))
  if(tap&&i===102){
   const target=page.locator(tap)
   if(await target.count()!==1||await target.evaluate(el=>!!el.closest('form,[download],input,textarea,[contenteditable]')))throw Error('Pick one safe non-form navigation target.')
   await target.tap({timeout:4000})
  }
  const y=await page.evaluate(()=>scrollY)
  journal.push({frame:i,y,tapped:!!tap&&i===102})
  await page.screenshot({type:'jpeg',quality:93,path:path.join(folder,'frame-'+String(i).padStart(3,'0')+'.jpg')})
  await delay(10)
 }
 if(!tap&&!journal.some(f=>f.y>0))throw Error('Scroll did not move the page.')
 fs.writeFileSync(path.join(folder,'capture.json'),JSON.stringify({origin:url.origin,viewport,scale,journal}))
 const encode=spawnSync('ffmpeg',['-n','-loglevel','error','-framerate','30','-i','frame-%03d.jpg','-pix_fmt','yuv420p','-c:v','libx264','-movflags','+faststart','capture.mp4'],{cwd:folder})
 if(encode.status!==0)throw Error('Frames saved. FFmpeg encoding failed.')
 console.log(folder)
}finally{await browser.close()}
