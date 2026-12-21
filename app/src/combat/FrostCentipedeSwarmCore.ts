import { Vector3 } from 'three';

export const FROST_SWARM_SIZE = 12;
export const FROST_CORNER_COUNT = 4;
export const FROST_WINGS_PER_CREATURE = 4;
const TAU = 2 * Math.PI;
const sat = (n: number) => Math.min(Math.max(0, n), 1);
const ease = (t: number) => t * t * (3 - 2 * t);
type SwarmStage = 'waiting' | 'rising' | 'airborne' | 'breathing' | 'ward-check' | 'complete';
type Point = { x: number; y: number; z: number };
const distance = (a: Point,b: Point) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

export class FrostCentipedeSwarmCore {
  readonly creaturePositions = Array.from({length:FROST_SWARM_SIZE}, () => new Vector3());
  readonly headings = Array<number>(FROST_SWARM_SIZE).fill(0);
  readonly plumePositions = Array.from({length:FROST_SWARM_SIZE}, () => new Vector3());
  readonly plumeStart = Array.from({length:FROST_SWARM_SIZE}, () => new Vector3());
  readonly plumeEnd = Array.from({length:FROST_SWARM_SIZE}, () => new Vector3());
  readonly cornerPositions: Vector3[];
  readonly filled = [0,0,0,0];
  readonly plumeT = Array<number>(FROST_SWARM_SIZE).fill(0);
  readonly shroud = Array<number>(FROST_SWARM_SIZE).fill(0);
  readonly landed = Array<boolean>(FROST_SWARM_SIZE).fill(false);
  readonly events: string[] = [];
  stage: SwarmStage = 'waiting';
  private clock = 0;
  private stepTime = 0;
  private readonly origin = new Vector3();
  private readonly temp = new Vector3();

  constructor(readonly center: Vector3, readonly halfSide = 6) {
    this.cornerPositions = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z]) =>
      new Vector3(center.x+x*halfSide,center.y+1.1,center.z+z*halfSide));
  }
  get visible() { return this.stage !== 'waiting'; }

  release(actor: Point) {
    if ((this.stage!=='waiting'&&this.stage!=='complete') || distance(actor,this.center)>3.3) return false;
    this.filled.fill(0); this.shroud.fill(0); this.landed.fill(false); this.plumeT.fill(0);
    this.origin.set(actor.x+.20,actor.y+.96,actor.z+.16);
    this.stage='rising'; this.clock=0; this.stepTime=0;
    this.events.length=0; this.events.push('pouch-released');
    this.updateCreatures();
    return true;
  }

  beginBreath(actor: Point, isAligned: boolean) {
    if (this.stage!=='airborne'||distance(actor,this.center)>3.3||!isAligned) return false;
    for (let i=0;i<FROST_SWARM_SIZE;i++){
      const corner=this.cornerPositions[i%4];
      const yaw=this.headings[i];
      this.plumeStart[i].copy(this.creaturePositions[i]).add(new Vector3(Math.sin(yaw)*.62,.08,Math.cos(yaw)*.62));
      this.plumeEnd[i].copy(corner).add(new Vector3((Math.floor(i/4)-1)*.45,.15+Math.floor(i/4)*.15,0));
      this.plumePositions[i].copy(this.plumeStart[i]);
    }
    this.stage='breathing'; this.stepTime=0; this.events.push('cold-breath');
    return true;
  }

  checkWard(actor: Point) {
    if (this.stage!=='ward-check' || distance(actor,this.center)>2.6 || !this.filled.every(x=>x===3)) return false;
    this.stage='complete'; this.events.push('ward-checked');
    return true;
  }

  tick(seconds:number) {
    if (!Number.isFinite(seconds)||seconds<=0||!this.visible) return;
    const dt=Math.min(.12,seconds);
    this.clock+=dt;this.stepTime+=dt;
    this.updateCreatures();
    if (this.stage==='rising'&&this.stepTime>=1.18) {
      this.stage='airborne';this.stepTime=0;this.events.push('twelve-airborne');
    }
    if (this.stage==='breathing') {
      for (let i=0;i<FROST_SWARM_SIZE;i++){
        const progress=sat((this.stepTime-i*.045)/1.48);
        const letGo=ease(progress);
        const from=this.plumeStart[i],to=this.plumeEnd[i],pos=this.plumePositions[i];
        this.plumeT[i]=progress;
        pos.lerpVectors(from,to,letGo);
        const twist=TAU*progress+Math.floor(i/4)*.65;
        const band=Math.sin(Math.PI*progress);
        pos.x+=Math.sin(twist)*1.66*band;
        pos.z+=Math.cos(twist)*1.66*band;
        pos.y+=1.26*band;
        // Only local fog around each moving body hides it; the insect remains a rendered mesh.
        const close=1-sat((distance(pos,this.creaturePositions[i])-.15)/1.32);
        // Overlapping vapor survives the departure of its leading puff.
        this.shroud[i]=Math.max(this.shroud[i]-dt*.18,close*sat(progress*10));
        const corner=i%4;
        if(!this.landed[i]&&progress>.70&&distance(pos,this.cornerPositions[corner])<.89){
          this.landed[i]=true;this.filled[corner]++;
        }
      }
      if (this.landed.every(Boolean)) {
        this.stage='ward-check';this.stepTime=0;this.events.push('fog-at-four-training-corners');
      }
    }
  }

  private updateCreatures() {
    for(let i=0;i<FROST_SWARM_SIZE;i++){
      const a=TAU*i/FROST_SWARM_SIZE+.38*this.clock*(i%2===0?1:-1);
      this.headings[i]=-a+(i%2===0?0:Math.PI);
      const radius=1.18+.42*(i%3);
      this.temp.set(this.center.x+Math.cos(a)*radius,
        this.center.y+2.30+.27*(i%4)+.16*Math.sin(this.clock*4+i),this.center.z+Math.sin(a)*radius);
      const t=this.stage==='rising'?ease(sat((this.stepTime-i*.034)/.80)):1;
      this.creaturePositions[i].lerpVectors(this.origin,this.temp,t);
    }
  }
}
