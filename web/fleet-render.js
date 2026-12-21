export function fleetRenderer(canvas){
const ctx=canvas.getContext('2d');
const bg=new Image(); bg.src='jiading.svg';
const ink='#12363c', cream='#f5f8f5', orange='#f56a17';

const font='system-ui,"PingFang SC",sans-serif';
function box(x,y,w,h,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
}
function label(str,x,y,size,color=ink,weight=500,align='left'){
  ctx.font=weight+' '+size+'px '+font;ctx.textAlign=align;ctx.textBaseline='middle';
  ctx.fillStyle=color;ctx.fillText(str,x,y);
}
const colors=['#006bbc','#c63763','#087e65','#9b4a20','#2650af','#7836d6'];
const points=[[154,115,'汽车学院'],[308,56,'教学区'],[467,53,'运动场'],[682,211,'学生生活区'],[456,233,'图书馆'],[575,450,'科研区'],[292,358,'校区入口']];
function draw(s,cars,t){
  if(!bg.naturalWidth)return;
  box(0,0,1600,900,0,'#0e2c32');
  label('MiniDiDi',32,48,35,'#9af1c7',800);
  label('同济大学 · 嘉定校区',224,49,29,'white',650);
  label(s.paused?'已暂停':'●  实时仿真',655,50,19,'#9af1c7');
  label('T + '+s.tick,835,50,20,'white');
  label('已送达  '+s.metrics.completed+' 单',1010,50,20,'white');
  label('碰撞  '+s.metrics.collisions,1195,50,20,'white');
  ctx.save();ctx.translate(24,96);ctx.scale(1.41,1.41);
  ctx.beginPath();ctx.roundRect(0,0,787,555,12);ctx.clip();
  ctx.drawImage(bg,0,0,787,555);
  for(const [x,y,name] of points)label(name,x,y,11,'#365e51',650,'center');
  const taken=[];
  function badge(x,y,str,color,w){
    let u,v;
    for(const dy of [-31,15,-52,34,-73,54]){
      u=Math.max(2,Math.min(785-w,x-w/2));v=y+dy;
      if(v>0&&v<536&&!taken.some(([a,b,c])=>Math.abs(b-v)<19&&a<u+w&&u<a+c))break;
    }
    v=Math.max(1,Math.min(535,v));taken.push([u,v,w]);
    ctx.strokeStyle=color;ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u+w/2,v+9);ctx.stroke();
    box(u,v,w,18,5,color);label(str,u+w/2,v+9,11,'white',750,'center');
  }
  const pickups=s.orders.filter(o=>['waiting','assigned'].includes(o.status));
  for(const o of pickups){
    const {x,y}=o.pickup;
    ctx.beginPath();ctx.arc(x,y,10+3*Math.sin(t/220),0,Math.PI*2);ctx.fillStyle='#ff782e64';ctx.fill();
    ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fillStyle=orange;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();

    // A person stands above the exact pickup point.
    const side=y<48?1:-1;
    ctx.save();ctx.translate(x,y);
    ctx.strokeStyle='#993807';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,side*17);ctx.stroke();
    ctx.translate(0,side*21);
    ctx.beginPath();ctx.arc(0,0,12,0,Math.PI*2);ctx.fillStyle='#df5106';ctx.fill();ctx.strokeStyle='white';ctx.stroke();
    ctx.fillStyle='white';ctx.beginPath();ctx.arc(0,-5.6,2.6,0,Math.PI*2);ctx.fill();
    ctx.lineCap='round';ctx.lineWidth=2.6;ctx.beginPath();
    ctx.moveTo(-5,1);ctx.lineTo(-2,-1.7);ctx.lineTo(2,-1.7);ctx.lineTo(5,1);
    ctx.moveTo(0,-1);ctx.lineTo(0,3);ctx.lineTo(-3,7);ctx.moveTo(0,3);ctx.lineTo(3,7);ctx.stroke();ctx.restore();
    const left=x>688?x-78:x+12, top=y+side*21-9;
    box(left,top,66,18,5,'#ab3d02');label('接客 #'+o.id,left+33,top+9,11,'white',750,'center');taken.push([left,top,66]);
  }
  cars.forEach((v,i)=>{
    const {x,y}=v.position;
    badge(x,y,i===5?'M01 · MATLAB':v.id,colors[i],i===5?92:34);
    ctx.save();ctx.translate(x,y);ctx.rotate(v.yaw);ctx.scale(1.15,1.15);
    box(-10,-5.5,21,12,4,'#12363c55');box(-10,-6,20,11,4,'white');box(-9,-5,18,9,3,colors[i]);
    box(2,-4,4,7,1,'#c7f3ff');box(-6,-3.7,2.4,6.4,1,'#153849');
    box(7,-4,2,2,1,'#ffffbe');box(7,1,2,2,1,'#ffffbe');ctx.restore();
  });
  box(12,477,197,65,9,'#ffffffed');
  label('●  橙色人形为接客点',23,498,13,'#aa4409',700);
  label('M01   MATLAB 模拟车',23,523,13,colors[5],700);
  ctx.restore();
  box(1150,96,426,783,16,cream);
  label('车队动态',1174,139,26,ink,750);
  label(cars.filter(v=>v.connected).length+' 辆在线',1550,139,19,'#17715c',600,'right');
  cars.forEach((v,i)=>{
    const y=174+i*101;
    box(1170,y,384,89,11,i===5?'#eee6ff':'#e6eeeb');
    box(1185,y+14,68,32,7,colors[i]);label(v.id,1219,y+30,20,'white',750,'center');
    const status=!v.connected?'离线':v.status==='idle'?'空闲':v.status==='pickup'?'前往接客':'载客中';
    label(status,1268,y+30,20,v.status==='pickup'?'#b74304':ink,700);
    label(v.order?'#'+v.order:'—',1534,y+30,21,ink,700,'right');
    label(i===5?'MATLAB':'数字车',1186,y+66,16,'#43656a');
    label('已送达  '+v.completed+' 单',1534,y+66,17,'#43656a',500,'right');
  });
  label('待接乘客  '+pickups.length,1177,828,19,'#a34510',700);
  label('载客车辆  '+cars.filter(v=>v.status==='occupied').length,1550,828,19,ink,700,'right');
}
return draw;
}
