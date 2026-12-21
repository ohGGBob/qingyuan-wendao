import assert from 'node:assert/strict';
import test from 'node:test';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
const code=buildSync({stdin:{contents:"export {gorgePaving} from './src/world/HuanglongPassPaving'",resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text;
const pkg={exports:{}};new Function('module','require',code)(pkg,createRequire(import.meta.url));
const y=(x,z)=>13+.016*x-.15*z;
function cook(row,w,compact){const t=[],batch={tri(p,q,r,k){t.push([p,q,r,k])},quad(p,q,r,s,k){this.tri(p,q,r,k);this.tri(p,r,s,k)}};pkg.exports.gorgePaving(batch,y,row,w,compact);return t}
test('every paving course fits its original footprint and holds the bronze inlay and foot plane clear',()=>{
 for(const compact of [true,false])for(let j=-30;j<32;j++){const w=j>=-4&&j<29?16:6,a=cook(j,w,compact);
  assert.ok(a.length<80);
  for(const [p,q,r] of a){for(const [x,h,z] of [p,q,r]){
   assert.ok(x>=-w&&x<=w&&z>=j&&z<=j+1);
   assert.ok(h-y(x,z)>.0039&&h-y(x,z)<.0141);
  }const cross=(q[2]-p[2])*(r[0]-p[0])-(q[0]-p[0])*(r[2]-p[2]);
   assert.ok(cross>0,'Non-degenerate upward-facing triangles only');
  }
 }
});
test('hand-cut stones are repeatable and compact rendering needs fewer triangles',()=>{
 let lo=0,hi=0;
 for(let j=-30;j<32;j++){const w=j>=-4&&j<29?16:6;
  for(const mode of [false,true]){const a=cook(j,w,mode);assert.deepEqual(a,cook(j,w,mode)); if(mode)lo+=a.length;else hi+=a.length}
 }
 assert.ok(lo<hi&&hi<3000);
});

test('mobile and desktop preserve the exact course joints and slab colours; only tiny chips are simplified',()=>{
 function slate(row,w,mobile){const far=row+1;
  return cook(row,w,mobile).flatMap(([p,q,r,k])=>{
   const edge=[p,q,r].filter(t=>t[2]===far).map(t=>t[0]).sort((a,b)=>a-b);
   return k!==0x72756a&&edge.length===2?[[...edge,k]]:[];
  });
 }
 for(let j=-30;j<32;j++){const w=j>=-4&&j<29?16:6,hi=slate(j,w,false);
  assert.ok(hi.length>=6,'all belts should be sampled');assert.deepEqual(hi,slate(j,w,true));
 }
});

test('no transverse through-gap in the course bed at grazing view',()=>{
 function cover(j,w,low,x,far){let k=0;const end=far?j+1:j;
  for(const tri of cook(j,w,low)){if(tri[3]===0x72756a||tri[3]===0x6b7167)continue;
   const e=tri.slice(0,3).filter(v=>v[2]===end).map(v=>v[0]).sort((a,b)=>a-b);
   if(e.length===2&&e[0]<=x&&e[1]>=x)k++;
  }return k===1;
 }
 // The middle of the storm-edge course is never chipped or a guide.
 for(let j=-29;j<31;j++)for(const low of [true,false]){
  const w=j>=-4&&j<29?16:6;for(const sx of [-4.27,4.27]){
   assert.ok(cover(j,w,low,sx,false)&&cover(j,w,low,sx,true),'no uncovered gutter between successive rows');
  }
 }
});
