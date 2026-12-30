window.createWheat=function(canvas){
 const g=canvas.getContext('2d'),sin=Math.sin,cos=Math.cos
 const colors={
 sun:['#ac6725','#da902e','#ffc658','#ffea8a','#fff7ba'],
 rain:['#776544','#a58d50','#d4b46c','#e9d499','#fff0c8'],
 dusk:['#813d34','#bf5633','#ef903c','#ffc564','#ffe9a4'],
 night:['#222346','#343760','#525884','#8992be','#b3c7ec']}
 let w,h,theme,stems=[],heads=[],last=-100
 function ear(p,layer){
  const c=document.createElement('canvas');c.width=96;c.height=300
  const a=c.getContext('2d');a.translate(48,290)
  for(let i=0;i<12;i++)for(const side of [-1,1]){
   const y=-i*16+(side===1?6:0),spread=14+5*sin(i*.36)-i*.48
   a.beginPath();a.moveTo(0,y);a.quadraticCurveTo(side*spread,y-28,side*(spread+9),y-77)
   a.lineWidth=1.65;a.strokeStyle=p[layer+1];a.stroke()
   a.beginPath();a.moveTo(0,y);a.quadraticCurveTo(side*(spread+4),y-6,side*spread,y-37)
   a.quadraticCurveTo(-side*4,y-21,0,y);a.fillStyle=p[layer+(side===1?1:2)];a.fill()
   a.beginPath();a.moveTo(0,y-3);a.quadraticCurveTo(side*spread,y-16,side*spread,y-36)
   a.lineWidth=2.1;a.strokeStyle=p[layer+2];a.stroke()
  }
  return c
 }
 function layout(mode){
  w=innerWidth;h=innerHeight;theme=mode
  const d=Math.min(devicePixelRatio,1.5)
  canvas.width=w*d;canvas.height=h*d;g.setTransform(d,0,0,d,0,0)
  heads=[0,1,2].map(i=>ear(colors[mode],i))
  let seed=729
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  stems=[]
  const size=Math.min(h,w*1.15)
  for(let layer=0;layer<3;layer++){
   for(let i=0;i<Math.min(210,w/7);i++){
    const u=rand()*1.32-.3,x=u*w,edge=Math.min(1,Math.abs(u-.5)*2)
    const len=size*(.09+.29*edge**2)*(.64+rand()*.58)*(1-layer*.105)
    const lean=.48+rand()*.46+.11*sin(u*21)
    stems.push({x,y:h+size*(.015+rand()*.042),len,lean,layer,phase:rand()*6.28,head:len*(.24+rand()*.16)})
   }
  }
 }
 return function(now,mode){
  const changed=w!==innerWidth||h!==innerHeight||mode!==theme
  if(!changed&&now-last<33)return
  if(changed)layout(mode)
  last=now
  const time=now*.001,p=colors[mode]
  g.clearRect(0,0,w,h)
  for(const {x,y,len,lean,layer,phase,head} of stems){
   const wind=.047*sin(time*1.38-x*.008)+.022*sin(time*2.15-x*.014+phase*.4)+.008*sin(time*3+phase)
   const base=lean-.13,tip=lean+.12+wind
   const cx=x+sin(base)*len*.5,cy=y-cos(base)*len*.5
   const tx=cx+sin(tip)*len*.5,ty=cy-cos(tip)*len*.5
   g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(cx,cy,tx,ty)
   g.lineWidth=Math.max(.75,head*.028);g.strokeStyle=p[layer+1];g.stroke()
   g.save();g.translate(tx,ty);g.rotate(tip+wind*.42)
   g.drawImage(heads[layer],-head*.16,-head*.96,head*.32,head);g.restore()
  }
 }
}
