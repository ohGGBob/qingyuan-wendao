import * as T from 'three';
import {mineral} from '../shaders/landscape.glsl';
import {Atelier,PI,V,abs,cos,sin,min,max,floor,rot,seedGenerator} from './CanonAtelier';
let granite:T.DataTexture|undefined;
/** Four tileable fields in one texture: cracked albedo, signed height gradients
 * and lichen. The partial derivatives can be relit as the sun or moon moves. */
function graniteTile(){
 if(granite)return granite;
 const n=256,mask=n-1,r=seedGenerator(377391);
 const albedo=new Float32Array(n*n),height=new Float32Array(n*n),lichen=new Float32Array(n*n);
 const noise=Array.from({length:257*257},()=>r());
 const noiseAt=(x:number,y:number,o:number)=>{
   const px=x*o/n,py=y*o/n,i=floor(px),j=floor(py),m=o-1;
   const fx=px-i,fy=py-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
   const b=noise[(i&m)+((j&m)<<8)],c=noise[((i+1)&m)+((j&m)<<8)];
   const d=noise[(i&m)+(((j+1)&m)<<8)],e=noise[((i+1)&m)+(((j+1)&m)<<8)];
   return (b+(c-b)*u)*(1-v)+(d+(e-d)*u)*v;
 };
 const faces=Array.from({length:64},()=>[r(.12,.82),r(.14,.80),r(-.11,.17),r(-.15,.23),r(-.20,.23)]);
 for(let v=0;v<n;v++)for(let u=0;u<n;u++){
   const idx=v*n+u;
   const broad=noiseAt(u,v,4),fold=noiseAt(u,v,8),chip=noiseAt(u,v,32),sand=noiseAt(u,v,64)*.65+.35*r();
   const x=u/n*8+fold*.41+chip*.072;
   const y=v/n*8+.53*broad+chip*.19+.24*sin(u*2*PI/n);
   let first=1e10,second=first,facet=0;
   for(let j=floor(y)-1;j<=floor(y)+1;j++)for(let i=floor(x)-1;i<=floor(x)+1;i++){
     const a=faces[(i&7)+((j&7)<<3)];
     const dx=i+a[0]-x,dy=j+a[1]-y,dist=dx*dx+dy*dy;
     if(dist<first){second=first;first=dist;facet=a[2]+dx*a[3]+dy*a[4]}
     else second=min(second,dist);
   }
   const edge=1-soften(second-first,.008,.17);
   const line=.5+.5*sin(v*14*PI/n+fold*4+u*2*PI/n+.35*chip);
   const vein=1-soften(line,0,.26);
   albedo[idx]=.327+fold*.19+chip*.193+sand*.225+facet*.68-edge*.184-vein*.11;
   height[idx]=fold*.31+chip*.085+facet*.27+sand*.025-edge*.064-vein*.053;
   lichen[idx]=.28*broad+.41*noiseAt(u,v,16)+.21*chip+.10*sand;
 }
 const data=new Uint8Array(n*n*4);
 for(let v=0;v<n;v++)for(let u=0;u<n;u++){
   const i=v*n+u;
   const dx=height[v*n+((u-1)&mask)]-height[v*n+((u+1)&mask)];
   const dy=height[((v-1)&mask)*n+u]-height[((v+1)&mask)*n+u];
   data[i*4]=255*min(1,max(0,albedo[i]));data[i*4+1]=min(255,max(0,128+dx*703));
   data[i*4+2]=min(255,max(0,128+dy*703));data[i*4+3]=255*min(1,max(0,lichen[i]));
 }
 const t=new T.DataTexture(data,n,n);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
 t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return granite=t;
}


let meadow:T.DataTexture|undefined;
/** Top-down, tileable short turf. Individual pine needles and small pieces
 * of dead leaf are painted into metre-scale ground cover, not camera-facing
 * geometry. RG store the pigment / straw ratio, BA store the slope. */
