const $=id=>document.getElementById(id), room=location.hash.slice(1), ed=$('editor'),p=$('paper'),ctx=p.getContext('2d'),msg=$('msg'),send=$('send')
let strokes=[],ink='#302440',pen=null,hang,request
function redraw(){
 ctx.clearRect(0,0,960,640);ctx.lineWidth=7;ctx.lineJoin=ctx.lineCap='round'
 for(let [color,...pts] of strokes){ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(...pts[0]);if(pts.length===1)ctx.lineTo(pts[0][0]+.01,pts[0][1]);else for(let pt of pts)ctx.lineTo(...pt);ctx.stroke()}
}
for(let color of [ink,'#cb4360','#277a90','#da8426'].reverse()){
 let b=document.createElement('i');b.style.background=color;b.classList.toggle('active',color===ink)
 b.onclick=()=>{ink=color;document.querySelector('i.active').className='';b.className='active'};$('inks').prepend(b)
}
function point(e){let r=p.getBoundingClientRect();return [(e.clientX-r.left)*960/r.width,(e.clientY-r.top)*640/r.height]}
function finishStroke(e){
 if(e.pointerId===pen)pen=null
}
p.onpointerdown=e=>{
 if(submitting||e.isPrimary===false||e.button!==0)return
 pen=e.pointerId
 try{p.setPointerCapture(pen)}catch{}
 strokes.push([ink,point(e)])
 request=null
 msg.textContent=''
 redraw()
}
p.onpointermove=e=>{
 if(pen!==e.pointerId||submitting)return
 strokes.at(-1).push(point(e))
 redraw()
}
p.onpointerup=p.onpointercancel=p.onlostpointercapture=finishStroke
window.addEventListener('blur',()=>{pen=null})
ed.addEventListener('close',()=>{pen=null})
// Keep touch gestures inside the editor even when a stroke crosses its edge.
ed.addEventListener('touchmove',event=>{
 if(event.cancelable)event.preventDefault()
},{passive:false})
$('undo').onclick=()=>{if(!submitting){pen=null;strokes.pop();redraw();request=null}}
$('clearAll').onclick=()=>{if(!submitting){pen=null;strokes=[];redraw();request=null}}
$('write').onclick=()=>{msg.textContent='';ed.showModal()}
$('cancel').onclick=()=>ed.close()
$('closeView').onclick=()=>$('reader').close()
const artwork=new Image()
artwork.src='wish-paper.png'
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
 let sheet=document.createElement('canvas');sheet.width=528;sheet.height=384
 let g=sheet.getContext('2d'),tex=new T.CanvasTexture(sheet)
 const im=new Image()
 im.onload=async()=>{
  await artwork.decode()
  g.drawImage(artwork,0,0,sheet.width,sheet.height)
  g.drawImage(im,0,0,sheet.width,sheet.height)
  tex.needsUpdate=true
 }
 im.src=img
 let m=new T.Sprite(new T.SpriteMaterial({map:tex,rotation:(rand()-.5)*.32}));m.position.copy(b);m.position.y-=.19;m.scale.set(.57,.415,1);m.userData={img,sample,rope,id:saved[cards.length]?.id};if(highlight===m.userData.id)m.userData.born=performance.now();S.add(m);cards.push(m)
 return Math.atan2(b.x,b.z)
}
hang=(img,fresh)=>{let i=cards.length,a=card(img,Array.from({length:36},(_,k)=>k).filter(k=>k>29||k%4!==1)[i%28]+36*Math.floor(i/28));if(fresh){target=theta+Math.atan2(Math.sin(a-theta),Math.cos(a-theta));zoom=1;tilt=0}
$('count').textContent=saved.length+' 張心願卡'}
saved.forEach((d,i)=>hang(d.img,!!room&&i===saved.length-1));$('count').textContent=saved.length+' 張心願卡'
redrawCards=(fresh=false)=>{
 for(const m of cards.splice(0)){
  const rope=m.userData.rope
  S.remove(m,rope);rope.geometry.dispose();rope.material.dispose()
  m.material.map.dispose();m.material.dispose()
 }
 saved.forEach((d,i)=>hang(d.img,fresh&&i===saved.length-1));$('count').textContent=saved.length+' 張心願卡'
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
 let hit=ray.intersectObjects(cards)[0];if(hit)openCard(hit.object.userData)
}
R.setAnimationLoop(t=>{

 motions.forEach(update=>update(t||0));theta+=(target-theta)*.1;let r=dist/zoom,y=.12
 C.position.set(r*Math.sin(theta)*Math.cos(tilt),y+r*Math.sin(tilt+.05),r*Math.cos(theta)*Math.cos(tilt));C.lookAt(0,y,0);climate?.frame(t||0,C)
 cards.forEach((m,i)=>{m.material.rotation=.09*Math.sin(t*.0015+i*13);if(m.userData.born){const f=Math.max(0,1-(t-m.userData.born)/2300);m.material.color.setRGB(1+f,1+.6*f,1);m.scale.set(.57*(1+f),.415*(1+f),1)}});R.render(S,C)
})
}


