import * as T from 'three';
import {canopy,understory} from './CanonCanopy';
import {Atelier,PI,abs,cos,sin,min,max,floor,hypot,rot,texture,seedGenerator,type XYZ} from './CanonAtelier';
import type {Footprint} from './CanonHouses';

type PathMetric=(x:number,z:number)=>number;
function reedTexture(flowers:boolean){
  const r=seedGenerator(flowers?333897:97712);
  return texture(256,192,c=>{
    for(let i=0;i<66;i++){
      const x=r(32,227),y=r(19,168);
      const dx=r(-30,34),sx=x+dx*1.2;
      const g=c.createLinearGradient(x,192,x,y);
      g.addColorStop(0,'#172e22');g.addColorStop(.33,'#82976b');g.addColorStop(1,'#f2f8ca');
      c.fillStyle=g;
      c.beginPath();c.moveTo(x,192);c.quadraticCurveTo(x+dx*.43-3.54,y+16,sx,y);c.quadraticCurveTo(x+dx*.43+2.8,y+24,x+r(1,4.5),192);c.fill();
    }
    if(!flowers)return;
    for(let i=0;i<11;i++){
      const x=r(22,232),y=r(11,80);
      c.strokeStyle='#a2b961';c.lineWidth=2;c.beginPath();c.moveTo(x-8,192);c.quadraticCurveTo(x-10,y+39,x,y);c.stroke();
      for(let j=0;j<5;j++){
        const a=j*2*PI/5;c.fillStyle=i%2===0?'#fff3e8':'#ffdb6c';
        c.beginPath();c.ellipse(x+cos(a)*4,y+sin(a)*3,4,2.5,a,0,PI*2);c.fill();
      }
      c.fillStyle='#e38632';c.beginPath();c.arc(x,y,2.6,0,PI*2);c.fill();
    }
  });
}
// Layered maidenhair around old tree roots. The swept fronds have a main
// stalk and alternating pairs of tips, irregular enough to read side-on.
function maidenhair(){
  return texture(300,192,c=>{
    const r=seedGenerator(28171);
    for(let j=0;j<12;j++){
      const base=r(136,156),angle=(j/11-.5)*2+r(-.066,.066);
      const u=angle*r(91,132),lift=r(141,177)*(1-abs(angle)*.57),bend=abs(angle)*r(34,78);
      const p=(k:number):[number,number]=>[base+u*k,191-lift*k-bend*sin(k*PI)];
      const stem=c.createLinearGradient(base,191,base,191-lift);
      stem.addColorStop(0,'#202f24');stem.addColorStop(.44,'#91ad73');stem.addColorStop(1,'#f7eaa4');
      c.strokeStyle=stem;c.lineWidth=1.87;c.beginPath();c.moveTo(base,192);
      for(let k=1;k<=18;k++)c.lineTo(...p(k/18));c.stroke();
      const n=10+floor(r(0,5));
      for(let i=0;i<n;i++)for(const side of [-1,1]){
        const t=.09+.88*(i+.2*side)/n;
        const [x,y]=p(t),[x1,y1]=p(t+.02);
        const a=Math.atan2(y1-y,x1-x)+side*(.88+.21*sin(PI*t));
        const L=r(13,25)*(.32+.85*sin(t**.79*PI));
        const tx=x+L*cos(a),ty=y+L*sin(a);
        c.fillStyle=stem;c.beginPath();c.moveTo(x,y);
        c.quadraticCurveTo(.5*(x+tx)-.21*L*sin(a),.5*(y+ty)+.21*L*cos(a),tx,ty);
        c.quadraticCurveTo(.5*(x+tx)+.32*L*sin(a),.5*(y+ty)-.32*L*cos(a),x,y);c.fill();
      }
    }
  });
}

