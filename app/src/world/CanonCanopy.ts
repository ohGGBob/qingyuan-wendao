import * as T from 'three';
import {Atelier,PI,V,abs,cos,sin,max,min,floor,rot,texture,seedGenerator} from './CanonAtelier';
type R=ReturnType<typeof seedGenerator>;
type Pt=T.Vector3;
type RGB=T.Color;
type Pen=CanvasRenderingContext2D;
type Knot=[Pt,number];

const lerp=T.MathUtils.lerp;
const point=(p:Pt,angle:number,span:number,dy:number)=>new V(p.x+span*cos(angle),p.y+dy,p.z+span*sin(angle));
const tint=(n:number)=>'rgb('+floor(n)+','+floor(n)+','+floor(n)+')';

/** The side veins and the exposed rim are painted into a spray of leaves.
 * There is no base disc beneath it: gaps transmit the real sky and shadows. */
function leaf(c:Pen,x:number,y:number,h:number,w:number,a:number,k:number,needle=false){
  const vx=cos(a)*h,vy=sin(a)*h,u=-sin(a)*w,v=cos(a)*w;
  c.fillStyle=tint(k);
  c.beginPath();c.moveTo(x,y);
  c.quadraticCurveTo(x+vx*.45+u,y+vy*.45+v,x+vx,y+vy);
  c.quadraticCurveTo(x+vx*.62-u*.8,y+vy*.62-v*.8,x,y);c.fill();
  if(!needle&&h>10){
    c.fillStyle=tint(min(255,k*1.21));
    c.beginPath();c.moveTo(x+vx*.12,y+vy*.12);c.lineTo(x+vx*.95,y+vy*.95);
    c.quadraticCurveTo(x+vx*.45-.54*u,y+vy*.45-.54*v,x+vx*.12,y+vy*.12);c.fill();
  }
}
function dabs(c:Pen,r:R,x:number,y:number,w:number,h:number,n:number,variety:number,light:number,size:number){
  const a0=r(-.55,.55);
  for(let j=0;j<n;j++){
    const a=r(0,2*PI),t=Math.sqrt(r()),px=cos(a)*t,py=sin(a)*t;
    const xx=x+w*px,yy=y+h*py+px*.35*h*a0;
    const k=light*(.90-.17*py)*r(.74,1.18);
    const theta=a0+PI*.5-px*.88+r(-.78,.48);
    const l=size*r(.48,1.42);
    if(variety===0){
      // filament clusters of a mountain pine
      for(let m=0;m<4;m++)leaf(c,xx,yy,l*r(.61,1.13),l*r(.088,.172),m*.52+theta-1.32,k,true);
    }else if(variety===1){
      for(let m=-1;m<=1;m++)leaf(c,xx,yy,l*(m===0?1:.72),l*.257,theta+m*.731,m===0?k*1.09:k);
    }else leaf(c,xx,yy,l,l*r(.29,.61),theta,k);
  }
}
function sprays(){
  const atlas=texture(1152,292,c=>{
    for(let i=0;i<3;i++){
      const r=seedGenerator(543201+i*2963);
      c.save();c.translate(i*384,0);c.beginPath();c.rect(4,4,376,284);c.clip();
      const branches=[[-.73,.11],[-.49,-.26],[-.33,.45],[-.08,-.63],[.43,-.35],[.66,.14],[.14,.28],[.15,-.031]];
      for(let j=0;j<branches.length;j++){
        const [u,v]=branches[j];
        const x=187+u*145+r(-9,9),y=143+v*129+r(-7,7);
        c.strokeStyle='#51453a';c.lineWidth=3;
        c.beginPath();c.moveTo(192,161);c.quadraticCurveTo(199+u*114,151+v*46,x,y);c.stroke();
        const w=r(44,66),h=r(28,48)*(i===0?.74:1);
        dabs(c,r,x,y,w,h,i===2?183:107,i,r(113,165),i===0?23:17);
        dabs(c,r,x+5,y-9,w*.80,h*.758,i===2?111:84,i,r(162,216),i===0?22:16);
        dabs(c,r,x+7,y-h*.729,w*.705,h*.297,32,i,226,14);
        dabs(c,r,x+2,y-h*.12,w*1.22,h*1.15,24,i,186,12);
      }
      c.restore();
    }
  });
  const m=new T.MeshLambertMaterial({map:atlas,alphaTest:.41,side:T.DoubleSide});
  return m;
}
// Close foliage is cut out only within the camera–player corridor. A
// stable screen-space threshold softens the edge while retaining depth
// writes; importantly this never makes the foliage transparent to shadows.
const eyeClearance=`
   #include <alphatest_fragment>
   if(vViewPosition.z<6.48){
     vec2 nd=vViewPosition.xy/max(vViewPosition.z,.01)-vec2(0.,.087);
     float radial=length(nd*vec2(1.51,.906));
     float empty=(1.-smoothstep(.154,.315,radial))*(1.-smoothstep(5.44,6.48,vViewPosition.z));
     float stipple=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
     if(stipple<empty)discard;
   }
`;
function bark(){
  const r=seedGenerator(4611);
  const tex=texture(256,512,c=>{
    c.fillStyle='#c5b6a9';c.fillRect(0,0,256,512);
    for(let j=0;j<860;j++){
      const x=r(-8,256),y=r(-53,508),h=r(15,87);
      c.fillStyle=j%4?'rgba(69,56,47,'+r(.132,.46)+')':'rgba(255,234,214,'+r(.28,.74)+')';
      c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+6,y+.32*h,x-4,y+.85*h);c.lineTo(x+3,y+h);
      c.quadraticCurveTo(x+8,y+.49*h,x,y);c.fill();
    }
  });
  if(tex)tex.wrapS=tex.wrapT=T.RepeatWrapping;
  const m=new T.MeshLambertMaterial({map:tex,vertexColors:true});
  m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',eyeClearance)};
  return m;
}
/** A branch is a continuous tapered tube carried on a transported frame.
 * Variable buttressing, eccentric growth rings and old knots break symmetry.
 * All the wood in a district is submitted together, not once per twig. */
