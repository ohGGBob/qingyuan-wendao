import * as T from 'three';
import {inlayGate} from './HuanglongGateSeal';
import {gorgePaving} from './HuanglongPassPaving';
import {finishGorgeFloor} from './HuanglongGroundArt';
import {ridgePatina,dressStone} from './HuanglongPatina';
import {buildHuanglongLodge} from './HuanglongLodge';
import {westLodgeBank} from './HuanglongWestLodgeBank';
import {buildStandards} from './HuanglongStandards';
import {foldBattleHorizon,HorizonBands} from './HuanglongFarSaddle';
import {buildHuanglongBattleGorge} from './HuanglongBattleGorge';
import type {Collider} from '../types';
import {StoneBatch,seeded,type Point} from './HuanglongGeometry';

const {sin,cos,abs,max,min,PI,floor}=Math;
const {smoothstep:step,lerp,clamp}=T.MathUtils;
const limit=62,n=2*limit,side=n+1;
const heights=new Float32Array(side*side);
const busy=(x:number,z:number)=>x>=-22&&x<=-20&&z>=23&&z<=35||abs(x)<20&&z<40&&z>=-5||abs(x)<27&&z<-20&&z>=-43;
for(let j=0;j<=n;j++){
  for(let i=0;i<=n;i++){
    const x=i-limit,z=j-limit;
    // A three-metre descent, with short eased lips. A traditional smoothstep
    // has a convex centre that hides the lower ramp from the gate camera.
    const run=clamp(-z-3,0,22);
    const grade=run<3?run*run/6:run>19?19-(22-run)*(22-run)/6:run-1.5;
    const h=24-3*grade/19;
    const lateral=step(abs(x),20,43);
    const relief=step(abs(x),8,19)*(1-step(z,-12,-4))*(1-step(-z,17,25));
    const spine=max(step(abs(x),34,61),step(z,37,62),step(-z,42,63));
    const noise=sin(x*.41-z*.225)+.55*cos(z*.51+x*.22)+.17*sin(z*1.43+x);
    const y=h+spine*(4+1.63*noise)+lateral*(1.32*noise-3.2)+relief*(noise-.4);
    heights[j*side+i]=busy(x,z)?h:y;
  }
}
// Use the very same two triangles as the visible grid, including hillsides.
// A bilinear sampler would put the foot inside steep diagonal faces.
export function ridgeHeight(x:number,z:number){
  const a=clamp(x+limit,0,n),b=clamp(z+limit,0,n);
  const i=min(n-1,floor(a)),j=min(n-1,floor(b)),k=j*side+i,u=a-i,v=b-j;
  return u+v<=1?heights[k]*(1-u-v)+heights[k+1]*u+heights[k+side]*v
    :heights[k+side+1]*(u+v-1)+heights[k+side]*(1-u)+heights[k+1]*(1-v);
}
function groundPlane(root:T.Group,mat:T.Material){
  const g=new T.BufferGeometry();
  const p=new Float32Array(heights.length*3),c=new Float32Array(p.length);
  const indices=new Uint16Array(n*n*6);
  const rng=seeded(726);
  const ochre=new T.Color(0x947b55),loess=new T.Color(0xceb888);
  const rock=new T.Color(0x61726a),lane=new T.Color(0x918b78),sample=new T.Color();
  let o=0;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const k=j*side+i,x=i-limit,z=j-limit;
    p[3*k]=x;p[3*k+1]=heights[k];p[3*k+2]=z;
    const t=.48+.21*sin(x*.23+cos(z*.25))+.12*cos(x*.31+z*.48)+.18*rng();
    sample.lerpColors(ochre,loess,t).lerp(rock,step(abs(x),18,36)*.57+.24*step(abs(z),25,51));
    if(abs(x)<=7&&z>=-23&&z<=35||abs(x)<18&&z>=-3&&z<30)sample.copy(lane);
    sample.multiplyScalar(.88+.17*rng()).toArray(c,3*k);
    if(i<n&&j<n){
      indices[o++]=k;indices[o++]=k+side;indices[o++]=k+1;
      indices[o++]=k+1;indices[o++]=k+side;indices[o++]=k+side+1;
    }
  }
  g.setAttribute('position',new T.BufferAttribute(p,3));
  g.setAttribute('color',new T.BufferAttribute(c,3));
  g.setIndex(new T.BufferAttribute(indices,1));
  g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,mat);m.receiveShadow=true;m.name='黄龙山 · 连续山脊';root.add(m);
  return m;
}

