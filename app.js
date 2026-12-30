const $=id=>document.getElementById(id), room=location.hash.slice(1), ed=$('editor'),p=$('paper'),ctx=p.getContext('2d'),msg=$('msg'),send=$('send')
let strokes=[],ink='#302440',pen=null,peer,hang,request
function redraw(){
 ctx.clearRect(0,0,960,640);ctx.lineWidth=7;ctx.lineJoin=ctx.lineCap='round'
 for(let [color,...pts] of strokes){ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(...pts[0]);for(let pt of pts)ctx.lineTo(...pt);ctx.stroke()}
}
for(let color of [ink,'#cb4360','#277a90','#da8426'].reverse()){
 let b=document.createElement('i');b.style.background=color;b.classList.toggle('active',color===ink)
 b.onclick=()=>{ink=color;document.querySelector('i.active').className='';b.className='active'};$('inks').prepend(b)
}
function point(e){let r=p.getBoundingClientRect();return [(e.clientX-r.left)*960/r.width,(e.clientY-r.top)*640/r.height]}
p.onpointerdown=e=>{if(pen!==null||send.disabled)return;pen=e.pointerId;p.setPointerCapture(pen);strokes.push([ink,point(e)]);p.onpointermove(e)}
p.onpointermove=e=>{if(pen===e.pointerId){strokes.at(-1).push(point(e));redraw();request=null;msg.textContent=''}}
p.onlostpointercapture=()=>pen=null
$('undo').onclick=()=>{if(!send.disabled){strokes.pop();redraw();request=null}}
$('clearAll').onclick=()=>{if(!send.disabled){strokes=[];redraw();request=null}}
$('write').onclick=()=>{msg.textContent='';ed.showModal()}
$('cancel').onclick=()=>ed.close()
$('closeView').onclick=()=>$('reader').close()
const viewers=new Set();let built=false,watcher
let saved=room?[]:JSON.parse(localStorage.getItem('starTree1')||'[]')
function receive(d,fresh){
 if(!d||typeof d.id!=='string'||typeof d.img!=='string'||!d.img.startsWith('data:image/png;base64,')||saved.some(x=>x.id===d.id))return
 saved.push(d);if(built)hang(d.img,fresh)
}
function accept(d){
 if(!d||typeof d.id!=='string'||d.id.length>64||typeof d.img!=='string'||d.img.length>500000||!/^data:image\/png;base64,/.test(d.img))return '卡片格式或大小不符'
 if(saved.some(x=>x.id===d.id))return 'ok'
 let next=[...saved,{id:d.id,img:d.img}]
 try{localStorage.setItem('starTree1',JSON.stringify(next))}catch{return '主畫面儲存空間不足'}
 saved=next;for(const c of viewers){if(c.open)c.send(next.at(-1))}hang(d.img,true);return 'ok'
}
send.onclick=()=>{
 if(!strokes.length){msg.textContent='請先寫字或畫圖';return}
 request??={id:crypto.randomUUID(),img:p.toDataURL()}
 let done=false,conn,timer=setTimeout(()=>finish('未收到確認，請確認主畫面在線或改用同一個 Wi-Fi 後重試'),16000)
 function finish(s){
 if(done)return;done=true;clearTimeout(timer);send.disabled=false;conn?.close()
 if(s==='ok'){if(room)receive(request,true);strokes=[];redraw();request=null;msg.textContent='✧ 心願已掛上樹！可以再寫一張。';if(!room)ed.close()}
 else msg.textContent=s
 }
 send.disabled=true;msg.textContent='正在掛上心願…'
 if(!room)return finish(accept(request))
 peer?.destroy();peer=new Peer()
 peer.on('error',()=>finish('無法連線，請重新掃碼或重試'))
 peer.on('open',()=>{if(done)return;conn=peer.connect(room,{reliable:true});conn.on('open',()=>conn.send(request));conn.on('data',finish);conn.on('error',()=>finish('連線中斷，請重試'))})
}
if(room){
 
 document.body.className='remote'
 $('cancel').textContent='關閉看樹'
 $('cancel').onclick=()=>ed.close()
 ed.onclose=()=>{
  document.body.className=''
  if(!built){
   built=true;$('qr').style.display='none'
   document.querySelector('footer b').textContent='星夜許願樹'
   build()
   watcher=new Peer()
   const offline=()=>document.querySelector('footer b').textContent='連線中斷 · 顯示已收到的卡片'
   watcher.on('error',offline)
   watcher.on('open',()=>{
    const link=watcher.connect(room,{reliable:true})
    link.on('open',()=>link.send({watch:true}))
    link.on('data',d=>receive(d,false))
    link.on('close',offline);link.on('error',offline)
   })
  }
 }
 ed.showModal()
}else{
 build()
 const qr=$('qr')
 function host(){
 peer?.destroy();peer=new Peer()
 peer.on('open',id=>{let q=qrcode(0,'M');q.addData(location.href.split('#')[0]+'#'+id);q.make();qr.innerHTML=q.createSvgTag(4,16);qr.onclick=()=>{ $('view').src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(q.createSvgTag(10,40));$('caption').textContent='掃碼許願';$('reader').showModal()}})
 peer.on('connection',c=>{
  c.on('close',()=>viewers.delete(c))
  c.on('data',d=>{
   if(d?.watch===true){if(!viewers.has(c)){viewers.add(c);for(const item of saved)c.send(item)}return}
   c.send(accept(d))
  })
 })
 function retry(){qr.textContent='點此重連';qr.onclick=host}
 peer.on('disconnected',retry);peer.on('error',e=>{if(!peer.open)retry()})
 }
 host()
}
function build(){
const T=THREE,S=new T.Scene(),C=new T.PerspectiveCamera(40,1,.1,100),R=new T.WebGLRenderer({alpha:true,antialias:true}),el=R.domElement
$('scene').append(el);R.setPixelRatio(Math.min(devicePixelRatio,2))
const v=(...a)=>new T.Vector3(...a),rand=Math.random,pi=Math.PI
S.add(new T.HemisphereLight(0xffeeee,0xc285af,1.8))
let light=new T.DirectionalLight(0xffdeb4,2.2);light.position.set(-4,8,5);S.add(light)
function mesh(g,col,pos){let m=new T.Mesh(g,new T.MeshStandardMaterial({color:col,flatShading:true}));m.position.copy(pos);S.add(m);return m}
function limb(a,b,r,s,col=0x603344){
 let dir=b.clone().sub(a),m=mesh(new T.CylinderGeometry(s,r,dir.length+.04,8),col,a.clone().lerp(b,.5))
 m.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize())
}

