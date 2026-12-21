/** Numerical same-frame check of the actual 742 pursuit, renderer receipts,
 * body skin and cloth. No image, GPU, save, or complete F8 route is simulated. */
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const project=resolve(fileURLToPath(new URL('..',import.meta.url)));
export function load(root=project){
 const exports=['src/character/CharacterSculptor','src/character/FaceIdentity','src/character/SkeletonAnimator','src/character/ClothSim',
   'src/character/HuanglongLotusHands','src/story/HuanglongLotusAim','src/story/HuanglongPursuit','src/story/HuanglongPursuitRules',
   'src/story/HuanglongMoonRescue','src/story/HuanglongPursuitPath','src/story/HuanglongLampClashView'];
 const text=['export * as T from "three";',...exports.map(x=>'export * from "./'+x+'";')].join('');
 const ret={exports:{}};
 const js=buildSync({stdin:{contents:text,resolveDir:root,loader:'ts'},define:{'import.meta.env.DEV':'false','import.meta.env.VITE_HAN_LEGACY':'""'},
  nodePaths:[join(project,'node_modules')],bundle:true,format:'cjs',platform:'node',write:false});
 new Function('module','require',js.outputFiles[0].text)(ret,createRequire(import.meta.url));return ret.exports;
}
const frames=new Set([33,39,48,57,82,93,103,132]);
const rounded=n=>Number(n.toFixed(9));
const digest=j=>createHash('sha256').update(JSON.stringify(j)).digest('hex');
const I=[0,0],A=[-1,0];
export function check(M,side,reduced,aspect=reduced?390/810:1280/720,compact=reduced){
 const {T,CharacterSculptor,SkeletonAnimator,ClothSim,faceRigs,HuanglongLotusAim,HuanglongPursuit,
  site,distantHan,moonRescueMotion,resetLotusDuelHands,pursuitKey}=M;
 const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),group=new T.Group();
 const hero=new CharacterSculptor(undefined,{travelCut:true,hanPhysique:true,hanShoulderLine:true,hanRobeStudy:true});
 hero.setCranialRig(faceRigs.han,false);hero.useRiverProfile(true);hero.setLifeStage('journey');hero.wearCut('nascent');group.add(hero.root);
 const anim=new SkeletonAnimator(hero,()=>hero.root.position.y,'weighted-ground-v2'),cloth=new ClothSim(hero);
 const pursuit=new HuanglongPursuit(group,reduced,compact),frame=new HuanglongLotusAim().frame;
 // Fixture selects the previous escape flank; do not prime a rescue receipt or a ready key.
 Object.defineProperty(pursuit.input,'flank',{get:()=>side});
 const start=distantHan(site.bank,site.arrival,side);
 const narrative=[],keys=[],capture=[],approach=[],headAndSword=[],camPairs=[];
 let preReady=-1,when=-1,doubleCast=true,rings,chart,conv,hand,skin,digits;
 const sent=new Set(),earliest={},snap=b=>b.toArray().map(rounded),vecWorld=(n)=>n.getWorldPosition(v());
 const nearest=(p,row)=>{
  // Check actual facets of the near-horizontal bands, not the circular radius of the authored parameters.
  const k0=((44*Math.atan2(p.x,p.z)/(2*Math.PI))%44+44)%44|0;
  const ray=new T.Ray(v(0,p.y,0),v(p.x,0,p.z).normalize()),tmp=v();
  const A=rings[row-1],B=rings[row];
  for(let off=-3;off<=3;off++){
   const k=(k0+44+off)%44,j=(k+1)%44;
   if(ray.intersectTriangle(A[k],A[j],B[k],false,tmp)||ray.intersectTriangle(A[j],B[j],B[k],false,tmp)){
    return (Math.hypot(p.x,p.z)-Math.hypot(tmp.x,tmp.z))*1000;
   }
  }
  throw Error('no belt triangle at '+p.toArray());
 };
 function initActor(){
  const moon=pursuit.clash.actor,p=moon.upper.children.find(x=>x.isMesh).geometry.attributes.position;
  rings=Array.from({length:13},(_,r)=>Array.from({length:44},(_,k)=>v().fromBufferAttribute(p,44*r+k)));
  chart=Array.from({length:44},(_,k)=>rings[2][k].clone().lerp(rings[3][k],(.069-.051)/(.082-.051)));
  conv=new T.Matrix4();hand=hero.parts.arms[0];
  skin=hand.hand.children.find(n=>n.isMesh);digits=hand.fingers.children.find(n=>n.isMesh);
  // Sample actual geometry, not the animation marker. A chart or LOD change should fail loudly.
  assert.equal(skin.geometry.attributes.position.count,815);assert.equal(digits.geometry.attributes.position.count,1564);
 }
 function materialFields(i,full){
  const a=pursuit.clash.actor, inv=conv.copy(a.upper.matrixWorld).invert(),surf=skin.geometry.attributes.position;
  const palmXf=inv.clone().multiply(skin.matrixWorld),digitsXf=inv.clone().multiply(digits.matrixWorld);
  const pad=v().fromBufferAttribute(surf,2*53+13).applyMatrix4(palmXf);
  const back=v().fromBufferAttribute(surf,2*53+39).applyMatrix4(palmXf);
  const normal=v(1,0,0).transformDirection(palmXf);
  const inward=rings[3][37].clone().sub(rings[2][37]).cross(chart[38].clone().sub(chart[36])).normalize();
  const mm=pad.distanceTo(chart[37])*1e3,backOut=(back.clone().sub(pad)).dot(inward)*-1e3;
  if(!full)return {mm:rounded(mm),i};
  const contacts={};
  for(const [label,obj,mat,lo,hi] of [['palm',skin,palmXf,0,424],['thumb',skin,palmXf,424,815],['digits',digits,digitsXf,0,1564]]){
   let count=0,inside=0,min=Infinity,max=-Infinity;
   for(let j=lo;j<hi;j++){
    const p=v().fromBufferAttribute(obj.geometry.attributes.position,j).applyMatrix4(mat);
    if(p.y<.03200001||p.y>.10499999)continue;
    const row=rings.findIndex(r=>r[0].y>=p.y),g=nearest(p,row);
    count++;if(g<-.5)inside++;min=Math.min(min,g);max=Math.max(max,g);
   }
   contacts[label]={count,inside,min:count?rounded(min):null,max:count?rounded(max):null};
  }
  return {i,mm:rounded(mm),backOut:rounded(backOut),dot:rounded(inward.dot(normal)),contacts};
 }
 function step(stage,i,axes,firstOffset){
  const q={stage,elapsed:i/60,clock:firstOffset+i/60,page:0};
  const m=moonRescueMotion(q,start,site.arrival);pursuit.advance(q,1/60,axes,frame);pursuit.prepare(q,frame,site.bank);
  if(!rings)initActor();
  const p={position:pursuit.han,velocity:pursuit.speed,yaw:pursuit.yaw,mode:'fly',invulnerable:0,health:100,
    stamina:100,maxStamina:100,maxHealth:100,qi:100,maxQi:100};
  const r=hero.root;r.position.copy(p.position);r.rotation.y=Math.PI-p.yaw;r.visible=pursuit.heroVisible;
  if(r.visible){anim.update(1/60,p,null,q.clock,false,p.velocity.lengthSq()<.04);pursuit.pose(q,hero);cloth.update(1/60,p,q.clock);}
  r.updateMatrixWorld(true);
  const s=pursuit.view(q,aspect),c=new T.PerspectiveCamera(s.fov,aspect,.045,400);
  c.position.copy(s.eye);c.lookAt(s.focus);c.updateMatrixWorld(true);
  const right=hero.parts.arms[1].hand.localToWorld(v(-.023,-.059,0));
  const le=pursuit.leAt,anc={hand:right,lePalm:le.clone().add(v(0,1.1,0)),finger:le,mouth:le,ribbon:le,leHead:le,leLook:v(0,0,1)};
  const receipt=pursuit.render(q,frame,hero,c,anc);
  // The local game always calls prepare & pose, then render; render samples the actual hands and blade.
  for(const mark of receipt.seen)if(!sent.has(mark)){sent.add(mark);earliest[mark]=i;}
  const can=pursuit.input.canCast(q,axes);keys.push([stage,i,can,receipt.onMark,receipt.ambient]);
  if(stage==='lotusMoonRescue'){assert.ok(!receipt.seen.includes('han-catches-moon'));if(can&&preReady<0)preReady=i;}
  else if(r.visible&&m.reached){
   if(i>=21&&i<45){
    const e=hero.root.worldToLocal(vecWorld(hand.elbow)),w=hero.root.worldToLocal(vecWorld(hand.hand));
    approach.push({...materialFields(i,i<33),w:snap(w),e:snap(e)});
   }
   if(frames.has(i)){
    const held=pursuit.clash.engulfed;
    const spine=held.holdRescue(right,m.blade,reduced?0:q.clock,3.01),head=vecWorld(hero.parts.head),moonHead=vecWorld(pursuit.clash.actor.head);
    const g=materialFields(i,true),hGeom=skin.geometry.attributes.position;
    const targets=[];
    const occluders=[];for(const body of [hero.root,pursuit.clash.actor.root])body.traverseVisible(n=>{
     if(n.isMesh && !n.isInstancedMesh && (Array.isArray(n.material)||n.material?.opacity>.5))occluders.push(n);
    });
    for(const [row,col] of [[2,39],[1,39],[3,39],[4,39],[2,35],[2,43],[3,36],[3,42],[4,36],[4,42]]){
     const world=v().fromBufferAttribute(hGeom,row*53+col).applyMatrix4(skin.matrixWorld);
     const fromCam=world.clone().sub(c.position),dist=fromCam.length();fromCam.normalize();
     const ray=new T.Raycaster(c.position,fromCam,0,dist-.0006),hits=ray.intersectObjects(occluders,false);
     targets.push(!hits.length);
    }
    const hn=head.clone().project(c),mn=moonHead.clone().project(c);let ceiling=-Infinity;
    for(const obj of [skin,digits]){const pa=obj.geometry.attributes.position;const temp=v();for(let j=0;j<pa.count;j++)
      ceiling=Math.max(ceiling,temp.fromBufferAttribute(pa,j).applyMatrix4(obj.matrixWorld).project(c).y);}
    g.belowFace=rounded((Math.min(hn.y,mn.y)-ceiling)/2);
    g.shot=s.shot;g.dorsumClear=targets.filter(Boolean).length;g.centralDorsumClear=targets[0];capture.push(g);headAndSword.push([i,snap(right),snap(spine.root),snap(spine.tip),snap(head),snap(moonHead)]);
    camPairs.push([i,s.shot,snap(s.eye),snap(s.focus),rounded(s.fov)]);
    // Comparable coordinates for a later GPU capture; never an assertion of visual quality.
   }
  }
  narrative.push([stage,i,m.reached,m.arrived,m.moonVisible,m.heroVisible,receipt.seen]);
  return {q,can};
 }
 // Hold a wrong direction first, realign to A from centre, let go, then press X once at a legal frame.
 for(let i=0;i<500;i++){
  const axes=i<155?I:i<169?[1,0]:i<202?A:I;const {q,can}=step('lotusMoonRescue',i,axes,33);
  if(i<175)assert.ok(!can);
  if(can){when=i;assert.equal(pursuitKey(q.stage),'KeyX');assert.equal(pursuit.input.cast(q,I),true);
   doubleCast=pursuit.input.cast(q,I);break;}
 }
 if(when<0)throw Error('ready action not reached '+JSON.stringify({side,reduced,earliest,phase:frame.phase,err:frame.error,x:pursuit.input.x}));
 for(let i=0;i<=147;i++)step('lotusMoonEdge',i,I,33+(when+1)/60);
 // After release only pose-layer deltas can be restored; native shoulder state is not re-authored by clearing the layer.
 resetLotusDuelHands(hero);const once=hero.parts.arms.map(a=>[a.arm,a.elbow,a.hand,a.fingers].map(n=>snap(n.quaternion)));
 resetLotusDuelHands(hero);assert.deepEqual(once,hero.parts.arms.map(a=>[a.arm,a.elbow,a.hand,a.fingers].map(n=>snap(n.quaternion))));
 return {side,reduced,aspect,preReady,when,doubleCast,earliest,capture,approach,headAndSword,camPairs,
  camHash:digest(camPairs),rigHash:digest(headAndSword),gateHash:digest(keys),storyHash:digest(narrative)};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=process.argv[2]||project,M=load(root);const result=[];
 for(const [side,reduced] of [[1,false],[-1,false],[1,true],[-1,true]])result.push(check(M,side,reduced));
 process.stdout.write(JSON.stringify(result,null,1)+'\n');
}
