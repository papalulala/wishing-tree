window.createWeather=function(hemi,key){
 const $=id=>document.getElementById(id),menu=$('weather'),again=$('replay')
 const far=$('far').getContext('2d'),near=$('near').getContext('2d')
 const flock=window.createFlock?.($('birds'))
 const field=window.createWheat?.(document.getElementById("wheat"))
 const themes={
  sun:[0xfff9dc,0xffcd70,2.05,0xfff0ad,3.65,0x887043],
  rain:[0xe0eeff,0x9ca49a,1.9,0xfff8e3,1.4,0x737979],
  dusk:[0xffb9c5,0x885780,1.8,0xff9a42,3.2,0x915449],
  night:[0xa4c9ff,0x526299,1.25,0x91baff,1.05,0x374570]
 }
 let mode,start,last=-100,w,h,ratio,cleared=false
 let leaves
 const beamLine={value:new Float32Array(4)},screenSize={value:new Float32Array([1,1])}
 const materials=[],gold={value:0},random=Math.random,pi=Math.PI
 const {sin,cos}=Math
 const motes=Array.from({length:480},()=>[random(),random(),random(),random()*pi*2])
 function illuminate(){
  const [sky,ground,intensity,sun,power,glow]=themes[mode]
  hemi.color.setHex(sky);hemi.groundColor.setHex(ground);hemi.intensity=intensity
  key.color.setHex(sun);key.intensity=power;key.position.set(-5,mode==='dusk'?2:7,4)
  gold.value=mode==='sun'?1:0
  for(const m of materials)m.emissive.setHex(glow)
 }
 function startMode(){
  mode=menu.value;start=performance.now();cleared=false;last=-100
  document.body.dataset.weather=mode;document.body.classList.remove('clear')
  again.hidden=true;illuminate()
  try{localStorage.setItem('wishWeather',mode)}catch{}
 }
 let stored
 try{stored=localStorage.getItem('wishWeather')}catch{}
 menu.value=Object.hasOwn(themes,stored)?stored:'sun'
 menu.onchange=again.onclick=startMode;startMode()
 function material(name,m){
  materials.push(m)
  if(name==='Leaf'){
   m.onBeforeCompile=shader=>{
    shader.uniforms.wheat=gold;shader.uniforms.beamLine=beamLine;shader.uniforms.screenSize=screenSize
    shader.fragmentShader='uniform float wheat; uniform vec4 beamLine; uniform vec2 screenSize;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     float tone = dot(diffuseColor.rgb, vec3(.27,.66,.07));
     float grain = smoothstep(.018,.38,tone);
     vec3 amber = mix(vec3(.52,.225,.009),vec3(1.,.765,.092),grain);
     amber = mix(amber,vec3(1.,.91,.29),smoothstep(.37,.72,tone));
     diffuseColor.rgb = mix(diffuseColor.rgb,amber,wheat);
    `).replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     totalEmissiveRadiance = mix(totalEmissiveRadiance, diffuseColor.rgb * .48, wheat);
     vec2 screenPoint=gl_FragCoord.xy/screenSize;
     float shaft=abs(dot(vec3(screenPoint.x,1.0-screenPoint.y,1.0),beamLine.xyz));
     float sunlit=1.0-smoothstep(.01,.105,shaft);
     totalEmissiveRadiance += wheat*sunlit*vec3(.68,.52,.19)*(.55+grain);
    `)
   }
  }
  illuminate()
 }
 function glow(g,x,y,r,color){
  const gr=g.createRadialGradient(x,y,0,x,y,r)
  gr.addColorStop(0,color);gr.addColorStop(1,color.slice(0,7)+'00')
  g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2)
 }
 function dot(g,x,y,r,c){
  g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,2*pi);g.fill()
 }
 function rainbow(){
  const r=Math.min(w*.31,h*.38),x=w*.78,y=h*.55
  const grad=far.createRadialGradient(x,y,r*.84,x,y,r)
  ;['#b299ea00','#ac87dc','#80a8ec','#8bcbb6','#ffe896','#ffb979','#ed8a80','#ed8a8000'].forEach((c,i)=>grad.addColorStop(i/7,c))
  far.save();far.beginPath();far.rect(0,0,w,h*.53);far.clip()
  far.fillStyle=grad;far.fillRect(x-r,y-r,2*r,r)
  far.globalAlpha=1;far.globalCompositeOperation='destination-in'
  const fade=far.createLinearGradient(0,h*.39,0,h*.53)
  fade.addColorStop(0,'white');fade.addColorStop(1,'transparent')
  far.fillStyle=fade;far.fillRect(0,0,w,h);far.restore()
 }
 function sunshine(t,unit,camera){
  const x=w*(.025+.085*sin(t*.24)),y=-h*.16
  const tx=w*.5+unit*.15*sin(t*.45),ty=h*.41+unit*.05*cos(t*.31)
  const angle=Math.atan2(ty-y,tx-x),length=Math.hypot(tx-x,ty-y)+unit*.42
  const nx=-sin(angle),ny=cos(angle)
  beamLine.value.set([nx*w/unit,ny*h/unit,-(nx*x+ny*y)/unit,0])
  screenSize.value.set([Math.floor(w*Math.min(devicePixelRatio,2)),Math.floor(h*Math.min(devicePixelRatio,2))])
  if(camera)key.position.set(-cos(angle)*9,sin(angle)*9,3).applyQuaternion(camera.quaternion)
  near.save()
  near.globalCompositeOperation='screen'
  near.translate(x,y)
  
  for(const [offset,width,opacity] of [[-.23,.095,.09],[-.13,.024,.14],[-.07,.052,.16],[.02,.115,.17],[.105,.018,.13],[.19,.063,.1]]){
   near.save();near.rotate(angle+offset+.008*Math.sin(t*.34+offset*19))
   const spread=length*width
   const beam=near.createLinearGradient(0,0,length,0)
   beam.addColorStop(0,'#fffce5');beam.addColorStop(.58,'#ffed99');beam.addColorStop(1,'rgba(255,221,115,0)')
   near.fillStyle=beam;near.globalAlpha=opacity/5
   for(let k=1;k<=5;k++){
    near.beginPath();near.moveTo(0,-2);near.lineTo(length,-spread*k/5)
    near.lineTo(length,spread*k/5);near.lineTo(0,2);near.fill()
   }
   near.restore()
  }
  near.restore()
  glow(near,tx,ty,unit*.23,'#ffec7252')
  if(!leaves||!camera)return
  camera.updateMatrixWorld();leaves.updateMatrixWorld()
  const pos=leaves.geometry.attributes.position,point=leaves.position.clone()
  for(let i=0;i<220;i++){
   const [a,b,c,d]=motes[i],age=(t*(.27+c*.16)+b)%1
   point.fromBufferAttribute(pos,Math.floor(a*pos.count)).applyMatrix4(leaves.matrixWorld).project(camera)
   const px=(1+point.x)*w/2,py=(1-point.y)*h/2
   const strength=1-Math.abs(nx*(px-x)+ny*(py-y))/(.105*unit)
   if(strength<=0||point.z>1||point.z< -1)continue
   const fx=px+unit*.018*sin(d+age*5),fy=py-unit*age*(.05+.09*c)
   near.globalAlpha=sin(age*pi)*Math.min(1,strength*2)
   glow(near,fx,fy,5+c*7,'#ffffffb8')
   dot(near,fx,fy,.85+c*1.65,'#fff')
  }
  near.globalAlpha=1
 }
 function frame(now,camera){
  flock?.(now,mode)
  field?.(now,mode)

  const resized=w!==innerWidth||h!==innerHeight
  if(!resized&&last>=0&&(mode==='dusk'||(mode==='rain'&&cleared)||now-last<32))return
  last=now
  if(resized){
   w=innerWidth;h=innerHeight;ratio=Math.min(devicePixelRatio,1.5)
   for(const g of [far,near]){g.canvas.width=w*ratio;g.canvas.height=h*ratio;g.setTransform(ratio,0,0,ratio,0,0)}
  }
  const t=Math.max(0,(now-start)/1000),unit=Math.min(w,h)
  for(const g of [far,near]){g.globalAlpha=1;g.clearRect(0,0,w,h)}
  if(mode==='rain'){
   const amount=Math.min(1,Math.max(0,(15-t)/4))
   if(t>11)document.body.classList.add('clear')
   if(t>=15){
    again.hidden=false;far.globalAlpha=Math.min(.45,(t-15)*.15);rainbow()
    if(t>=18)cleared=true
   }else{
    near.strokeStyle='rgba(235,247,255,.55)';near.lineWidth=.85;near.globalAlpha=amount
    near.beginPath()
    for(const [a,b,c] of motes){
     const length=5+c*12,x=((a+t*(.03+c*.025))%1)*(w+26)-13,y=((b+t*(.48+c*.43))%1)*(h+25)-20
     near.moveTo(x,y);near.lineTo(x+length*.18,y+length)
    }
    near.stroke()
   }
  }else if(mode==='night'){
   glow(far,w*.8,h*.21,unit*.155,'#c5d9ff66');dot(far,w*.8,h*.21,unit*.032,'#fff3d2')
   for(const [a,b,c,d] of motes){
    far.globalAlpha=(.58+.32*Math.sin(t*1.3+d))*(1-b*.82)
    dot(far,a*w,b*h*.49,.3+c**4*1.25,'#fff9ec')
   }
   for(let i=0;i<105;i++){
    const [a,b,c,d]=motes[i],g=i%3===0?near:far
    const x=w*(a+.052*Math.sin(t*.57+d)+.016*Math.cos(t*1.21+b*20)),y=h*(.35+b*.61+.052*Math.cos(t*.76+d)+.019*Math.sin(t*1.52+a*20))
    g.globalAlpha=.12+.87*(.5+.5*Math.sin(t*(1+c)+d))**2
    glow(g,x,y,6+12*c,'#d4ff4599');dot(g,x,y,.8+1.45*c,'#ffffa1')
   }
  }else if(mode==='dusk'){
   glow(far,w*.2,h*.43,unit*.34,'#ffb443d9');dot(far,w*.2,h*.43,unit*.042,'#fff0ad')
  }else{
   sunshine(t,unit,camera)
  }
 }
 return {material,frame,attach:model=>{leaves=model}}
}



