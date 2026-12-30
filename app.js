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
let redrawCards,refreshPanel=()=>{};let displayLink,handleAdmin,handleReply,disconnectAdmin;const viewers=new Set();let built=false,watcher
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
 saved=next;refreshPanel();for(const c of viewers){if(c.open)c.send(next.at(-1))}hang(d.img,true);return 'ok'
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
   document.querySelector('footer b').textContent='Wishing Tree'
   build()
   watcher=new Peer()
   const offline=()=>document.querySelector('footer b').textContent='連線中斷 · 顯示已收到的卡片'
   watcher.on('error',offline)
   watcher.on('open',()=>{
    const link=displayLink=watcher.connect(room,{reliable:true})
    link.on('open',()=>link.send({watch:true}))
    link.on('data',d=>{
     if(d?.adminReply){handleReply(d);return}
     if(Array.isArray(d?.removed)){saved=saved.filter(x=>!d.removed.includes(x.id));redrawCards()}
     else receive(d,false)
     refreshPanel()
    })
    link.on('close',()=>{offline();disconnectAdmin()});link.on('error',()=>{offline();disconnectAdmin()})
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
   if(d?.adminAction){handleAdmin(c,d);return}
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
const hemi=new T.HemisphereLight(0xfff3db,0xc29867,1.8);S.add(hemi)
let light=new T.DirectionalLight(0xffe3ac,2.2);light.position.set(-4,8,5);S.add(light)
const climate=window.createWeather?.(hemi,light)
function mesh(g,col,pos){let m=new T.Mesh(g,new T.MeshStandardMaterial({color:col,flatShading:true}));m.position.copy(pos);S.add(m);return m}
function limb(a,b,r,s,col=0x603344){
 let dir=b.clone().sub(a),m=mesh(new T.CylinderGeometry(s,r,dir.length+.04,8),col,a.clone().lerp(b,.5))
 m.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize());return m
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
  climate?.material(name,mat)
  const model=new T.Mesh(geo,mat);model.scale.setScalar(.093);model.position.y=-2.62;S.add(model);if(name==="Leaf")climate?.attach(model)
 }))
 if(offset!==data.byteLength)throw Error('tree size')
}
loadTree().catch(e=>{console.error(e);$('count').textContent='樹木載入失敗，請重新整理'})

const shade=new Uint8Array(128*128*4)
for(let i=0;i<128*128;i++){
 const x=(i%128-64)/64,y=(Math.floor(i/128)-64)/64,r=x*x+y*y
 shade.set([59,34,12,Math.round(115*Math.max(0,1-r)**3+110*Math.exp(-r*26))],i*4)
}
const shadowMap=new T.DataTexture(shade,128,128)
shadowMap.needsUpdate=true
const shadow=new T.Sprite(new T.SpriteMaterial({map:shadowMap,transparent:true,depthWrite:false}))
shadow.scale.set(5.6,.68,1);shadow.position.set(0,-2.65,0);S.add(shadow)
let theta=0,target=0,zoom=1,dist,tilt=0,cards=[],ray=new T.Raycaster()
anchors.sort((a,b)=>Math.atan2(a.x,a.z)-Math.atan2(b.x,b.z))
function card(img,i,sample=false){
 let a=anchors[(i*17+18)%anchors.length],b=a.clone();b.y-=1.04+(i%4)*.21+Math.floor(i/36)%4*.5
 const rope=limb(a,b,.012,.012,0xffce81)
 let sheet=document.createElement('canvas');sheet.width=528;sheet.height=380
 let g=sheet.getContext('2d'),tex=new T.CanvasTexture(sheet)
 g.fillStyle=['#ffdb93','#f8a9b3','#a5e4df','#dabdff'][i%4];g.fillRect(0,0,528,380);g.fillStyle='#fff5de';g.fillRect(12,12,504,356)
 if(sample){g.fillStyle='#903d53';g.textAlign='center';g.font='bold 114px serif';g.fillText(img,264,235);img=sheet.toDataURL()}
 else{let im=new Image();im.onload=()=>{g.drawImage(im,12,22,504,336);tex.needsUpdate=true};im.src=img}
 let m=new T.Sprite(new T.SpriteMaterial({map:tex,rotation:(rand()-.5)*.32}));m.position.copy(b);m.position.y-=.19;m.scale.set(.57,.41,1);m.userData={img,sample,rope};S.add(m);cards.push(m)
 return Math.atan2(b.x,b.z)
}
;['平安','健康','幸福','勇氣','好運','快樂','自由','相遇'].forEach((s,i)=>card(s,i*4+1,true))
hang=(img,fresh)=>{let i=cards.length-8,a=card(img,Array.from({length:36},(_,k)=>k).filter(k=>k>29||k%4!==1)[i%28]+36*Math.floor(i/28));if(fresh){target=theta+Math.atan2(Math.sin(a-theta),Math.cos(a-theta));zoom=1;tilt=0}
$('count').textContent=saved.length+' 張心願卡'}
saved.forEach((d,i)=>hang(d.img,!!room&&i===saved.length-1));$('count').textContent=saved.length+' 張心願卡'
redrawCards=()=>{
 for(const m of cards.splice(8)){
  const rope=m.userData.rope
  S.remove(m,rope);rope.geometry.dispose();rope.material.dispose()
  m.material.map.dispose();m.material.dispose()
 }
 if($('reader').open&&$('caption').textContent==='一張心願'){$('reader').close();$('view').removeAttribute('src')}
 saved.forEach(d=>hang(d.img,false));$('count').textContent=saved.length+' 張心願卡'
}
function resize(){
 let w=innerWidth,h=innerHeight;R.setSize(w,h);C.aspect=w/h;C.updateProjectionMatrix();dist=Math.max(15.6,13.4/C.aspect)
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
 C.position.set(r*Math.sin(theta)*Math.cos(tilt),y+r*Math.sin(tilt+.05),r*Math.cos(theta)*Math.cos(tilt));C.lookAt(0,y,0);climate?.frame(t||0,C)
 cards.forEach((m,i)=>m.material.rotation=.09*Math.sin(t*.0015+i*13));R.render(S,C)
})
}


