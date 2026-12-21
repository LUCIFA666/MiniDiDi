import {fleetRenderer} from './fleet-render.js';
import {poseAt} from './motion.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/OrbitControls.js';
const $=id=>document.getElementById(id);
const colors=['#006bbc','#c63763','#087e65','#9b4a20','#2650af','#7836d6'];
const statusText={idle:'空闲待命',pickup:'前往接客',occupied:'正在载客'};
const orderText={waiting:'等待派车',assigned:'前往接客',onboard:'行程中',completed:'已送达'};
let state=null,selected='M01',view='3d',comparison=null,toastTimer;
let renderer,scene,camera,controls,city,routeGroup,orderGroup,carMeshes=new Map(),lastMapVersion;
const campusImage=new Image();campusImage.src='/jiading.svg';
let canvas2d=document.createElement('canvas'),ctx=canvas2d.getContext('2d');
const host=$('canvas-host');
const historyFrames=[];
const drawFleet=fleetRenderer($('matlab-map'));
const mapUnits=p=>({x:p.x*25,y:p.y*25});
const overlay=document.createElement('canvas'),labels=overlay.getContext('2d');
overlay.style.cssText='position:absolute;inset:0;pointer-events:none;width:100%;height:100%';
host.style.position='relative';host.append(overlay);
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4500);}
async function api(path,data){const response=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const j=await response.json();if(!response.ok)throw Error(j.error||'请求失败');return j;}
function el(tag,cls,text){let e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function box(w,h,d,color,x,y,z,roughness=.8){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness}));m.position.set(x,y,z);return m;}
function init3D(){
  try{
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor('#132a30');
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;host.append(renderer.domElement);
    scene=new THREE.Scene();scene.fog=new THREE.Fog('#132a30',55,105);
    camera=new THREE.PerspectiveCamera(39,1,.1,180);camera.position.set(34,34,37);
    controls=new OrbitControls(camera,renderer.domElement);controls.target.set(11,0,9);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.43;controls.minDistance=17;controls.maxDistance=65;controls.maxTargetRadius=60;
    scene.add(new THREE.HemisphereLight('#d9efe2','#344e50',2.5));let sun=new THREE.DirectionalLight('#fff6de',3);sun.position.set(10,25,15);scene.add(sun);
    city=new THREE.Group();routeGroup=new THREE.Group();orderGroup=new THREE.Group();scene.add(city,routeGroup,orderGroup);
    renderer.domElement.addEventListener('pointerdown',e=>{renderer.domElement.dataset.pointerX=e.clientX;renderer.domElement.dataset.pointerY=e.clientY;});
    renderer.domElement.addEventListener('pointerup',e=>{
      if(Math.hypot(e.clientX-Number(renderer.domElement.dataset.pointerX),e.clientY-Number(renderer.domElement.dataset.pointerY))>5)return;
      const rect=renderer.domElement.getBoundingClientRect(),mouse=new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(mouse,camera);
      const hits=ray.intersectObjects([...carMeshes.values()],true);if(hits.length){let m=hits[0].object;while(m&&!m.userData.id)m=m.parent;if(m){selected=m.userData.id;renderPanel();renderRoutes();}}
    });
  }catch(e){renderer=null;view='2d';$('view-3d').disabled=true;$('map-hint').textContent='当前设备使用 2D 视图';toast('WebGL 不可用，已切换到 2D 视图');}
}
function clearGroup(group){if(!group)return;while(group.children.length){const c=group.children[0];group.remove(c);c.traverse(o=>{o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();});}}
function buildCity(map){
  if(!renderer)return;clearGroup(city);lastMapVersion=map.version;
  const base=box(map.width+.7,.36,map.height+.7,'#263f43',(map.width-1)/2,-.31,(map.height-1)/2);city.add(base);
  const road=box(map.width,.08,map.height,'#365251',(map.width-1)/2,-.08,(map.height-1)/2);city.add(road);
  let grid=new THREE.GridHelper(map.width,map.width,'#4a6860','#3f5c56');grid.position.set((map.width-1)/2,-.025,(map.height-1)/2);grid.scale.z=map.height/map.width;city.add(grid);
  if(map.id==='tongji-jiading'){
    const texture=new THREE.TextureLoader().load('/jiading.svg');texture.colorSpace=THREE.SRGBColorSpace;
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(map.width-1,map.height-1),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));ground.rotation.x=-Math.PI/2;ground.position.set((map.width-1)/2,.01,(map.height-1)/2);city.add(ground);
    controls.target.set((map.width-1)/2,0,(map.height-1)/2);camera.position.set(15.72,36,26);controls.maxDistance=90;return;
  }
  controls.target.set(11,0,9);camera.position.set(34,34,37);
  // Deterministic procedural geometry: no external models, imagery or network dependencies.
  for(let y=2;y<map.height;y+=6)for(let x=2;x<map.width;x+=6){
    city.add(box(2.65,.17,2.65,'#769282',x+.5,.035,y+.5));
    const h=1.2+((x*17+y*13)%7)*.28;
    city.add(box(1.62,h,1.62,(x+y)%3===0?'#9db9a4':'#b9cbb4',x+.4,h/2+.13,y+.45));
    city.add(box(1.72,.09,1.72,'#d9e0c8',x+.4,h+.17,y+.45));
    city.add(box(.8,.3,.7,'#809b8c',x+.4,h+.35,y+.45));
    for(let floor=.5;floor<h;floor+=.5){city.add(box(1.64,.07,1.64,'#76948a',x+.4,floor,y+.45));}
  }
  for(let x=0;x<map.width;x+=6)for(let y=0;y<map.height;y+=6){
    const t=new THREE.Mesh(new THREE.SphereGeometry(.27,7,6),new THREE.MeshStandardMaterial({color:'#729875',roughness:1}));t.position.set(x+.65,.43,y+.62);city.add(t);
  }
  let ring=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-.8,-.05,-.8),new THREE.Vector3(map.width-.2,-.05,-.8),new THREE.Vector3(map.width-.2,-.05,map.height-.2),new THREE.Vector3(-.8,-.05,map.height-.2)]),new THREE.LineBasicMaterial({color:'#719280'}));city.add(ring);
}
function makeCar(v,index){const group=new THREE.Group();group.userData.id=v.id;const color=colors[index%colors.length];group.add(box(.82,.29,.45,color,0,.22,0,.45));group.add(box(.43,.23,.4,'#d6e2d4',-.03,.45,0,.35));group.add(box(.23,.17,.405,'#486967',.055,.46,0,.25));for(let x of [-.25,.25])for(let z of [-.24,.24]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.06,10),new THREE.MeshStandardMaterial({color:'#233d3c'}));wheel.rotation.x=Math.PI/2;wheel.position.set(x,.16,z);group.add(wheel);}const marker=new THREE.Mesh(new THREE.RingGeometry(.56,.6,28),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.55,side:THREE.DoubleSide}));marker.rotation.x=-Math.PI/2;marker.position.y=.04;marker.userData.statusRing=true;group.add(marker);group.position.set(v.position.x,0,v.position.y);scene.add(group);carMeshes.set(v.id,group);return group;}
function renderRoutes(){
  if(!renderer||!state)return;clearGroup(routeGroup);clearGroup(orderGroup);
  for(const v of state.vehicles){
    let route=v.route||[];if(v.id===selected&&route.length>1){let points=route.map(p=>new THREE.Vector3(p.x,.09,p.y));routeGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#dcdfa2',transparent:true,opacity:.9})));}
  }
  for(const o of state.orders.filter(o=>o.status==='waiting'||o.status==='assigned').slice(-30)){
    let mat=new THREE.MeshBasicMaterial({color:0xf56817});let marker=new THREE.Mesh(new THREE.SphereGeometry(.19,12,8),mat);marker.position.set(o.pickup.x,.42,o.pickup.y);orderGroup.add(marker);
  }
  const car=state.vehicles.find(v=>v.id===selected);if(car&&car.order){const order=state.orders.find(o=>o.id===car.order);if(order){const goal=order.picked<0?order.pickup:order.dropoff;let marker=new THREE.Mesh(new THREE.TorusGeometry(.38,.04,8,24),new THREE.MeshBasicMaterial({color:'#f3de9f'}));marker.rotation.x=-Math.PI/2;marker.position.set(goal.x,.11,goal.y);orderGroup.add(marker);}}
}
function applyView(){if(view==='3d'&&renderer){canvas2d.remove();host.append(renderer.domElement);$('view-3d').classList.add('active');$('view-2d').classList.remove('active');}else{renderer?.domElement.remove();host.append(canvas2d);$('view-2d').classList.add('active');$('view-3d').classList.remove('active');}$('map-hint').textContent=view==='3d'&&renderer?'拖动旋转 · 滚轮缩放 · 点击车辆查看路线':'点击下方车队卡片查看路线';resize();}
function resize(){const {width,height}=host.getBoundingClientRect();if(!width||!height)return;overlay.width=width*devicePixelRatio;overlay.height=height*devicePixelRatio;if(renderer){renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();}canvas2d.width=width*devicePixelRatio;canvas2d.height=height*devicePixelRatio;canvas2d.style.width=width+'px';canvas2d.style.height=height+'px';}
function drawMap(cars){
  const ratio=devicePixelRatio,w=overlay.width/ratio,h=overlay.height/ratio;
  const scale=Math.min((w-16)/31.44,(h-68)/22.16);
  const ox=(w-31.44*scale)/2,oy=(h-22.16*scale)/2;
  const flat=view==='2d'||!renderer;
  function project(p,height=0){
    if(flat)return [ox+p.x*scale,oy+p.y*scale];
    const q=new THREE.Vector3(p.x,height,p.y).project(camera);
    return [(1+q.x)*w/2,(1-q.y)*h/2];
  }
  if(flat){
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#132a30';ctx.fillRect(0,0,w,h);
    if(campusImage.naturalWidth)ctx.drawImage(campusImage,ox,oy,31.44*scale,22.16*scale);
    const route=cars.find(v=>v.id===selected)?.route||[];
    ctx.beginPath();for(const p of route)ctx.lineTo(...project(p));
    ctx.strokeStyle='#6c33be';ctx.lineWidth=2;ctx.stroke();
  }
  labels.setTransform(ratio,0,0,ratio,0,0);labels.clearRect(0,0,w,h);
  const used=[];
  function tag(x,y,str,color,person=false){
    const g=labels;g.font='bold 11px system-ui';g.textAlign='center';g.textBaseline='middle';
    const width=g.measureText(str).width+(person?28:10);
    let left=x-width/2,top;
    for(const dy of [-30,13,-51,34,-72,55]){
      top=y+dy;
      if(top>0&&top<h-18&&!used.some(([l,t,r])=>Math.abs(t-top)<19&&left<r&&left+width>l))break;
    }
    used.push([left,top,left+width]);
    g.strokeStyle=color;g.lineWidth=1.4;g.beginPath();g.moveTo(x,y);g.lineTo(x,top+9);g.stroke();
    g.fillStyle=color;g.beginPath();g.roundRect(left,top,width,18,5);g.fill();
    g.fillStyle='white';g.fillText(str,x+(person?8:0),top+9);
    if(person){
      g.beginPath();g.arc(left+9,top+5,2.4,0,7);g.fill();
      g.beginPath();g.arc(left+9,top+14,5,Math.PI,2*Math.PI);g.fill();
    }
  }
  for(const o of state.orders.filter(o=>['waiting','assigned'].includes(o.status))){
    const [x,y]=project(o.pickup);
    labels.fillStyle='#ff7215';labels.beginPath();labels.arc(x,y,5,0,7);labels.fill();
    tag(x,y,'接 #'+o.id,'#b83f04',true);
  }
  cars.forEach((v,i)=>{
    const [x,y]=project(v.position,.35);
    tag(x,y,v.id==='M01'?'M01 · MATLAB':v.id,colors[i]);
    if(flat){
      ctx.save();ctx.translate(x,y);ctx.rotate(v.yaw);
      ctx.fillStyle=colors[i];ctx.beginPath();ctx.roundRect(-9,-5,18,10,3);ctx.fill();
      ctx.strokeStyle='white';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#c6eff7';ctx.fillRect(2,-4,4,8);ctx.restore();
    }
  });
}
function renderPhone(){const canvas=$('phone-pose'),c=canvas.getContext('2d');c.clearRect(0,0,110,60);c.strokeStyle='#e8eee3';for(let x=5;x<110;x+=10){c.beginPath();c.moveTo(x,0);c.lineTo(x,60);c.stroke();}for(let y=0;y<60;y+=10){c.beginPath();c.moveTo(0,y);c.lineTo(110,y);c.stroke();}const p=state.phone?.pose;if(!p)return;const x=55+Math.max(-48,Math.min(48,p.east*4)),y=30-Math.max(-24,Math.min(24,p.north*4));c.fillStyle=state.phone.connected?'#729a82':'#b6c3b0';c.save();c.translate(x,y);c.rotate(p.yaw);c.beginPath();c.moveTo(0,-6);c.lineTo(4,5);c.lineTo(-4,5);c.closePath();c.fill();c.restore();}
function renderPanel(){
  if(!state)return;const m=state.metrics;
  $('map-title').textContent=state.map.name||'经典网格';$('map-choice').value=state.map.id;$('map-unit').textContent=state.map.id==='tongji-jiading'?'路段':'m';
  $('metric-fleet').textContent=state.vehicles.filter(c=>c.connected).length;$('fleet-caption').textContent=`${state.vehicles.filter(c=>c.kind==='virtual').length} 辆数字车 · ${m.active_vehicles} 辆执行任务`;
  $('metric-complete').textContent=m.completed;$('complete-caption').textContent=`共 ${m.orders} 笔订单 · 完成率 ${(m.completion_rate*100).toFixed(0)}%`;
  $('metric-wait').textContent=m.mean_wait_ticks.toFixed(1);$('metric-distance').textContent=m.total_distance;
  $('safety').textContent=m.collisions===0?'● 零碰撞':`● ${m.collisions} 次碰撞`;$('clock').textContent=`T + ${String(state.tick).padStart(4,'0')} s`;
  $('pause').textContent=state.paused?'▶ 继续仿真':'Ⅱ 暂停仿真';$('strategy').value=state.strategy;$('speed').value=String(state.speed);
  $('pending-count').textContent=`${m.pending} 待分配`;$('fleet-summary').textContent=`${m.active_vehicles} 执行任务 / ${state.vehicles.length} 辆`;
  const rows=state.orders.slice(-18).reverse().map(o=>{let row=el('div','order-row'),top=el('div','order-top');top.append(el('span','order-id',`# ${String(o.id).padStart(3,'0')}`),el('span','order-badge '+o.status,orderText[o.status]));let trip=el('div','trip');trip.append(el('i'),el('span','',`接 ${o.pickup.x*25|0}, ${o.pickup.y*25|0}`),el('span','arrow','→'),el('span','',`${o.dropoff.x*25|0}, ${o.dropoff.y*25|0}`));let meta=el('div','order-meta');meta.append(el('span','',o.car>=0?(state.vehicles[o.car]?.id||'车辆'):'等待可用车辆'),el('span','',`T + ${o.arrival} s`));row.append(top,trip,meta);return row;});$('orders').replaceChildren(...rows);
  $('fleet').replaceChildren(...state.vehicles.map((v,i)=>{let button=el('button','vehicle'+(selected===v.id?' active':''));let top=el('div','vehicle-top');let swatch=el('i','car-swatch');swatch.style.background=colors[i%colors.length];top.append(el('span','',v.id),swatch);button.append(top,el('div','vehicle-status',v.connected?statusText[v.status]:'连接中断 · 保留占位'),el('div','vehicle-stats',`${v.completed} 单 / ${v.distance} 段`));button.addEventListener('click',()=>{selected=v.id;renderPanel();renderRoutes();});return button;}));
  const current=state.vehicles.find(v=>v.id===selected);if(current)$('selection-info').textContent=`${current.id} · ${statusText[current.status]} · 坐标 (${(current.cell.x*25)}, ${(current.cell.y*25)})${current.order?` · 订单 #${current.order} · 目标 (${(current.goal.x*25)}, ${(current.goal.y*25)})`:' · 等待下一次派单'}`;
  const matlab=state.vehicles.find(v=>v.kind==='matlab');$('matlab-status').textContent=matlab?(matlab.connected?'已连接':'连接中断'):'未接入';$('matlab-status').classList.toggle('online',!!matlab?.connected);$('matlab-detail').textContent=matlab?`M01 · ${matlab.completed} 单 · 位姿 (${(matlab.position.x*25).toFixed(2)}, ${(matlab.position.y*25).toFixed(2)})`:'独立运动控制 · 网络状态同步 · M01';
  const phone=state.phone;$('phone-status').textContent=phone.connected?'已连接':phone.pose?'连接中断':'未接入';$('phone-status').classList.toggle('online',phone.connected);$('phone-detail').textContent=phone.pose?`独立实验区 · E ${Number(phone.pose.east).toFixed(2)} m / N ${Number(phone.pose.north).toFixed(2)} m · ${phone.samples} 帧`:'IMU + GNSS · 本地位姿估计 · P01';renderPhone();
}
async function poll(){try{const raw=await api('state');
    if(raw.tick<historyFrames.at(-1)?.tick)historyFrames.length=0;
    const sample=displayState(raw);
    sample.time=performance.now();
    historyFrames.push(sample);
    if(historyFrames.length>65)historyFrames.shift();
    setTimeout(poll,45);return;
  }catch(e){$('connection').textContent='连接中断 · 自动重试';setTimeout(poll,500);}
}
function syncPanel(){if(!state.vehicles.some(v=>v.id===selected))selected=state.vehicles[0]?.id||'V01';$('connection').className='connection';$('connection').replaceChildren(el('i'),document.createTextNode(state.paused?'仿真已暂停':'自主运行中'));if(renderer){if(lastMapVersion!==state.map.version)buildCity(state.map);const ids=new Set(state.vehicles.map(v=>v.id));for(const [id,m]of carMeshes)if(!ids.has(id)){scene.remove(m);m.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});carMeshes.delete(id);}state.vehicles.forEach((v,i)=>{if(!carMeshes.has(v.id))makeCar(v,i);});renderRoutes();}renderPanel();}
async function control(data){try{await api('control',data);}catch(e){toast(e.message);}}
$('pause').onclick=()=>control({paused:!state?.paused});$('speed').onchange=e=>control({speed:Number(e.target.value)});$('strategy').onchange=e=>control({strategy:e.target.value});
$('reset').onclick=async()=>{try{await api('reset',{seed:state?.seed||42,strategy:state?.strategy||'balanced',map:state?.map.id||'tongji-jiading'});toast('场景已重置；已接入设备将自动重新注册');}catch(e){toast(e.message);}};
$('map-choice').onchange=async e=>{try{await api('reset',{map:e.target.value,seed:state?.seed||42,strategy:state?.strategy||'balanced'});toast('地图已切换，设备将重新注册');}catch(error){toast(error.message);}};
$('view-3d').onclick=()=>{view='3d';applyView();};$('view-2d').onclick=()=>{view='2d';applyView();};
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));let a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function runComparison(){
  const dialog=$('comparison');if(!dialog.open)dialog.showModal();$('comparison-body').replaceChildren(el('div','empty','正在运行两组独立实验，请稍候…'));$('download-comparison').disabled=true;$('compare-seed').textContent='';
  try{comparison=await api('compare',{seed:state?.seed||42,steps:1200,map:state?.map.id||'tongji-jiading'});let table=el('table','comparison-table'),head=el('tr');['指标','最近空车优先','批量均衡调度'].forEach(t=>head.append(el('th','',t)));table.append(head);
    const [a,b]=comparison.results.map(r=>r.metrics);for(const [label,key,unit,digits] of [['平均接客等待','mean_wait_ticks',' s',1],['总行驶里程','total_distance',' m',0],['完成订单','completed',' / 80',0],['累计未上车等待','outstanding_wait_ticks',' s',0],['碰撞次数','collisions','',0]]){let row=el('tr');row.append(el('td','',label));for(const m of [a,b])row.append(el('td','',Number(m[key]).toFixed(digits)+unit));table.append(row);}
    $('comparison-body').replaceChildren(table,el('p','compare-note',comparison.note+' “均衡”是待检验的策略，不保证在每个种子下都优于基线。'));$('compare-seed').textContent=`SEED ${comparison.seed} / ${comparison.steps} TICKS`;$('download-comparison').disabled=false;
  }catch(e){$('comparison-body').replaceChildren(el('p','compare-note','实验失败：'+e.message));}
}
$('compare').onclick=runComparison;$('rail-compare').onclick=runComparison;$('close-dialog').onclick=()=>$('comparison').close();$('download-comparison').onclick=()=>download(`MiniDiDi-compare-${comparison.seed}.json`,comparison);
init3D();applyView();new ResizeObserver(resize).observe(host);
let panelTime=-Infinity;
function animate(now){
  requestAnimationFrame(animate);
  if(!historyFrames.length)return;
  const t=now-820;
  let i=historyFrames.length-1;
  while(i>0&&historyFrames[i].time>t)i--;
  const snapshot=historyFrames[i];
  if(!state||state.tick!==snapshot.tick||state.paused!==snapshot.paused||now-panelTime>300){
    state=snapshot;syncPanel();panelTime=now;
  }
  const cars=snapshot.vehicles.map(v=>poseAt(historyFrames,i,t,v));
  if(view==='3d'&&renderer){
    for(const v of cars){
      const m=carMeshes.get(v.id);if(!m)continue;
      const ring=m.children.find(o=>o.userData.statusRing);
      ring.material.color.set(v.status==='idle'?'#b1d8a3':v.status==='pickup'?'#f2bb6d':'#8cbecb');
      m.position.set(v.position.x,0,v.position.y);m.rotation.y=-v.yaw;
    }
    controls.update();renderer.render(scene,camera);
  }
  drawMap(cars);
  // Both views share the same clock and interpolated poses.
  drawFleet({...snapshot,orders:snapshot.orders.map(o=>({...o,pickup:mapUnits(o.pickup)}))},
    cars.map(v=>({...v,position:mapUnits(v.position)})),t);
}
requestAnimationFrame(animate);poll();
// Fit the vector map to the original orbit camera, keeping the API in map units.
function displayState(s){
  if(s.map.version!==3)return s;
  const scale=p=>{p.x/=25;p.y/=25;};
  s.map.width=1+786/25;s.map.height=1+554/25;
  s.map.stops.forEach(scale);
  for(const v of s.vehicles)[v.position,v.cell,v.goal,v.waypoint,...v.route].forEach(scale);
  for(const o of s.orders){scale(o.pickup);scale(o.dropoff);}
  return s;
}