class Cambium {
  private pos:number[]=[];
  private tex:number[]=[];
  private col:number[]=[];
  private idx:number[]=[];
  constructor(private a:Atelier,private mat:T.MeshLambertMaterial){}
  grow(points:Knot[],edges:number,sub:number,tone:RGB,phase:number){
    const path=new T.CatmullRomCurve3(points.map(k=>k[0]),false,'centripetal');
    const n=(points.length-1)*sub;
    const v=new V(),h=new V(),w=new V(),prev=new V(),tangent=new V();
    let height=0;
    for(let j=0;j<=n;j++){
      const t=j/n;
      path.getPoint(t,v);path.getTangent(t,tangent);
      if(!j){
        h.set(1,0,0);
        if(abs(tangent.x)>.89)h.set(0,0,1);
      }else height+=prev.distanceTo(v);
      prev.copy(v);
      w.crossVectors(tangent,h).normalize();
      h.crossVectors(w,tangent).normalize();
      const k=min(points.length-2,floor(j/sub)),f=j/sub-k;
      const rad=lerp(points[k][1],points[k+1][1],f);
      for(let i=0;i<=edges;i++){
        const angle=i/edges*2*PI;
        const width=rad*(1+.096*sin(3*angle+phase+t*2.73)+.064*cos(5*angle-phase*.76+t*3.83));
        const u=width*cos(angle),b=width*sin(angle)*.85;
        const p=this.pos.length/3;
        this.pos.push(v.x+u*h.x+b*w.x,v.y+u*h.y+b*w.y,v.z+u*h.z+b*w.z);
        this.tex.push(i/edges*max(.75,5*points[0][1]),height*.46);
        const shade=(.80+.21*sin(angle*4+height*.62)+.12*cos(angle*3-phase)+.14*t);
        this.col.push(tone.r*shade,tone.g*shade,tone.b*shade);
        if(j&&i){
          const a=p-edges-2;this.idx.push(a,a+1,p-1,a+1,p,p-1);
        }
      }
    }
  }
  flush(){
    if(!this.idx.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.tex,2));
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,this.mat);m.matrixAutoUpdate=false;
    m.name='盘木 · '+this.a.district;m.castShadow=true;m.receiveShadow=true;
    this.a.scene.add(m);
    const s=g.boundingSphere!;
    this.a.every((_t,_n,v)=>{m.visible=s.center.distanceToSquared(v)<(s.radius+215)**2});
  }
}