const tile=0x34505a,slate=0x203643,clay=0x925338,wood=0x552d1f,ebony=0x292326;
const gilt=0xdcab58,bronze=0xb07e3b,jade=0x2d716d,lime=0xd6c29b,white=0xd7dbc8;
const cornice=0x5c8180,black=0x18242b;
type Obstacle=(x:number,y:number,z:number,w:number,h:number,d:number)=>void;

function paving(stone:StoneBatch,trim:StoneBatch,light:StoneBatch,low:boolean,gorge:boolean){
  const hash=seeded(723);
  for(let j=-30;j<32;j++){
    const w=j>=-4&&j<29?16:6;
    if(gorge)gorgePaving(stone,ridgeHeight,j,w,low);
    else for(let x=-w;x<w;x+=2){
      const k=x===-2||x===0?0xa6a592:(abs(x+1)===5?0x6c746e:0x939c92);
      const d=.011;
      const y=ridgeHeight(0,j+d)+.012,t=ridgeHeight(0,j+1-d)+.012;
      const scale=.92+.16*hash();
      stone.quad([x+d,y,j+d],[x+2-d,y,j+d],[x+2-d,t,j+1-d],[x+d,t,j+1-d],k,scale,scale*.95);
    }
    for(const s of [-1,1]){
      const x=4.14*s;
      trim.quad([x,ridgeHeight(0,j)+.017,j],[x+s*.070,ridgeHeight(0,j)+.017,j],
        [x+s*.070,ridgeHeight(0,j+1)+.017,j+1],[x,ridgeHeight(0,j+1)+.017,j+1],bronze);
      if((j+24)%3===0){
        const y=ridgeHeight(0,j)+.021;
        const p=(u:number,v:number):Point=>[s*(4.77+u),ridgeHeight(0,j+v)+.020,j+v];
        trim.quad(p(0,-.32),p(.23,0),p(0,.32),p(-.23,0),bronze);
        light.ring(s*4.77,y+.004,j,.053,.034,0x99edca,low?5:8);
      }
    }
  }
  for(const [z,r] of [[18,3.92],[1.1,4.3]]){
    if(gorge&&z<5)continue;
    trim.ring(0,24.034,z,r-.38,.36,slate,64);
    trim.ring(0,24.037,z,r-.38,.039,gilt,64);
    trim.ring(0,24.036,z,r-.64,.062,bronze,64);
    for(let i=0;i<12;i++){
      const a=PI*i/6;
      light.ring(0,24.04,z,r-.25,.061,0x9dd7bd,5,a+.033,a+.46);
      trim.ring(0,24.035,z,r-.84,.078,gilt,5,a+.125,a+.37);
      for(const f of [0,1]){
        const d=r-.92-f*.36;
        const p=(q:number,t:number):Point=>[cos(a+t)*q,24.036,z+sin(a+t)*q];
        trim.quad(p(d-.14,0),p(d,.044),p(d+.14,0),p(d,-.044),f?jade:bronze);
      }
    }
    trim.ring(0,24.036,z,1.04,.083,slate,32);
    light.ring(0,24.039,z,1.062,.023,0xb9edce,32);
  }
}

