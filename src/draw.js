// All preview, storyboard and export frames use the same 540 x 960 design space.
const blue='#2157fa',navy='#122147',white='#fff',soft='#edf3ff';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=x=>1-(1-clamp(x))**3;
const samples=new Map(), oven=new Image();oven.src=PHOTO||supper();
function duration(){return project.scenes.reduce((a,s)=>a+s.d,0)}
function start(i){return project.scenes.slice(0,i).reduce((a,s)=>a+s.d,0)}
function locate(t){let i=0;while(i<project.scenes.length-1&&t>=project.scenes[i].d){t-=project.scenes[i].d;i++}return [i,t]}
function draw(canvas,index,t){
 const blue=project.theme==='Cobalt'?'#154cc8':project.theme==='Deep royal'?'#263cb8':'#2157fa'
 const c=canvas.getContext('2d'),s=project.scenes[index],p=clamp(t/s.d),m=s.media?samples.get(s.media.data):null;
 const photo=m||(project.industry==='Restaurant'||s.shot==='Photo reveal'?oven:null)
 const pop=ease(t/.54),move=(1-pop)*36, W=540,H=960;
 c.save();c.scale(canvas.width/W,canvas.height/H)
 function box(x,y,w,h,r,color){c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 function write(txt,x,y,size,color=navy,weight=700,align='center',max=480,font='Arial'){
  c.fillStyle=color;c.textAlign=align;c.font=weight+' '+size+'px '+font+',sans-serif';c.fillText(txt,x,y,max)
 }
 function block(txt,y,width,size,col,limit=3,align='center',x=270){
  let lines
  do{
   c.font='bold '+size+'px Arial'; lines=['']
   for(let w of txt.split(/\s+/)){
    let a=lines.at(-1),b=a?a+' '+w:w
    if(a&&c.measureText(b).width>width)lines.push(w);else lines[lines.length-1]=b
   }
   if(lines.length<=limit||size<=18)break
   size-=2
  }while(true)
  lines.forEach((v,j)=>write(v,x,y+(j-(lines.length-1)/2)*size*1.04,size,col,700,align,width))
 }
 function picture(img,x,y,w,h,z=1,scroll=null,fit=false){
  let a=img?.videoWidth||img?.naturalWidth,b=img?.videoHeight||img?.naturalHeight
  if(!a||!b){box(x,y,w,h,0,'#bed1ff');return}
  let k=(fit?Math.min:Math.max)(w/a,h/b)*z
  c.save();box(x,y,w,h,0,soft);c.clip();c.drawImage(img,x+(w-k*a)/2,y+(h-k*b)*(scroll??.5),a*k,b*k);c.restore()
 }
 function grad(a,b,from=0,to=960){let g=c.createLinearGradient(0,from,100,to);g.addColorStop(0,a);g.addColorStop(1,b);return g}
 function check(x,y,r){
  box(x-r,y-r,2*r,2*r,r,blue);c.beginPath();c.moveTo(x-r*.48,y);c.lineTo(x-r*.13,y+r*.33);c.lineTo(x+r*.5,y-r*.32);c.lineWidth=r*.16;c.strokeStyle=white;c.lineCap='round';c.stroke()
 }
 function rings(x,y){
  for(let i=0;i<5;i++){c.beginPath();c.arc(x,y,110+((i*91+80*p)%455),0,Math.PI*2);c.lineWidth=1.4;c.strokeStyle='#ffffff32';c.stroke()}
 }
 function caption(dark=false){
  c.save();c.globalAlpha=ease((t-.14)/.37)
  const words=s.caption.trim().split(/\s+/),parts=[];let a=''
  for(let w of words){if(a&&(a+' '+w).length>44){parts.push(a);a=''}a=(a+' '+w).trim()}if(a)parts.push(a)
  if(parts.length){
   let u=clamp((t-.35)/(s.d-.45),0,.999)*parts.length;
   c.translate(0,(1-ease((u%1)*9))*14)
   block(parts[Math.floor(u)],805,453,32,dark?white:navy,2)
   box(180,861,180,4,2,dark?'#ffffff55':'#bbcbf8');box(180,861,180*p,4,2,dark?white:blue)
  }c.restore()
 }
 function phone(){
  const old=s.shot==='Old website',tap=s.shot==='Tap demo',raw=s.shot==='Phone frame'
  let rot=old?-.08+.09*p:tap?.025*Math.sin(p*6):.08-.14*p, z=.91+.09*pop+(tap?.045*ease((p-.25)*2):0)
  c.save();c.translate(270,478+move);c.rotate(rot);c.scale(z,z);c.translate(-149,-269)
  c.shadowColor='#0b234b52';c.shadowBlur=25;c.shadowOffsetY=16
  box(0,0,298,538,42,'#667388');c.shadowColor='transparent'
  box(2,2,294,534,41,'#121622');box(7,7,284,524,36,white);c.clip()
  if(raw){picture(m,7,7,284,524,1,ease((p-.13)/.78),false)}
  else{
   box(7,7,284,524,0,old?'#f0ede7':white)
   write(project.brand,149,81,25,old?'#775839':navy,800,'center',241,'Georgia')
   c.save();box(7,100,284,428,0,white);c.clip();c.translate(0,old?-20*Math.sin(5*p):tap?-182:-186*ease((p-.22)/.69))
   if(photo)picture(photo,7,100,284,207,1+.13*p,.68)
   else{box(7,100,284,207,0,grad(blue,'#84b0ff',100,298));write(project.brand.slice(0,1).toUpperCase(),149,245,116,white)}
   if(old){
    write('Welcome',149,348,26,'#81503a',600,'center',235,'Georgia')
    for(let k=0;k<6;k++)box(35,370+13*k,k%3?226:147,5,2,'#d7cfc6')
    box(31,463,236,43,7,'#f3eae0');write('Contact us by phone',149,490,16,'#775839')
    if(p>.4){c.translate(0,35*(1-ease((p-.4)*7)));box(21,307,256,68,17,'#202537');box(34,320,41,41,23,'#eb5252');write('!',54,348,25,white);write('No answer',89,346,18,white,600,'left',167)}
   }else{
    write(project.topic,29,352,23,navy,700,'left',230)
    write('Your selection',29,393,16,'#657693',500,'left')
    box(29,411,240,47,10,soft);write(project.detail,46,441,19,navy,700,'left',191)
    write('⌄',248,440,19)
    write('Choose an option',29,502,16,'#657693',500,'left')
    let chose=tap&&p>.29
    box(29,516,147,47,10,chose?blue:soft);write(project.time,102,546,18,chose?white:navy,700,'center',130)
    box(183,516,86,47,10,soft);write('More',226,546,16)
    box(29,600,240,56,16,tap&&p>.74?'#143eba':blue);write(project.action,149,635,20,white,700,'center',218)
    if(tap){
     let q=ease((p-.35)/.32),x=100+49*q,y=545+84*q
     let hit=Math.min(Math.abs(p-.29),Math.abs(p-.74))
     if(hit<.12){c.strokeStyle='#559bff';c.lineWidth=4;c.globalAlpha=1-hit/.12;c.beginPath();c.arc(x,y,19+hit*292,0,7);c.stroke();c.globalAlpha=1}
     c.beginPath();c.moveTo(x,y);c.lineTo(x+12,y+42);c.lineTo(x+19,y+26);c.lineTo(x+37,y+24);c.closePath();c.fillStyle=navy;c.fill();c.strokeStyle=white;c.lineWidth=2;c.stroke()
    }
   }c.restore()
  }
  box(108,14,82,21,14,'#0c0e12');box(105,520,88,4,2,'#111827');c.restore()
 }
 const dark=['Photo reveal','End card','Kinetic text','Full frame','Conversation'].includes(s.shot)
 box(0,0,W,H,0,dark?grad('#336dff','#103fcf'):grad('#f9fcff','#d6e5ff'))
 if(dark)rings(270,495);else{box(-60,267,673,453,220,'#cbddff');rings(270,477)}
 switch(s.shot){
 case 'Full frame':case 'Photo reveal':{
  const full=s.shot==='Full frame'
  picture(photo,0,0,W,H,full?1:1.02+.13*p,full?.5:.52-.09*p,full)
  box(0,0,540,960,0,grad('#100c1099','transparent',0,469));box(0,0,540,960,0,grad('transparent','#0a0b15ef',568,905))
  if(full&&s.title){box(0,94,540,277,0,'#0917316b')}
  let w=s.title.trim().split(/\s+/),a=w.length>1?w.splice(0,Math.ceil(w.length/2)).join(' '):''
  c.save();c.translate(270,245-14*ease(p*3));c.rotate(-.045)
  if(a)write(a,0,-23,86,white,900,'center',442)
  let b=w.join(' ');c.font='900 88px Arial';let len=Math.min(462,c.measureText(b).width+47)
  if(b)box(-len/2,0,len,106,12,blue);write(b,0,80,88,white,900,'center',422)
  c.restore();caption(true);break}
 case 'Old website':case 'Phone scroll':case 'Tap demo':case 'Phone frame':
  block(s.title,148+move,481,52,navy,2);phone();caption();break
 case 'Confirmation':
  if(photo){picture(photo,0,0,W,H,1.23-.18*p);box(0,0,W,H,0,'#10182596')}
  c.save();c.translate(270,433+move);c.rotate(.04-.08*p);c.scale(.8+.2*pop,.8+.2*pop)
  box(-220,-218,440,438,27,white);check(0,-126,47)
  block(s.title,-20,397,41,navy,2,'center',0);box(-166,29,332,2,1,soft)
  write(project.result,0,85,27,blue);write(project.detail+'   /   '+project.time,0,142,24,navy,600,'center',365)
  c.restore();caption(!!photo);break
 case 'Conversation':
  block(s.title,190+move,450,63,white);box(34,290,398,135,30,white);block(project.topic,363,345,34,navy)
  c.globalAlpha=ease(t-.6);box(106,460,396,146,30,'#b6d4ff');block('Draft for team review',543,334,35,navy);c.globalAlpha=1;caption(true);break
 case 'Kinetic text':
  c.save();c.translate(270,410);c.rotate(-.05+.06*p);c.scale(.82+.24*pop,.82+.24*pop);block(s.title,0,435,95,white,4, 'center',0);c.restore();caption(true);break
 case 'End card':
  if(photo){picture(photo,0,0,W,H,1.18-.16*p);box(0,0,W,H,0,grad('#164fffac','#103bdbea',0,740))}
  write('HAXIONTECH',270,224+move,27,white,700)
  block(s.title,408+move,461,78,white,3)
  c.save();c.globalAlpha=ease((t-.55)*2);box(38,605,464,120,24,white);block(s.caption,673,420,31,blue,3);c.restore();break
 }
 let topDark=dark||s.shot==='Confirmation'&&photo
 write('HAXIONTECH',32,54,19,topDark?white:blue,800,'left')
 if(project.demo||(!['Full frame','Phone frame','Kinetic text','End card'].includes(s.shot))||(!m&&s.shot==='End card'&&photo)){box(346,29,162,35,18,topDark?'#131b38a8':white);write('FICTIONAL DEMO',427,52,15,topDark?white:navy)}
 if(index<project.scenes.length-1&&s.transition!=='Cut'&&t>s.d-.35||index>0&&project.scenes[index-1].transition!=='Cut'&&t<.35){
  let into=t<.35,q=into?t/.35:1-(s.d-t)/.35,kind=into?project.scenes[index-1].transition:s.transition
  if(kind==='Fade'){c.globalAlpha=into?1-q:q;box(0,0,W,H,0,white)}
  else{c.rotate(-.11);box(-180,(into?-1190:1010)+(into?0:-1150)*(into?0:q*q)+(into?1010*(1-q)**3:0),950,1170,0,blue)}
 }
 c.restore()
}
