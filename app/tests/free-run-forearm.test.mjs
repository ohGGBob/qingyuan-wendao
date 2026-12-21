import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';

const built=buildSync({stdin:{resolveDir:process.cwd(),loader:'ts',
  contents:`export * from './src/character/CharacterSculptor';export * from './src/character/SkeletonAnimator';export * from './src/engine/Physics';export {Vector3} from 'three';export {faceRigs} from './src/character/FaceIdentity';`},
  bundle:true,format:'cjs',platform:'node',write:false,define:{'import.meta.env.DEV':'false','import.meta.env.VITE_HAN_LEGACY':'""'}});
const mod={exports:{}};
new Function('module','require',built.outputFiles[0].text)(mod,createRequire(import.meta.url));
const {CharacterSculptor,SkeletonAnimator,Physics,Vector3,defaultFace,faceRigs}=mod.exports;

// Measure wrist height twice at the same fore/aft plane relative to its shoulder,
// once moving forward, and again when the arm is coming back. No camera or UI state.
function sample(hz,sprint,grade=0,axis=1,armed=false,adult=false,probe=false){
  const hero=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:true,hanShoulderLine:true,hanRobeStudy:true});
  if(adult)hero.setCranialRig(faceRigs.han,false);
  hero.useRiverProfile(true,false);hero.apply(defaultFace);
  if(adult){hero.setLifeStage('journey');assert.ok(hero.riverActive && hero.riverCoat && hero.lifeStage==='journey');}
  const ground=(x,z)=>grade*(.034*x-.043*z),dt=1/hz;
  const p={position:new Vector3(),velocity:new Vector3(),yaw:0,mode:'ground',invulnerable:0,health:100,stamina:100,maxStamina:100,maxHealth:100,qi:100,maxQi:100};
  const physics=new Physics({ground,colliders:[],surface:()=>'stone',spawn:new Vector3(),waterLevel:-999});
  const a=new SkeletonAnimator(hero,ground,'weighted-ground-v2');
  const {root,chest,arms}=hero.parts, h=new Vector3(), previous=new Vector3(), series=[[],[]];let steps=0,jump=0,lastNear=false;
  for(let i=0;i<Math.ceil(4.3*hz);i++){
    const t=i/hz,walking=.4<t&&t<3.8;
    physics.update(dt,p,{axes:()=>[0,walking?axis:0],shift:sprint,down:()=>false},0,0,null);
    root.position.copy(p.position);root.rotation.y=Math.PI-p.yaw;
    const before=p.position.clone();
    const near=probe?t>=1.35&&t<2:armed;
    a.update(dt,p,null,t,near);root.updateMatrixWorld(true);a.consumeFootfalls(()=>steps++);
    if(probe){
      const hand=chest.worldToLocal(arms[1].hand.getWorldPosition(h)).sub(arms[1].arm.position);
      if(near&&!lastNear)jump=hand.distanceTo(previous);
      previous.copy(hand);lastNear=near;
    }
    assert.ok(before.equals(p.position),'animation must not move the capsule');
    if(1<t&&t<3.68)for(const [side,{hand,arm}] of arms.entries()){
      const q=chest.worldToLocal(hand.getWorldPosition(h)).sub(arm.position);series[side].push([q.y,q.z]);
    }
  }
  assert.ok(steps>4);if(probe)return jump;
  return series.map(s=>{
    const z=s.map(a=>a[1]),mark=(Math.min(...z)+Math.max(...z))*.5,dirs=[[],[]];
    for(let i=1;i<s.length;i++){
      const [ay,az]=s[i-1],[by,bz]=s[i];
      if((az-mark)*(bz-mark)<0)dirs[bz>az?1:0].push(ay+(by-ay)*(mark-az)/(bz-az));
    }
    assert.ok(dirs.every(s=>s.length>=2),'sample must span several cycles in each direction');
    const [forward,back]=dirs.map(a=>a.reduce((s,x)=>s+x,0)/a.length);
    return back-forward;
  });
}

test('free-run wrists trace a small loop rather than retracing a line; same at 60 and 120 Hz',()=>{
  for(const hz of [60,120]){
    const h=sample(hz,false);
    for(const d of h)assert.ok(d>.055&&d<.080,`${hz}Hz: ${d} m`);
    assert.ok(Math.abs(h[0]-h[1])<.004,'left/right reach should remain balanced');
  }
});
test('sprint keeps a bounded recovery on the flat and on a grade',()=>{
  for(const [hz,grade] of [[60,0],[90,1]]){
    const h=sample(hz,true,grade);
    for(const d of h)assert.ok(d>.07&&d<.1,`${hz}Hz: ${d} m`);
  }
});
test('an analog stroll and an armed stance do not acquire the free-run loop',()=>{
  for(const h of [sample(60,false,0,.25),sample(60,false,0,1,true)])
    for(const d of h)assert.ok(Math.abs(d)<.01,`unexpected recovery ${d} m`);
});

test('the adult Han in the travel coat keeps the same bounded return instead of falling back to the default-age rig',()=>{
  const normal=sample(60,false,0,1,false,true), fast=sample(90,true,1,1,false,true);
  assert.ok(normal.every(d=>.055<d&&d<.080));
  assert.ok(fast.every(d=>.070<d&&d<.100));
});

test('a target appearing just after the free hand crosses mid swing does not add a wrist pop to the hidden draw',()=>{
  const leap=sample(90,false,0,1,false,true,true);
  // Source f25 moves 94 mm on this authored first draw; abrupt cancellation
  // of the free-run recovery moved it 117 mm. The blended hand stays below 106 mm.
  assert.ok(leap>.03&&leap<.106,`first draw moved ${leap} m`);
});
