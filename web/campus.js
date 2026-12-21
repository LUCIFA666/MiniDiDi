import {fleetRenderer} from './fleet-render.js';
import {poseAt} from './motion.js';
const draw=fleetRenderer(document.querySelector('canvas'));
const samples=[], delay=820;
function show(list,t){
  let i=list.length-1;
  while(i>0&&list[i].time>t)i--;
  const s=list[i];
  draw(s,s.vehicles.map(v=>poseAt(list,i,t,v)),t);
}
async function poll(){
  try{
    const s=await (await fetch('/api/state')).json();
    if(s.map.id!=='tongji-jiading'||s.map.version!==3)throw Error('需要嘉定校区新版服务端');
    delete s.map;delete s.events;
    if(s.tick<samples.at(-1)?.tick)samples.length=0;
    samples.push({...s,time:performance.now()});if(samples.length>60)samples.shift();
    document.querySelector('#pause').textContent=s.paused?'继续':'暂停';
    document.querySelector('#err').textContent='';
  }catch(e){document.querySelector('#err').textContent='重新连接中 · '+e.message}
  setTimeout(poll,45);
}
document.querySelector('#pause').onclick=()=>fetch('/api/control',{method:'POST',body:JSON.stringify({paused:!samples.at(-1)?.paused})});
function paint(t){
  if(samples.length&&bg.naturalWidth)show(samples,t-delay);
  requestAnimationFrame(paint);
}
poll();requestAnimationFrame(paint);
