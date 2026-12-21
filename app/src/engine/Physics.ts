import {MathUtils,Vector3} from 'three';
import type {Collider,Player} from '../types';
import type {InputManager} from './InputManager';
import {damp,wrap,yawToward} from './CameraController';
import {constrainBodies,PLAYER_HEIGHT,PLAYER_RADIUS,playableEdge,type BodyObstacle} from './BodyContact';
interface PhysicsWorld {ground(x:number,z:number,fromY?:number):number;terrain?(x:number,z:number):number;colliders:Collider[];surface(x:number,z:number):'grass'|'stone'|'water';ripple(x:number,z:number,amplitude?:number):void;spawn:Vector3;waterLevel?:number;worldEdge?:number;canon?:boolean}
export interface MoveEvent {jump?:boolean;land?:boolean;plunge?:boolean;soar?:boolean;step?:'grass'|'stone'|'water';respawn?:boolean;dash?:boolean}
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
export class Physics {
  private dashTime=0;private dashCooldown=0;private jumpQueue=0;private dodgeQueue=false;private flyQueue=false;
  private coyote=.11;private step=0;private lastRipple=0;private riseGrace=0;
  private riseAt=V();private riseLift=0;
  private d=V();private wish=V();private prev=V();private normal=V();private testNormal=V();private climbBox:Collider|null=null;
  rehearsalBody?: {radius:number;height:number};
  private get radius(){return this.rehearsalBody?.radius??PLAYER_RADIUS}
  private get height(){return this.rehearsalBody?.height??PLAYER_HEIGHT}
  constructor(readonly world:PhysicsWorld){}
  get flightCooldown(){return this.riseGrace;}
  windBoost=false;
  /** Only set by the isolated Golden Talisman practice, never saved. */
  rehearsalDrag=1;
  /** Isolated practice only; not set on the formal game. */
  rehearsalFlightConstraint?: (velocity:Vector3)=>void;
  jump(){this.jumpQueue=.175}
  dash(){this.dodgeQueue=true}
  soar(){this.flyQueue=true}
  dive(p:Player,pitch:number){if(p.mode!=='fly'||pitch>-.2)return false;p.mode='plunge';p.velocity.y=-28;return true}
  reset(p:Player){p.position.copy(this.world.spawn);p.velocity.set(0,0,0);p.yaw=0;p.mode='ground';
    p.health=p.maxHealth;p.qi=p.maxQi;p.stamina=p.maxStamina;p.invulnerable=1.0;this.dashTime=this.dashCooldown=this.jumpQueue=this.step=this.riseGrace=this.riseLift=0;this.flyQueue=this.dodgeQueue=false;this.climbBox=null;}
  private floor(x:number,z:number,y:number){const v=this.world.ground(x,z,y);return Number.isFinite(v)?v:this.world.terrain?.(x,z)??-28;}
  private wall(p:Vector3,extra=.26):Collider|null {
    this.testNormal.set(0,0,0);
    for(const b of this.world.colliders){
      if(b.climbable===false||p.y+1.28<=b.box.min.y||p.y>b.box.max.y-.42)continue;
      const box=b.box, r=this.radius+extra, x=p.x,z=p.z;
      if(x>=box.min.x-r&&x<=box.max.x+r&&z>=box.min.z-r&&z<=box.max.z+r){
        const k=[Math.abs(x-box.min.x),Math.abs(x-box.max.x),Math.abs(z-box.min.z),Math.abs(z-box.max.z)];
        const id=k.indexOf(Math.min(...k));
        this.testNormal.set(id===0?-1:id===1?1:0,0,id===2?-1:id===3?1:0);
        return b;
      }
    }
    const t=this.world.terrain;
    if(t){
      for(const [x,z] of [[-1,0],[1,0],[0,-1],[0,1]]) {
        const y=t.call(this.world,p.x+x*.91,p.z+z*.91), near=t.call(this.world,p.x+x*.48,p.z+z*.48);
        const here=t.call(this.world,p.x,p.z);
        if(y>p.y+1.27&&y<p.y+30&&(y-here>1.27||near-here>.72)){this.testNormal.set(-x,0,-z);return null;}
      }
    }
    return null;
  }
  // A rising air dodge can overtake its own jump arc on an uphill path.
  // Clamp only to supported terrain; a ledge, roof, ceiling or waterway
  // must keep its existing collision rules. The jump still owns timing.
  private supportsRise(a:Vector3,floor:number,lower:number){
    const w=this.world,x=a.x,z=a.z,r=this.radius,old=this.prev
    if(!w.terrain||!Number.isFinite(floor)||floor>old.y+.19||
      !(Math.abs(w.terrain(x,z)-floor)<.001)||w.surface(x,z)==='water'||
      !(old.y>=w.terrain(old.x,old.z)-.001)||w.surface(old.x,old.z)==='water')return false;
    // Match the boot solver's walkable incline. The centre alone can
    // mistake the tip of a ridge (or a narrow bank) for support.
    const probe=(x:number,z:number)=>w.surface(x,z)==='water'?NaN:w.terrain!(x,z)-floor;
    const left=probe(x-r,z),right=probe(x+r,z),near=probe(x,z-r),far=probe(x,z+r);
    const grade=.64*r;
    if(!(Math.max(Math.abs(left),Math.abs(right),Math.abs(near),Math.abs(far))<=grade&&
      Math.hypot(left-right,near-far)<=2*grade&&Math.max(left,right)>=-.055&&Math.max(near,far)>=-.055))return false;
    for(const {box:b} of w.colliders){
      if(x+r>b.min.x&&x-r<b.max.x&&z+r>b.min.z&&z-r<b.max.z&&
        lower<b.max.y&&Math.max(floor,a.y)+this.height+.015>b.min.y)return false;
    }
    return true;
  }
  private resolve(p:Player,old:Vector3){
    const a=p.position,r=this.radius,h=this.height;let ceiling=Infinity;
    for(const o of this.world.colliders){
      const b=o.box;
      if(a.x+r<=b.min.x||a.x-r>=b.max.x||a.z+r<=b.min.z||a.z-r>=b.max.z||a.y>=b.max.y-.04||a.y+h<=b.min.y)continue;
      if(p.velocity.y<=0&&(old.y>=b.max.y-.055||p.mode==='ground'&&old.y>=b.max.y-.415))continue;
      if(old.y+h<=b.min.y+.13&&a.y+h>b.min.y){ceiling=Math.min(ceiling,b.min.y-h-.015);continue}
      if(old.x+r<=b.min.x+.06){a.x=b.min.x-r-.008;p.velocity.x=Math.min(0,p.velocity.x);}
      else if(old.x-r>=b.max.x-.06){a.x=b.max.x+r+.008;p.velocity.x=Math.max(0,p.velocity.x);}
      else if(old.z+r<=b.min.z+.06){a.z=b.min.z-r-.008;p.velocity.z=Math.min(0,p.velocity.z);}
      else if(old.z-r>=b.max.z-.06){a.z=b.max.z+r+.008;p.velocity.z=Math.max(0,p.velocity.z);}
      else{
        const d=[Math.abs(a.x-(b.min.x-r)),Math.abs(b.max.x+r-a.x),Math.abs(a.z-(b.min.z-r)),Math.abs(b.max.z+r-a.z)];
        const i=d.indexOf(Math.min(...d));
        if(i<2){a.x=i===0?b.min.x-r-.008:b.max.x+r+.008;p.velocity.x=0}
        else{a.z=i===2?b.min.z-r-.008:b.max.z+r+.008;p.velocity.z=0}
      }
    }
    if(Number.isFinite(ceiling)&&a.y>ceiling){a.y=ceiling;p.velocity.y=Math.min(0,p.velocity.y);}
  }
  update(h:number,p:Player,input:InputManager,cameraYaw:number,pitch:number,lockedYaw:number|null=null,bodies?:readonly BodyObstacle[]):MoveEvent {
    const m:MoveEvent={},a=p.position,v=p.velocity;this.prev.copy(a);
    // A blink, teleport or new movement owner cancels this one-step carry.
    const lift=this.riseLift&&p.mode==='air'&&a.equals(this.riseAt)?this.riseLift:0;
    this.riseLift=0;
    const [strafe,forward]=input.axes(),fast=input.shift;
    const direction=this.wish.set(Math.cos(cameraYaw)*strafe+Math.sin(cameraYaw)*forward,0,Math.sin(cameraYaw)*strafe-Math.cos(cameraYaw)*forward);
    const moving=direction.lengthSq()>.025;if(direction.lengthSq()>1)direction.normalize();
    this.dashTime=Math.max(0,this.dashTime-h);this.dashCooldown=Math.max(0,this.dashCooldown-h);this.riseGrace=Math.max(0,this.riseGrace-h);
    p.invulnerable=Math.max(0,p.invulnerable-h);
    this.coyote=p.mode==='ground'?.12:Math.max(0,this.coyote-h);
    this.jumpQueue=Math.max(0,this.jumpQueue-h);
    if(this.flyQueue&&p.mode!=='plunge'){
      this.flyQueue=false;
      if(p.mode==='fly') {
        // Space was a climb input while flying. Do not replay it as an air
        // jump in this same substep and silently undo an explicit landing.
        this.jumpQueue=0;p.mode='air';v.y=Math.min(v.y,-2.5);
      }
      else if(p.stamina>.15){p.mode='fly';a.y+=.17;v.y=Math.max(4.7,v.y);this.riseGrace=.34;m.soar=true;}
    }
    if(this.jumpQueue){
      if(p.mode==='climb'){p.mode='air';v.copy(this.normal).multiplyScalar(7);v.y=12.1;this.jumpQueue=0;this.riseGrace=.39;m.jump=true;}
      else if(this.coyote>0&&p.mode!=='fly'){
        p.mode='air';v.y=10.7;this.coyote=0;this.jumpQueue=0;m.jump=true;
      }else if(p.mode==='air'&&p.stamina>1&&!this.world.canon){
        p.mode='fly';v.y=Math.max(2,v.y);this.riseGrace=.31;m.soar=true;this.jumpQueue=0;
      }
    }
    if(this.dodgeQueue){
      this.dodgeQueue=false;
      if((p.mode==='ground'||p.mode==='air')&&p.stamina>=p.maxStamina*.17&&this.dashCooldown===0){
        this.d.set(Math.sin(p.yaw),0,-Math.cos(p.yaw));
        if(moving)this.d.copy(direction).normalize();
        p.stamina-=p.maxStamina*.17;p.invulnerable=.25;this.dashTime=.24;this.dashCooldown=.62;m.dash=true;
      }
    }
    let drain=0,mantled=false;
    if(p.mode==='plunge'){
      this.flyQueue=false;v.y=Math.max(-77,v.y-h*91);
    }else if(p.mode==='fly'){
      const speed=(fast&&p.stamina>3?57:forward<-.1?9:forward>.1?34:22);
      const y=lockedYaw??cameraYaw;
      const flightPitch=Math.abs(pitch)<.04?0:pitch;
      const b=direction.set(Math.sin(y)*Math.cos(flightPitch),Math.sin(flightPitch),-Math.cos(y)*Math.cos(flightPitch)).multiplyScalar(speed);
      b.x+=Math.cos(y)*strafe*9;b.z+=Math.sin(y)*strafe*9;
      b.y+=(input.down('Space')?13:0)-(input.down('KeyX')?13:0);
      if(a.y>255&&b.y>0)b.y=0;
      if(this.riseGrace>0)b.y=Math.max(b.y,5);
      v.lerp(b,1-Math.exp(-h*5.5));drain=fast?9:1.7;
      p.yaw=wrap(p.yaw+wrap(y-p.yaw)*(1-Math.exp(-h*7)));
      if(p.stamina<.01){p.mode='air';v.y=Math.min(v.y,-1);}
    }else if(p.mode==='climb'){
      const box=this.climbBox;
      this.wall(a,.44);
      const terrainRise=!box&&!!this.world.terrain;
      const terrainLip=terrainRise?this.world.terrain!(a.x-this.normal.x*1.01,a.z-this.normal.z*1.01):0;
      if(p.stamina<.01||(!terrainRise&&!this.testNormal.lengthSq()&&!(box&&a.y>box.box.max.y-.63))||forward<-.6){
        p.mode='air';v.copy(this.normal).multiplyScalar(1.3);v.y=-2;
      }else{
        v.set(-this.normal.z*strafe*2.8,1.22+Math.max(0,forward)*3.62,this.normal.x*strafe*2.8);drain=7.6;
        p.yaw=wrap(p.yaw+wrap(yawToward(-this.normal.x,-this.normal.z)-p.yaw)*(1-Math.exp(-h*15)));
        const ledge=this.floor(a.x-this.normal.x*.95,a.z-this.normal.z*.95,a.y+1.25);
        if((box&&a.y>box.box.max.y-.58)||terrainRise&&a.y+.50>=terrainLip){

          a.addScaledVector(this.normal,-.94);a.y=Math.max(a.y,box?.box.max.y??(terrainRise?terrainLip:ledge));
          p.mode='ground';v.y=0;this.climbBox=null;mantled=true;
        }
      }
    }else{
      const sprint=moving&&fast&&p.stamina>3;
      if(this.dashTime>0){v.x=this.d.x*25.8;v.z=this.d.z*25.8;}
      else {const speed=(this.windBoost&&p.mode==='ground'?13.1:sprint?9.8:6.75)*this.rehearsalDrag;v.x=damp(v.x,direction.x*speed,p.mode==='ground'?17:8.6,h);v.z=damp(v.z,direction.z*speed,p.mode==='ground'?17:8.6,h);}
      if(sprint&&p.mode==='ground')drain=5.5;
      const target=lockedYaw??(moving?yawToward(direction.x,direction.z):p.yaw);
      p.yaw=wrap(p.yaw+wrap(target-p.yaw)*(1-Math.exp(-h*14)));
      v.y-=h*(this.dashTime>0?5:25);
      if(moving&&this.riseGrace===0&&p.stamina>p.maxStamina*.14&&this.dashTime===0){
        const wall=this.wall(a);
        if(this.testNormal.lengthSq()>0&&direction.dot(this.testNormal)<-.36&&(p.mode==='air'||forward>.1)){
          p.mode='climb';this.climbBox=wall;this.normal.copy(this.testNormal);v.set(0,2.1,0);
        }
      }
    }
    if(p.mode==='fly')this.rehearsalFlightConstraint?.(v);
    const vy=v.y; a.addScaledVector(v,h);
    // Project before testing architecture and ground, so blocked input
    // cannot generate footsteps or carry the player through a wall.
    if(bodies&&p.mode!=='climb')for(const b of bodies)constrainBodies(p,b,this.prev);
    const edge=playableEdge(this.world.worldEdge);
    a.x=MathUtils.clamp(a.x,-edge,edge);a.z=MathUtils.clamp(a.z,-edge,edge);
    if(p.mode!=='climb')this.resolve(p,this.prev);
    // A projected upper-floor query cannot snap to a roof above the character.
    const y0=this.floor(a.x,a.z,(mantled?Math.max(a.y,this.prev.y):this.prev.y)+(p.mode==='ground'?.51:.12));
    // Retain the unprojected ballistic height. At a crest, don't turn a
    // lifted sole into extra jump energy or postpone the landing event.
    const arc=a.y-lift;
    if(p.mode==='air'&&this.dashCooldown>0&&this.riseGrace===0&&(lift>0||(v.y>0&&arc<y0))&&
      Math.abs(a.x-this.prev.x-v.x*h)<.00001&&Math.abs(a.z-this.prev.z-v.z*h)<.00001&&
      this.supportsRise(a,y0,Math.min(a.y,Math.max(arc,y0)))){
      a.y=Math.max(arc,y0);
      if(v.y>0&&a.y>arc){this.riseLift=a.y-arc;this.riseAt.copy(a);}
    }
    if((p.mode!=='climb'||vy<=0)&&a.y<=y0+(p.mode==='ground'?.42:0)&&v.y<=0){
      const before=p.mode;a.y=y0;v.y=0;p.mode='ground';this.coyote=.11;
      if(before!=='ground'){m.land=true;if(before==='plunge')m.plunge=true;}
    }
    if(p.mode==='ground'&&a.y-y0>.34)p.mode='air';
    if(a.y<-55||!Number.isFinite(a.x+a.y+a.z)||p.health<=0){this.reset(p);return {respawn:true};}
    p.stamina=MathUtils.clamp(p.stamina+h*(drain?-drain:p.mode==='ground'?17:7),0,p.maxStamina);
    const surface=this.world.surface(a.x,a.z);
    if(p.mode==='ground'&&moving){
      this.step+=Math.hypot(a.x-this.prev.x,a.z-this.prev.z);
      if(this.step>1.48){this.step%=1.48;m.step=surface;if(surface==='water')this.world.ripple(a.x,a.z,.86);}
    }
    this.lastRipple-=h;
    const water=this.world.waterLevel??0;
    if(p.mode==='fly'&&Math.abs(a.y-water)<2.8&&surface==='water'&&this.lastRipple<=0){
      this.world.ripple(a.x,a.z,Math.min(1.75,v.length()/21));this.lastRipple=.19;
    }
    return m;
  }
}