// Concave hipped roof with flaring wings, highlighted ridge, and layered
// fascia. All pavilions share the same draw, including the timber ribs.
function roof(b:StoneBatch,x:number,y:number,z:number,w:number,d:number,rise:number,detail:boolean){
  const n=detail?12:6,levels=detail?4:2;
  for(let side=0;side<4;side++){
    const sign=side%2?-1:1;
    const point=(a:number,t:number,dy=0):Point=>{
      const cx=w*(1-.68*t),cz=d*(1-.89*t);
      const flare=(.2+.025*w)*(1-t)**2;
      const u=side<2?cx*a:cx*sign,v=side<2?cz*sign:cz*a;
      return [x+u,y+rise*(.17*t+.83*t*t)+flare*Math.pow(abs(a),4)+dy,z+v];
    };
    for(let j=0;j<n;j++){
      const a=2*j/n-1,c=2*(j+1)/n-1;
      for(let i=0;i<levels;i++){
        const t=i/levels,q=(i+1)/levels;
        b.quad(point(a,t),point(c,t),point(c,q),point(a,q),j%2?slate:tile,.88,1.08);
      }
      b.quad(point(a,0,-.24),point(c,0,-.24),point(c,0,-.06),point(a,0,-.06),wood);
      b.quad(point(a,0,-.06),point(c,0,-.06),point(c,0),point(a,0),bronze);
      b.tri(point(a,0,-.24),point(c,0,-.24),[x,y-.01,z],ebony,.55,.55,.84);
    }
    if(side<2)for(const h of [-1,1]){
      for(let i=0;i<levels;i++)b.beam(point(h,i/levels,.03),point(h,(i+1)/levels,.03),.093,bronze,.085,4);
      const [px,py,pz]=point(h,0,.01);
      b.beam([px,py,pz],[px+.20*h,py+.48,pz+.23*sign],.135,gilt,.03,4);
    }
  }
  b.box(x,y+rise-.021,z,w*.695,.25,d*.235,tile);
  b.box(x,y+rise+.126,z,w*.755,.095,d*.24,bronze);
  for(const s of [-1,1])b.pillar(x+s*w*.34,y+rise+.13,z,.135,0,.56,gilt,6);
}
function lantern(b:StoneBatch,l:StoneBatch,x:number,y:number,z:number,s=1){
  b.pillar(x,y-.63*s,z,.06*s,.08*s,.16*s,bronze,6);
  b.pillar(x,y-.49*s,z,.33*s,.26*s,.10*s,ebony,8);
  l.pillar(x,y-.39*s,z,.245*s,.245*s,.73*s,0xffcb79,8);
  b.pillar(x,y+.34*s,z,.4*s,.07*s,.2*s,tile,8);
  b.pillar(x,y+.53*s,z,.06*s,.024*s,.12*s,gilt,6);
}
function keep(b:StoneBatch,l:StoneBatch,block:Obstacle,x:number,z:number,w:number,d:number,tier:number,h:number,low:boolean){
  const y=ridgeHeight(x,z);
  block(x,y-1,z,2*w,h*tier+1.1,2*d);
  b.box(x,y-1.3,z,w*2+.5,3.32,d*2+.5,0x78796a);
  b.box(x,y+.38,z,w*2+.64,.16,d*2+.64,lime);
  for(let i=0;i<tier;i++){
    const scale=1-i*.12,cw=w*scale,cd=d*scale,t=y+h*i;
    b.box(x,t+h*.54,z,cw*2,h,cd*2,white);
    if(i>0&&(!low||z<5))balcony(b,l,x,z,t+.66,cw,cd,low);
    for(const side of [-1,1]){
      b.box(x,t+h*.55,z+side*cd,cw*1.99,h*.47,.034,wood);
      b.box(x+side*cw,t+h*.55,z,.034,h*.47,cd*2,wood);
      const doors=i===0?4:3;
      for(let j=0;j<doors;j++){
        const u=(j+.5)/doors*2-1;
        const k=abs(u)<.35?0xffbd73:0xca8c4a;
        l.box(x+u*cw,t+h*.55,z+side*(cd+.026),cw*1.55/doors,h*.285,.04,k);
        l.box(x+side*(cw+.026),t+h*.55,z+u*cd,.04,h*.285,cd*1.47/doors,k);
        if(!low){
          b.box(x+u*cw,t+h*.55,z+side*(cd+.063),.063,h*.34,.07,wood);
          b.box(x+side*(cw+.063),t+h*.55,z+u*cd,.07,h*.34,.063,wood);
        }
      }
      for(const q of [-1,1])b.pillar(x+side*cw,t+.15,z+q*cd,.235,.19,h,clay,6,false);
    }
    b.box(x,t+h-.37,z,cw*2+.46,.34,cd*2+.46,wood);
    b.box(x,t+h-.21,z,cw*2+.57,.075,cd*2+.57,bronze);
    roof(b,x,t+h,z,cw+1.47,cd+1.41,min(h*.45,2.3),!low&&tier>1);
  }
}
function assemblyHall(b:StoneBatch,l:StoneBatch,block:Obstacle,low:boolean){
  for(const x of [-5,5])for(const z of [14,19,24]){
    block(x,24,z,1.03,6.5,1.03);
    b.pillar(x,24,z,.64,.59,.23,slate);
    b.pillar(x,24.23,z,.54,.42,.23,lime);
    b.pillar(x,24.46,z,.34,.28,5.57,clay,10);
    for(const t of [.51,.68,4.93,5.26,5.64])b.pillar(x,24+t,z,.381,.375,.075,bronze);
    for(const t of [5.38,5.66,5.94]){
      b.box(x,24+t,z,1.08+(t-5.38)*1.58,.245,.71,wood);
      b.box(x,24+t+.105,z,.63,.17,1.05+(t-5.38)*1.47,jade);
    }
    for(const side of [-1,1])b.beam([x,28.54,z],[x+side*1.65,29.95,z],.108,wood,.175,5);
    lantern(b,l,x*.80,28.17,z,1.07);
    b.pillar(x*.80,28.81,z,.028,.028,1.12,bronze,5,false);
  }
  for(const z of [14,19,24]){
    b.box(0,30.13,z,12.78,.42,.52,jade);
    b.box(0,29.92,z,12.84,.075,.55,gilt);
    b.box(0,30.42,z,13.24,.22,.63,wood);
  }
  for(const s of [-1,1]){
    const x=5*s;
    b.box(x,30.1,19,.62,.49,13.56,wood);
    for(const z of [16.5,21.5]){
      block(x,24,z,.38,4.17,4.55);
      b.box(x,24.64,z,.39,1.26,4.49,tile);
      b.box(x,25.25,z,.48,.14,4.6,gilt);
      for(let i=-4;i<=4;i++)b.box(x,27.56,z+i*.47,.17,4.66,.104,wood);
      for(let i=0;i<3;i++)b.box(x,26.09+i*1.52,z,.23,.109,4.58,wood);
    }
  }
  roof(b,0,30.75,19,7.12,6.8,2.79,true);
  keep(b,l,block,0,36,8.7,3.9,2,4.7,low);
}

