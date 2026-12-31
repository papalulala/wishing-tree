(() => {
  const canvas=document.createElement('canvas')
  canvas.setAttribute('aria-hidden','true')
  canvas.style.cssText='position:absolute;pointer-events:none;transform:translate(-50%,-78%)'
  document.querySelector('#near').before(canvas)
  const g=canvas.getContext('2d'), {sin,cos,PI}=Math
  const fur='#fff', gold='#e9dc9d', ink='#824e43', pink='#e4808a'
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  function oval(x,y,w,h,c,a=0){
    g.beginPath();g.ellipse(x,y,w,h,a,0,2*PI);g.fillStyle=c;g.fill()
  }
  function shape(d,c){
    g.fillStyle=c;g.fill(new Path2D(d))
  }
  function line(d,c,w){
    g.lineWidth=w;g.strokeStyle=c;g.stroke(new Path2D(d))
  }
  const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
  // Travel, pause to think, turn uphill, then retrace the trail.
  let width,height,size,route,ratio
  function layout(){
    width=innerWidth;height=document.body.getBoundingClientRect().height || innerHeight
    size=Math.min(96,width*.135,Math.max(46,height*.102),height*.16)
    ratio=Math.min(devicePixelRatio,3)
    canvas.width=canvas.height=Math.ceil(size*2*ratio)
    canvas.style.width=canvas.style.height=size*2+'px'
    route=Math.min(width*.26,size*4.6)
  }
  // Each stop has a curved approach, travel time, rest and pose.
  const stops=[
    [-.39,.664,-.45,.69,6,3.8,'lake'],
    [.12,.737,-.21,.765,7,3,'think'],
    [.47,.665,.48,.731,6,4.6,'lake'],
    [-.08,.653,.23,.637,8,1.6,'rest'],
    [-.34,.714,-.43,.657,5,2.7,'think'],
    [.31,.755,-.08,.785,9,2,'rest'],
    [.05,.673,.44,.678,7,4,'lake'],
    [-.47,.699,-.17,.724,7,2.5,'think'],
    [.19,.699,-.16,.642,9,2,'rest']
  ]
  const period=stops.reduce((s,p)=>s+p[4]+p[5],0)
  function draw(t){
    let elapsed=t%period,i=0
    while(elapsed>=stops[i][4]+stops[i][5]){
      elapsed-=stops[i][4]+stops[i][5];i++
    }
    const [ax,ay,,,,,previous]=stops[(i+stops.length-1)%stops.length]
    const [bx,by,cx,cy,duration,rest,pose]=stops[i]
    const p=smooth(elapsed/duration),q=1-p
    const curve=(a,c,b)=>q*q*a+2*p*q*c+p*p*b
    const offset=curve(ax,cx,bx),depth=curve(ay,cy,by)
    const dx=(q*(cx-ax)+p*(bx-cx))*route
    const dy=(q*(cy-ay)+p*(by-cy))*height
    const dir=dx<0?-1:1
    const enter=smooth(elapsed/.95),arrive=smooth((elapsed-duration+.7)/1.4)
    const posture=name=>(previous===name?1-enter:0)+(pose===name?arrive:0)
    const bow=posture('think'),back=posture('lake')
    const side=dx/Math.hypot(dx,dy,3)*(1-back)*(1-.82*bow)*enter*(1-arrive)
    const walk=smooth(elapsed/.8)*smooth((duration-elapsed)/.8)
    const distance=Math.hypot(route*(cx-ax),height*(cy-ay))+Math.hypot(route*(bx-cx),height*(by-cy))
    const stride=2*PI*p*Math.min(duration*1.15,distance/(size*.19))
    const x=width*(height<540 ? .745 : .68)+route*offset
    const ground=height*depth
    const card=document.querySelector("footer")?.getBoundingClientRect()
    const y=card ? ground-Math.max(0,ground-card.top+size*.27)*smooth((card.right+size*1.4-x)/size) : ground
    canvas.style.left=x+'px';canvas.style.top=y+'px'
    g.setTransform(canvas.width/200,0,0,canvas.height/200,0,0)
    g.clearRect(0,0,200,200);g.translate(100,156)
    const scale=.30*(1-.12*smooth((.73-depth)/.075))
    g.scale(scale,scale);g.lineCap='round'
    oval(2,0,26,4,'#69411c40');oval(0,-1,15,2.6,'#57351455')
    const bob=1.6*walk*cos(2*stride)+.65*sin(t*2.6)
    const swing=sin(stride)*walk
    function tail(){
      g.save()
      g.scale(-side+.76*back+.45*(1-Math.abs(side))*(1-back)+.14*sin(t*2.1),1)
      const tip=-56+6*sin(t*2.25)
      line('M0 -32 C12 -51 33 -38 37 '+tip,fur,5.8)
      const p=.69,q=1-p
      const tx=36*q*q*p+99*q*p*p+37*p**3
      const ty=-32*q**3-153*q*q*p-114*q*p*p+tip*p**3
      oval(tx,ty,1.1,3,gold,-.65)
      g.restore()
    }
    if(back<.5)tail()
    for(const k of [-1,1]){
      const dx=k*(8*(1-Math.abs(side)*.65)+15*side*swing)
      const lift=8*walk*Math.max(0,k*cos(stride))
      const c=k<0?'#f3ece2':fur
      line('M'+k*6+' '+(-35+bob)+' Q'+(dx*.6+side*lift)+' -19 '+dx+' '+(-5-lift),c,11)
      oval(dx+side*2,-5-lift,6,5,c)
    }
    g.translate(0,bob)
    function arm(k){
      const x=k*(18*(1-Math.abs(side)*.7)-19*side*swing)*(1-bow)+bow*(k>0?8:-15)
      const y=-31-7*Math.abs(swing)-bow*(k>0?35:2)
      line('M'+k*6+' -71 Q'+(x*.58+k*(8+bow*14))+' -46 '+x+' '+y,k<0?'#f4ede5':fur,8.4)
      if(bow>.6 && k>0)oval(x,y,2,2,pink)
    }
    arm(-1)
    shape('M-8 -81 L-10.5 -32 Q-10 -26 0 -26 Q10.5 -26 10.5 -32 L8 -81Z',fur)
    shape('M-8.8 -49 C-3 -54 -3 -52 -9.2 -45 M8.2 -55 C-2 -48 1 -46 8.5 -52 M8.9 -48 C3 -46 3 -43 9.2 -45 M-9.6 -40 Q-6 -44 -9.9 -37',gold)
    arm(1)
    if(back>=.5)tail()
    // Original artwork coordinates, with the natural tilt levelled for walking.
    // Upright silhouette after rotation: ear -273.805, chin +234.734.
    const headHeight=95/5
    const headScale=headHeight/(273.805+234.734)
    g.translate(side*2+2*bow,-4*headHeight-234.734*headScale+7*bow)
    g.rotate(.235+.045*sin(t*1.5)+side*.06+.29*bow)
    g.scale(headScale,headScale)
    g.translate(-1540,-768)
    shape('M1229 777 L1095 593 L1289 655 C1370 520 1520 485 1695 566 L1860 441 L1830 666 C1900 827 1800 984 1595 987 Q1394 982 1329 946 Q1258 900 1229 777Z',fur)
    shape('M1095 593 L1290 657 L1234 778Z M1698 568 L1860 441 L1830 665Z',gold)
    g.save()
    g.clip(new Path2D('M1229 777 L1290 655 L1695 566 L1830 666 C1900 827 1800 984 1595 987 Q1394 982 1329 946 Q1258 900 1229 777Z'))
    shape('M1240 861 C1325 806 1328 828 1260 885Z M1269 906 Q1368 845 1295 929Z M1866 708 C1695 745 1699 788 1870 748Z M1860 781 Q1721 837 1861 813Z',gold)
    const turn=Math.min(1,back*1.75)
    const shift=side*91+dir*turn*530
    g.translate(shift+bow*12,bow*62-shift*.235)
    const blink=Math.max(bow,Math.pow(Math.max(0,cos(t*1.9)),100))
    for(const [x,y] of [[1390,764],[1648,702]]){
      if(blink>.65)line('M'+(x-27)+' '+y+' q32 28 54 -13',ink,14)
      else oval(x,y,21,22*(1-blink),ink)
    }
    shape('M1495 797 C1588 754 1608 758 1556 825 Q1502 828 1495 797Z',ink)
    line('M1547 820 L1561 871 Q1544 922 1499 903 M1561 871 Q1631 906 1656 841',ink,13)
    g.restore()
  }
  let start=performance.now()-1650,last=-100
  function frame(now){
    if(now-last>31){draw(reduce.matches?6:(now-start)/1000);last=now}
    if(!reduce.matches) requestAnimationFrame(frame)
  }
  layout();frame(performance.now())
  addEventListener('resize',()=>{layout();draw(reduce.matches?6:(performance.now()-start)/1000)})
  reduce.addEventListener('change',()=>requestAnimationFrame(frame))
})()
