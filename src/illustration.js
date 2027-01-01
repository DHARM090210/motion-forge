// Draw the public demo entirely on device.
function supper(){
 let canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920
 let c=canvas.getContext('2d');c.scale(2,2)
 function oval(x,y,w,h,color,a=0){c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,2*Math.PI);c.fill()}
 let g=c.createLinearGradient(0,0,420,960);g.addColorStop(0,'#102689');g.addColorStop(.62,'#325dff');g.addColorStop(1,'#151468')
 c.fillStyle=g;c.fillRect(0,0,540,960)
 for(let j=0;j<17;j++)for(let k=0;k<28;k++)if((j+k)%2===0){c.fillStyle='#ffffff0b';c.fillRect(36*j,36*k,36,36)}
 c.translate(274,595);c.rotate(-.19);c.scale(1,.84)
 oval(0,40,321,320,'#06154777');oval(0,10,318,318,'#a2a9d5');oval(0,0,318,318,'#fffef4')
 oval(0,0,301,301,'#2352dc');oval(0,0,296,296,'#fff8e9')
 oval(0,8,271,271,'#a44314');oval(0,0,271,271,'#ffb23c');oval(0,-2,250,250,'#f38922');oval(0,0,240,240,'#d5411c');oval(0,0,232,232,'#ffcc52')
 let seed=27;function random(){seed=seed*16807%2147483647;return seed/2147483647}
 for(let i=0;i<200;i++){let a=random()*6.28,d=245+20*random();oval(d*Math.cos(a),d*Math.sin(a),2+random()*9,2+random()*3,i%2?'#df681d':'#ffe484',a+1.57)}
 for(let i=0;i<74;i++){let a=random()*6.28,d=214*Math.sqrt(random());oval(d*Math.cos(a),d*Math.sin(a),8+random()*18,6+random()*10,i%3?'#ffea92':'#ff9e31',a)}
 for(let i=0;i<8;i++){
  c.rotate(Math.PI/4);c.beginPath();c.moveTo(0,0);c.lineTo(266,0);c.lineWidth=3;c.strokeStyle='#ac3a1377';c.stroke()
  for(let [x,y] of [[169,71],[87,35]]){
   oval(x,y+4,31,31,'#c64718');oval(x,y,31,31,'#ef4528')
   for(let n=0;n<8;n++)oval(x+36*(random()-.5),y+36*(random()-.5),2.5,2.5,'#ff9466')
  }
  oval(137,22,27,13,'#20894f',-.37);oval(138,20,22,3,'#6ec942',-.37)
  oval(199,121,16,16,'#392b4c');oval(199,121,8,8,'#ffda72')
 }
 return canvas.toDataURL('image/png')
}