function foliage(a:Atelier,map:ReturnType<typeof texture>,distant:boolean,wind:number){
  const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.42});
  mat.customProgramCacheKey=()=> 'valleyLeaf'+wind;
  mat.onBeforeCompile=s=>{
    s.uniforms.windTime=a.time;s.uniforms.dusk=a.dark;
    s.vertexShader='uniform float windTime; varying float faceLight;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      float phase=dot(root.xz,vec2(.53,.35))+windTime*1.12;
      float wind=.59*sin(phase+uv.x*2.4)+.33*cos(phase*2.41+uv.y*3.1);
      transformed.x+=wind*${wind.toFixed(4)}*uv.y;
      transformed.y+=wind*${(wind*.39).toFixed(4)}*uv.y;
      faceLight=clamp(.59+.34*uv.y-.14*uv.x+.055*wind,.23,1.);
    `);
    s.fragmentShader='uniform float dusk;varying float faceLight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 leaf=diffuseColor.rgb;
      vec3 skyTint=mix(vec3(.78,.9,1.),vec3(.15,.325,.54),dusk);
      vec3 rim=mix(vec3(.47,.26,.065),vec3(.044,.094,.10),dusk);
      outgoingLight=outgoingLight*${distant?'.31':'.51'}+leaf*skyTint*faceLight*${distant?'.96':'.83'}+leaf*rim*pow(faceLight,5.);
      #include <opaque_fragment>
    `);
  };
  return mat;
}
const autumn=[0xcb702c,0xe99134,0xe9a848,0xa34828,0xe3652b];
const spring=[0x5c8a43,0x99ac4e,0x75a04c,0x3c7140,0x698947];
const fir=[0x3e6b59,0x345b4c,0x74926d,0x416f56,0x507451];
const cloud=[0xc26362,0xf3aa8c,0xf5be93,0xc67665,0xee9079];

function farm(a:Atelier){
  const {rnd,terrain}=a;
  const x0=-157.12,z0=688.45;
  for(const s of [-1,1]){
    let previous:XYZ|undefined;
    const row=s<0?-155.05:-147.61;
    for(let i=0;i<7;i++){
      const x=row+.2*sin(i),z=685.45+i*1.56,y=terrain(x,z);
      const top:XYZ=[x,y+rnd(.66,.90),z];
      a.line([x+rnd(-.091,.091),y-.10,z],top,.061,0x88623f);
      if(previous&&i!==2){
        for(const dy of [.16,.45])a.line([previous[0],previous[1]-dy,previous[2]],[x,top[1]-dy,z],.034,0xb38a55);
      }
      previous=top;
    }
  }
  for(let j=0;j<4;j++){
    const x=x0-.92*j;
    a.box(0x8d5839,x,terrain(x,z0)+.02,z0,.82,.139,6.45,rot(),false,57);
    for(let i=0;i<12;i++){
      const z=z0-2.85+i*.52;
      const h=terrain(x,z)+.18;
      for(let k=0;k<6;k++){
        const theta=k*2.399+.53*i;
        a.at('菜畦',a.ball,a.mat,[0x709935,0x578c42,0x80ab3c,0x54713b][k%4],x+.108*sin(theta),h,z+.108*cos(theta),.146,rnd(.141,.268),.095,rot(theta,1.038),false,51);
      }
      a.at('菜畦',a.ball,a.mat,0x9db84b,x,h+.06,z,.12,.145,.12,rot(),false,51);
    }
  }
  const wood=0x7d4e32;
  for(const x of [-162.6,-159.8]){
    const y=terrain(x,685);a.line([x,y-.21,685],[x,y+2.4,685],.055,wood);
  }
  const base=terrain(-160.4,685);
  a.line([-162.78,base+2.24,685],[-159.4,base+2.28,685],.043,wood);
  for(let i=0;i<10;i++){
    const x=-162.18+.21*i;
    a.line([x,base+2.26,685],[x+.04,base+1.43,685],.016,0xae8753,false,false,57);
    for(let j=0;j<6;j++)a.at('晒秋',a.ball,a.mat,j%3?0xb63819:0xdc641d,x+.047*sin(j*4.3),base+2.13-.116*j,685+.044*cos(j*4.3),.073,.113,.055,rot(j,.58,.56*sin(i+j)),false,51);
  }
  for(let i=0;i<16;i++){
    const z=689.72+(i%4)*.26,x=-145.34-.12*sin(i);
    a.line([x-.71,terrain(x,z)+.18+floor(i/4)*.24,z],[x+.63,terrain(x,z)+.18+floor(i/4)*.24,z],.126,0x935c37,false,true,47);
  }
}