function wardGate(b:StoneBatch,l:StoneBatch,block:Obstacle,low:boolean){
  for(const sign of [-1,1]){
    keep(b,l,block,sign*12.3,.6,3.46,3.24,2,4.49,low);
    for(const z of [9.5,3,-2]){
      const x=sign*6.31,y=ridgeHeight(x,z);
      const h=z===3?4.28:2.34;
      block(x,y,z,1.12,h,1.12);
      b.box(x,y+.22,z,1.22,.44,1.22,slate);
      b.pillar(x,y+.44,z,.62,.52,.25,lime);
      b.pillar(x,y+.69,z,.44,.3,h-.69,slate);
      for(const t of [.72,h-.42,h-.14])b.pillar(x,y+t,z,.49,.48,.102,bronze);
      b.pillar(x,y+h,z,.55,.28,.24,jade);
      l.pillar(x,y+h+.21,z,.31,0,.88,0x9bfbe8,8);
    }
    for(const z of [-3.2,10,19,28]){
      // The west guest lodge replaces this old solid backdrop. Set the
      // neighbouring tower back to clear the full permitted portrait arc.
      if(sign<0&&z===28)continue;
      const x=sign<0&&z===19?-21.52:sign*(z<0?24.6:19.6);
      keep(b,l,block,x,z,3.63,3.04,z===19?3:1,4.43,low);
    }
  }
}


// Relief is modelled into the brazier/apron rather than a floating quest
// marker. A coiled petal rhythm echoes the ribs on the hall columns.
function engraving(b:StoneBatch,l:StoneBatch,low:boolean,gorge:boolean){
  for(const [z,turn] of [[18,0],[1.1,.11]]){
    if(gorge&&z<5)continue;
    const n=8;
    const p=(r:number,a:number,y=24.043):Point=>[r*cos(a),y,z+r*sin(a)];
    for(let i=0;i<n;i++){
      const a=2*PI*i/n+turn;
      const f=(t:number,d:number):Point=>p(.35+1.70*t,a+.32*sin(t*2.46)+d);
      for(let j=0;j<5;j++){
        const t=j/5,u=(j+1)/5;
        b.quad(f(t,-.042),f(t,.042),f(u,.042),f(u,-.042),bronze);
        if(!low)b.quad(f(t,.071),f(t,.090),f(u,.090),f(u,.071),slate);
      }
      const h=p(2.14,a+.21);
      b.ring(h[0],24.049,h[2],.081,.052,gilt,low?6:9);
      b.ring(0,24.046,z,1.88,.044,slate,6,a+.31,a+.82);
      const r=z>5?2.68:2.99;
      b.quad(p(r-.18,a-.04),p(r+.13,a-.12),p(r+.27,a-.04),p(r+.13,a+.04),jade);
      l.tri(p(r+.014,a-.04,24.053),p(r+.131,a-.066,24.053),p(r+.131,a-.014,24.053),0xe4b562);
    }
    b.ring(0,24.047,z,.16,.19,slate,18);
    b.ring(0,24.052,z,.206,.054,gilt,18);
  }
}

