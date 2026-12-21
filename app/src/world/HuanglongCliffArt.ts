import * as T from 'three';
import {StoneBatch,seeded,type Point} from './HuanglongGeometry';

export type CliffLocation=Readonly<{x:number;z:number;wide:number;long:number;high:number;angle:number;seed:number}>;
type Terrain=(x:number,z:number)=>number;
const {abs,sin,cos,sign,pow,min,max,PI}=Math;
const {lerp,smoothstep:s}=T.MathUtils;
const cycle=2*PI;
const levels=[0,.14,.247,.298,.324,.461,.524,.552,.664,.735,.767,.863,.932,1] as const;
const taper=[1,1.00,.974,.948,.865,.82,.819,.722,.681,.669,.571,.496,.412,.262] as const;
const rockTones=[0x596354,0x63685a,0x656a59] as const;
const mineral=[0x556462,0x596763,0x666f64] as const;


// Positions stay within the original flanks, never in the courtyard,
// corridor, aerial confrontations or a new navigable ledge.
export const HELD_CLIFFS=[926,942,798,911,512,289] as const;
const stonySite=(seed:number)=>HELD_CLIFFS.includes(seed as (typeof HELD_CLIFFS)[number]);

// Closed bedrock made from gently tilted beds. A narrow fault offsets the
// strata and retreats into the wall; the separate upper crown and overhang
// recesses read in silhouette. The old solid core/collider still lies within
// the lower strata, not across an invisible bridge.
export function cliffBody(batch:StoneBatch,site:CliffLocation,ground:Terrain,compact:boolean){
 if(!stonySite(site.seed))return false;
 const {x,z,wide,long,high,angle,seed}=site,t=seeded(seed*937),bed=ground(x,z);
 const n=compact?13:22;
 const c=cos(angle),e=sin(angle);
 // The weathered slab is turned toward the actual overlook, not hidden
 // on its back. Alternate exposed fault shoulders, not a repeated seam.
 const az=Math.atan2((high<5?6.80:-30.12)-z,(high<5?-.09:10.37)-x)-angle;
 const slit=az+(seed%2?.31:-.47)+.16*(t()-.5);
 const rip=.23+t()*.68,drift=.12+t()*.15;
 const soft=t()-.57,bend=t()-.64;
 const flat=high<5;
 const palette=flat?rockTones:mineral;
 const rings:Point[][]=[];
 const facets:Array<{a:number;crack:number;rift:number;seed:number;sun:number;tint:number}>=Array.from({length:n},(_,i)=>{
  const a=(i+.13)*cycle/n,da=abs(Math.atan2(sin(a-slit),cos(a-slit)));
  const notch=(1-s(da,.027,.30));
  return {a,crack:notch,rift:s(da,.05,.32)*(1-s(da,.48,.99)),seed:t(),sun:.82+.16*cos(a-.8),tint:t()};
 });
 for(let j=0;j<levels.length;j++){
  const y=levels[j],width=taper[j];
  const row:Point[]=[];
  for(let k=0;k<n;k++){
   const {a,crack,rift,seed:grain}=facets[k];
   const irregular=.033*sin(a*3+soft)+.06*cos(a*5+drift)+.03*sin(a*9+y*3.1);
   const outward=(width+irregular)*(.96+grain*.08);
   const fold=1-.25*crack*s(y,.38,.83)+.041*rift*s(y,.2,.8);
   const shift=.065*sin(y*3.1+rip)+.045*sin(y*9.1+rip)-.031;
   const shape=(n:number)=>sign(n)*pow(abs(n),flat?.77:.64);
   const x0=wide*(fold*outward*shape(cos(a))+y*soft*.28+shift);
   const z0=long*(fold*outward*shape(sin(a))+y*bend*.31-(shift*.22));
   const wx=x+x0*c-z0*e,wz=z+x0*e+z0*c;
   const off=(y<.02?0:(-cos(a+angle*.6)*.036+sin(a*2-y)*.045+.020*sin(a*6+seed)))*high;
   const fault=high*crack*(.019+.10*s(y,.39,.96))+.016*high*rift*s(y,.17,.68);
   const land=lerp(ground(wx,wz)-.24,bed-.11,min(1,y*4.8));
   const pose=[wx,land+high*y*.925+off-fault,wz] as Point;
   row.push(pose);
  }
  rings.push(row);
 }
 // The folds already exist in relief. Carry one continuous mineral tint over
 // every shared corner instead of painting a dark and a light belt per fold.
 // Crack shadow follows each column's tilted offset and fades below the lip.
 const tone=palette[(seed>>1)%palette.length];
 const shade=rings.map((ring,j)=>ring.map(([px,py,pz],k)=>{
  const f=facets[k],v=levels[j];
  const vein=.081*sin(px*.54+pz*.39+v*4.7+rip)+.051*cos(pz*.7-px*.08-py*.53);
  const undercut=s(v,.16,.36)*(1-s(v,.47,.82))*(.45+.55*cos(f.a*3+rip));
  const light=.68+.25*f.sun+.10*f.tint+.19*v+vein;
  return max(.48,light*(1-.29*f.crack*s(v,.19,.74))-.095*undercut-.19*(1-s(v,.02,.27)));
 }));
 for(let j=1;j<rings.length;j++)for(let k=0;k<n;k++){
  const next=(k+1)%n,p=rings[j-1],q=rings[j],a=shade[j-1],b=shade[j];
  batch.tri(p[k],p[next],q[next],tone,a[k],a[next],b[next]);
  batch.tri(p[k],q[next],q[k],tone,a[k],b[next],b[k]);
 }
 const crown=rings[rings.length-1],edge=shade[shade.length-1];
 const center:Point=[x+wide*soft*.14,bed+high*.958,z+long*bend*.16];
 for(let k=0;k<n;k++){
  const m=(k+1)%n;
  batch.tri(crown[m],crown[k],center,tone,edge[m],edge[k],1.18);
 }
 return true;
}