export function canopy(a:Atelier){
  const stem=bark();
  const grove=new Map<string,Cambium>();
  const mat=sprays();
  const shapes=[0,1,2].map(species=>{
    const g=new T.PlaneGeometry(1,1,4,3);
    const pos=g.getAttribute('position'),u=g.getAttribute('uv');
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i);
      pos.setXYZ(i,x,y-.21*x*x,.095-.512*x*x-.42*y*y+.038*sin(i*2.091));
      u.setX(i,(species+u.getX(i))/3);
    }
    g.computeVertexNormals();g.userData.motionExtent=.32;return g;
  });
  mat.onBeforeCompile=s=>{
    s.uniforms.t=a.time;s.uniforms.night=a.dark;
    s.vertexShader='uniform float t;varying float surfaceSun;varying float crownDepth;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 p=instanceMatrix[3].xyz;
      float along=dot(p.xz,vec2(.342,.125))+.685*p.y;
      float gust=.58*sin(along+1.34*t)+.28*cos(along*2.31+2.1*t);
      float flutter=.014*sin(p.x*4.32+position.x*11.2+t*4.1);
      transformed+=vec3(.058,.026,.016)*gust*(.54+uv.y)+vec3(0.,flutter,flutter*.71);
      surfaceSun=clamp(.54+.46*uv.y+.04*gust-.15*position.x,0.,1.);
      crownDepth=uv.y;
    `);
    s.fragmentShader='uniform float night;varying float surfaceSun;varying float crownDepth;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',eyeClearance).replace('#include <opaque_fragment>',`
      vec3 leaf=diffuseColor.rgb;
      vec3 pale=mix(vec3(.78,.97,.77),vec3(.131,.208,.305),night);
      vec3 gold=mix(vec3(.79,.41,.092),vec3(.067,.119,.126),night);
      float rim=surfaceSun*surfaceSun*surfaceSun*surfaceSun;
      outgoingLight=outgoingLight*.472+leaf*(pale*(.35+.38*surfaceSun)+rim*gold*.94);
      #include <opaque_fragment>
    `);
  };
  const swayAt=(x:number,z:number)=>seedGenerator(1723621+Math.floor((x*.711+z)*9321));
  /** At crown height only the tips move; the silhouette keeps open spaces
   * between boughs instead of being one uniform mass of leaves. */
  function tree(x:number,z:number,h:number,palette:number[],species:number){
    const r=swayAt(x,z);
    let wood=grove.get(a.district);
    if(!wood){wood=new Cambium(a,stem);grove.set(a.district,wood)}
    const hero=x<-131&&z>664;
    const y=a.terrain(x,z),radius=h*r(.031,.048);
    const col=new T.Color(species===0?0x86634d:species===1?0x976c4e:0x825f44);
    const phase=r(0,PI*2);
    const lean=x===-158.3?.172:x===-145.63?2.89:phase;
    const pine=species===0;
    const foot=new V(x,y,z);
    const lower=point(foot,lean,r(.04,.105)*h,.269*h);
    const mid=point(lower,lean+r(-.28,.19),r(.056,.122)*h,r(.15,.29)*h);
    const fork=point(mid,lean+1.92,r(.073,.155)*h,r(.126,.195)*h);
    const high=point(fork,lean+.46,r(.047,.134)*h,(.818*h+y-fork.y));
    const top=point(high,lean-.33,h*.103,h*r(.085,.166));
    const bend=point(foot,lean+1.95,r(.008,.035)*h,.096*h);
    const low=point(foot,lean+1.53,.038,y-foot.y-.064*h);
    wood.grow([[low,radius*1.97],[foot,radius*1.475],[bend,radius*1.19],[lower,radius*.878],
      [mid,radius*.699],[fork,radius*.506],[high,radius*.33],[top,.031]],hero?12:8,hero?4:2,col,phase);
    const collar=point(foot,lean+1.95,.05,.029*h);
    // A low, hidden trunk footprint blocks walking through the bark.
    // Its height remains below the game's climbable wall threshold.
    a.ops.slab(x,z,y+.564,radius*1.23,radius*1.23,.635,0x513321);
    const roots=hero?7:4;
    for(let i=0;i<roots;i++){
      const b=phase+(i+r(-.32,.29))*2*PI/roots,L=h*r(.091,.206);
      const k=point(foot,b,L*.29,.014*h),v=point(k,b+r(-.74,.65),L*.39,0),e=point(v,b+r(-.58,.91),L*.37,0);
      v.y=a.terrain(v.x,v.z)+r(.012,.079);
      e.y=a.terrain(e.x,e.z)-r(.042,.11);
      wood.grow([[collar,radius*.504],[k,radius*.314],[v,radius*.249],[e,.016]],hero?7:5,hero?3:1,col,b);
    }
    function bloom(p:Pt,size:number,dir:number,factor:number,tip=false){
      const n=tip?2:hero?5:3;
      const k=palette[floor(r(0,palette.length))];
      for(let i=0;i<n;i++){
        const b=dir+i*2.416+.1*sin(phase+i);
        const center=point(p,b,r(.04,.224)*size,(i===1?-.032:r(-.057,.198))*size);
        const side=i===0;
        const pitch=side?r(-1.42,-.99):r(-.61,.55);
        const tintHere=new T.Color(i===0?k:palette[floor(r(0,palette.length))]);
        tintHere.multiplyScalar((i===1?.75:i===0?1.25:1)*factor*r(.89,1.15));
        const W=size*r(1.14,1.72);
        a.at('叶束',shapes[species],mat,tintHere,center.x,center.y,center.z,W,
          W*(pine?(side?.571:.364):r(.527,.789)),size,rot(b,pitch,r(-.51,.45)),i<2&&!tip);
      }
    }
    const limbs=hero?8:6;
    for(let i=0;i<limbs;i++){
      const tier=i/limbs;
      const origin=tier<.34?lower.clone().lerp(mid,r(.02,.9)):tier<.63?mid.clone().lerp(fork,r(.02,.91)):fork.clone().lerp(high,r(.03,.90));
      const spread=h*(.49-.219*tier)*r(.84,1.26);
      const bearing=phase+i*2.378+r(-.39,.39);
      const elbow=point(origin,bearing+r(-.32,.44),spread*.356,h*r(.031,.105));
      const wrist=point(elbow,bearing-.391,spread*.304,h*r(pine?-.045:.047,.107));
      const end=point(wrist,bearing+.105,spread*.36,h*r(.029,.085));
      const girth=(.453-.215*tier)*radius;
      wood.grow([[origin,girth*1.213],[elbow,girth*.89],[wrist,girth*.594],[end,.014]],hero?7:5,hero?3:2,col,bearing);
      const lum=.771+.404*tier;
      const size=h*(hero?.241:.292)*r(.81,1.23);
      bloom(end,size,bearing,lum);
      for(let j=0;j<(hero?3:2);j++){
        const b=bearing+(j===0?-1.23:j===1?.85:1.65)+r(-.4,.4);
        const parent=j===2?elbow:j===0?wrist:elbow.clone().lerp(wrist,r(.33,.78));
        const branch=point(parent,b,spread*r(.144,.361),h*r(.016,.083));
        const bud=point(branch,b-.41,spread*r(.102,.213),h*r(pine?.012:.048,.124));
        wood.grow([[parent,girth*.54],[branch,girth*.329],[bud,.008]],5,hero?2:1,col,b);
        bloom(bud,size*r(.703,.918),b,lum*r(.82,1.26));
        if(hero){
          const twig=point(branch,b+1.88,spread*r(.093,.186),h*r(-.061,.064));
          wood.grow([[branch,girth*.205],[twig,.003]],4,1,col,b);
          bloom(twig,size*r(.386,.656),b+1.66,lum*r(.864,1.23),true);
        }
      }
    }
    bloom(top,h*.319,phase,1.18);
    for(let j=0;j<4;j++){
      const end=point(high,phase+1.57*j,h*r(.102,.227),h*r(.081,.187));
      wood.grow([[high,.055],[end,.016]],5,2,col,phase+j);
      bloom(end,h*.211,phase+j*1.57,1.24);
    }
  }
  return {tree,flush(){for(const w of grove.values())w.flush()}};
}

/** A second, cheaper canopy layer. Eight painted profiles share a single
 * cutout atlas and one draw; no rows of cloned conical trees. */
export function understory(a:Atelier){
  const atlas=texture(1024,704,c=>{
    for(let page=0;page<8;page++){
      const r=seedGenerator(981203+page*11671);
      c.save();c.translate((page%4)*256,floor(page/4)*352);
      c.beginPath();c.rect(2,2,252,349);c.clip();
      const pine=page<4;
      const height=r(274,314),lean=r(-34,37);
      const bark=(u:number)=>128+u*lean+8*sin(u*5.3+page);
      const base=(u:number)=>346-height*u;
      c.lineCap='round';
      for(let i=0;i<13;i++){
        c.lineWidth=8-.509*i;c.strokeStyle='#8c7356';
        c.beginPath();c.moveTo(bark(i/13),base(i/13));c.lineTo(bark((i+1)/13),base((i+1)/13));c.stroke();
      }
      const n=pine?17:12;
      const parts:number[][]=[];
      for(let i=0;i<n;i++){
        const t=i/n;
        const h=pine?.207+.712*t:.254+.517*t;
        const gap=page%2===0?.424:.162;
        const w=(pine?69*(1-t*.824):70*(.98-.19*t))*(i%2===0?1:-1)*r(1-gap,1+gap*.234);
        const x=bark(h),y=base(h);
        const u=x+w,v=y-(pine?r(-25,20):r(15,72));
        c.strokeStyle='#786e53';c.lineWidth=(pine?4:6)*(1-.65*t);
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+w*.343,y+r(-32,7),u,v);c.stroke();
        const spread=(pine?36:45)*r(.84,1.27);
        parts.push([u,v,spread,(pine?16:32)*r(.78,1.18),.87+t*.26]);
        if(!pine||i%3===1)parts.push([(u+x)*.5,(v+y)*.5-30,spread*.83,pine?22:29,1+t*.16]);
      }
      parts.push([bark(.97),base(.97)+8,pine?28:46,pine?24:29,1.08]);
      for(const [x,y,w,h,k] of parts){
        dabs(c,r,x,y,w,h,86,pine?0:2,r(92,139)*k,10);
        dabs(c,r,x+2,y-h*.427,w*.81,h*.71,61,pine?0:2,r(146,184)*k,11);
        dabs(c,r,x+4,y-h*.893,w*.64,h*.38,35,2,197*k,8);
      }
      c.restore();
    }
  });
  const mat=new T.MeshBasicMaterial({map:atlas,alphaTest:.391,side:T.DoubleSide});
  const g=new T.PlaneGeometry(1,1,1,2).translate(0,.456,0);
  g.userData.motionExtent=12;
  mat.onBeforeCompile=s=>{
    s.uniforms.t=a.time;s.uniforms.n=a.dark;
    s.vertexShader='uniform float t;varying float tips;\n'+s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 p=instanceMatrix[3].xyz;
      tips=uv.y;

      #ifdef USE_MAP
        float variant=floor(fract(p.x*.24171+p.z*.9143)*4.);
        vMapUv=(uv*.996+.002+vec2(variant,step(.5,instanceMatrix[2].z)))*vec2(.25,.5);
      #endif
    `).replace('#include <project_vertex>',`
      vec2 view=normalize(cameraPosition.xz-p.xz+vec2(.0003));
      vec2 corner=vec2(view.y,-view.x);
      float wind=sin(t*1.26+p.x*.173+p.z*.29)*uv.y;
      vec3 shaped=p+vec3(corner.x,0.,corner.y)*(position.x+wind*.016)*instanceMatrix[0].x;
      shaped.y+=position.y*instanceMatrix[1].y;
      // At a high camera angle the crown has depth, not a line viewed edge-on.
      float bend=clamp((cameraPosition.y-p.y)/max(.1,length(cameraPosition-p)),0.,1.);
      // Rotate the crown around its root, never around the centre.
      shaped.xz-=view*bend*uv.y*instanceMatrix[1].y*.62;
      // The understorey is a distant layer. Settle it into the hill
      // before the close camera can pass through the flat silhouette.
      float transition=smoothstep(7.15,11.64,length(cameraPosition.xz-p.xz)+max(0.,cameraPosition.y-p.y-8.));
      shaped=mix(p,shaped,transition);
      vec4 mvPosition=modelViewMatrix*vec4(shaped,1.);
      gl_Position=projectionMatrix*mvPosition;
    `);
    s.fragmentShader='uniform float n;varying float tips;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 shade=mix(vec3(.535,.758,.859),vec3(1.47,1.14,.682),smoothstep(.22,.98,tips));
      outgoingLight=outgoingLight*mix(shade,vec3(.108,.205,.317),n);
      #include <opaque_fragment>
    `);
  };
  return (x:number,y:number,z:number,w:number,h:number,color:T.Color,pine:boolean)=>
    a.at('林相',g,mat,color,x,y,z,w,h,pine?1:.3,rot(),false);
}
