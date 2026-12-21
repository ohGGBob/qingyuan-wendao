import * as T from 'three';

const turn = Math.PI * 2;
function clamp(x:number){ return Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0)); }
function smooth(a:number,b:number,x:number){
  const p = clamp((x-a)/(b-a));
  return p*p*(3-2*p);
}

/** Radius in world units. The first impulse briefly throws the loose strands outward. */
export function netRadius(pressure:number,closed:number):number {
  const pop = pressure>0 && pressure<.54 ? Math.sin(Math.PI*pressure/.54)**2 : 0;
  return 1.40 - .90*clamp(closed) + .14*pop;
}

/** World-aligned, relative to the centre. Full weave = 16 sectors, 8 latitude bands.
 * Arc branches move between knots. The contacts themselves never slide with the camera. */
export function sampleNet(out:T.Vector3,u:number,v:number,pressure:number,closed:number,_clock:number):T.Vector3 {
  const azimuth = turn*((Number.isFinite(u) ? u : 0)%1), lat = Math.PI*(clamp(v)-.50);
  const radius = netRadius(pressure,closed);
  const ring = Math.cos(lat)*radius;
  return out.set(Math.cos(azimuth)*ring,Math.sin(lat)*radius,Math.sin(azimuth)*ring);
}

const {sin,cos,max,min,PI}=Math;
const valid=(v:T.Vector3)=>v && Number.isFinite(v.x+v.y+v.z);
const NET=0, PALM=1, SPUR=2;

/** Already cast on entry. The caller controls the two distinct impulses and
 * the closure. Local, deterministic light only: no costs, hits or actors. */