function meadowFloor(){
 if(meadow)return meadow;
 const size=384,n=size*size,r=seedGenerator(99002211);
 const value=new Float32Array(n),dry=new Float32Array(n);
 for(let i=0;i<n;i++){value[i]=r(.355,.576);dry[i]=r(.1,.386)}
 const index=(x:number,y:number)=>((x+size)%size)+size*((y+size)%size);
 for(let k=0;k<5305;k++){
   const x=r(0,size),z=r(0,size),straw=r()<.17;
   const l=r(1.5,9.4)*(straw?1.18:1),a=1.38*sin(x*PI/48+z*PI/96)+r(-.91,.876);
   const count=straw?1:4;
   for(let h=0;h<count;h++){
     const angle=a+r(-.654,.65),dx=cos(angle)*l,dz=sin(angle)*l;
     const off=r(-.13,.16);
     for(let j=0;j<=l;j++){
       const t=j/l,u=floor(x+dx*t),v=floor(z+dz*t);
       const i=index(u,v),shade=index(u-1,v+1);
       value[shade]*=.833;
       value[i]=min(.97,value[i]*(.55+.13*t)+.218+off+.153*t);
       dry[i]=straw?r(.74,1):dry[i];
     }
   }
 }
 const bytes=new Uint8Array(n*4);
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
   const k=z*size+x;
   bytes[4*k]=255*min(1,max(0,value[k]));
   bytes[4*k+1]=255*dry[k];
   bytes[4*k+2]=min(255,max(0,128+124*(value[index(x-1,z)]-value[index(x+1,z)])));
   bytes[4*k+3]=min(255,max(0,128+124*(value[index(x,z-1)]-value[index(x,z+1)])));
 }
 const t=new T.DataTexture(bytes,size,size);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
 t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return meadow=t;
}

/** Mineral washes follow a common strike across neighbouring, streamed tiles.
 * vStone and vRockNormal come from the stock landscape material, and remain
 * in world space when a floating-origin chunk is moved. No vertex displacement. */