// Local geology texture with a complete mip chain. Channels are procedural
// weathering, branched fracture ridges and lichen mask, not lighting ramps.
export function cliffPatina(compact:boolean){
 const n=compact?128:256,r=seeded(813177),data=new Uint8Array(n*n*4);
 const weather=new Float32Array(n*n),salt=new Float32Array(n*n);
 let weight=1,total=0;
 for(let k=4;k<=n/2;k*=2){
  const points=Float32Array.from({length:k*k},r);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=i*k/n,z=j*k/n,xi=x|0,zi=z|0,u=x-xi,v=z-zi,a=u*u*(3-2*u),b=v*v*(3-2*v);
   const q=(xi+1)%k,w=(zi+1)%k;
   const e=lerp(lerp(points[zi*k+xi],points[zi*k+q],a),lerp(points[w*k+xi],points[w*k+q],a),b);
   weather[j*n+i]+=e*weight;
   if(k>=16)salt[j*n+i]+=e/(k/16);
  }
  total+=weight;weight*=.59;
 }
 for(let i=0;i<weather.length;i++){
  const p=weather[i]/total,q=min(1,salt[i]*.60);
  const thin=1-s(abs(p-.515),.002,.023);
  const broken=s(q,.32,.63)*(1-s(q,.63,.95));
  const speck=s(q,.40,.75)*s(p,.42,.58);
  const at=i*4;
  data[at]=Math.round(255*p);
  data[at+1]=Math.round(255*thin*broken);
  data[at+2]=Math.round(255*speck);
  data[at+3]=255;
 }
 const tex=new T.DataTexture(data,n,n,T.RGBAFormat);
 tex.name='黄龙山 · 局部风化石理';
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}