const anchors=[],motions=[]
for(let i=0;i<36;i++){
 const a=i*pi/18,r=3.18+.22*Math.sin(i*4)
 anchors.push(v(r*Math.sin(a),.66+.29*Math.cos(i*3),r*Math.cos(a)))
}
async function loadTree(){
 const response=await fetch('tree.bin')
 if(!response.ok)throw Error('tree.bin')
 const data=await response.arrayBuffer()
 let offset=0
 function read(Type,n){
  const arr=offset%Type.BYTES_PER_ELEMENT?new Type(data.slice(offset,offset+n*Type.BYTES_PER_ELEMENT)):new Type(data,offset,n);offset+=arr.byteLength;return arr
 }
 const loader=new T.TextureLoader()
 await Promise.all([['Bark',809,3336,1],['Leaf',9400,16920,40],['Branch',1518,5112,40]].map(async ([name,n,count,frames])=>{
  const geo=new T.BufferGeometry()
  geo.setIndex(new T.BufferAttribute(read(Uint16Array,count),1))
  geo.setAttribute('uv',new T.BufferAttribute(read(Float32Array,n*2),2))
  const points=read(Int16Array,n*3*frames)
  const pos=new T.BufferAttribute(new Float32Array(n*3),3)
  geo.setAttribute('position',pos)
  function update(t){
   const frame=t%6400/160,i=Math.floor(frame),mix=frame-i
   const a=i*n*3,b=((i+1)%frames)*n*3
   for(let k=0;k<n*3;k++)pos.array[k]=(points[a+k]*(1-mix)+points[b+k]*mix)/400
   pos.needsUpdate=true
  }
  update(0);geo.computeVertexNormals()
  if(frames>1)motions.push(update)
  const map=await loader.loadAsync(name+'.png')
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
  const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:name==='Bark'?0:.32,roughness:1,emissiveMap:map,emissive:0x888888})
  const model=new T.Mesh(geo,mat);model.scale.setScalar(.093);model.position.y=-2.62;S.add(model)
 }))
 if(offset!==data.byteLength)throw Error('tree size')
}
loadTree().catch(e=>{console.error(e);$('count').textContent='樹木載入失敗，請重新整理'})
let hill=mesh(new T.IcosahedronGeometry(1,2),0x493359,v(0,-3,0));hill.scale.set(2.9,.44,2.1)
for(let j=0;j<130;j++){let a=rand()*pi*2,r=rand()*2.45;mesh(new T.IcosahedronGeometry(.018+rand()*.035),0xffb2ad,v(r*Math.sin(a),-2.54-.037*r*r,.72*r*Math.cos(a)))}
let theta=0,target=0,zoom=1,dist,tilt=0,cards=[],ray=new T.Raycaster()
anchors.sort((a,b)=>Math.atan2(a.x,a.z)-Math.atan2(b.x,b.z))
function card(img,i,sample=false){
 let a=anchors[(i*17+18)%anchors.length],b=a.clone();b.y-=1.04+(i%4)*.21+Math.floor(i/36)%4*.5
 limb(a,b,.012,.012,0xffce81)
 let sheet=document.createElement('canvas');sheet.width=528;sheet.height=380
 let g=sheet.getContext('2d'),tex=new T.CanvasTexture(sheet)
 g.fillStyle=['#ffdb93','#f8a9b3','#a5e4df','#dabdff'][i%4];g.fillRect(0,0,528,380);g.fillStyle='#fff5de';g.fillRect(12,12,504,356)
 if(sample){g.fillStyle='#903d53';g.textAlign='center';g.font='bold 114px serif';g.fillText(img,264,235);img=sheet.toDataURL()}
 else{let im=new Image();im.onload=()=>{g.drawImage(im,12,22,504,336);tex.needsUpdate=true};im.src=img}
 let m=new T.Sprite(new T.SpriteMaterial({map:tex,rotation:(rand()-.5)*.32}));m.position.copy(b);m.position.y-=.19;m.scale.set(.57,.41,1);m.userData={img,sample};S.add(m);cards.push(m)
 return Math.atan2(b.x,b.z)
}
;['平安','健康','幸福','勇氣','好運','快樂','自由','相遇'].forEach((s,i)=>card(s,i*4+1,true))
hang=(img,fresh)=>{let i=cards.length-8,a=card(img,Array.from({length:36},(_,k)=>k).filter(k=>k>29||k%4!==1)[i%28]+36*Math.floor(i/28));if(fresh){target=theta+Math.atan2(Math.sin(a-theta),Math.cos(a-theta));zoom=1;tilt=0}
$('count').textContent=saved.length+' 張心願卡'}
saved.forEach((d,i)=>hang(d.img,!!room&&i===saved.length-1));$('count').textContent=saved.length+' 張心願卡'
function resize(){
 let w=innerWidth,h=innerHeight;R.setSize(w,h);C.aspect=w/h;C.updateProjectionMatrix();dist=Math.max(15.6,13.4/C.aspect)
 let sky=$('sky');sky.width=w;sky.height=h;let g=sky.getContext('2d')
 for(let i=0;i<w*h/2400;i++){let x=rand()*w,y=rand()*h,r=rand()**5*2+.35;g.fillStyle='rgba(255,240,201,'+(.3+rand()*.7)+')';g.beginPath();g.arc(x,y,r,0,7);g.fill();if(r>2){g.fillRect(x-5,y-.4,10,.8);g.fillRect(x-.4,y-5,.8,10)}}
 for(let k=0;k<3;k++){g.fillStyle=['#65467d','#403666','#211f48'][k];g.beginPath();g.moveTo(0,h);for(let x=0;x<=w+5;x+=5)g.lineTo(x,h*(.7+k*.077+.065*Math.sin(x/w*3.14)+.02*Math.sin(x*.022+k*8)+.012*Math.sin(x*.056)));g.lineTo(w,h);g.fill()}
}
window.onresize=resize;resize()
function scale(f){zoom=Math.max(.65,Math.min(3.6,zoom*f))}
$('plus').onclick=()=>scale(1.23);$('minus').onclick=()=>scale(.81);$('home').onclick=()=>{target=tilt=0;zoom=1}
el.onwheel=e=>{e.preventDefault();scale(Math.exp(-.001*e.deltaY))}
let fingers=new Map(),tap
const gap=()=>{let [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e);tap=fingers.size===1?e:null}
el.onpointermove=e=>{
 let old=fingers.get(e.pointerId);if(!old)return
 if(tap&&Math.hypot(e.x-tap.x,e.y-tap.y)>6)tap=null
 let d=fingers.size===2?gap():0;fingers.set(e.pointerId,e)
 if(d)scale(gap()/d);else{target-=(e.x-old.x)*.008;tilt=Math.min(.8,Math.max(-.4,tilt+(e.y-old.y)*.005))}
}
el.onpointercancel=e=>{fingers.delete(e.pointerId);tap=null}
el.onpointerup=e=>{
 fingers.delete(e.pointerId);if(!tap)return;tap=null
 ray.setFromCamera({x:e.x/innerWidth*2-1,y:1-e.y/innerHeight*2},C)
 let hit=ray.intersectObjects(cards)[0];if(hit){let d=hit.object.userData;$('caption').textContent=d.sample?'示範心願':'一張心願';$('view').src=d.img;$('reader').showModal()}
}
R.setAnimationLoop(t=>{
 motions.forEach(update=>update(t||0));theta+=(target-theta)*.1;let r=dist/zoom,y=.12
 C.position.set(r*Math.sin(theta)*Math.cos(tilt),y+r*Math.sin(tilt+.05),r*Math.cos(theta)*Math.cos(tilt));C.lookAt(0,y,0)
 cards.forEach((m,i)=>m.material.rotation=.09*Math.sin(t*.0015+i*13));R.render(S,C)
})
}

