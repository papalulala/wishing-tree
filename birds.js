window.createFlock=function(canvas){
 const g=canvas.getContext('2d'),{sin,cos,PI}=Math
 let width,height,last=-100
 function swallow(x,y,size,t,i){
  const beat=t*(12.6+i*.57)+i*2.4
  const flap=Math.max(0,Math.min(1,1.2+1.8*sin(t*1.67+i*2)))
  const lift=.33+flap*.66*sin(beat)
  g.save();g.translate(x,y);g.scale(size,size);g.rotate(.07*sin(t*1.45+i)-.04)
  for(const side of [-1,1]){
   const tip=-.72+.2*cos(beat)*flap,dy=-lift*1.16+side*.37
   g.beginPath();g.moveTo(.25,0)
   g.quadraticCurveTo(.05,dy*.63,tip,dy)
   g.quadraticCurveTo(-.23,dy*.44,-.23,0);g.closePath();g.fill()
  }
  g.beginPath();g.moveTo(.6,-.04);g.lineTo(.4,-.1)
  g.quadraticCurveTo(.25,-.22,.08,-.11);g.lineTo(-.46,-.04)
  g.lineTo(-1,-.24);g.lineTo(-.64,0);g.lineTo(-1,.16)
  g.lineTo(-.46,.06);g.quadraticCurveTo(.13,.21,.42,0);g.fill();g.restore()
 }
 return (now,mode,phaseMix=0,enter=1)=>{
  if(now-last<33&&width===innerWidth&&height===innerHeight)return
  last=now
  if(width!==innerWidth||height!==innerHeight){
   width=innerWidth;height=innerHeight
   const d=Math.min(2,devicePixelRatio)
   canvas.width=width*d;canvas.height=height*d;g.setTransform(d,0,0,d,0,0)
  }
  g.clearRect(0,0,width,height)
  const t=now/1000,phase=(t%22)/22,unit=Math.min(width,height)
  const lead=width*(phase*1.32-.06)
  const sun=[128,85,54],rain=[78,82,87],dusk=[76,41,57],night=[16,21,46]
  const blend=(a,b,k)=>a.map((x,i)=>Math.round(x+(b[i]-x)*k))
  const rgb=mode==='rain'?blend(sun,rain,enter):mode==='dusk'?blend(blend(rain,dusk,enter),night,phaseMix):mode==='night'?blend(night,sun,phaseMix):sun
  g.fillStyle='rgb('+rgb.join(',')+')'
  for(let i=0;i<3;i++){
   const x=lead-i*.084*width+.008*unit*sin(t*.85+i)
   const y=height*(.235+.039*sin(x/width*PI*2+.4)+[0,-.049,.038][i])+.009*unit*sin(t*1.37+i)
   g.globalAlpha=.76-i*.09
   swallow(x,y,Math.max(10,unit*.024)*(1-i*.13),t,i)
  }
 }
}