export function shadeEscarpment(material:T.MeshStandardMaterial){
 const base=material.onBeforeCompile;
 const cache=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>cache+'/canonical-ridge-verge-2';
 material.onBeforeCompile=(s,r)=>{
   base.call(material,s,r);
   s.uniforms.granite={value:graniteTile()};s.uniforms.turf={value:meadowFloor()};
   s.fragmentShader='uniform sampler2D granite;uniform sampler2D turf;\n'+s.fragmentShader;
   s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     vec3 face=normalize(vRockNormal);
     float grade=sqrt(max(0.,1.-face.y*face.y));
     float radius=length(vStone-cameraPosition);
     float shot=1.-smoothstep(135.,460.,radius);
     vec2 loc=vStone.xz;
     // Folded sedimentary shelves, with waterfalls of exposed slate broken
     // by lichen near horizontal lips rather than uniformly grey slopes.
     float axis=dot(loc,vec2(.784,.621));
     float fold=wash(loc*.049+vec2(vStone.y*.039,axis*.018));
     float bankY=vStone.y+.225*axis+.86*fold+.37*wash(loc*.41);
     float ledge=wash(vec2(axis*.117,bankY*.865));
     float grainY=wash(vec2(axis*.85,bankY*4.83));
     float split=wash(vec2(dot(loc,vec2(.93,-.42))*.407,vStone.y*.153));
     float ribs=smoothstep(.36,.67,ledge-.16*split+.11*grainY);
     float bare=smoothstep(.261,.738,grade+.193*(fold-.11)+.17*(ledge-.39)+.18*(split-.46));
     vec3 rock=mix(vec3(.074,.109,.108),vec3(.299,.307,.241),.31*fold+.39*ledge+.25*ribs);
     rock*=.84+.43*split+.09*(grainY-.5)*shot;
     rock+=vec3(.079,.078,.054)*smoothstep(.68,.85,ledge)*smoothstep(.0,.9,face.y);
     vec3 brush=mix(vec3(.386,.55,.382),vec3(1.19,1.06,.89),fold);
     vec3 meadowTint=diffuseColor.rgb*mix(vec3(1.),brush,smoothstep(.10,.52,grade)*.84);
     meadowTint*=1.+.125*(grainY+split-1.)*shot;
     // Two projections eliminate stretched side faces. The long fractures
     // dip with the bedrock and are broken by more local, cross-cutting seams.
     vec3 cutX=vec3(.854,0.,.521),cutY=vec3(-.521,0.,.854);
     float sx=dot(vStone,cutX),sy=dot(vStone,cutY);
     vec2 uvX=vec2(sx+.167*vStone.y,vStone.y*.615+.127*sx);
     vec2 uvY=vec2(sy-.088*vStone.y,vStone.y*.739-.217*sy);
     float faceMix=smoothstep(.21,.827,abs(dot(face,cutX)));
     vec4 cracked=mix(texture2D(granite,uvX*.1134),texture2D(granite,uvY*.102),faceMix);
     vec4 rough=texture2D(granite,(uvX+.61*uvY)*.298);
     float relief=clamp(cracked.r*.81+rough.r*.30,.18,.98);
     float seam=smoothstep(.28,.87,relief);
     vec3 slate=mix(vec3(.044,.068,.088),vec3(.365,.357,.275),seam);
     slate*=.65+.36*split+.13*fold+.21*grainY;
     float moss=smoothstep(.433,.674,cracked.a*.7+rough.a*.3+.15*(face.y-.66));
     // Bedding, shear and surface lichen are separate spatial scales.
     // Filter the seams away at distance instead of allowing them to moire.
     float band=bankY*.468+fold*.196+split*.381+grainY*.055+rough.r*.034;
     float spacing=max(fwidth(band),.001);
     float strat=fract(band);
     float stratFace=smoothstep(.015,.22,strat)-smoothstep(.22,.86,strat);
     float breakLine=(1.-smoothstep(.0,.049+spacing,min(strat,1.-strat)))*(1.-smoothstep(.052,.29,spacing));
     float weather=smoothstep(.14,.82,split*.531+grainY*.269+cracked.a*.323);
     slate*=mix(vec3(.635,.753,.846),vec3(1.224,1.128,.95),weather);
     slate*=1.-.34*breakLine+.205*stratFace*(1.-smoothstep(.09,.52,spacing));
     // Fine cleavage changes the values *within* a large face. Do not
     // derive it from mesh UVs: tile seams would then divide the cliff.
     vec4 strata=texture2D(granite,vec2(dot(loc,vec2(.864,-.482))*.162+bankY*.026,bankY*.414));
     float scarp=smoothstep(.37,.71,rough.r*.42+strata.r*.58);
     float fissure=1.-smoothstep(.182,.372,cracked.r*.4+strata.r*.6);
     slate*=mix(1.,.749+.426*scarp-.337*fissure,shot);
     rock=mix(rock,slate,.79);
     rock=mix(rock,vec3(.113,.165,.073)*(.49+relief),moss*(1.-smoothstep(.58,.875,grade))*.54);
     rock=mix(rock,vec3(.130,.193,.086)*(.53+relief),moss*smoothstep(.25,.93,face.y)*.67);
     // Pine duff, worn footway and short meadow. Use a horizontal
     // projection on flat terrain, where both cliff projections collapse.
     vec4 duff=texture2D(granite,loc*.169+fold*.035);
     vec4 grit=texture2D(granite,loc*.742+vec2(.1,.7));
     float straw=smoothstep(.531,.702,duff.a*.85+grit.a*.19);
     float seamDust=.65+.45*grit.r+.246*duff.r;
     meadowTint*=mix(vec3(1.),mix(vec3(.953,.931,.912),vec3(1.28,1.132,.829),straw)*seamDust,shot);
     float wet=smoothstep(.41,.716,.83*duff.a+.27*split+.161*fold-.133*grade);
     rock*=mix(vec3(.71,.795,.769),vec3(1.11,1.074,.96),wet);
     // Water finds narrow channels down an exposed shelf; the muted stain
     // follows the rock's world strike, not the camera or a terrain chunk.
     // Use the existing rock samples so this adds no extra texture lookup.
     float seamX=axis*.169+bankY*.042+.53*split+.37*duff.r;
     float runoff=(1.-smoothstep(.028,.135,abs(fract(seamX)-.5)))
       *smoothstep(.30,.86,grade)*smoothstep(.18,.68,wet)*shot;
     rock*=mix(vec3(1.),vec3(.679,.809,.872),runoff*.58);
     // A lower, dry near-verge and cooler fern belt behind it. Pigment has
     // a broad soil field plus a narrow irregular bed, avoiding a flat green cap.
     float valley=smoothstep(-34.,47.,loc.x);
     vec3 fallow=mix(vec3(.97,.90,.74),vec3(.78,.94,.88),valley);
     vec3 grown=mix(vec3(.83,.89,.74),vec3(.72,.872,.83),valley);
     float drifts=clamp(.53*fold+.36*duff.r+.17*grit.a,0.,1.);
     vec3 terrainBed=mix(fallow,grown,smoothstep(.323,.705,drifts));
     vec3 soilBed=mix(terrainBed,terrainBed*vec3(1.16,1.134,.95),straw);
     meadowTint*=mix(vec3(1.),soilBed,(.19+.52*smoothstep(.11,.55,grade))*shot);
     vec4 needle=texture2D(turf,loc*.233+vec2(fold,split)*.047);
     float litter=(1.-smoothstep(17.,61.,radius))*smoothstep(.44,.92,face.y);
     float speckle=1.+(needle.r-.406)*1.10;
     vec3 mossBed=mix(vec3(.98,1.,.94),vec3(1.61,1.28,.76),needle.g*.598);
     meadowTint*=mix(vec3(1.),mossBed*speckle,litter);
     float preserve=1.-smoothstep(270.,388.,length((loc-vec2(-74.,604.))*vec2(.79,1.)));
     diffuseColor.rgb=mix(diffuseColor.rgb,mix(meadowTint,rock,bare*.943),preserve);
     vec2 chipped=(cracked.gb-.5)*.612+(rough.gb-.5)*.46*shot;
     chipped.y+=(.201*breakLine-.036*stratFace+.315*(strata.b-.5))*shot;
     vec3 rocksNormal=mix(cutX,cutY,faceMix)*chipped.x+vec3(0.,chipped.y,0.);
     rocksNormal-=face*dot(rocksNormal,face);
     vec3 tuftNormal=vec3(needle.b-.5,0.,needle.a-.5)*litter*.51;
   `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     normal=normalize(normal+mat3(viewMatrix)*mix(tuftNormal,rocksNormal,bare)*preserve);
   `);
 };
}



