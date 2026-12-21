// Run with node tests/turns.cjs from the repository root.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync('web/motion.js','utf8');
const context={document:{querySelector:()=>({getContext:()=>({})})},Image:class{}};
vm.runInNewContext(code.replace('export function','function'),context);
const {poseAt}=context;
function check(kind,positions,angles){
  const list=angles.map((yaw,tick)=>({tick,time:tick*333,vehicles:[
    {kind,id:'car',yaw,position:{x:positions[tick][0],y:positions[tick][1]}}
  ]}));
  let prev=angles[0];
  for(let t=0;t<666;t++){
    const i=Math.floor(t/333);
    const {yaw,position:{x,y}}=poseAt(list,i,t,list[i].vehicles[0]);
    const delta=Math.atan2(Math.sin(yaw-prev),Math.cos(yaw-prev));
    assert(Math.abs(delta)<.025,'heading jumped');
    if(kind==='virtual')assert(y===0||x===1,'cut across corner');
    if(kind==='matlab')assert(Math.abs(yaw-angles[0]-t/666)<1e-8,'missing measured rotation');
    prev=yaw;
  }
}
check('virtual',[[0,0],[1,0],[1,1]],[0,0,Math.PI/2]);
check('virtual',[[0,0],[1,0],[0,0]],[0,0,Math.PI]);
check('matlab',[[1,1],[1,1],[1,1]],[0,.5,1]);
console.log('PASS corner, U-turn and stationary MATLAB rotation');