export function plantValley(a:Atelier,buildings:Footprint[],path:PathMetric,prepareReplacement?:()=>((x:number,z:number)=>boolean)){
  const {terrain,rnd}=a;
  const boughs=canopy(a),far=understory(a);
  const tuft=foliage(a,reedTexture(false),false,.105),flower=foliage(a,reedTexture(true),false,.093);
  const fern=foliage(a,maidenhair(),false,.082);
  const brush=new T.PlaneGeometry(1,1,1,2).translate(0,.5,0);brush.userData.motionExtent=.72;
  const live:[number,number,number,number[]][]=[
    [-158.3,685.35,6.49,autumn],[-145.63,683.79,6.24,spring],[-161.18,693.41,8.51,fir],
    [-145.11,693.31,6.96,autumn],[-154.87,673.43,5.81,fir],[-149.52,667.17,5.27,cloud],
    [-138.9,673.43,5.80,spring],[-127.18,679.3,5.08,autumn],[-122.47,663.30,7.55,fir],
    [-105.61,674.59,6.52,fir],[-115.0,659.13,8.19,autumn],[-89,651.29,6.39,autumn],
    [-77.14,660.40,5.82,spring],[-70.26,648.11,5.62,fir],[-52.64,654.7,6.88,spring],
    [-45.27,637.18,8.52,autumn],[-30.08,628.18,6.81,fir],
    [-17.43,613.77,8.36,autumn],[-1.23,616.35,8.77,fir],[-13.2,598.4,7.83,fir],
    [6.73,595.32,6.11,autumn],[10.19,574.05,9.14,fir],[26.42,588.23,7.82,fir],
    [30.53,562.49,8.58,cloud],[46.85,566.54,5.31,spring],[43.87,541.66,7.39,autumn],
    [59.83,554.31,7.12,cloud],[70.43,544,6.11,spring],[66.73,562.16,6.09,fir],
    [33.72,579.51,5.87,spring],[49.27,576.27,7.14,cloud],
    [-174.7,680.31,6.98,fir],[-166.6,672.52,5.63,spring],[-143.8,659.17,5.6,fir],
    [-167.6,702.47,6.3,spring],[-154,655.3,5.8,spring],[-140.7,657.2,7.71,fir],
    [-171.5,668.5,7.8,fir],[-119.67,646.5,5.74,autumn],[-88.94,639.56,5.56,fir],
    [69.87,536.6,8.1,fir],[63.28,531.54,6.38,spring],[9.87,603.17,5.49,spring]
  ];
  a.district='五里沟';farm(a);
  for(const [x,z,h,palette] of live){
    a.district=x<-117?'五里沟':x<-30?'青牛镇':'彩霞山';
    boughs.tree(x,z,h,palette,palette===fir?0:palette===spring?2:1);
  }
  boughs.flush();
  a.district='远坡';
  const inside=(x:number,z:number,margin:number)=>buildings.some(([u,v,r,b])=>abs(x-u)<r+margin&&abs(z-v)<b+margin);
  // Uneven groves leave the ridgeline open between trees. A grove has a
  // dominant species and hue, with shorter secondary growth at the edge.
  const woods=seedGenerator(7305181);
  for(let i=0;i<1021;i++){
    const local=i<410;
    const u=local?woods(-240,122):woods(-379,229),v=local?woods(480,764):woods(380,825);
    const step=path(u,v);
    if(step>170&&woods()<.58)continue;
    const grade=.56*sin(u*.066+sin(v*.08))+.44*cos(v*.105);
    const pine=grade<.15||woods()<.16;
    const palette=pine?fir:grade>.78&&woods()<.63?autumn:spring;
    const height=woods(6.52,15.06)*(step<51?.76:1);
    const n=local?10:7;
    for(let j=0;j<n;j++){
      const k=Math.sqrt(woods()),theta=woods(0,PI*2);
      const x=u+cos(theta)*k*15,z=v+sin(theta)*k*10;
      const d=path(x,z);
      if(d<16||inside(x,z,4.08))continue;
      if(x>-4&&x<82&&z>539&&z<615)continue;
      const y=terrain(x,z),h=height*woods(.65,1.23)*(1-.32*k);
      // A tree can only grow where its root plate can bear weight. This
      // avoids planting the same thick forest on bare vertical rock.
      const slope=hypot(terrain(x+1.5,z)-terrain(x-1.5,z),terrain(x,z+1.5)-terrain(x,z-1.5))/3;
      if(y<3||slope>1.04||slope>.68&&sin(x*3.12+z*2.84)>.065)continue;
      const base=palette[floor(woods(0,5))];
      const tint=new T.Color(base).multiplyScalar(woods(.96,1.59));
      far(x,y,z,h*woods(pine?.71:.89,pine?.97:1.14),h,tint,pine);
    }
  }
  // Understorey is grouped *along* and between roots, not scattered in
  // a perfectly circular ring. Honour the clear passage beside each tree.
  const bushes=seedGenerator(441610);
  for(const [cx,cz,h,palette] of live){
    a.district=cx<-117?'五里沟':cx<-30?'青牛镇':'彩霞山';
    for(let group=0;group<4;group++){
      const theta=bushes(0,2*PI),r=bushes(.64,1.77);
      const x=cx+cos(theta)*r,z=cz+sin(theta)*r;
      for(let i=0;i<6;i++){
        const px=x+bushes(-.51,.51),pz=z+bushes(-.48,.48);
        if(path(px,pz)<2.31||inside(px,pz,.34)||px>-11&&px<35&&pz>558&&pz<604)continue;
        if(abs(px+158.4)<2.24&&abs(pz-688.5)<3.28)continue;
        const height=i===0?bushes(.44,.86)*h/7.42:bushes(.18,.37);
        const green=i===0?0x7a9e4c:palette===autumn?0xbaad57:0x72964d;
        const material=i===0?fern:i===5?flower:tuft;
        const a0=bushes(0,PI);
        for(let j=0;j<2;j++)a.at('树根草木',brush,material,green,px,terrain(px,pz)-.034,pz,
            height*bushes(1.56,2.36),height,1,rot(a0+j*PI*.5),false,98);
      }
    }
  }
  // A tapering belt of undergrowth at the edge of the treeline. Work in
  // separate rosettes so ground remains visible and steep rock stays bare.
  const flank=seedGenerator(9837141);
  for(let i=0;i<1881;i++){
    const x=flank(-196,102);
    const z=x<-119?flank(621,713):x<-29?flank(601,691):flank(511,655);
    if(x>-16&&x<84&&z>526&&z<624)continue;
    const d=path(x,z);
    if(d<13||d>57||inside(x,z,3.1))continue;
    const dx=terrain(x+.57,z)-terrain(x-.57,z),dz=terrain(x,z+.57)-terrain(x,z-.57);
    const gradient=hypot(dx,dz)/1.14;
    if(gradient>.88||gradient>.42&&flank()<.5)continue;
    a.district=x<-119?'五里沟':x<-29?'青牛镇':'彩霞山';
    const breadth=flank(.65,1.48);
    const hue=flank()<.61?0x8eaa54:0x81995d;
    for(let k=0;k<5;k++){
      const t=flank(0,2*PI),rad=Math.sqrt(flank())*breadth;
      const px=x+cos(t)*rad,pz=z+sin(t)*rad;
      const type=k===0?fern:k===1&&flank()<.166?flower:tuft;
      const h=flank(.31,.73)*(k===0?1:.62);
      const yaw=flank(-PI,PI),w=h*flank(1.74,2.61);
      const tone=type===flower?0xf5df9a:hue;
      const roll=Math.atan((cos(yaw)*dx-sin(yaw)*dz)/1.14);
      a.at('山坡蕨丛',brush,type,tone,px,terrain(px,pz)-.057,pz,w,h,1,rot(yaw,-.102,roll),false,98);
    }
  }
  // Sculpted dressing can only query planted trunks after tree construction.
  const replaced=prepareReplacement?.();
  for(let i=0;i<15360;i++){
    const k=rnd(),home=k<.33,town=k>=.33&&k<.63;
    const x=home?rnd(-176,-119):town?rnd(-119,-32):rnd(-32,80),z=home?rnd(663.5,703.6):town?rnd(621,682):rnd(531.5,643);
    a.district=home?'五里沟':town?'青牛镇':'彩霞山';
    const d=path(x,z);
    if(d<1.11||inside(x,z,.49)||d>22||abs(x+158.4)<2.36&&abs(z-688.5)<3.26)continue;
    if(x>54&&x<67&&z>568&&z<577||abs(x-22)<6.3&&abs(z-599)<6.3||abs(x-37)<3.6&&abs(z-548)<3.6)continue;
    const h=terrain(x,z),sz=rnd(.167,.364)*min(1,(d-.4)*.53);
    const type=(sin(x*1.16)+cos(z*.97)>1.26&&rnd()<.57)?flower:tuft;
    const tone=type===flower?0xfff6da:[0x86a853,0x6aab68,0x81aa5a,0xafb755,0xe2ca7d][floor(rnd(0,5))];
    const angle=rnd(0,PI);
    const replace=replaced?.(x,z);
    for(let j=0;j<2;j++){
      const width=sz*rnd(1.85,3.04);
      // Keep the original random stream even for retired centers.
      if(!replace)a.at('野花草甸',brush,type,tone,x,h-.039,z,width,sz*(type===flower?1.144:1),1,rot(angle+j*PI*.5),false,98);
    }
  }
}