type Ridge={x:number,z:number,w:number,d:number,rise:number,u:number,v:number,phase:number};
const cuts=new Map<number,Ridge[]>();
const grid=(x:number,z:number)=>floor(x/32)*2048+floor(z/32);
const soften=T.MathUtils.smoothstep;

// Distinct lengths, strikes and displacements, not a radial cone profile.
// Each far ridge is sampled into the same height buffer as the walk mesh.
const ridges=[
 [-197,685,33,16,12.3,1.16],[-217,678,54,20,22.8,1.34],[-251,651,38,24,28,.97],
 [-213,624,40,14,11,.76],[-267,603,47,20,23.4,.37],[-267,713,41,23,36.7,1.46],
 [-141,641,27,13,10.61,-.26],[-154,619,27,11,9.73,.61],[-151,596,36,17,17.4,1.19],
 [-178,579,36,16,21.7,1.31],[-120,580,47,24,31.6,.89],[-103,536,44,21,46.9,1.34],
 [-157,524,46,22,51.3,.96],[-236,551,50,17,38.6,.97],[-79,618,29,14,11.65,-.86],
 [-57,593,29,14,16.3,-.57],[-59,562,33,19,34.4,1.19],[-38,537,26,21,22.1,.81],
 [1,521,39,19,31.3,-.31],[53,500,41,20,38.1,.35],[89,532,26,14,15.6,-.47],
 [91,549,37,17,18.23,-1.32],[134,540,44,16,42.8,1.331],[107,612,47,17,30.3,.71],
 [69,644,34,21,15.7,.82],[43,673,47,23,26.4,-.2],[1,693,44,16,23.2,.17],
 [-57,701,40,19,21.6,.6],[-82,714,42,17,22.8,.89],[-115,736,32,15,13.2,-.21],
 [-166,750,32,14,21.4,-.65],[-211,762,28,15,23.6,.46]
] as const;
for(const [x,z,w,d,rise,angle] of ridges){
 const u=cos(angle),v=sin(angle);
 const def={x,z,w,d,rise,u,v,phase:cos(x+z*.6)};
 const dx=abs(w*u)+abs(d*v)*1.3,dz=abs(d*u)*1.3+abs(w*v);
 for(let i=floor((x-dx)/32);i<=floor((x+dx)/32);i++)for(let j=floor((z-dz)/32);j<=floor((z+dz)/32);j++){
   const k=2048*i+j;
   let cell=cuts.get(k);if(!cell)cuts.set(k,cell=[]);cell.push(def);
 }
}
export function uplift(x:number,z:number,d:number,y:number){
 const list=cuts.get(grid(x,z));
 if(!list||d<=23||x>-14&&x<75&&z>534&&z<619)return y;
 let height=0;
 for(const b of list){
   const dx=x-b.x,dz=z-b.z;
   const along=(dx*b.u+dz*b.v)/b.w;
   if(abs(along)>1)continue;
   const flank=(dz*b.u-dx*b.v)/b.d;
   if(abs(flank)>1.3)continue;
   const crest=sin(along*4.21+b.phase)*.173+.066*cos(along*9.24);
   const t=abs(flank-crest);
   const rift=.5+.5*b.phase;
   const wcut=t*(flank>crest?.91+.12*rift:1.07);
   const wedge=1-soften(wcut,.097+rift*.15,1);
   const shelf=1-soften(wcut,.258+.13*rift,.66+.06*rift);
   const exposed=(.48*wedge+.52*shelf)*(1-soften(abs(along+.063*b.phase),.27+rift*.249,.937));
   const tooth=.97+(.115-.071*rift)*sin(11.2*along+flank*3.6+b.phase)+.073*cos(6.72*along+b.phase*4)+.054*sin(along*22+flank*12);
   // Transverse erosion leaves an occasional buttress on the lit
   // flank; a shoulder can read across the face instead of a single hump.
   const flute=abs(along*6.4-.67*flank+sin(4.91*flank+b.phase)*.32+b.phase*1.72);
   const aeolian=.72*(1-soften(abs(flute-1.2),.07,.52))+.49*(1-soften(abs(flute-2.84),.12,.56));
   const spur=aeolian*(1-soften(abs(along),.55,.91))*(1-soften(t,.41,1.08))*soften(t,.0,.394);
   const block=exposed*tooth*b.rise+min(6.9,b.rise*.318)*spur;
   height=Math.max(height,block)+Math.min(height,block)*.31;
 }
 // Leave the village saddle, lookout foundations and combat courts unchanged.
 const lane=soften(d,23,38);
 const saddle=soften(abs(x+149.94+.322*(696.5-z)),6,17);
 const east=soften(max((x-52)/23,(556-z)/22,(z-599)/20),1,2);
 const reserve=max(1-soften(x,-29,-14),east);
 const keepBell=soften((x+187)**2+(z-552)**2,95,330);
 const distance=lane*saddle*reserve*keepBell;
 const raw=y+height*.735*distance;
 const shift=raw+(.225*(.784*x+.621*z))+.84*sin(x*.135+z*.044);
 const bedding=(shift/6.35)-floor(shift/6.35);
 const step=.619*(soften(bedding,.095,.264)-bedding);
 return raw+distance*step*soften(height,2.3,9.5);
}