{
 const modal=$('admin'),form=$('login'),panel=$('panel'),gallery=$('gallery'),note=$('adminMsg')
 const key='wishing-tree-admin-v1',selected=new Set()
 let active=false,record,epoch=0,timeout
 async function verifier(password,salt){
  const encode=s=>new TextEncoder().encode(s)
  const material=await crypto.subtle.importKey('raw',encode(password),'PBKDF2',false,['deriveBits'])
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:encode(salt)},material,256)
  return Array.from(new Uint8Array(bits)).join('.')
 }
 const sessions=new WeakMap(),attempts=[]
 let pending,checking=false
 disconnectAdmin=()=>{if(modal.open)modal.close()}
 handleReply=d=>{if(pending&&pending.id===d.adminReply)pending.finish(d.result)}
 function remote(adminAction,extra){
  if(!displayLink?.open||pending)return Promise.resolve('尚未連上展示端，請稍後再試或重新掃碼。')
  return new Promise(resolve=>{
   const id=crypto.randomUUID()
   const timer=setTimeout(()=>finish('展示端沒有回應，請確認展示端已更新並重新掃碼。'),12000)
   function finish(result){clearTimeout(timer);pending=null;resolve(result)}
   pending={id,finish}
   try{displayLink.send({adminAction,id,...extra})}catch{finish('連線中斷，請重新掃碼。')}
  })
 }
 handleAdmin=async(c,d)=>{
  if(room||!viewers.has(c))return
  const reply=result=>{if(c.open)c.send({adminReply:d.id,result})}
  if(d.adminAction==='logout'){sessions.delete(c);return}
  const stored=localStorage.getItem(key)
  if(!stored)return reply('請先在展示端設定管理密碼。')
  if(d.adminAction==='login'){
   while(attempts.length&&Date.now()-attempts[0]>60000)attempts.shift()
   if(checking||attempts.length>=5)return reply('請稍後再試，每分鐘最多嘗試 5 次。')
   if(typeof d.password!=='string'||d.password.length>512)return reply('密碼格式錯誤。')
   checking=true;attempts.push(Date.now())
   const session={until:0,stored};sessions.set(c,session)
   try{
    const config=JSON.parse(stored)
    const proof=await verifier(d.password,config.salt)
    if(sessions.get(c)!==session||!c.open)return
    if(proof!==config.proof||stored!==localStorage.getItem(key))return reply('密碼錯誤，請再試一次。')
    attempts.pop();session.until=Date.now()+300000;reply('ok')
   }catch{reply('驗證失敗。')}finally{checking=false}
   return
  }
  const session=sessions.get(c)
  if(!session||session.stored!==stored||session.until<=Date.now())return reply('請關閉管理面板並重新登入。')
  if(d.adminAction!=='remove'||!Array.isArray(d.ids)||!d.ids.length)return
  const ids=new Set(d.ids)
  try{
   const current=JSON.parse(localStorage.getItem('starTree1')||'[]')
   const next=current.filter(x=>!ids.has(x.id))
   localStorage.setItem('starTree1',JSON.stringify(next));saved=next
  }catch{return reply('展示端儲存失敗，尚未刪除。')}
  session.until=Date.now()+300000
  selected.clear();redrawCards();refreshPanel()
  for(const v of viewers)if(v.open)v.send({removed:d.ids})
  reply('ok')
 }

 function lock(){
  if(room&&displayLink?.open&&(active||pending))displayLink.send({adminAction:"logout"})
  if(pending)pending.finish("已取消")
  active=false;epoch++;clearTimeout(timeout);selected.clear();gallery.replaceChildren()
  form.reset();form.hidden=false;panel.hidden=true;note.textContent='';$('enter').disabled=false
 }
 function renew(){clearTimeout(timeout);timeout=setTimeout(()=>modal.close(),300000)}
 function countSelection(){
  $('remove').disabled=!selected.size
  $('remove').textContent='刪除所選（'+selected.size+'）'
 }
 refreshPanel=()=>{
  if(!active)return
  gallery.replaceChildren()
  $('total').textContent=saved.length?'共 '+saved.length+' 張留言卡，請勾選要刪除的卡片':'目前沒有留言卡'
  for(const d of [...saved].reverse()){
   const label=document.createElement('label'),box=document.createElement('input'),img=document.createElement('img')
   box.type='checkbox';box.checked=selected.has(d.id)
   box.onchange=()=>{renew();note.textContent='';if(box.checked)selected.add(d.id);else selected.delete(d.id);countSelection()}
   img.alt='留言卡 '+(saved.indexOf(d)+1);img.src=d.img
   label.append(box,img);gallery.append(label)
  }
  countSelection()
 }
 $('manage').hidden=false
 $('manage').onclick=()=>{
  lock();record=room?'remote':localStorage.getItem(key)
  $('adminTitle').textContent=record?'管理員登入':'設定管理密碼'
  $('hint').textContent=record?'登入後即可管理這台裝置的留言卡。':'首次使用，請設定至少 8 個字元的密碼。僅適用於此瀏覽器，請妥善保存。'
  if(room)$('hint').textContent='請輸入展示端設定的管理密碼。僅在信任的展示畫面掃碼後登入。'
  $('repeatSecret').hidden=!!record;$('repeatSecret').disabled=!!record
  $('secret').autocomplete=record?'current-password':'new-password'
  $('enter').textContent=record?'登入':'設定並登入'
  modal.showModal();$('secret').focus()
 }
 modal.onclose=lock
 $('back').onclick=$('logout').onclick=()=>modal.close()
 form.onsubmit=async e=>{
  e.preventDefault()
  const password=$('secret').value,token=epoch
  if(!record&&(password.trim().length<8||password!==$('repeatSecret').value)){
   note.textContent='密碼至少需 8 個字元，且兩次輸入須相同。';return
  }
  $('enter').disabled=true
  try{
   if(room){
    note.textContent='正在連線至展示端…'
    const result=await remote('login',{password})
    if(epoch!==token||!modal.open)return
    if(result!=='ok'){note.textContent=result;form.reset();return}
   }else{
   const salt=record?JSON.parse(record).salt:crypto.randomUUID()
   const proof=await verifier(password,salt)
   if(epoch!==token||!modal.open)return
   if(record!==localStorage.getItem(key)){modal.close();return}
   if(record&&JSON.parse(record).proof!==proof){note.textContent='密碼錯誤，請再試一次。';form.reset();return}
   if(!record){record=JSON.stringify({salt,proof});localStorage.setItem(key,record)}
   }
   form.reset();form.hidden=true;panel.hidden=false;active=true;note.textContent='';$('adminTitle').textContent='管理留言卡'
   renew();refreshPanel()
  }catch{note.textContent='無法驗證，請確認已啟用瀏覽器儲存功能。'}
  finally{if(epoch===token)$('enter').disabled=false}
 }
 $('remove').onclick=async()=>{
  if(!active||!modal.open||!selected.size||!room&&record!==localStorage.getItem(key))return
  if(!confirm('確定永久刪除選取的 '+selected.size+' 張留言卡？刪除後無法復原。'))return
  const removed=[...selected]
  if(room){
   const token=epoch
   $('remove').disabled=true
   const result=await remote('remove',{ids:removed})
   if(token!==epoch)return
   if(result==='ok'){selected.clear();note.textContent='展示端已刪除選取的卡片。';renew()}
   else note.textContent=result
   refreshPanel();return
  }
  try{
   const current=JSON.parse(localStorage.getItem('starTree1')||'[]')
   const next=current.filter(d=>!selected.has(d.id))
   localStorage.setItem('starTree1',JSON.stringify(next));saved=next
  }catch{note.textContent='儲存失敗，尚未刪除。';return}
  selected.clear();redrawCards();refreshPanel();renew()
  note.textContent='已刪除 '+removed.length+' 張留言卡。'
  for(const c of viewers)if(c.open)c.send({removed})
 }
 if(!room)window.onstorage=e=>{
  if(e.key===key||e.key===null)modal.close()
  if(e.key==='starTree1'||e.key===null){
   const previous=saved;saved=JSON.parse(localStorage.getItem('starTree1')||'[]')
   selected.clear();redrawCards();refreshPanel()
   const removed=previous.filter(d=>!saved.some(x=>x.id===d.id)).map(d=>d.id)
   for(const c of viewers)if(c.open&&removed.length)c.send({removed})
  }
 }
}