function balcony(b:StoneBatch,l:StoneBatch,x:number,z:number,y:number,w:number,d:number,low:boolean){
  for(const s of [-1,1]){
    const outside=z+s*(d+.64);
    const side=x+s*(w+.64);
    for(const t of [0,.76,.91]){
      const h=t===0?.18:.074;
      b.box(x,y+t,outside,2*w+1.34,h,.123,t===.76?gilt:wood);
      b.box(side,y+t,z,.123,h,2*d+1.34,t===.76?gilt:wood);
    }
    for(let j=-3;j<=3;j++){
      const m=x+j*(w+.63)/3;
      b.box(m,y+.45,outside,.115,1.13,.115,clay);
      if(Math.abs(j)<3)b.box(side,y+.45,z+j*(d+.63)/3,.115,1.13,.115,clay);
      if(!low&&Math.abs(j)%3===0)b.pillar(m,y+.99,outside,.105,.039,.235,bronze,5);
    }
    for(const u of [-1,1]){
      const xx=x+u*(w+.71);
      b.pillar(xx,y-1.46,outside,.035,.035,1.4,wood,4);
      lantern(b,l,xx,y-1.64,outside,.88);
    }
  }
}

function ramp(b:StoneBatch,l:StoneBatch,block:Obstacle,low:boolean){
  // Both edges remain outside the ten-metre throat and the walkthrough
  // corridor. The sloping coping gives a depth cue through the vapour.
  for(const s of [-1,1]){
    const x=s*5.87;
    let z=-4,top=ridgeHeight(x,z);
    for(let i=0;i<=7;i++){
      const z1=-4-3.5*i,t=ridgeHeight(x,z1);
      const h=i%3===0?1.36:.94;
      b.box(x,t+.12,z1,.77,.30,.73,slate);
      b.pillar(x,t+.22,z1,.32,.24,h-.21,0x77776b);
      b.pillar(x,t+h,z1,.35,.31,.10,bronze);
      b.pillar(x,t+h+.1,z1,.21,.09,.27,jade);
      if(i%3===0)l.pillar(x,t+h+.27,z1,.103,0,.22,0xbfcf91,6);
      block(x,t-.1,z1,.58,h+.35,.58);
      if(i>0){
        for(const y of [.19,.58]){
          b.beam([x,top+y,z],[x,t+y,z1],y<.2?.14:.081,y<.2?0x66665b:bronze,undefined,low?4:7);
        }
        block(x,t-.12,(z+z1)/2,.34,1.15,z-z1-.28);
      }
      z=z1;top=t;
    }
  }
}
function hinterland(b:StoneBatch,low:boolean){
  // Continuous folded profiles avoid the cut-off cylinders from a scatter of
  // simple cones. A notch in the north ridge frames the contested approach.
  const ridges=low?3:4,n=low?152:224;
  for(let j=0;j<ridges;j++){
    const r0=[76,113,161,227][j],segments=low?4:6;
    const crest=[0x96896d,0x787e70,0x63787a,0x607888][j];
    const faces=[0x685f4d,0x52655f,0x506067,0x495e6b][j];
    const theta=(i:number)=>2*PI*i/n;
    const scores:Array<{points:Point[];shade:number}>=[];
    for(let i=0;i<n;i++){
      const a=theta(i),t=2.31*j+a;
      const wide=sin(5*t)+.76*cos(9*t+.4)+.45*cos(14*t+2.);
      const cut=abs(sin(22*t+.34*sin(17*t)))+.4*abs(sin(49*t));
      const peak=1-(1-step(abs(cos(a)),.02,.57))*Number(sin(a)<0);
      const r=r0*(1+.047*cos(9*t)+.021*sin(21*t)+.019*cos(35*t));
      const h=20.5+j*7.9+peak*(12+5.2*j)+(4.4+j*1.27)*wide+cut*(2.5+j);
      const points:Point[]=[];
      for(let s=0;s<=segments;s++){
        const v=s/segments;
        const rr=r+(s===0?-r0*.19:0)+(v-1)*.097*r0;
        const twist=.029*sin(3*t)*(1-v);
        const y=lerp(6,h,v)+sin(v*PI)*1.14*sin(11*t+v*3);
        points.push([rr*cos(a+twist),y,rr*sin(a+twist)]);
      }
      scores.push({points,shade:.79+.12*wide+.11*cut});
    }
    for(let i=0;i<n;i++)for(let s=0;s<segments;s++){
      const a=scores[i],c=scores[(i+1)%n];
      const k=s===segments-1?crest:faces;
      const l=.73+.38*(s/segments);
      b.quad(a.points[s],c.points[s],c.points[s+1],a.points[s+1],k,l*a.shade,(l+.071)*a.shade);
    }
  }
}
function bedrock(b:Pick<StoneBatch,'quad'>){
  // Bedrock below the plateau; the playable rim never exposes a blank sky.
  for(const s of [-1,1])for(let u=-62;u<62;u++){
    const t=u+1;
    b.quad([u,-10,s*62],[t,-10,s*62],[t,ridgeHeight(t,s*62),s*62],[u,ridgeHeight(u,s*62),s*62],0x715d4a);
    b.quad([s*62,-10,u],[s*62,-10,t],[s*62,ridgeHeight(s*62,t),t],[s*62,ridgeHeight(s*62,u),u],0x715d4a);
  }
}
export function buildHuanglongRidge(root:T.Group,colliders:Collider[],low:boolean,battleGorge=false){
  const block:Obstacle=(x,y,z,w,h,d)=>{
    colliders.push({box:new T.Box3(new T.Vector3(x-w*.5,y,z-d*.5),new T.Vector3(x+w*.5,y+h,z+d*.5)),climbable:false});
  };
  const stone=new StoneBatch(),timber=new StoneBatch(),mountain=battleGorge?new HorizonBands():new StoneBatch(),lamp=new StoneBatch();
  const surface=ridgePatina(low);
  const rock=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x372719,emissiveIntensity:.32,map:surface});
  const sky=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  if(battleGorge)sky.map=surface;
  const lanterns=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const floor=groundPlane(root,rock);
  paving(stone,stone,lamp,low,battleGorge);
  assemblyHall(timber,lamp,block,low);
  wardGate(timber,lamp,block,low);
  buildHuanglongLodge(timber,lamp,block,roof,lantern,low);
  if(battleGorge)westLodgeBank(timber,ridgeHeight,low);
  ramp(timber,lamp,block,low);
  if(mountain instanceof HorizonBands) foldBattleHorizon(mountain,low);
  else hinterland(mountain,low);
  bedrock(mountain);
  engraving(stone,lamp,low,battleGorge);
  if(battleGorge)inlayGate(stone,lamp,low);
  const standards=buildStandards(root,timber,colliders,ridgeHeight,low,battleGorge);
  const tiles=stone.finish(root,'山门 · 纹石长阶',rock);
  const houses=timber.finish(root,'琼台 · 警钟厅与楼阁群',rock,true);
  const ridge=mountain.finish(root,'远峰 · 黄龙山脊',sky);
  ridge.receiveShadow=false;
  dressStone(floor,6.1);dressStone(tiles,4.7);dressStone(houses,4.1);
  if(battleGorge)finishGorgeFloor(floor,6.1);
  const sparks=lamp.finish(root,'灯火 · 门柱与阵纹',lanterns);
  const gorge=battleGorge?buildHuanglongBattleGorge(root,colliders,ridgeHeight,rock,sky,low):null;
  return {
    update(time:number,night:number){
      standards.update(time);
      lanterns.color.setScalar(1.08+night*.28+.056*sin(time*2.64));
    },
    dispose(){
      for(const mesh of [floor,tiles,houses,ridge,sparks]){mesh.removeFromParent();mesh.geometry.dispose();}
      standards.dispose();gorge?.dispose();surface.dispose();rock.dispose();sky.dispose();lanterns.dispose();
    }
  };
}