/** A loose plate of shale. The corners have been sheared along a common
 * fault, so two adjacent fragments can have a pair of matching cut faces.
 * Vertex colour contains contact darkening and oxidation, not a light bake. */
function shalePlate(){
 const pts:number[]=[],cols:number[]=[];
 const r=seedGenerator(9037121);
 const points=[[-.95,-.44],[-.64,-.86],[.28,-.99],[.88,-.68],[1,.33],[.76,.66],[-.35,.91],[-.87,.58]];
 const body=points.map(([x,z])=>[x,r(-.11,.07),z]);
 const ring=(height:number,radius:number)=>body.map(([x,a,z])=>
     new V(x*radius+r(-.065,.062)-height*.125,height+a+.124*x+.113*z,z*radius+r(-.041,.047)+height*.073));
 const tri=(u:T.Vector3,v:T.Vector3,w:T.Vector3,tone:number,tint:number)=>{
   const ink=.91+r(-.124,.135);
   for(const vertex of [u,v,w]){
     pts.push(vertex.x,vertex.y,vertex.z);
     const b=ink*tone*(.56+.43*soften(vertex.y,-.78,.8));
     cols.push(b*(.97+.067*tint),b*(.98+.112*tint),b*(1-.139*tint));
   }
 };
 const rims=[ring(-1,.886),ring(.353,1),ring(.781,.625)];
 for(let i=0;i<points.length;i++){
   const j=(i+1)%points.length;
   for(let n=0;n<2;n++){
     const [u,v]=[rims[n],rims[n+1]];
     const tone=[.842,1.065][n];
     tri(u[i],v[i],u[j],tone,n);
     tri(v[i],v[j],u[j],tone,n);
   }
   tri(rims[2][i],new V(-.073,.903,-.047),rims[2][j],1.08,.7);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
 g.computeVertexNormals();
 return g;
}

function slateMaterial(a:Atelier){
 const mat=new T.MeshLambertMaterial({vertexColors:true});
 mat.onBeforeCompile=s=>{
   s.uniforms.strataTex={value:graniteTile()};s.uniforms.rockDusk=a.dark;
   s.vertexShader='varying vec3 strikePos;\n'+s.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     strikePos=(instanceMatrix*vec4(transformed,1.)).xyz;
   `);
   s.fragmentShader='uniform sampler2D strataTex;uniform float rockDusk; varying vec3 strikePos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 q=vec2(dot(strikePos,vec3(.619,.122,.786)),dot(strikePos,vec3(.62,1.23,-.48)));
     vec4 edge=texture2D(strataTex,q*.31);
     vec4 abrasion=texture2D(strataTex,(q+strikePos.xz)*1.73);
     float moss=smoothstep(.515,.764,edge.a-.104*edge.r+.137*abrasion.a);
     diffuseColor.rgb*=.42+edge.r*.826+abrasion.r*.354;
     diffuseColor.rgb*=mix(vec3(1.),vec3(.674,.904,.551),moss*.48);
   `).replace('#include <opaque_fragment>',`
     outgoingLight+=diffuseColor.rgb*mix(vec3(.214,.262,.321),vec3(.069,.11,.135),rockDusk);
     #include <opaque_fragment>
   `);
 };
 return mat;
}

