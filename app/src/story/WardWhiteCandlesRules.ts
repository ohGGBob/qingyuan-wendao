import {Box3,MathUtils,Mesh,Vector3 as V,type Object3D,type SkinnedMesh} from 'three';
import type {Collider,Player} from '../types';
import type {WardInterior} from '../world/harbor/WardInterior';
import {PLAYER_HEIGHT,PLAYER_RADIUS} from '../engine/BodyContact';
import {allowedCanonAbility,canonOrder,readCanonSave,type CanonState} from './CanonRules';

/**
 * A closed, non-hostile observation puzzle. No inventory changes, enemy
 * registration, quest writes or free-target combat. The ward's daytime
 * doorway checkpoint, not a preview or a learned spell alone, is required.
 * 115 L32–65: sit opposite, wait, conflicting questions.
 * 116 L11–32: existing light, recognition, doubt, one side table, recoil.
 * 116 L33–65: local reports, suspicion, walk and smell. Stop BEFORE L67.
 * Floor marks and seconds are staging choices, not source claims.
 */
export const whiteCandleSources=Object.freeze({
  seat:'https://www.webnovel.com/ru/book/22305390000123802/95801075208730747',
  room:'https://www.webnovel.com/ru/book/22305390000123802/95801075208796283'
});
type Court=Pick<WardInterior,'audience'|'ground'|'surface'|'colliders'>;
type Feet=Pick<Player,'position'|'mode'|'velocity'>;
export type CandleRole='self'|'second'|'third'|'fourth'|'fifth';
export type CandleAction='sit'|'direct'|'answer'|'refuse'|'show'|'flick'|'ask'|'teacher'|'sense'|'inspect'|'sniff';
type Cue={step:string;seconds:number;line:string;speaker?:CandleRole;action?:CandleAction;prompt?:string};
const script=[
  {step:'toSeat',seconds:0,line:'门已开。进屋，去四人对面的单椅旁。',action:'sit',prompt:'坐下来，等她们先开口'},
  {step:'sit',seconds:.76,line:'你在一张单椅上坐定，正对四人。'},
  {step:'silence',seconds:2.47,line:'谁也没说话。一盏茶过去，二师母气得发抖，三师母倒在打量你。'},
  {step:'irony',seconds:2.22,speaker:'fourth',line:'她特意把「关门弟子」几个字说得很重，讥你胆子不小。'},
  {step:'breakSilence',seconds:0,line:'她在等你辩白。',action:'direct',prompt:'请她有话直说'},
  {step:'blunt',seconds:1.50,speaker:'self',line:'几位有何疑问，直说便是。'},
  {step:'accuse',seconds:1.77,speaker:'second',line:'那我问你，夫君可是丧命于你手？'},
  {step:'intervene',seconds:1.26,speaker:'fourth',line:'她皱了皱眉，轻唤二姐，想把话拦下。'},
  {step:'allegation',seconds:0,line:'话已经问出口了。',action:'answer',prompt:'答她这件事有两种说法'},
  {step:'twoWays',seconds:2.48,speaker:'self',line:'若说和我有关，不错。若说他自己走到了这一步，也没错。'},
  {step:'protest',seconds:1.63,speaker:'second',line:'她一怔，随即怒斥你推托。'},
  {step:'counter',seconds:1.86,speaker:'self',line:'二师母怎能这样笃定？当时您也在场？'},
  {step:'request',seconds:2.36,speaker:'fifth',line:'一直不说话的五师母，这才让你把事情的经过讲个明白。'},
  {step:'standGround',seconds:0,line:'她们这是要审你。',action:'refuse',prompt:'抬头打个呵欠，回绝'},
  {step:'warning',seconds:2.46,speaker:'self',line:'念在师父教过我医术，我才肯好好说话。几位当真以为我怕？'},
  {step:'laugh',seconds:1.72,speaker:'third',line:'对面几人只当你在逞强，三师母笑得直不起腰。'},
  {step:'raiseHand',seconds:0,line:'你想让她们亲眼看看。',action:'show',prompt:'抬起一指，凝起火光'},
  {step:'kindle',seconds:1.24,line:'一团杯口大的火光在指尖亮起来。热意扑面，笑声停了。'},
  {step:'recognised',seconds:1.78,speaker:'second',line:'你还没出手，二师母已经失声叫破了你的修仙者身份。'},
  {step:'doubt',seconds:1.98,speaker:'third',line:'三师母的笑僵在脸上。你……真是修仙者？'},
  {step:'aim',seconds:0,line:'指尖的火光还在。三师母身旁有张小桌。',action:'flick',prompt:'只向小桌弹出火光'},
  {step:'flight',seconds:.47,line:'火光一闪。'},
  {step:'ash',seconds:.42,line:'小桌顷刻化灰。'},
  {step:'retreat',seconds:1.53,line:'三师母脸色发白，起身退开几步。你却看向了二师母。'},
  {step:'name',seconds:0,line:'方才是她一口叫破的。',action:'ask',prompt:'问二师母怎么认得'},
  {step:'pressed',seconds:1.54,speaker:'self',line:'二师母以前见过修仙者？'},
  {step:'hesitate',seconds:1.06,speaker:'second',line:'她嘴唇动了动，没答上来。'},
  {step:'interrupt',seconds:1.56,speaker:'fourth',line:'四师母靠回椅背，闭上双眼，说由她来答。'},
  {step:'local',seconds:2.67,speaker:'fourth',line:'这在城中算不得秘密。有人在城外见过修仙者斗法。'},
  {step:'recall',seconds:0,line:'你想到昨日那位蓝衣人。这里毕竟不是山里。',action:'teacher',prompt:'再问师父知不知情'},
  {step:'witness',seconds:1.87,speaker:'fourth',line:'他当然知道。他自己就亲眼见过。'},
  {step:'uneasy',seconds:2.48,line:'怎么问什么她就答什么？她坐得安稳，眼神却有些急。'},
  {step:'pause',seconds:0,line:'莫非是在拖时间？',action:'sense',prompt:'用灵识探一探楼外'},
  {step:'still',seconds:1.68,line:'小楼一带，没有旁人新来的动静。'},
  {step:'rise',seconds:.84,line:'你起身，重新打量这间屋子。'},
  {step:'search',seconds:0,line:'沿着屋里的过道走一圈。哪里和昨夜不一样？',action:'inspect',prompt:'停下，细看案上'},
  {step:'pair',seconds:2.15,line:'多了两根白烛，已燃去一小半。起初只当是白日祭奠。'},
  {step:'odd',seconds:1.85,line:'既然是祭奠，怎么不见一支香？'},
  {step:'notice',seconds:0,line:'你在案前站定。',action:'sniff',prompt:'仔细闻闻空气'},
  {step:'breath',seconds:1.03,line:'你静下来，轻轻嗅了嗅。'},
  {step:'scent',seconds:2.06,line:'极淡的一缕气味，有些像檀香。不留心还真闻不出来。'},
  {step:'smile',seconds:1.75,line:'那几张脸一齐变了颜色。你反倒笑了。'},
  {step:'observed',seconds:0,line:'两根白烛还在燃着。你只辨出一丝似檀香的气味。'}
] as const satisfies readonly Cue[];
export type CandleStep=typeof script[number]['step'];
export type CandleCue=Readonly<Cue&{step:CandleStep}>;
export const whiteCandleCues:readonly CandleCue[]=Object.freeze(script.map(s=>Object.freeze(s)));
const phase=new Map(whiteCandleCues.map((c,i)=>[c.step,i]));
const finite=(v:V)=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);
const ids=['li','liu','yan','wang'] as const;
type Four=Record<typeof ids[number],{frame:Object3D}>;
type Bounds=Readonly<Record<typeof ids[number],Box3>>;
export interface CandleDemo {
  /** Actual collider of the small table in this room, never an enemy or a click position. */
  readonly target:Collider;
  readonly tip:V;
  readonly people:Bounds|(()=>Bounds|null);
}
/** Current, visible geometry only. A full setFromObject includes large
 * hidden props from the earlier visit. Sample on dispatch and impact only;
 * the four actors stay seated until the effect lands. */
