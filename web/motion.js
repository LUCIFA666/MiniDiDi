// A second tick of lookahead lets a car brake before reaching a corner.
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const smooth=x=>x*x*(3-2*x);
export function poseAt(list,i,t,v){
  const virtual=v.kind==='virtual';
  let a=i,b=i+1;
  if(virtual){
    while(a>0&&list[a-1].tick===list[i].tick)a--;
    while(b<list.length&&list[b].tick===list[i].tick)b++;
  }
  const next=list[b],w=next?.vehicles.find(q=>q.id===v.id);
  if(!w||next.tick>list[i].tick+1||list[i].paused)return v;
  const f=Math.max(0,Math.min(1,(t-list[a].time)/(next.time-list[a].time)));
  const {x,y}=v.position,dx=w.position.x-x,dy=w.position.y-y;
  const turn=angleDelta(v.yaw,w.yaw);
  let progress=f,yaw=v.yaw+turn*f;
  if(virtual){
    // Stop on the node for tight turns. Share the rotation across arrival
    // and departure, following the shortest angle even across +/- pi.
    let c=b+1;
    while(c<list.length&&list[c].tick===next.tick)c++;
    const after=list[c]?.vehicles.find(q=>q.id===v.id);
    const exit=after?angleDelta(w.yaw,after.yaw):0;
    const weight=d=>Math.min(1,Math.abs(d)/(Math.PI/2));
    const start=.39*weight(turn),end=.39*weight(exit);
    const u=Math.max(0,Math.min(1,(f-start)/(1-start-end)));
    progress=u+u*(1-u)*(weight(exit)*u-weight(turn)*(1-u));
    yaw=w.yaw;
    if(f<start)yaw-=turn*(1-smooth(.5+.5*f/start));
    if(f>1-end)yaw+=exit*smooth(.5*(f-1+end)/end);
  }
  return {...v,position:{x:x+dx*progress,y:y+dy*progress},yaw};
}
