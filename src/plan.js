// Offline retrieval and story planning. A local LLM can supply the script through the same text field.
const formats=['Business Mistakes','Before & After','AI in Action','Business Stories','Tips/AI Product Ads','Product Demos','How We Work','Business Problems','Myths vs Reality','Makeover Changes','Premium 2D Motion Graphics'];
const shots=['Photo reveal','Old website','Phone scroll','Tap demo','Confirmation','End card','Kinetic text','Full frame','Phone frame','Conversation'];
const verticals=[
 ['Restaurant','restaurant pizza food cafe dining bakery menu table dinner pizzeria kitchen','Table for two?','Two guests want to eat at eight. Can they reserve a table from your menu?','A phone number is hard to use on a noisy train.','Show available tables next to the menu.','Reserve a table','2 guests','8:00 PM','Table reserved','Table bookings'],
 ['Salon','salon haircut spa beauty hair stylist barber appointment','A haircut after work?','A customer needs a haircut after six. Which stylist is free?','A gallery shows the cuts, but leaves her guessing about times.','Put evening appointments beside each service.','Book a cut','Haircut','6:30 PM','Visit booked','Evening appointments'],
 ['Retailer','retailer retail shop store shoes fashion ecommerce stock size checkout','Is size eight in stock?','A shopper finds the right shoes. There is just one question about fit.','She only finds out her size is sold out at checkout.','Show stock as soon as she selects a size.','Save for pickup','Size 8','In stock','Pair held','Store pickup'],
 ['Manufacturer','manufacturer factory supplier industrial packaging production wholesale bulk b2b','Can you make 500?','A buyer needs five hundred custom boxes by next month.','A blank contact form leaves out dimensions and delivery dates.','Ask for quantity and specs in the quote request.','Request quote','500 units','30 days','Request sent','Bulk quote requests'],
 ['Service','service plumber repair hvac maintenance technician electrician cleaning local','Do you cover my area?','A family needs an AC repair before the weekend.','They fill in a long form before learning the area is outside your route.','Check the postcode before asking for contact details.','Request a visit','AC repair','Friday','Request sent','Service coverage'],
 ['Fitness','fitness gym pilates yoga trainer workout class trial','Can I try one class?','A beginner wants to try yoga before buying a membership.','The pricing page only lists annual plans.','Give first-time visitors a clear trial option.','Book a trial','Beginner','7:00 AM','Trial booked','Trial classes'],
 ['Other','business','What happens next?','A visitor likes your work and wants to ask about availability.','The contact page leaves out what the customer needs to send.','Show a short request form next to the service.','Send request','Enquiry','Email','Request sent','Customer enquiries']
];
function matchIndustry(q){
 let words=q.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
 let scores=verticals.map(r=>r[1].split(' ').reduce((n,w)=>n+words.filter(x=>x===w||x===w+'s'||x.length>4&&x.includes(w)).length,0))
 return Math.max(...scores)?scores.indexOf(Math.max(...scores)):6
}
function daily(day=Math.floor((Date.now()+19800000)/86400000)){
 return Array.from({length:6},(_,i)=>({v:((day+i)%6+6)%6,f:((day*6+((day+i)%6+6)%6)%formats.length+formats.length)%formats.length}))
}
function scene(name,title,caption,shot,d=5){return {name,title,caption,shot,d,media:null,transition:'Sweep',offset:0}}
const exampleNarration=['Friday night. Can two hungry guests book a table?', 'They call your restaurant. The kitchen is busy. Nobody picks up.', 'What if they could book right from the menu, while choosing a pizza?', 'They pick eight o’clock. Then tap Reserve a Table.', 'There it is. A table for two, confirmed on their phone.', 'Want this for your restaurant? Message Haxiontech with the word table.']
function base(){return {version:1,name:'A Table for Two',industry:'Restaurant',brand:'Forno',topic:'Table bookings',url:'',format:1,demo:true,action:'Reserve a table',detail:'2 guests',time:'8:00 PM',result:'Table reserved',voice:typeof NARRATOR==='string'&&NARRATOR?{name:'Forno · AI voice',data:NARRATOR}:null,music:SCORE?{name:'Oven Groove',data:SCORE}:null,bed:.22,gain:1,fx:true,scenes:[
 scene('The hook','Table for two?','Friday night. Two hungry guests.','Photo reveal',4),
 scene('The problem','Call to book?','The kitchen is busy. Nobody picks up.','Old website',5),
 scene('The redesign','A better menu.','Put reservations right beside the food.','Phone scroll',6),
 scene('The booking','Two taps.','Choose a time. Reserve the table.','Tap demo',5),
 scene('Confirmation','See you at eight.','The booking details are on their phone.','Confirmation',5),
 scene('Call to action','Make room for more.','DM “TABLE” to HAXIONTECH.','End card',5)
].map((s,i)=>({...s,narration:exampleNarration[i]}))}}
function partition(text){
 const parts=[]
 for(let line of text.match(/[^.!?\n]+[.!?]*/g)||[]){
  let words=line.trim().split(/\s+/).filter(Boolean)
  while(words.length){let a=words.splice(0,14).join(' ');if(a.length>125)throw Error('Use shorter words or sentences.');parts.push(a)}
 }
 if(parts.length>24)throw Error('Use up to 24 scenes per project.')
 return parts
}
function makeProject(industry,topic,script,url,f){
 const p=base(), host=url?new URL(url).hostname.replace(/^www\./,''):''
 const match=matchIndustry(industry),ix=match===6?matchIndustry(topic+' '+host+' '+script.slice(0,120)):match
 let [kind,,hook,need,issue,fix,action,detail,time,result,focus]=verticals[ix]
 const label=topic||focus
 const angles=[
 ['One costly detour','Where buyers stop','Remove the detour','Show the next step'],
 ['Before','What gets in the way','After','Try the new flow'],
 ['A question for AI','What it needs to know','Draft a reply','Let staff check it'],
 ['Friday afternoon','A small setback','A second look','One decision'],
 ['A mobile tip','Check the old page','Move one detail','Test on your phone'],
 ['Watch this flow','The starting point','Open the service','Try it now'],
 ['Start with a question','Trace the problem','Build a prototype','Test the action'],
 ['A customer asks','The obstacle','One practical fix','The next step'],
 ['Looks are enough?','The myth','The reality','Check the details'],
 ['Time for a refresh','The old layout','A clearer page','One main action'],
 ['Stop scrolling.','One roadblock.','One change.','One tap.']
 ][f]
 if(f===2){issue='The team needs a clear question before drafting a useful answer.';fix='Let AI draft a reply from approved details. A person checks it before sending.';action='Review reply';result='Draft for review';detail='Staff check';time='Pending'}
 const captions=[need,issue,fix,f===2?'Check all details with the team before sharing.':'Select '+detail.toLowerCase()+', then tap “'+action+'”.',f===2?'Only send a reply when the information is correct.':'Show “'+result+'” so the customer knows what happened.', 'DM “DEMO” to HAXIONTECH.']
 const titles=[hook,angles[1],angles[2],angles[3],result,'Your turn.']
 if(topic){titles[0]=label;captions[0]=hook+' '+need}
 if(f===8){titles[0]='Looks are enough?';captions[1]='A beautiful page can still hide the next step. '+issue}
 if(f===6)captions[2]='We start with a simple prototype. '+fix
 if(f===4)captions[3]='Try it with one thumb. Is “'+action+'” easy to find?'
 const custom=partition(script)
 const rows=custom.length?custom:captions
 let scenes=rows.map((line,i)=>{
  let end=i===rows.length-1
  let shot=custom.length&&!end?'Kinetic text':end?'End card':i===0?(ix===0?'Photo reveal':'Kinetic text'):f===10?'Kinetic text':i===1?(f===2?'Conversation':'Old website'):i===2?'Phone scroll':i===3?'Tap demo':i===4?'Confirmation':'Kinetic text'
  let h=custom.length?(end?'HAXIONTECH':line.slice(0,60)):titles[i]
  return scene(end?'Call to action':(angles[i]||'Outcome'),h,custom.length&&!end&&line.length<=60?'':line,shot,Math.max(4,Math.ceil(line.split(/\s+/).length/2.5)+1))
 })
 while(scenes.length>=4&&scenes.reduce((a,s)=>a+s.d,0)<30)for(let s of scenes)s.d++
 return {...p,voice:null,bed:.52,industry:industry||kind,name:label,topic:label,url,format:f,brand:host||industry||kind,action,detail,time,result,scenes}
}
