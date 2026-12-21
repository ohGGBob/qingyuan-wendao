import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';

const b=buildSync({stdin:{resolveDir:process.cwd(),loader:'ts',contents:`
  export {CharacterSculptor,defaultFace} from './src/character/CharacterSculptor';
  export {SkeletonAnimator} from './src/character/SkeletonAnimator';
  export {faceRigs} from './src/character/FaceIdentity';
  export {riverFoot} from './src/character/HanTravelTailor';
  export {Physics} from './src/engine/Physics';
  export {ridgeHeight} from './src/world/HuanglongRidge';
  export {atlasWalkHeight} from './src/world/atlas/AtlasCore.js';
  export {Vector3,Quaternion} from 'three';
`},bundle:true,format:'cjs',platform:'node',write:false,
  define:{'import.meta.env.DEV':'false','import.meta.env.VITE_HAN_LEGACY':'""'}});
const mod={exports:{}};
new Function('module','require',b.outputFiles[0].text)(mod,createRequire(import.meta.url));
const {CharacterSculptor,defaultFace,SkeletonAnimator,faceRigs,riverFoot,Physics,ridgeHeight,atlasWalkHeight,Vector3,Quaternion}=mod.exports;

const ridge={ground:ridgeHeight,at:[0,14],turn:1.53};
const taiyue={ground:atlasWalkHeight,at:[35,-229],turn:1.65};
const vec=(...xyz)=>new Vector3(...xyz);

function switchback(hz,{ground,at,turn},reverse=true){
  const actor=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:true,hanShoulderLine:true,hanRobeStudy:true});
  actor.setCranialRig(faceRigs.han,false);
  actor.useRiverProfile(true,false);
  actor.apply(defaultFace);
  actor.setLifeStage('journey');
  assert.ok(actor.riverCoat&&actor.lifeStage==='journey');
  const h=1/hz, pos=vec(at[0],ground(...at),at[1]), atRest=pos.clone();
  const p={position:pos,velocity:vec(),yaw:0,mode:'ground',invulnerable:0,health:100,stamina:100,maxHealth:100,maxStamina:100,qi:100,maxQi:100};
  const physics=new Physics({ground,terrain:ground,colliders:[],surface:()=>'stone',spawn:pos.clone(),waterLevel:-999});
  const a=new SkeletonAnimator(actor,ground,'weighted-ground-v2');
  const border=actor.parts.legs.map(({s})=>Array.from({length:20},(_,k)=>riverFoot(k/20,0,s,true)));
  const earliest=[null,null], previous=[null,null], segments=[0,0], l=vec();let best=0,steps=0,matched=0;
  for(let i=0;i<Math.ceil(hz*2.24);i++){
    const t=i/hz, axes=t<=.5?[0,0]:[0,t<turn||!reverse?1:-1];
    physics.update(h,p,{axes:()=>axes,shift:false,down:()=>false},0,0,null);
    actor.root.position.copy(p.position);actor.root.rotation.y=Math.PI-p.yaw;
    const motion=JSON.stringify(p);
    a.update(h,p,null,t);
    actor.root.updateMatrixWorld(true);a.consumeFootfalls(()=>steps++);
    assert.equal(motion,JSON.stringify(p),'the pose must not change speed, yaw, terrain movement or any player state');
    assert.equal(p.mode,'ground');
    for(const [k,{foot}] of actor.parts.legs.entries()){
      const ankle=foot.getWorldPosition(vec()), bearing=a.planted[k], prior=previous[k];
      const q=foot.getWorldQuaternion(new Quaternion());
      const gap=Math.min(...border[k].map(v=>{
        l.copy(v).applyMatrix4(foot.matrixWorld);
        return l.y-ground(l.x,l.z,p.position.y+.43);
      }));
      if(bearing&&prior?.bearing){
        const first=earliest[k];
        assert.ok(first.ankle.distanceTo(ankle)<.0015,'a sustained support may not drift');
        assert.ok(q.angleTo(first.q)<.006,'a sustained support may not spin');
        matched++;
      }else if(bearing)earliest[k]={ankle,q};
      if(t>turn&&t<turn+.38&&!bearing&&!prior?.bearing&&Math.abs(gap)<.008&&Math.abs(prior?.gap)<.008){
        const distance=Math.hypot(ankle.x-prior.ankle.x,ankle.z-prior.ankle.z);
        segments[k]=distance*hz>2.3?segments[k]+distance:0;
        best=Math.max(best,segments[k]);
      }else segments[k]=0;
      previous[k]={ankle,bearing,gap};
    }
  }
  assert.ok(matched>hz*.45&&steps>=4,'keep genuine planted steps');
  assert.ok(pos.distanceTo(atRest)>.7,'controls must move the player');
  return best;
}

test('an unweighted sole is lifted rather than dragged along the ridge on a full reversal',()=>{
  for(const hz of [60,90,120]){
    const skid=switchback(hz,ridge);
    assert.ok(skid<.10,`${hz} Hz left a continuous scrape of ${skid} m`);
  }
});
test('the same correction clears an uphill switchback without disturbing grounded supports',()=>{
  for(const hz of [90,120]){
    const skid=switchback(hz,taiyue);
    assert.ok(skid<.085,`Taiyue ${hz} Hz left a continuous scrape of ${skid} m`);
  }
});
test('a forward run still uses the unchanged grounded rhythm without a turning drag',()=>{
  assert.ok(switchback(90,ridge,false)<.04);
});