export function whiteCandleOccupants(actors:Four){
  return ():Bounds|null=>{
    const boxes={} as Record<typeof ids[number],Box3>,p=new V(),temp=new Box3();
    for(const id of ids){
      const root=actors?.[id]?.frame;
      if(!root?.visible)return null;
      for(let group:Object3D|null=root.parent;group;group=group.parent)if(!group.visible)return null;
      root.updateWorldMatrix(true,true);
      const bounds=boxes[id]=new Box3();
      root.traverseVisible(o=>{
        if(!(o instanceof Mesh))return;
        const skin=o as SkinnedMesh;
        if(skin.isSkinnedMesh||o.morphTargetInfluences){
          if(skin.isSkinnedMesh)skin.skeleton.update();
          for(let i=0;i<o.geometry.attributes.position.count;i++){
            bounds.expandByPoint(o.getVertexPosition(i,p).applyMatrix4(o.matrixWorld));
          }
        }else{
          if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
          bounds.union(temp.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld));
        }
      });
      if(bounds.isEmpty())return null;
    }
    return boxes;
  };
}

const verified=Symbol('closed room after the return');
const flat=(a:V,b:V)=>Math.hypot(a.x-b.x,a.z-b.z);
const ease=(x:number)=>x*x*(3-2*x);
const atRest=(p:Feet)=>p.velocity.lengthSq()<=.25;
const distanceEpsilon=1e-7;
const finiteBox=(b:Box3)=>b instanceof Box3&&finite(b.min)&&finite(b.max)&&!b.isEmpty();

