import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {PI,sin,cos,pow}=Math;
const gl=/* glsl */`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
`;
type Ring=readonly [number,number,number,number,number?];
/** A sculpted robe/face profile; the angular facets belong to the mist
 * apparition. Ring entries are authored silhouettes, not avatar assets. */
function shape(rings:readonly Ring[],sides:number,part:number,fold=.03){
 const positions:number[]=[],parts:number[]=[],indices:number[]=[];
 for(const [y,w,d,z,x=0] of rings){
  for(let i=0;i<sides;i++){
   const a=i*2*PI/sides;
   const drape=1+fold*(sin(a*9+y*3.1)*.66+sin(a*5-y*5.1)*.34);
   const px=w*sin(a)*drape;
   // The front of the apparition is one continuous surface. A separate
   // opaque cone nose floated in front when seen from the lower courtyard.
   const relief=part===.62&&cos(a)>0?
    (.041*Math.exp(-(((y-1.744)/.069)**2))+.022*Math.exp(-(((y-1.718)/.019)**2)))*Math.exp(-((px/.032)**2)):0;
   positions.push(x+px,y,z+d*cos(a)*drape+relief);
   parts.push(part);
  }
 }
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++){
  const a=j*sides+i,b=j*sides+(i+1)%sides;
  indices.push(a,b,a+sides,b,b+sides,a+sides);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('aPart',new T.Float32BufferAttribute(parts,1));
 g.setIndex(indices);g.computeVertexNormals();
 return g;
}
function pathGeo(points:T.Vector3[],r:number,part:number,sides=5){
 const spline=new T.CatmullRomCurve3(points,false,'centripetal');
 const g=new T.TubeGeometry(spline,Math.max(12,points.length*5),r,sides,false);
 g.deleteAttribute('uv');
 g.setAttribute('aPart',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(part),1));
 return g;
}
function sleeve(s:number){
 // A tapered, folded drape from shoulder to lowered elbow to the cuff.
 const profile=[
  [.62,.100,.113,.375,s*.188],[.646,.144,.144,.315,s*.249],
  [.691,.203,.174,.235,s*.332],[.774,.223,.195,.154,s*.415],
  [.965,.218,.191,.126,s*.48],[1.145,.204,.184,.074,s*.492],
  [1.281,.149,.144,.004,s*.472],[1.374,.103,.113,-.028,s*.438],
 ] as const;
 return shape(profile,26,.27,.085);
}
function combine(sources:T.BufferGeometry[]){
 const geo=mergeGeometries(sources);
 sources.forEach(g=>g.dispose());
 return geo;
}
function robeShader(){
 return new T.ShaderMaterial({
  name:'落云宗 · 玉色法相与绢纹',transparent:true,depthWrite:false,toneMapped:false,
  uniforms:{uGain:{value:0},uClock:{value:0},uGesture:{value:0},uPart:{value:0}},
  vertexShader:/* glsl */`
  attribute float aPart;varying vec3 vN,vE,vP,vRest;varying float vPart;
  uniform float uClock,uGesture;
  void main(){vec3 q=position;
   float hem=1.-smoothstep(.27,.93,q.y);
   q.z+=.009*sin(4.3*q.x+uClock*.7+8.1*q.y)*hem;
   float arm=step(.25,aPart)*(1.-step(.47,aPart));
   // Converge the palms into a seal, rather than splitting them apart.
   // In the previous pose the seam, hand and wide cuff all moved in
   // different directions as soon as x crossed zero.
   float stitch=step(.97,aPart)*smoothstep(.47,.61,q.y)*(1.-smoothstep(.92,1.26,q.y));
   float sleeve=max(arm,stitch)*(1.-smoothstep(.81,1.34,q.y))*uGesture;
   q.x*=1.-sleeve*(.39-.34*smoothstep(.12,.48,abs(q.x)));
   q.y+=sleeve*.285;q.z+=sleeve*.066;
   float bow=smoothstep(1.38,1.577,q.y);
   vec2 pivot=q.yz-vec2(1.54,.015);
   float b=(.404+.205*uGesture)*bow;
   q.yz=vec2(1.54,.015)+mat2(cos(b),sin(b),-sin(b),cos(b))*pivot;
   vec4 p=modelViewMatrix*vec4(q,1.);vec3 localNormal=normal;localNormal.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*localNormal.yz;
   vN=normalMatrix*localNormal;vE=-p.xyz;vP=q;vPart=aPart;vRest=position;
   gl_Position=projectionMatrix*p;
  }`,
  fragmentShader:/* glsl */`
  uniform float uGain,uClock,uPart;varying vec3 vN,vE,vP,vRest;varying float vPart;
  void main(){
   vec3 n=normalize(vN);
   float base=smoothstep(.05,.41,vP.y);
   float rim=pow(1.-clamp(dot(n,normalize(vE)),0.,1.),2.8);
   float ray=.5+.5*sin(37.*vP.x+11.*vP.y+9.*vP.z+2.4*sin(10.9*vP.y+5.1*vP.z)+.58*sin(6.9*vP.x-.48*uClock));
   float fleck=pow(ray,5.5)*(.47+.53*sin(34.*vP.y-3.1*vP.x+vP.z*15.+.52*uClock));
   float fold=.5+.5*sin(11.5*vP.x+9.1*vP.z+7.*vP.y+1.6*sin(7.*vP.y));
   float wrap=dot(n,normalize(vec3(-.44,.69,.40)));
   float lit=.08+.92*smoothstep(-.45,.93,wrap);
   float silk=.5+.5*cos(36.*vP.x+6.*sin(vP.y*5.)+vP.z*14.);
   vec3 jade=mix(vec3(.004,.034,.060),vec3(.027,.38,.247),lit*(.64+.25*fold+.11*silk));
   float gold=smoothstep(1.10,1.20,vP.y)*(1.-smoothstep(1.35,1.46,vP.y))*smoothstep(.30,.52,abs(vP.x));
   jade=mix(jade,vec3(.93,.48,.089),.97*gold*(.51+.46*fold));
   float alpha=(.78+.18*rim+.135*fleck)*(.24+.76*base);
   if(vPart>.38&&vPart<.69){
    jade=mix(vec3(.014,.079,.091),vec3(.26,.62,.42),.125+.82*lit);
    alpha=.935;
    if(vPart>.6){
     // Carved lid, brow, and lip seam: evaluated on the surface before
     // the bow. They cannot draw in front of the bridge at a grazing view.
     float x=abs(vRest.x),y=vRest.y;
     float front=smoothstep(.055,.124,vRest.z);
     float lane=smoothstep(.026,.070,x)*(1.-smoothstep(.138,.174,x));
     float lidY=1.763+2.2*(x-.086)*(x-.086);
     float browY=1.806+.034*smoothstep(.035,.14,x)-.012*smoothstep(.14,.19,x);
     float lid=(1.-smoothstep(.001,.006,abs(y-lidY)))*lane;
     float brow=(1.-smoothstep(.003,.014,abs(y-browY)))*lane;
     float lip=(1.-smoothstep(.0006,.0055,abs(y-1.656-.003*cos(59.*x))))*(1.-smoothstep(.021,.067,x));
     float dusk=1.-smoothstep(.0,.042,abs(y-lidY-.014));
     jade*=1.-.21*dusk*lane*front;
     jade=mix(jade,vec3(.012,.061,.069),front*(.75*lid+.52*brow+.53*lip));
     float cap=smoothstep(1.898,1.934,y-.022*sin(x*18.7)+.12*x*x);
     jade=mix(jade,vec3(.009,.066,.078)+.036*silk,cap*.96);
    }
   }else if(vPart>.70&&vPart<.85){
    jade=mix(vec3(.004,.021,.047),vec3(.023,.108,.121),lit);
    alpha=.90;
   }else if(vPart>1.17&&vPart<1.22){
    jade=mix(vec3(.24,.116,.016),vec3(1.57,.90,.25),.36*fold+.48*lit+.12*rim);
    alpha=.93;
   }else if(vPart>.96){
    jade=mix(vec3(.025,.252,.205),vec3(.44,1.07,.72),.54*lit+.29*rim);
    alpha=.76+.19*rim;
   }
   jade+=vec3(.18,.67,.48)*rim+vec3(.18,.31,.12)*max(fleck,0.);
   // The robe frays from hem to crown while a gold boundary travels up
   // the jade. A single shared dissolve coordinate keeps the detail paths
   // and both halves of the robe from disappearing on separate beats.
   float front=vP.y+.085*sin(12.*vP.x+6.*vP.z)+.10*ray-uPart*2.61;
   float shed=smoothstep(.01,.22,uPart)*(1.-smoothstep(.013,.164,abs(front)));
   jade+=shed*vec3(1.29,.88,.22);
   alpha*=smoothstep(-.145,.045,front);
   gl_FragColor=vec4(jade,max(uGain,.56*shed)*clamp(alpha,0.,.988));${gl}
  }`
 });
}
function haloShader(){
 return new T.ShaderMaterial({
  name:'落云宗 · 悬圆光背',transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  toneMapped:false,uniforms:{uGain:{value:0},uClock:{value:0}},
  vertexShader:/* glsl */`
   varying vec2 vArc;varying float vPart;attribute float aPart;
   void main(){vArc=uv;vPart=aPart;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:/* glsl */`
  uniform float uGain,uClock;varying vec2 vArc;varying float vPart;
  void main(){
   float a=vArc.x*6.2831853;float wipe=.58+.42*sin(a+1.13);
   float hair=.61+.39*sin(9.*a+1.78*sin(3.*a-.49*uClock));
   vec3 c=mix(vec3(.095,.627,.46),vec3(.87,.73,.31),vPart);
   gl_FragColor=vec4(c,uGain*wipe*(.25+.75*hair)*mix(.61,.37,vPart));${gl}
  }`
 });
}
export function makeNascentSpirit(){
 const src:T.BufferGeometry[]=[
  shape([
   [.0,.06,.055,.04],[.11,.58,.335,.091],[.18,1.05,.48,.11],
   [.27,1.05,.48,.115],[.34,.94,.426,.107],[.43,.68,.37,.08],[.47,.43,.26,.035]
  ],44,.15,.078),
  shape([
   [.23,.39,.26,.02],[.37,.54,.32,.035],[.59,.476,.336,.11],
   [.81,.423,.337,.105],[1.03,.461,.33,.052],[1.22,.588,.293,.009],
   [1.35,.533,.261,-.025],[1.49,.35,.208,-.01],[1.55,.164,.15,-.017]
  ],40,.06,.043),
  sleeve(-1),sleeve(1),
  shape([
   [1.603,.122,.104,-.14],[1.694,.222,.168,-.162],[1.768,.241,.167,-.173],
   [1.927,.219,.182,-.119],[2.033,.175,.151,-.136],[2.096,.099,.099,-.139],
   [2.125,.038,.04,-.141],[2.135,.004,.004,-.142]
  ],32,.77,.02),
  shape([
   [2.066,.073,.08,-.162],[2.137,.114,.104,-.177],[2.188,.084,.071,-.185],
   [2.215,.052,.048,-.181],[2.227,.004,.004,-.182]
  ],20,.76,.022),
  // Bowed head in profile: inward chin, rising nose ridge, distinct topknot.
  shape([
   [1.45,.113,.116,.026],[1.525,.114,.127,.026],[1.567,.076,.132,.095],[1.599,.121,.157,.083],[1.634,.161,.18,.074],
   [1.662,.184,.197,.059],[1.692,.201,.214,.045],[1.706,.207,.214,.041],[1.718,.212,.217,.036],[1.737,.217,.22,.034],[1.758,.224,.221,.026],
   [1.797,.227,.226,.004],[1.848,.225,.217,-.017],[1.924,.201,.201,-.047],
   [2.028,.158,.139,-.138],[2.076,.061,.062,-.142],[2.094,.004,.004,-.145]
  ],64,.62,.002),
 ];
 const path=(pts:readonly (readonly [number,number,number])[],n:number,part:number,s=1)=>
  src.push(pathGeo(pts.map(([x,y,z])=>V(s*x,y,z)),n,part));
 for(const s of [-1,1]){
  // Angular bands at collar, middle drape and hem; no regular wireframe.
  path([[.07,1.50,.161],[.16,1.385,.224],[.31,1.27,.269],[.421,1.16,.25],[.47,1.05,.21]],.012,1.43,s);
  path([[.13,1.51,.14],[.235,1.405,.146],[.438,1.348,.181],[.561,1.23,.133],[.57,1.12,.055]],.010,1.19,s);
  path([[.075,1.42,.23],[.155,1.19,.315],[.224,.99,.365],[.185,.84,.417],[.143,.68,.49]],.010,1.06,s);
  path([[.29,1.27,.27],[.365,1.16,.284],[.422,1.04,.307],[.461,.89,.309],[.392,.755,.357],[.247,.69,.435]],.010,1.11,s);
  path([[.528,1.18,.13],[.584,1.03,.223],[.584,.895,.253],[.498,.79,.307],[.347,.695,.412]],.012,1.43,s);
  path([[.081,.377,.483],[.291,.356,.504],[.607,.321,.456],[.841,.27,.378],[.947,.25,.298]],.012,1.05,s);
  path([[.17,.277,.547],[.368,.235,.565],[.559,.212,.511],[.759,.188,.434],[.922,.18,.34]],.008,.99,s);
  path([[.0,1.926,.155],[.084,1.956,.136],[.174,1.90,.113],[.211,1.815,.091],[.224,1.715,.053],
        [.214,1.562,.105],[.252,1.399,.181],[.327,1.211,.278],[.338,1.019,.329]],.027,.77,s);
  path([[.09,1.942,.158],[.163,1.897,.13],[.189,1.79,.143],[.204,1.715,.107],
        [.196,1.541,.125],[.243,1.389,.199],[.304,1.209,.299]],.008,1.06,s);
  path([[.022,1.036,.391],[.091,1.109,.387],[.194,1.299,.292],[.159,1.423,.201],[.115,1.492,.152]],.019,1.19,s);
  path([[.42,1.291,.199],[.486,1.218,.244],[.522,1.212,.241],[.537,1.249,.214],[.498,1.263,.206],[.479,1.24,.226]],.010,1.19,s);
  src.push(shape([[.576,.052,.056,.458,s*.095],[.608,.084,.083,.468,s*.106],[.681,.087,.081,.463,s*.102],
                  [.716,.057,.066,.473,s*.086],[.744,.027,.041,.482,s*.051]],18,.42,.015));
  path([[.062,.667,.506],[.043,.719,.519],[.021,.777,.504],[.019,.828,.474]],.018,.42,s);
  path([[.098,.681,.519],[.075,.737,.514],[.067,.75,.492],[.063,.725,.468]],.015,.42,s);
  path([[.093,.641,.519],[.056,.66,.551],[.019,.672,.552],[.002,.683,.534]],.017,.42,s);
 }
 const geometry=combine(src),robed=new T.Mesh(geometry,robeShader());
 robed.name='落云宗 · 垂首结印坐像';robed.renderOrder=22;
 const rings:T.BufferGeometry[]=[];
 for(const [which,r,offset] of [[0,.027,0],[1,.009,.063],[1,.012,-.052]]){
  const pts:T.Vector3[]=[];
  for(let i=0;i<=60;i++){
   const a=-1.67+5.97*i/60,w=.008*cos(13*a)+.022*sin(4*a);
   pts.push(V((.685+offset+w)*cos(a)-.066,1.53+(.890+offset+w)*sin(a),-.542-.11*cos(a)+which*.019));
  }
  const geom=new T.TubeGeometry(new T.CatmullRomCurve3(pts),100,r,8,false);
  geom.setAttribute('aPart',new T.Float32BufferAttribute(new Float32Array(geom.attributes.position.count).fill(which),1));rings.push(geom);
 }
 const ring=new T.Mesh(combine(rings),haloShader());ring.name='落云宗 · 半掩悬圆';ring.renderOrder=20;
 const root=new T.Group();root.name='落云宗 · 元婴法相';root.add(ring,robed);
 return {root,update(form:number,halo:number,clock:number,baseScale:number,gesture:number,part=0){
  root.visible=Math.max(form,halo)>.0045;
  if(!root.visible)return;
  root.rotation.y=-.107+.027*sin(clock*.24);
  root.scale.setScalar(baseScale*(.93+.07*form));
  robed.visible=form>.0045;
  ring.visible=halo>.0045;
  robed.material.uniforms.uPart.value=part;
  robed.material.uniforms.uGain.value=form;robed.material.uniforms.uClock.value=clock;robed.material.uniforms.uGesture.value=gesture;
  ring.material.uniforms.uGain.value=halo;ring.material.uniforms.uClock.value=clock;
 }};
}

function petal(){
 const pos:number[]=[],tint:number[]=[],index:number[]=[],n=10,m=13;
 const a=new T.Color(0x781e31),b=new T.Color(0xed8c96),c=new T.Color(0xffdfd0),ch=new T.Color();
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const u=i/n*2-1,t=j/m,edge=pow(Math.abs(u),2.3);
  const wobble=t*t*(.008*sin(13.5*u+3.1*t)+.005*sin(25.*u-.7*t));
  const w=.102*pow(Math.max(.001,sin(PI*(.84*t+.11))),.64)*(1+.04*sin(14*t));
  const x=w*u+.009*t*t,y=.037*sin(t*PI*.96)+.045*t*t+.058*edge*t+wobble,
   z=.226*t-.032*t*edge+.008*sin(9.6*u)*t*t;
  pos.push(x,y,z);
  const silk=.957+.043*cos(63*u+12*t)*sin(t*PI);
  ch.copy(a).lerp(b,Math.pow(t,.58)).lerp(c,(.28+.64*edge)*pow(t,3.2)).multiplyScalar(silk);tint.push(ch.r,ch.g,ch.b);
  if(i<n&&j<m){
   const o=j*(n+1)+i;index.push(o,o+n+1,o+1,o+1,o+n+1,o+n+2);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
 g.setIndex(index);g.computeVertexNormals();
 return g;
}
function leaf(){
 const v:number[]=[],color:number[]=[],faces:number[]=[],n=8,m=11;
 const edge=new T.Color(0x275e3b),mid=new T.Color(0x88ae60),draw=new T.Color();
 for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
  const t=i/m,u=(j/n)*2-1,s=sin(PI*t);
  v.push(.091*pow(Math.max(0,s),.79)*u-.031*t*t,
   .064*t-.117*t*t+.015*s*(1-Math.abs(u)),.268*t+.012*s*u);
  draw.copy(edge).lerp(mid,Math.max(0,.28*s+.54*pow(1-Math.abs(u),14)*s+.07*cos(t*17.7)));
  color.push(draw.r,draw.g,draw.b);
  if(i<m&&j<n){
   const k=i*(n+1)+j;faces.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));
 g.setAttribute('color',new T.Float32BufferAttribute(color,3));
 g.setIndex(faces);g.computeVertexNormals();return g;
}
type Bloom={x:number;y:number;z:number;rot:number;size:number;skew:number};
export function makeNascentBlooms(anchor:T.Vector3,x:number,z:number,ground?:((x:number,z:number)=>number)){
 const stemsGeo=new T.CylinderGeometry(.006,.010,1,7),leafGeo=leaf(),bulbsGeo=new T.SphereGeometry(1,15,9),petalGeo=petal();
 const clusters=9,deg=2*PI/5,amount=10;
 const stems=new T.InstancedMesh(stemsGeo,new T.MeshLambertMaterial({color:0x345333}),clusters);
 const leaves=new T.InstancedMesh(leafGeo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),clusters*3);
 const bulbs=new T.InstancedMesh(bulbsGeo,new T.MeshStandardMaterial({color:0xfed17d,roughness:.88,emissive:0x693313,emissiveIntensity:.20}),clusters);
 const petals=new T.InstancedMesh(petalGeo,new T.MeshStandardMaterial({
  vertexColors:true,side:T.DoubleSide,roughness:.82,emissive:0x441526,emissiveIntensity:.18,
 }),clusters*amount);
 const root=new T.Group();
 root.name='落云宗 · 回春花簇';
 root.add(stems,leaves,bulbs,petals);
 const flowers:Bloom[]=[],m=new T.Matrix4(),pos=V(),scale=V(),q=new T.Quaternion(),eu=new T.Euler(0,0,0,'YXZ');
 const floor=(x:number,z:number)=>{
  const g=ground?.(anchor.x+x,anchor.z+z);
  return Number.isFinite(g)?g!-anchor.y:0;
 };
 const stageFloor=floor(x,z);
 const mul=(i:number,j:number)=>fraction(sin((i+.27)*264.723+j*31.367)*43271.5426);
 const fraction=(v:number)=>v-Math.floor(v);
 for(let i=0;i<clusters;i++){
  const a=i*2.405,b=i===0?0:.29+.09*i,d=x+cos(a)*b,e=z+sin(a)*b,base=floor(d,e);
  const height=i===0?.417:.21+.28*mul(i,2),spread=.67+.45*mul(i,4),phase=mul(i,3)*2*PI,skew=(mul(i,5)-.5)*.41;
  flowers.push({x:d,y:base+height,z:e,rot:phase,size:spread,skew});
  m.compose(pos.set(d,base+height*.5,e),q.identity(),scale.setScalar(height));stems.setMatrixAt(i,m);
  for(let j=0;j<3;j++){
   const angle=phase+j*2.16,t=.28+.18*j;
   m.compose(pos.set(d+.009*sin(angle),base+t*height,e+.009*cos(angle)),
    q.setFromEuler(eu.set(-.3+.29*mul(i,j+7),angle,.34*sin(i+j),'YXZ')),
    scale.setScalar(.89+.34*mul(i,j+11)));
   leaves.setMatrixAt(i*3+j,m);
  }
  m.compose(pos.set(d,base+height+.033,e),q.identity(),scale.set(.035,.031,.035).multiplyScalar(spread));
  bulbs.setMatrixAt(i,m);
 }
 petals.instanceMatrix.setUsage(T.DynamicDrawUsage);
 // The opening changes each petal's endpoints, but not the cluster's
 // conservative bound. Fast rejection from the sky shots on mobile.
 petals.boundingSphere=new T.Sphere(V(x,stageFloor+.42,z),2.24);
 return {root,stageFloor,update(open:number,visibility:number,clock:number){
  root.visible=visibility>.0045;
  if(!root.visible)return;
  bulbs.material.emissiveIntensity=.2+.19*visibility;
  bulbs.visible=open>.1;
  for(let i=0;i<clusters;i++){
   const f=flowers[i],bend=T.MathUtils.smoothstep(open,.014*(i%5),.81+.017*i);
   for(let j=0;j<amount;j++){
    const inner=+(j>=5),phase=f.rot+deg*(j%5+.43*inner)+.026*sin((i+j)*3.9);
    const angleX=-1.42+.94*bend-.1*inner+.027*sin(clock*.78+f.rot+.51*j);
    q.setFromEuler(eu.set(angleX,phase,f.skew,'YXZ'));
    m.compose(pos.set(f.x,f.y+.012*inner,f.z),q,scale.setScalar(f.size*(1-.32*inner)));
    petals.setMatrixAt(i*amount+j,m);
   }
  }
  petals.instanceMatrix.needsUpdate=true;
 }};
}

/** Small ivory observer insert: an original stylized mountain raptor.
 * Silhouette wings feather individually, not a whole-group sine "flap". */
export function makeNascentRaptor(){
 const root=new T.Group();root.name='落云宗 · 掠岭白隼';
 const white=new T.MeshBasicMaterial({color:0xf0e5cb,vertexColors:true,side:T.DoubleSide});
 const neutral=new T.MeshLambertMaterial({color:0xe0e7df});
 const beak=new T.MeshLambertMaterial({color:0x404c4c});
 const body=new T.Mesh(new T.SphereGeometry(1,15,10),neutral);body.scale.set(.13,.10,.285);root.add(body);
 const head=new T.Mesh(new T.SphereGeometry(1,12,8),neutral);head.scale.set(.104,.102,.114);head.position.set(0,.044,.213);root.add(head);
 const tip=new T.Mesh(new T.ConeGeometry(.047,.109,8),beak);tip.rotation.x=PI*.5;tip.position.set(0,.016,.315);root.add(tip);
 const wings:T.Mesh[]=[];
 for(const s of [-1,1]){
  const v:number[]=[],rgb:number[]=[],c=new T.Color();
  const tri=(p:number[][],tone:string)=>{
   c.set(tone);for(const point of p){
    v.push(s*point[0],point[1],point[2]);rgb.push(c.r,c.g,c.b);
   }
  };
  const near=[.02,0,.12],lead=[.51,.029,.19],elbow=[.92,.01,.032],tucked=[.46,-.031,-.24],base=[.06,-.021,-.17];
  tri([near,lead,tucked],'#ffffff');tri([lead,elbow,tucked],'#e5eff5');tri([near,tucked,base],'#c2d3e3');
  for(let i=0;i<10;i++){
   const t=i/10,x=.24+.67*t,y=.006+.02*t,z=-.044-.104*(1-t),len=.16+.18*sin(t*2.23),width=.072;
   const p=[x,y,z],mid=[x+.066,y-.007,z+width*.23],end=[x+.133+.052*t,y+.034*t,z-len],start=[x-.046,y-.018,z-width];
   tri([p,mid,end],t>.67?'#b5c7d4':'#f4efe2');tri([p,end,start],t>.7?'#93a7b8':'#d4dce0');
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
  const wing=new T.Mesh(geo,white);wing.position.x=.07*s;root.add(wing);wings.push(wing);
 }
 return {root,update(p:number,clock:number,reduced:boolean){
  root.visible=!reduced&&p>.002&&p<.998;
  if(!root.visible)return;
  root.position.set(-11.7+24*p,6.63+3.1*sin(PI*p),-6.34-6.15*p);
  root.rotation.set(.06*cos(PI*p),1.94-.29*p,.18*sin(7.3*p),'YXZ');
  const stroke=sin(clock*6.2)*.21*(.35+.65*sin(PI*p));
  wings[0].rotation.z=-.12+stroke;wings[1].rotation.z=.12-stroke;
 }};
}