let saved=[],ids=[],revision=-1,redrawCards,highlight,token='',page=0,working=false,rotated=0,reading,adminTimer
const cache=new Map(),selected=new Set(),modal=$('admin'),note=$('adminMsg'),cfg=window.wishConfig
async function api(path,body,auth=''){
 const headers={'Content-Type':'application/json',apikey:cfg.key}
 if(auth)headers.Authorization='Bearer '+auth
 const res=await fetch(cfg.url+path,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout?.(20000)})
 if(!res.ok){
  const error=await res.json().catch(()=>null)
  const wait=/^wish_wait:(\d+)$/.exec(error?.message||'')
  if(wait)cooldown(Number(wait[1]))
  throw Error('請檢查網路、帳號或使用額度。')
 }
 const raw=await res.text();return raw?JSON.parse(raw):null
}
const rpc=(name,data={},auth='')=>api('/rest/v1/rpc/wish_'+name,data,auth)
async function images(list,originals=false){
 const missing=list.filter(id=>originals||!cache.has(id))
 const rows=missing.length?await rpc('get',{ids:missing,originals}):[]
 if(originals)return rows
 for(const row of rows)cache.set(row.id,row.img)
 const result=list.filter(id=>cache.has(id)).map(id=>({id,img:cache.get(id)}))
 while(cache.size>150)cache.delete(cache.keys().next().value)
 return result
}
async function refresh(rotate=false){
 if(working||document.hidden)return
 working=true
 try{
  const state=await rpc('index',{known:revision})
  const all=state?.ids||ids
  const latest=state&&revision!==-1&&all[0]&&!ids.includes(all[0])?all[0]:null
  let shown=saved.map(d=>d.id).filter(id=>all.includes(id))
  if(!shown.length)shown=all.slice(0,40)
  else if(state)shown=[...new Set([...all.filter(id=>!ids.includes(id)),...shown,...all])].slice(0,40)
  if(rotate&&all.length>40&&!latest){
   const pool=all.filter(id=>!shown.includes(id))
   for(let i=0;i<Math.min(4,pool.length);i++){
    const j=Math.floor(Math.random()*pool.length)
    shown[4+rotated++%36]=pool.splice(j,1)[0]
   }
  }
  if(state||rotate&&all.length>40){
   const next=await images(shown.reverse())
   if(next.length!==shown.length)throw Error('更新中')
   saved=next;highlight=latest;ids=all;revision=state?.revision??revision
   for(const id of selected)if(!ids.includes(id))selected.delete(id)
   for(const id of cache.keys())if(!ids.includes(id))cache.delete(id)
   if(reading&&!ids.includes(reading))$('reader').close()
   redrawCards(!!latest)
   if(token&&state)await gallery()
  }
  $('count').textContent=ids.length+' 張心願卡'
 }catch{$('count').textContent='連線中斷，正在重試'}finally{working=false}
}
async function openCard(d){
 reading=d.id;$('view').classList.add('wish');$('view').src=d.img;$('caption').textContent='一張心願';$('reader').showModal()
 try{const [full]=await images([d.id],true);if(full&&reading===d.id)$('view').src=full.img}catch{}
}
let submitting=false,until=0
const visitorKey='wishVisitorId',timeKey='wishNextSubmission'
function visitor(){
 let id=localStorage.getItem(visitorKey)
 if(!id){id=crypto.randomUUID();localStorage.setItem(visitorKey,id)}
 return id
}
function cooldown(seconds){
 until=Date.now()+seconds*1000
 try{localStorage.setItem(timeKey,String(until))}catch{}
 updateButton()
}
function updateButton(){
 if(submitting||!cfg.url||!cfg.key)return
 const remaining=Math.max(0,Math.ceil((until-Date.now())/1000))
 send.disabled=remaining>0
 if(!remaining&&send.textContent==='送出心願 ✧')return
 send.textContent=remaining?'請等 '+Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):'送出心願 ✧'
}
try{until=Number(localStorage.getItem(timeKey))||0}catch{}
window.addEventListener('storage',e=>{
 if(e.key===timeKey){until=Number(e.newValue)||0;updateButton()}
})
setInterval(updateButton,1000)
updateButton()
async function upload(d,auth=''){
 const tmp=document.createElement('canvas');tmp.width=240;tmp.height=160
 const im=new Image();im.src=d.img;await im.decode()
 tmp.getContext('2d').drawImage(im,0,0,240,160)
 return rpc('add',{card_id:d.id,png:d.img,preview:tmp.toDataURL(),visitor_id:auth?null:visitor()},auth)
}
send.onclick=async()=>{
 if(submitting||Date.now()<until)return
 if(!strokes.length){msg.textContent='請先寫下心願';return}
 pen=null;submitting=true;send.disabled=true;msg.textContent='正在送出…'
 try{
  request??={id:crypto.randomUUID(),img:p.toDataURL()}
  if(request.img.length>500000){msg.textContent='圖畫太大，請減少筆畫再試';return}
  await upload(request);cooldown(180);request=null;strokes=[];redraw();msg.textContent='已掛上許願樹！';await refresh()
 }catch{msg.textContent=Date.now()<until?'請等倒數結束，筆跡已保留。':'未確認送出，筆跡已保留，請重試。'}finally{submitting=false;updateButton()}
}
function lock(){
 clearTimeout(adminTimer);token='';selected.clear();$('gallery').replaceChildren();$('login').reset();$('login').hidden=false;$('panel').hidden=true;note.textContent=''
}
$('manage').hidden=false
$('manage').onclick=()=>{lock();modal.showModal()}
modal.onclose=lock
$('back').onclick=$('logout').onclick=()=>modal.close()
$('login').onsubmit=async e=>{
 e.preventDefault();$('enter').disabled=true
 try{
  const user=await api('/auth/v1/token?grant_type=password',{email:$('email').value.trim(),password:$('secret').value})
  if(!await rpc('admin',{},user.access_token)||!modal.open)throw Error()
  token=user.access_token;adminTimer=setTimeout(()=>modal.close(),900000);$('login').reset();$('login').hidden=true;$('panel').hidden=false;page=0;await gallery()
 }catch{note.textContent='登入失敗，請確認管理權限與帳號密碼。'}finally{$('enter').disabled=false}
}
let drawVersion=0
async function gallery(){
 const version=++drawVersion
 page=Math.max(0,Math.min(page,Math.ceil(ids.length/40)-1))
 const rows=await images(ids.slice(page*40,page*40+40))
 if(!token||version!==drawVersion)return
 const box=$('gallery');box.replaceChildren()
 $('prev').disabled=!page;$('next').disabled=(page+1)*40>=ids.length
 function update(){
  $('total').textContent='第 '+(page+1)+' 頁 · 共 '+ids.length+' 張 · 已選 '+selected.size+' 張'
  $('remove').disabled=!selected.size
 }
 for(const row of rows){
  const label=document.createElement('label'),input=document.createElement('input'),img=new Image()
  img.src=row.img;input.type='checkbox';input.checked=selected.has(row.id)
  input.onchange=()=>{if(input.checked)selected.add(row.id);else selected.delete(row.id);update()}
  label.append(input,img);box.append(label)
 }
 update()
}
$('prev').onclick=()=>{page--;gallery()};$('next').onclick=()=>{page++;gallery()}
function action(id,fn){
 $(id).onclick=async()=>{
  if(!token)return
  $(id).disabled=true
  try{await fn();await refresh()}catch{note.textContent='操作未完成，請重新登入或重試。'}finally{$(id).disabled=id==='remove'&&!selected.size}
 }
}
action('remove',async()=>{
 if(!selected.size||!confirm('永久刪除選取的 '+selected.size+' 張雲端留言卡？'))return
 await rpc('remove',{ids:[...selected]},token);selected.clear();note.textContent='已刪除'
})
action('migrate',async()=>{
 const marker='wishImported:'+cfg.url
 const imported=new Set(JSON.parse(localStorage.getItem(marker)||'[]'))
 const local=JSON.parse(localStorage.getItem('starTree1')||'[]').filter(d=>!ids.includes(d.id)&&!imported.has(d.id))
 if(!local.length){note.textContent='沒有待匯入的卡片';return}
 if(!confirm('將 '+local.length+' 張本機留言公開到雲端？本機原件仍會保留。'))return
 for(let i=0;i<local.length;i++){if(!token)return;await upload(local[i],token);imported.add(local[i].id);localStorage.setItem(marker,JSON.stringify([...imported]));note.textContent='已匯入 '+(i+1)+' / '+local.length}
})
action('download',async()=>{
 const list=selected.size?[...selected]:[...ids],zip=new JSZip()
 if(!list.length){note.textContent='目前沒有可下載的卡片';return}
 for(let i=0;i<list.length;i+=20){
  if(!token)return
  const batch=list.slice(i,i+20),rows=await images(batch,true)
  if(rows.length!==batch.length)throw Error()
  await artwork.decode()
  const output=document.createElement('canvas')
  output.width=1440
  output.height=1048
  const brush=output.getContext('2d')
  for(const row of rows){
   const inkImage=new Image()
   inkImage.src=row.img
   await inkImage.decode()
   brush.clearRect(0,0,output.width,output.height)
   brush.drawImage(artwork,0,0,output.width,output.height)
   brush.drawImage(inkImage,0,0,output.width,output.height)
   zip.file(row.id+'.png',output.toDataURL().split(',')[1],{base64:true})
  }
  note.textContent='正在打包 '+(i+rows.length)+' / '+list.length
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(await zip.generateAsync({type:'blob'}));a.download='wishes.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);note.textContent='已建立 ZIP'
})
$('hint').textContent='請使用許願樹管理員帳號登入，請勿輸入 GitHub 或資料庫密碼。'
const url=location.origin+location.pathname+'#write',q=qrcode(0,'M');q.addData(url);q.make()
$('qr').innerHTML=q.createSvgTag(4,16)
$('qr').onclick=()=>{reading=null;$('view').classList.remove('wish');$('caption').textContent='掃碼許願';$('view').src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(q.createSvgTag(10,40));$('reader').showModal()}
if(room)ed.showModal()
build()
if(cfg.url&&cfg.key){
 refresh();let ticks=0;setInterval(()=>refresh(++ticks%5===0),3000)
}else{$('count').textContent='雲端尚未設定';send.disabled=true}