export function looseShale(a:Atelier){
 const geometry=shalePlate(),paint=slateMaterial(a);
 const colors=[0xb69d7d,0x938575,0xaa947a,0x9f8e71,0xbbaa89].map(c=>new T.Color(c));
 return (x:number,y:number,z:number,r:number,i:number)=>{
   a.at('路砾',geometry,paint,colors[i%colors.length],x,y+.005,z,r*1.28,r*.341,r,
      rot(i*1.618,.035*cos(i),.064*sin(i*.71)),false,46);
 };
}

/** A bank is one welded mesh. Each perimeter vertex is measured against
 * the exact walkable height field; a planar slab could otherwise float
 * when it crosses a ridge or two differently inclined terrain triangles. */
function bankShelves(a:Atelier){
 const pos:number[]=[],col:number[]=[],h=a.terrain,r=seedGenerator(890812);
 const shape=[[-.86,-.73],[-.46,-.91],[.54,-1],[1,-.44],[.79,.77],[.32,.945],[-.57,.86],[-1,.37]];
 function facet(x:T.Vector3,y:T.Vector3,z:T.Vector3,paint:T.Color,s:number){
   for(const p of [x,y,z]){
     pos.push(p.x,p.y,p.z);
     col.push(paint.r*s,paint.g*s,paint.b*s);
   }
 }
 return {
   add(x:number,z:number,width:number,depth:number,height:number,yaw:number,hue:number){
     const c=cos(yaw),s=sin(yaw),tone=new T.Color(hue).lerp(new T.Color(0x789457),.525);
     const at=(u:number,v:number,dy:number)=>{
       const X=x+c*u*width+s*v*depth,Z=z-s*u*width+c*v*depth;
       return new V(X,h(X,Z)+dy,Z);
     };
     const base=shape.map(([u,v])=>at(u,v,-.223));
     const rim=shape.map(([u,v])=>at(u*.773+r(-.083,.12),v*.729+.073,height*r(.305,.696)));
     const tip=at(r(-.21,.24),r(.0,.35),height*.716);
     for(let i=0;i<shape.length;i++){
       const j=(i+1)%shape.length;
       facet(base[i],rim[i],base[j],tone,.84);
       facet(rim[i],rim[j],base[j],tone,1.01);
       facet(rim[i],tip,rim[j],tone,r(1.091,1.297));
     }
   },
   commit(){
     if(!pos.length)return;
     // The projection must match the neighbouring slope. A separate,
     // planar stone UV would read like patches laid on top of the hill.
     const material=mineral('cliff');
     shadeEscarpment(material);
     const geo=new T.BufferGeometry();
     geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
     geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
     geo.computeVertexNormals();
     a.district='远坡';a.at('断层露头',geo,material,0xffffff,0,0,0,1,1,1,rot(),false,125);
   }
 };
}

/** The verge is low, loose scree: a fragment never replaces the walkable
 * surface with a rectangular collision proxy. Clusters share the hillside's
 * local reference frame and the same world-space striation as the cliffs. */