// Triplanar sampling has no seam where a sloping face turns away.
// Remain inside Lambert's real lighting and scene fog pipeline.
export function exposedCliffMaterial(source:T.Material,compact:boolean){
 const mat=(source as T.MeshLambertMaterial).clone(),patina=cliffPatina(compact);
 mat.name='黄龙山 · 层岩、矿缝与风化斑';
 mat.map=null;mat.emissiveIntensity=.16;
 mat.customProgramCacheKey=()=> 'huanglong-cliff-f-weather2';
 mat.onBeforeCompile=(shader)=>{
  shader.uniforms.cliffPatina={value:patina};
  shader.vertexShader='varying vec3 cliffPoint,cliffNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ncliffPoint=(modelMatrix*vec4(transformed,1.)).xyz;cliffNormal=mat3(modelMatrix)*normal;');
  shader.fragmentShader='uniform sampler2D cliffPatina;varying vec3 cliffPoint,cliffNormal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 nCliff=abs(normalize(cliffNormal));
   vec3 wCliff=max(vec3(.008),nCliff*nCliff*nCliff*nCliff);
   wCliff/=wCliff.x+wCliff.y+wCliff.z;
   vec3 xCliff=cliffPoint;
   vec3 paint=texture2D(cliffPatina,vec2(xCliff.z*.125+xCliff.y*.053,xCliff.y*.218)).rgb*wCliff.x
    +texture2D(cliffPatina,vec2(xCliff.x*.137,xCliff.z*.173)+.37).rgb*wCliff.y
    +texture2D(cliffPatina,vec2(xCliff.x*.139-xCliff.y*.071,xCliff.y*.226)+.17).rgb*wCliff.z;
   // Veins follow the weather field instead of bright uniform contour lines.
   float bedding=xCliff.y*.61+xCliff.x*.110-xCliff.z*.059+(paint.r-.44)*2.44;
   float rib=sin(bedding*3.28+.62*sin(xCliff.z*.38+xCliff.x*.61));
   float oldSeam=smoothstep(.77,.985,rib)*smoothstep(.38,.72,paint.r)*(1.-nCliff.y*.67);
   float shortCrack=paint.g*smoothstep(.05,.3,1.-nCliff.y);
   float damp=smoothstep(.30,.72,paint.r+.13*sin(xCliff.z*.12+xCliff.y*.52));
   float moss=smoothstep(.09,.68,paint.b)*smoothstep(.25,.97,nCliff.y+paint.r*.22);
   vec3 oxide=mix(vec3(.68,.79,.78),vec3(1.26,1.17,1.07),damp);
   diffuseColor.rgb*=oxide*(.78+.48*paint.r-oldSeam*.24-shortCrack*.38);
   vec3 lichen=diffuseColor.rgb*vec3(.80,1.01,.67)+vec3(.013,.024,.006);
   diffuseColor.rgb=mix(diffuseColor.rgb,lichen,moss*.78);
  `);
 };
 return {mat,dispose(){mat.dispose();patina.dispose()}};
}

// A leaning pine has a trunk, separate flattened asymmetrical needles above
// the branches, and real gaps between tufts. No billboard, no alpha sorting.
function windCliffPine(b:StoneBatch,x:number,y:number,z:number,height:number,seed:number,low:boolean){
 const r=seeded(seed+667),a=1.38+.70*r(),direction=new T.Vector3(cos(a),0,sin(a)),r0=height;
 const spine=(p:number):Point=>[x+direction.x*(.38*p*p-.075*sin(5*p))*r0,
  y+p*r0,z+direction.z*(.38*p*p-.075*sin(5*p))*r0];
 const wood=0x4c473c;
 for(let k=0;k<4;k++){
  const v=k/4;
  b.beam(spine(v),spine((k+1)/4),r0*(.050-.037*v),wood,r0*(.042-.033*v),low?4:6);
 }
 for(let k=0;k<(low?4:6);k++){
  const t=.47+k*(low?.133:.091),root=spine(t),angle=a+(((k+2)%4)-1.2)*1.34+(r()-.50)*.66;
  const dx=cos(angle),dz=sin(angle),length=r0*(.42+(r()-.21)*.23)*(1-t*.38);
  const elbow:Point=[root[0]+dx*length*.53,root[1]+(.1+r()*.06)*length,root[2]+dz*length*.47];
  const leaf:Point=[root[0]+dx*length,root[1]+(.17+r()*.18)*length,root[2]+dz*length];
  b.beam(root,elbow,r0*.018,wood,r0*.012,4);
  if(k<(low?2:3))b.beam(elbow,leaf,r0*.013,wood,r0*.005,4);
  for(let f=0;f<(low?2:3);f++){
   const u=.18+.21*f,span=length*(.435-u*.17)*(.74+.35*r());
   const dir=angle+(f%2?-.73:.61)+.36*r();
   const cx=lerp(elbow[0],leaf[0],u)+cos(dir)*span*.43,cz=lerp(elbow[2],leaf[2],u)+sin(dir)*span*.43;
   const cy=lerp(elbow[1],leaf[1],u)+(.044+.053*r())*r0;
   const summit:Point=[cx-.19*span*dx,cy+.28*span,cz-.19*span*dz];
   const bead:Point=[cx,cy-.20*span,cz];
   const n=low||k===0||k>=4?5:6,pts:Point[]=[];
   for(let i=0;i<n;i++){
    const a=(i+f*.17)*cycle/n;
    const d=span*(.69+r()*.45);
    pts.push([cx+d*cos(a),cy+(r()-.40)*span*.25,cz+d*sin(a)*(.75+.12*sin(angle))]);
   }
   for(let i=0;i<n;i++){
    const m=(i+1)%n;
    b.tri(pts[i],pts[m],summit,k%2?0x3d5844:0x435746,.86,.89,1.19);
    b.tri(pts[m],pts[i],bead,k%3?0x253e34:0x2a4939,.86,.80,.68);
   }
  }
 }
}

const reliefSites={
 926:[[.34,-.39],[.48,.20]],
 942:[[-.23,.33],[-.35,-.26]],
 798:[[-.22,.24]],
 911:[[.29,.36],[.46,.17]],
 512:[[.29,.19],[-.07,.45]],
 289:[[.42,-.32],[.11,-.44]],
} as const satisfies Record<(typeof HELD_CLIFFS)[number],readonly (readonly [number,number])[]>;

// Actual top triangle, not a hard-coded y, owns each root and each mobile
// variant. Slopes and unattached crowns are deliberately skipped.
export function cliffPines(batch:StoneBatch,mesh:T.Mesh,sites:readonly CliffLocation[],compact:boolean,ground:Terrain){
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),found:Point[]=[];
 mesh.updateMatrixWorld(true);
 for(const site of sites){
  if(!stonySite(site.seed))continue;
  const {x,z,wide,long,angle,high,seed}=site,groups=reliefSites[seed as (typeof HELD_CLIFFS)[number]];
  for(let i=0;i<groups.length;i++){
   if(compact&&(i>0&&site.seed!==289&&site.seed!==512))continue;
   const [u,v]=groups[i],co=cos(angle),si=sin(angle);
   let leaf:{position:Point;quality:number}|undefined;
   for(let j=0;j<5;j++){
    const m=1-j*.13,q=j===0?0:j%2?.018:-.013;
    const tx=wide*(u*m+q),tz=long*(v*m+q),xx=x+tx*co-tz*si,zz=z+tx*si+tz*co;
    const floor=ground(xx,zz),top=floor+high*1.12+1.65;
    ray.set(new T.Vector3(xx,top,zz),down);ray.near=.01;ray.far=high+2.2;
    const hit=ray.intersectObject(mesh,false)[0];
    if(!hit||hit.point.y<floor+high*.56||abs(hit.face?.normal.y??0)<.42)continue;
    const quality=abs(hit.face?.normal.y??0)-j*.045;
    if(!leaf||quality>leaf.quality)leaf={quality,position:[xx,hit.point.y-.025,zz]};
   }
   if(!leaf)continue;
   const p=leaf.position;
   if(found.some(x=>Math.hypot(x[0]-p[0],x[2]-p[2])<.79))continue;
   const r=seeded(seed+i*177),height=high<5?1.35+r()*.72:2.8+r()*1.02;
   windCliffPine(batch,...p,height,seed+111*i,compact);
   found.push(p);
  }
 }
 return found;
}