export class HuanglongThunder {
  private readonly capacity=1740;
  private readonly geometry=new T.BufferGeometry();
  private readonly position=this.buffer('position',3);
  private readonly direction=this.buffer('flow',3);
  private readonly strokes=this.buffer('ink',4);
  private readonly indices=new T.BufferAttribute(new Uint16Array(this.capacity*6),1).setUsage(T.DynamicDrawUsage);
  private readonly center=new T.Vector3();
  private readonly material=new T.ShaderMaterial({
    name:'金弧 · 重织',
    transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{center:{value:this.center}},
    vertexShader:`
      uniform vec3 center;
      attribute vec3 flow;
      attribute vec4 ink;
      varying vec4 brush;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        vec3 d=mat3(modelViewMatrix)*flow;
        vec2 a=d.xy*(-view.z)+view.xy*d.z;
        vec2 n=vec2(-a.y,a.x)*inversesqrt(max(1.e-12,dot(a,a)));
        // The far weave is dimmer: its outline stays legible but cannot
        // combine with the foreground into a white ball on a small screen.
        vec3 arm=mat3(modelViewMatrix)*(position-center);
        float face=dot(arm,-view.xyz)*inversesqrt(max(1.e-14,dot(arm,arm)*dot(view.xyz,view.xyz)));
        float depth=mix(.19,1.,smoothstep(-.68,.30,face));
        if(ink.z>.5)depth=1.;
        float halfWidth=max(abs(ink.y)*length(modelViewMatrix[0].xyz),-.0022*view.z);
        view.xy+=sign(ink.y)*halfWidth*n;
        brush=vec4(ink.x,sign(ink.y),ink.z,ink.w*depth);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec4 brush;
      void main(){
        float h=abs(brush.y);
        float aa=clamp(.28*fwidth(brush.y),.002,.128);
        // A dark ochre penumbra keeps the front filament distinct from
        // the pale sky. A moving crest, not the whole sphere, turns white.
        float core=1.-smoothstep(.043,.128+.76*aa,h);
        float warm=1.-smoothstep(.14,.39+aa,h);
        float glow=1.-smoothstep(.30,1.,h);
        float crest=clamp(brush.x,0.,1.);
        float vein=1.-smoothstep(.016,.099+aa,abs(h-.48));
        vec3 colour=mix(vec3(.075,.019,.003),vec3(.79,.235,.004),warm);
        colour=mix(colour,vec3(1.36,.82,.178),core);
        colour+=vec3(.55,.68,.39)*crest*(.04+.51*warm+core);
        colour+=vec3(.58,.23,.018)*vein*(.04+.35*crest);
        float alpha=.48*glow+.59*warm+.31*core;
        if(brush.z>.5)alpha+=.075*glow;
        float opacity=min(1.,alpha*brush.w);
        #ifdef NET_CORE
          // The aerial pass reads depth AFTER transparent art. Keep the
          // high-coverage filament in front of the foggy horizon without
          // flattening the far hills behind its transparent penumbra.
          if(opacity<.63)discard;
        #endif
        gl_FragColor=vec4(colour,opacity);
      }`,
  });
  private readonly mesh=new T.Mesh(this.geometry,this.material);
  private readonly core=this.material.clone();
  private readonly depthMesh=new T.Mesh(this.geometry,this.core);
  private readonly p=new T.Vector3();
  private readonly edge=new T.Vector3();
  private at=0;
  private count=0;
  private live=false;
  private bound=false;
  private peaked=false;
  private disposed=false;
  private energy=0;
  private instant=0;
  private wave=0;
  private fade=0;
  private clock=0;
  private front=-1;
  private reach=-1;
  private paired=false;
  /** Feed #1 joins the equator at azimuth π/4. Feed #2 sits directly
   * above, at latitude π/4. Measure a wave from the nearest *real* node,
   * not from the camera or a global UV seam. 1-cos(theta) also avoids
   * trigonometric inverses and point allocations per sample. */
  private crest(p:T.Vector3,r:number){
    if(this.front<0||this.front>2.40)return 0;
    const base=(p.x+p.z)*Math.SQRT1_2;
    const dot=(this.paired?max(base,(base+p.y)*Math.SQRT1_2):base)/r;
    const chord=Math.sqrt(max(0,2-2*dot));
    const x=this.front-chord;
    return smooth(-.18,.01,x)*(1-smooth(.05,.40,x));
  }
  constructor(parent:T.Object3D,private readonly reduced:boolean,private readonly compact:boolean){
    this.geometry.setIndex(this.indices);
    this.geometry.setDrawRange(0,0);
    this.mesh.name='金弧 · 初网 / 重收 / 催发';
    this.mesh.renderOrder=21;
    this.mesh.frustumCulled=false;
    this.mesh.visible=false;
    this.core.name='金弧 · 弧心透雾';
    this.core.uniforms=this.material.uniforms;
    this.core.defines={NET_CORE:1};
    this.core.colorWrite=false;
    this.core.depthWrite=true;
    this.core.forceSinglePass=true;
    this.depthMesh.frustumCulled=false;
    this.depthMesh.renderOrder=22;
    this.mesh.add(this.depthMesh);
    parent.add(this.mesh);
  }
  get raised(){return this.live}
  get tight(){return this.bound}
  get intense(){return this.peaked}
  private buffer(name:string,n:number){
    const a=new T.BufferAttribute(new Float32Array(this.capacity*2*n),n).setUsage(T.DynamicDrawUsage);
    this.geometry.setAttribute(name,a);
    return a;
  }
  private add(p:T.Vector3,width:number,kind:number,opacity:number,energy:number,first:boolean){
    const j=this.at++*2;
    this.position.setXYZ(j,p.x,p.y,p.z);
    this.position.setXYZ(j+1,p.x,p.y,p.z);
    this.strokes.setXYZW(j,energy,-width,kind,opacity*this.fade);
    this.strokes.setXYZW(j+1,energy,width,kind,opacity*this.fade);
    if(first)return;
    const i=this.indices.array;
    i[this.count++]=j-2;i[this.count++]=j-1;i[this.count++]=j;
    i[this.count++]=j;i[this.count++]=j-1;i[this.count++]=j+1;
  }
  private endCurve(start:number){
    const a=this.position.array;
    for(let i=start;i<this.at;i++){
      const l=6*max(start,i-1),r=6*min(this.at-1,i+1);
      const x=a[r]-a[l],y=a[r+1]-a[l+1],z=a[r+2]-a[l+2];
      this.direction.setXYZ(2*i,x,y,z);
      this.direction.setXYZ(2*i+1,x,y,z);
    }
  }
  /** Loose strands pull apart, then the crossing strands fill the gaps.
   * All intermediate knots, including low-motion and mobile, coincide
   * exactly with sampleNet(i/16,j/8). Only the spans are alive. */
  private strand(id:number,ring:boolean,pressure:number,closed:number,r:number){
    const d=id%2,seed=id*7.51+(ring?31:0);
    const fill=smooth(.32+.22*(.5+.5*sin(seed)),.82,pressure);
    if(d && !fill)return;
    const opacity=(d ? .68*fill : .93-.21*fill)*(1-(this.reduced?.18:.67)*this.instant);
    const detail=this.reduced||this.compact?3:5;
    const steps=(ring?16:8)*detail;
    const start=this.at;
    const scale=.033+r*.036;
    const k=sin(seed+this.clock*1.1)*.5+.5;
    const wobble=this.reduced?.028:.052;
    for(let i=0;i<=steps;i++){
      const f=i/steps,local=i%detail;
      const u=ring?f:id/16,v=ring?id/8:f;
      const p=sampleNet(this.p,u,v,pressure,closed,this.clock);
      const crest=this.crest(p,r);
      const g=(ring&&i===steps?0:i)+seed;
      if(local){
        const broad=r*wobble*(1+.7*this.instant);
        p.x+=broad*(.64*sin(g*8.2+this.wave)+.45*cos(g*3.96-this.wave));
        p.y+=broad*(.76*cos(g*7.34+this.wave)+.22*sin(g*1.15-this.wave));
        p.z+=broad*.88*sin(g*6.68-this.wave*.75);
      }
      const pulse=(.5+.5*cos(g*.46+this.wave*.29))**7;
      const strong=d?.66:.92;
      const crack=this.reduced?1:1-this.instant*(.49+.51*cos(g*1.41));
      const width=scale*strong*(.93+.18*pulse+.32*this.instant+.10*k+.42*crest);
      this.add(p.add(this.center),width,NET,opacity*crack*(.82+.15*pulse+.26*crest),
        this.energy*.31+this.instant*.33+pulse*.13+.81*crest,!i);
    }
    this.endCurve(start);
  }
  /** The light begins at the caller's moving palm and terminates at a
   * persistent knot, including during the second charge. */
  private feed(hand:T.Vector3,side:number,pressure:number,closed:number){
    const node=sampleNet(this.edge,2/16,side>0?6/8:4/8,pressure,closed,this.clock).add(this.center);
    const n=this.compact||this.reduced?21:34;
    const scale=.112*(1+.18*this.energy);
    const seed=side*4.31;
    for(let arc=0;arc<(this.reduced?1:2);arc++){
      const start=this.at;
      for(let j=0;j<=n;j++){
        const t=j/n,s=sin(PI*t),key=j*4.85+seed+arc*1.28;
        const jitter=(this.reduced?.048:.108)*(1+.56*this.instant+.24*this.energy);
        const p=this.p.lerpVectors(hand,node,t);
        if(j&&j!==n){
          p.y+=s*(side*(.22+.128*arc)+jitter*(sin(key+this.wave)+.55*sin(key*2.23-this.wave)));
          p.x+=s*(.086*cos(6*t+seed)+jitter*cos(1.54*key-this.wave));
          p.z+=s*(side*.20+.105*sin(17*t+this.clock*6.32)+jitter*sin(key*3.73+this.wave));
        }
        const streak=(.5+.5*cos(t*16-this.clock*10+seed))**6;
        const surge=this.reach<0?0:1-smooth(.07,.42,Math.abs(this.reach-t));
        const knot=1-.58*smooth(.935,1,t);
        const width=scale*(arc?.37:1)*(.79+.11*streak+.13*(1-t)+.39*surge)*knot;
        this.add(p,width,PALM,arc?.49:.98,.43*this.energy+.29*this.instant+streak*.13+.88*surge,!j);
      }
      this.endCurve(start);
      if(!arc&&!this.reduced){
        // Brief forks grow out of the live channel, not a second hand.
        for(let k=0;k<(this.compact?1:3);k++){
          const base=start+Math.round(n*(.18+.271*k));
          const angle=seed+8.1*k;
          const fade=.24+.55*(.5+.5*sin(angle+this.clock*7.2));
          const branch=this.at;
          for(let j=0;j<7;j++){
            const t=j/6;
            const p=this.p.fromBufferAttribute(this.position,base*2);
            p.lerp(node,.10*t);
            p.y+=t*(.22+.107*k)*cos(angle)+.047*sin(5.37*j+this.wave)*t;
            p.x+=t*.281*sin(angle)-.083*t*sin(7*j);
            p.z+=t*.13*sin(angle-this.clock*2.4);
            this.add(p,.052*(1-.82*t),SPUR,(1-.86*t)*fade,this.energy*.42+.37,!j);
          }
          this.endCurve(branch);
        }
      }
    }
  }
  private sparks(pressure:number,closed:number){
    if(this.reduced)return;
    const flash=this.instant+.51*this.energy;
    if(flash<.001)return;
    const n=this.compact?16:32;
    for(let j=0;j<n;j++){
      const start=this.at;
      const u=(j*7%16)/16,v=(1+j*5%7)/8;
      const base=sampleNet(this.edge,u,v,pressure,closed,this.clock);
      const t=this.clock*1.63+j*.712;
      const life=t-Math.floor(t);
      const opacity=sin(PI*life)*flash;
      for(let k=0;k<4;k++){
        const q=k/3,dist=1+(.016+.36*life+.24*q)*flash;
        this.p.copy(base).multiplyScalar(dist).add(this.center);
        this.p.y+=q*(.06+.13*sin(6.16*j))+.085*life;
        this.p.z+=k%2*.046;
        this.p.x+=q*.17*cos(j*12.11);
        this.add(this.p,.061*(1-.75*q),SPUR,opacity*(1-q*.92),.5+flash,!k);
      }
      this.endCurve(start);
    }
  }
  update(anchor:T.Vector3,black:T.Vector3,pulse:number,pressure:number,closed:number,clock:number,boost=-1,other?:T.Vector3){
    if(this.disposed)return;
    this.at=this.count=0;
    this.live=this.bound=this.peaked=this.mesh.visible=false;
    this.geometry.setDrawRange(0,0);
    if(pulse<0 || boost>=2.10 || !valid(anchor)||!valid(black)||
       !Number.isFinite(pulse+pressure+closed+clock+boost))return;
    this.center.copy(black);
    this.clock=this.reduced?0:clock;
    this.wave=this.clock*8.72+.28*sin(this.clock*13);
    this.instant=smooth(0,.19,pressure)*(1-smooth(.19,.59,pressure));
    // The first pulse reweaves the loose net. The second traces the
    // compressed net once, then subsides with the existing fade. No
    // travelling flash in reduced motion, and no carried state on replay.
    this.paired=!!other&&valid(other);
    const age=this.reduced?-1:boost>=0?boost:pressure;
    this.reach=age/.19;
    this.front=(age-.19)*(boost<0?3.26:1.95);
    this.energy=smooth(0,1.40,boost);
    this.fade=1-smooth(1.44,2.10,boost);
    this.live=this.mesh.visible=true;
    this.bound=pressure>=0 && closed>=.999;
    this.peaked=boost>=1.40;
    const r=netRadius(pressure,closed);
    for(let i=0;i<16;i++)this.strand(i,false,pressure,closed,r);
    for(let j=1;j<8;j++)this.strand(j,true,pressure,closed,r);
    this.sparks(pressure,closed);
    this.feed(anchor,-1,pressure,closed);
    if(other && valid(other))this.feed(other,+1,pressure,closed);
    this.geometry.setDrawRange(0,this.count);
    for(const a of [this.position,this.direction,this.strokes,this.indices]){
      a.clearUpdateRanges();
      a.addUpdateRange(0,a===this.indices?this.count:this.at*2*a.itemSize);
      a.needsUpdate=true;
    }
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.live=this.bound=this.peaked=this.mesh.visible=false;
    this.geometry.setDrawRange(0,0);
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.core.dispose();
  }
}