export function fracturedBanks(a:Atelier,path:(x:number,z:number)=>number,houses:ReadonlyArray<readonly number[]>){
 const r=seedGenerator(23897912),g=shalePlate(),m=slateMaterial(a),h=a.terrain,bank=bankShelves(a);
 const tones=[0x99907a,0x7c8176,0x78837f,0xa79c7e,0x90927e,0x818586];
 const clear=(x:number,z:number,pad:number)=>!(x>-16&&x<84&&z>526&&z<625)&&
     !houses.some(([cx,cz,w,d])=>abs(x-cx)<w+pad&&abs(z-cz)<d+pad);
 const axes=(x:number,z:number)=>{
   const dx=h(x+.71,z)-h(x-.71,z),dz=h(x,z+.71)-h(x,z-.71);
   return {slope:Math.hypot(dx,dz)/1.42,angle:Math.atan2(-dx,-dz)};
 };
 const chips=(x:number,z:number,scale:number)=>{
   const dist=path(x,z);
   if(dist<3.85||dist>53||!clear(x,z,2.15)||h(x,z)<10)return;
   if(x>-165&&x<-133&&z>679&&z<697)return;
   const {slope,angle}=axes(x,z);
   if(slope>.021&&slope<.16&&r()<.73||slope>1.86)return;
   const shelf=dist>17&&slope>.225;
   const reach=scale*(shelf?r(.52,1.43):r(.21,.467));
   const yaw=slope<.08?r(0,2*PI):angle;
   const l=sin(yaw),k=cos(yaw);
   const count=floor(shelf?r(5,12):r(3,8));
   const slabTone=tones[floor(r(0,tones.length))];
   a.district=x<-119?'五里沟':x<-29?'青牛镇':'彩霞山';
   for(let i=0;i<count;i++){
     const main=i===0,s=i/(count-1);
     const lateral=main?0:reach*r(-1.54,1.54),downslope=main?0:r(-.37,2.04)*reach;
     const px=x+k*lateral+l*downslope,pz=z-l*lateral+k*downslope;
     if(!main&&(!clear(px,pz,.83)||path(px,pz)<3.28))continue;
     const w=reach*(main?1:r(.143,.543)*(1-.56*s));
     const pose=axes(px,pz);
     const depth=w*r(.433,.86);
     const height=min(w*r(.41,.906),shelf?.323:.182);
     const q=rot(pose.slope<.09?yaw:pose.angle,Math.atan(pose.slope)+r(-.053,.061),r(-.149,.149));
     const y=h(px,pz)-height*.17;
     if(pose.slope>.394&&w>.31)bank.add(px,pz,w,depth,height,pose.angle,slabTone);
     else a.at('崖脚风化页岩',g,m,slabTone,px,y,pz,w,height,depth,q,false,91);
   }
 };
 // Sparse planted clusters at the two ends of the farm, then fans of
 // dislodged stone along the toe of each escarpment.
 for(const [x,z] of [[-155,678],[-158,675],[-145,672],[-151,670],[-149,662],[-164,656],
     [-141,661],[-193,672],[-97,640],[-84,638],[-68,666],[-42,609],[-31,613],[86,557]])chips(x,z,1.26);
 // Closely set plates break up steep folds, with their local plane
 // measured separately so a projecting shelf cannot hover in free space.
 for(let i=0;i<1239;i++){
   const x=r(-198,126),z=r(488,729);
   const d=path(x,z);
   if(d<19||d>82||!clear(x,z,3.55))continue;
   const {slope,angle}=axes(x,z);
   if(slope<.422||slope>2.09)continue;
   a.district=x<-119?'五里沟':x<-29?'青牛镇':'彩霞山';
   const hue=tones[floor(r(0,tones.length))];
   const n=floor(r(1,5)),w=r(.83,2.27);
   for(let k=0;k<n;k++){
     const p=(k-.5*(n-1))*w*.89;
     const u=x+cos(angle)*p,v=z-sin(angle)*p;
     const g2=axes(u,v);
     if(abs(slope-g2.slope)>.386||!clear(u,v,2.71))continue;
     const width=w*r(.621,1.116),size=r(.267,.452);
     bank.add(u,v,width,width*r(.41,.84),size,g2.angle+r(-.109,.105),hue);
   }
 }
 for(let i=0;i<493;i++){
   const x=r(-196,103),z=x<-116?r(636,713):x<-31?r(594,695):r(508,652);
   chips(x,z,r(.72,1.27));
 }
 bank.commit();
}
