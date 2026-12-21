import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compile,setup,drive,measure} from './slash-grip-fixture.mjs';
const M=compile();
function run(opt,inspect){
 const S=setup(M,opt),desc=Object.fromEntries(['innerWidth','innerHeight'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 Object.assign(globalThis,{innerWidth:1280,innerHeight:720});
 try{return drive(S,{...opt,onStep:inspect})}finally{S.c.dispose();for(const [k,d] of Object.entries(desc))if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}
}
// Test the *actual* right palm/thumb and digit vertices against the tapered
// nine-sided solid handle; decorations and wrist cloth are outside this test.
function inspectShaft(h){
 const v=new M.T.Vector3(),local=new M.T.Matrix4(),inv=h.parts.sword.matrixWorld.clone().invert();
 const ring=Array.from({length:9},(_,i)=>[Math.sin(2*Math.PI*i/9),-Math.cos(2*Math.PI*i/9)]);
 const perPart=[];
 for(const node of [h.parts.arms[1].hand,h.parts.arms[1].fingers]){
  let count=0,deep=0;
  const skin=node.children.find(x=>x.isMesh),points=skin.geometry.attributes.position;
  local.multiplyMatrices(inv,skin.matrixWorld);
  for(let i=0;i<points.count;i++){
   v.fromBufferAttribute(points,i).applyMatrix4(local);
   const t=(v.y+.218)/.353;if(t<=0||t>=1)continue;
   const x=v.x/(.019+t*.002),z=v.z/(.021+t*.001);
   const rx=.019+t*.002,rz=.021+t*.001;
   let pen=Math.min(v.y+.218,.135-v.y);
   for(let j=0;j<9;j++){
    const [ax,az]=ring[j],[bx,bz]=ring[(j+1)%9],dx=(bx-ax)*rx,dz=(bz-az)*rz;
    pen=Math.min(pen,(dx*(v.z-az*rz)-dz*(v.x-ax*rx))/Math.hypot(dx,dz));
    if(pen<=0)break;
   }
   if(pen>1e-8){count++;if(pen>.008)deep++}
  }
  perPart.push({count,deep})
 }
 return perPart;
}
for(const fps of [20,30,60])test('third cut: fingers close before the palm returns to idle ('+fps+' Hz)',()=>{
 let last,next;
 const result=run({fps,touch:fps===30},(s,row,prev)=>{
  if(row.name==='slash3'&&row.age>.539)last=inspectShaft(s.h);
  if(prev?.name==='slash3'&&!row.name)next=inspectShaft(s.h);
 });
 const a=measure(result);assert.deepEqual(a.entered,['slash1','slash2','slash3','']);assert.equal(a.inputs,3);assert.deepEqual(a.hits,[19,22,32]);
 // The authored thumb/palm remains unchanged; the old handle crossed 171
 // finger vertices on this route; 144 and 26 were deeper than 8 mm.
 assert(last,'no last pose sampled');assert(last[0].count===358&&last[0].deep===144);
 assert(last[1].count<120&&last[1].deep<20);
 assert.deepEqual(next,[{count:0,deep:0},{count:0,deep:0}]);assert(a.exit.fingers[1]<.011*1000);
});
test('a very late fourth attack uses the ordinary blade immediately; no extra return or false idle',()=>{
 const r=run({fps:60,fourth:.55}),a=r.actions.map(x=>x[0]);assert.deepEqual(a,['slash1','slash2','slash3','slash1','']);assert.equal(r.inputs.length,4);
 const next=r.r.findIndex((x,i)=>i&&x.name==='slash1'&&r.r[i-1].name==='slash3');
 assert(next>0);const p=r.r[next],q=r.r[next-1],dot=p.q.reduce((z,k,i)=>z+k*q.q[i],0);
 assert(Math.hypot(...q.w.map((x,i)=>x-p.w[i]))<.005);assert(Math.acos(Math.min(1,Math.abs(dot)))*360/Math.PI<1);
});