/** World coordinates are made from the existing upper door, not the origin.
 * Feet stay on the floor at the approach markers, even during a seated pose.
 * Only the host poses bodies or removes a TABLE after the 'ash' transition. */
export class WardWhiteCandlesRules{
  readonly entrance:V;
  readonly seat:V;
  readonly west:V;
  readonly inspect:V;
  readonly candleTop:V;
  readonly sideTable:Collider;
  private readonly tableBox:Box3;
  private readonly impact:V;
  private readonly tip=new V();
  private readonly last=new V();
  private readonly origin=new V();
  private source?:CandleDemo;
  private player?:Feet;
  private inside=false;
  private seated=false;
  private departed=false;
  private searched=false;
  private previous=false;
  private ready=false;
  private stopped=0;
  private net=0;
  private i=0;
  private t=0;
  private constructor(token:symbol,private readonly court:Court,table:Collider){
    if(token!==verified)throw new TypeError('A valid upper-door receipt is required');
    const m=court.audience.markers;
    this.entrance=m.door.clone();
    this.seat=m.threshold.clone().add(new V(.02,0,-3.30));
    this.west=m.west.clone();
    this.inspect=m.threshold.clone().add(new V(-2.87,0,-7));
    this.candleTop=this.inspect.clone().add(new V(0,.978,-1.31));
    this.sideTable=table;
    this.tableBox=table.box.clone();
    this.impact=table.box.max.clone().add(new V(-.21,0,-.53));
  }
  static afterMourning(completed:Readonly<CanonState>,court:Court){
    if(!completed||typeof completed!=='object'||Array.isArray(completed)||'toJSON' in completed||
       completed.beat!==81||completed.walkedWithYan!==true||completed.metMorningPair!==true||
       completed.sawMourning!==true||canonOrder[80]!=='seeMourningAtDoor')return null;
    const receipt=readCanonSave({getItem:()=>JSON.stringify(completed)});
    if(receipt.beat!==81||!receipt.sawMourning||!receipt.metMorningPair||!receipt.walkedWithYan||
       !allowedCanonAbility('KeyQ',receipt)||canonOrder[34]!=='fireStudy'||canonOrder[35]!=='fireTrial')return null;
    const gate=court?.audience?.markers?.threshold;
    if(!gate)return null;
    // This is the particular small side table, not its neighbours, the
    // candle console, a chair, a loose item with the same name or a person.
    const min=gate.clone().add(new V(2.359,0,-6.7795));
    const max=gate.clone().add(new V(3.333,.857,-5.9285));
    const tables=court.colliders.filter(({box:b})=>b.min.distanceTo(min)<.003&&b.max.distanceTo(max)<.003);
    return tables.length===1?new WardWhiteCandlesRules(verified,court,tables[0]):null;
  }
  get cue(){return whiteCandleCues[this.i]}
  get done(){return this.cue.step==='observed'}
  get walking(){return this.cue.step==='toSeat'||this.cue.step==='search'}
  get active(){return !this.walking&&!this.done}
  get quietLock(){return this.cue.seconds>0}
  get progress(){return this.quietLock?this.t/this.cue.seconds:0}
  get state(){return {step:this.cue.step,seconds:this.t,metres:this.net,entered:this.inside,seated:this.seated,inspected:this.searched} as const}
  get marker(){
    if(this.cue.step==='toSeat')return this.previous?this.seat:this.entrance;
    if(this.cue.step==='search')return !this.previous?this.seat:this.departed?this.inspect:this.west;
    return null;
  }
  private at(id:CandleStep){return this.i>=phase.get(id)!}
  get staging(){
    const s=this.cue.step,u=ease(this.progress);
    return {
      sit:s==='sit'?u:s==='rise'?1-u:this.at('silence')&&!this.at('search')?1:0,
      glow:s==='kindle'?u:this.at('recognised')&&!this.at('flight')?1:0,
      flight:s==='flight'?this.progress:null,
      ash:this.at('ash'),
      recoil:s==='retreat'?u:this.at('name')?1:0,
      noticed:this.at('pair'),smelled:this.at('scent'),
      speaker:this.cue.speaker??null
    } as const;
  }
  private atMark(p:Feet){
    const mark=this.at('search')?this.inspect:this.seat;
    return this.floorOK(p)&&atRest(p)&&flat(p.position,mark)<=.38;
  }
  get action(){
    return this.ready&&this.player&&this.cue.action&&this.atMark(this.player)?this.cue.action:null;
  }
  get prompt(){return this.action?this.cue.prompt??'':''}
  private floorOK(p:Feet){
    const room=this.court.audience,at=p.position;
    if(!room.open||room.swing<.99||p.mode!=='ground'||!finite(at)||!finite(p.velocity)||
       Math.abs(at.y-room.floor)>.07||this.court.surface(at.x,at.z)==='water')return false;
    const gate=room.markers.threshold;
    if(!room.contains(at)&&!(this.cue.step==='toSeat'&&Math.abs(at.x-gate.x)<.76&&
       at.z>=gate.z&&at.z<=gate.z+1.9))return false;
    const y=this.court.ground(at.x,at.z,room.floor+.08);
    if(!Number.isFinite(y)||Math.abs(y-room.floor)>.025)return false;
    for(const {box:{min:a,max:b}} of this.court.colliders){
      if(b.y<=y+.04||a.y>=y+PLAYER_HEIGHT)continue;
      if(at.x+PLAYER_RADIUS>a.x&&at.x-PLAYER_RADIUS<b.x&&
         at.z+PLAYER_RADIUS>a.z&&at.z-PLAYER_RADIUS<b.z)return false;
    }
    return true;
  }
  private clearWalk(){
    this.ready=false;this.stopped=0;this.net=0;this.previous=false;
    if(this.cue.step==='toSeat')this.inside=false;
    if(this.cue.step==='search')this.departed=false;
  }
  private measure(dt:number,p:Feet){
    const a=p.position,door=this.court.audience.markers.threshold,first=this.cue.step==='toSeat';
    if(this.previous&&flat(a,this.last)>14*dt+.035)this.clearWalk();
    if(!this.previous){
      // Start at the real doorway or, after rising, at the actual chair.
      // A cancelled inspection may be retried where it was first earned.
      const replay=first?this.seated:this.searched;
      const start=first?a.z>door.z+.10&&a.z<door.z+1.9&&Math.abs(a.x-door.x)<.76:flat(a,this.seat)<=.4;
      if(!start&&!(replay&&this.atMark(p)))return;
      this.previous=true;this.last.copy(a);this.origin.copy(a);
      if(replay&&this.atMark(p)){if(first)this.inside=true;else this.departed=true}
      return;
    }
    if(first){
      if(a.z>=door.z)this.inside=false;
      else if(this.last.z>=door.z&&Math.abs(a.x-door.x)<.70&&Math.abs(this.last.x-door.x)<.70)this.inside=true;
      this.net=Math.max(0,this.origin.z-a.z);
    }else{
      // Walk the west aisle; never require a particular heading or a straight
      // path. Euclidean displacement cannot be farmed by pacing in circles.
      if(flat(a,this.west)<.98)this.departed=true;
      this.net=flat(this.origin,a);
    }
    this.last.copy(a);
    const earned=first?this.inside&&(this.seated||this.net>=2.5):this.departed&&(this.searched||this.net>=3.35);
    this.stopped=earned&&this.atMark(p)?this.stopped+dt:0;
    this.ready=this.stopped+distanceEpsilon>=.12;
  }
  /** The camera and prop controller can sample exactly the validated curve.
   * The point is never a general combat projectile. */
  firePoint(progress:number,out=new V()){
    const t=MathUtils.clamp(Number.isFinite(progress)?progress:0,0,1),v=1-t;
    out.lerpVectors(this.tip,this.impact,1-v*v);
    out.y=v*v*this.tip.y+2*t*v*(this.seat.y+3.04)+t*t*this.impact.y;
    return out;
  }
  private canLand(demo?:CandleDemo){
    if(!demo||demo.target!==this.sideTable||!this.court.colliders.includes(this.sideTable)||
       !this.sideTable.box.equals(this.tableBox)||!finite(this.tip)||flat(this.tip,this.seat)>1.10||
       this.tip.y<this.seat.y+.77||this.tip.y>this.seat.y+1.72)return false;
    const people=typeof demo.people==='function'?demo.people():demo.people;
    if(!people)return false;
    const occupied=ids.map(id=>people[id]);
    const gate=this.court.audience.markers.threshold;
    if(new Set(occupied).size!==4||occupied.some(b=>!finiteBox(b)||b.max.y-b.min.y<.8||
      b.max.x-b.min.x<.2||b.max.z-b.min.z<.2||b.min.y>gate.y+.36||b.max.y<gate.y+.85||
      b.max.x<gate.x||b.min.x>gate.x+3.65||b.max.z<gate.z-7||b.min.z>gate.z-3))return false;
    // A swept box per interval contains this quadratic arc: x,z are
    // monotone, y is concave and deviates from its chord by < 2 mm per
    // 1/32 step. Allow 85 mm for the light and a further 3 mm margin.
    const last=this.tip.clone(),next=new V(),sweep=new Box3();
    for(let j=1;j<=32;j++){
      this.firePoint(j/32,next);
      sweep.makeEmpty().expandByPoint(last).expandByPoint(next).expandByScalar(.088);
      if(occupied.some(b=>sweep.intersectsBox(b)))return false;
      for(const b of this.court.colliders)if(b!==this.sideTable&&sweep.intersectsBox(b.box))return false;
      last.copy(next);
    }
    return true;
  }
  tryInteract(action:CandleAction,focused=true,repeat=false,by:CandleRole='self',demo?:CandleDemo){
    if(!focused||repeat||by!=='self'||!action||action!==this.action)return false;
    if(action==='flick'){
      if(!demo||!finite(demo.tip))return false;
      this.tip.copy(demo.tip);
      if(!this.canLand(demo))return false;
      this.source=demo;
    }
    if(action==='sit')this.seated=true;
    if(action==='inspect')this.searched=true;
    this.advance();return true;
  }
  private advance(){
    this.i++;this.t=0;this.ready=false;
    if(this.walking){
      this.clearWalk();
      // The final frame of rising is the last known contact with the chair.
      // A key held while standing up must not lose that 15 Hz sample.
      if(this.cue.step==='search'&&this.player)this.measure(0,this.player);
    }
  }
  /** Host supplies live, grounded feet every frame, including while in a
   * dialogue. Do not advance from cached coordinates on hidden tabs. */
  update(dt:number,focused:boolean,p?:Feet):CandleStep|null{
    if(this.done)return null;
    const valid=focused&&Number.isFinite(dt)&&dt>=0&&dt<=.15&&p&&this.floorOK(p);
    if(!valid||!p){
      this.player=undefined;this.ready=false;
      if(this.walking)this.clearWalk();
      return null;
    }
    this.player=p;
    if(this.walking){
      if(dt>0)this.measure(dt,p);
      else if(this.previous&&flat(p.position,this.last)>distanceEpsilon)this.clearWalk();
      return null;
    }
    this.ready=this.atMark(p)&&this.seated&&(!this.at('pair')||this.searched);
    if(!this.ready||!this.quietLock||dt===0)return null;
    this.t+=Math.min(.1,dt);
    if(this.t+distanceEpsilon<this.cue.seconds)return null;
    if(this.cue.step==='flight'){
      // Furniture moved, role left or the effect became obstructed? Leave
      // every prop alone and let the player try again at the same cue.
      const hit=this.canLand(this.source);this.source=undefined;
      if(!hit){this.i=phase.get('aim')!;this.t=0;return 'aim'}
    }
    const rest=Math.max(0,this.t-this.cue.seconds);
    this.advance();
    if(this.quietLock)this.t=rest;
    else if(this.cue.action)this.ready=this.atMark(p);
    return this.cue.step;
  }
  /** A retry is local to a previously earned mark; it never confers the
   * next one. The demonstration cannot be replayed after impact. */
  cancel(){
    if(!this.active||this.at('flight')&&!this.at('pair'))return false;
    this.i=phase.get(this.searched?'search':'toSeat')!;
    this.t=0;this.player=undefined;this.source=undefined;this.clearWalk();
    return true;
  }
  /** A true restart (the host restores its table and poses before replay). */
  reset(){
    this.i=0;this.t=0;this.player=undefined;this.source=undefined;
    this.seated=this.searched=this.departed=false;
    this.clearWalk();
  }
}
