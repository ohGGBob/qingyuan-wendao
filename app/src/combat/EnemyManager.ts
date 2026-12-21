import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Player,MapMarker} from '../types';
import {ColossusSeals} from './ColossusSeals';
import {constrainBodies} from '../engine/BodyContact';
import {CombatCover,mountainBlocks} from './CombatCover';

type V3=T.Vector3;
interface Terrain {
  ground(x:number,z:number,fromY?:number):number;bossSite:V3;
  terrain?(x:number,z:number):number;colliders?:readonly {box:T.Box3}[];
}
export type EnemyKind='melee'|'orb'|'boss';
export type EnemyAttack='melee'|'orb'|'quake'|'laser'|'thunder';
type Impact=(damage:number,source:Enemy,kind:string)=>'miss'|'hit'|'parry';
type Mode='idle'|'wind'|'slash'|'quake'|'laser'|'thunder'|'recover'|'stunned'|'dead';
export const GUARD_CAMPS:[number,number][]=[[-42,452],[35,245],[-213,86],[207,-91],[0,-292],[0,-490]];

// Bake each moving part once. All enamel, stepped brass and bevels on one
// articulated link become a single vertex-colour draw, never 100 tiny meshes.
const vec = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const UP = vec(0,1,0), DOWN = vec(0,-1,0), PI=Math.PI, TAU=2*PI;
const sat=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>{x=sat(x);return x*x*(3-2*x)};
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const ink=0x121a24, lacquer=0x243140, silver=0x566372, gold=0xc28a45, rim=0xf6ce83, jade=0x26625f;
const marble=0xc5bba2, chalk=0xe8dbb6, grout=0x685c56;
const patina=0x35706c, damson=0x792e2a, garnet=0xb9482d;
type P3=[number,number,number];
type Ridge=[number,number,number,number,number];
class Foundry {
  private geo:T.BufferGeometry[]=[];
  private fit(g:T.BufferGeometry,c:number,x:number,y:number,z:number,rx=0,ry=0,rz=0) {
    const raw=g.index?g.toNonIndexed():g;
    if(raw!==g)g.dispose();
    const color=new T.Color(c),n=raw.getAttribute('position').count;
    const rgb=new Float32Array(n*3);
    for(let i=0;i<n;i++)color.toArray(rgb,3*i);
    raw.setAttribute('color',new T.BufferAttribute(rgb,3));
    raw.deleteAttribute('uv');raw.rotateX(rx);raw.rotateY(ry);raw.rotateZ(rz);
    raw.translate(x,y,z);this.geo.push(raw);return this;
  }
  box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0){
    return this.fit(new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);
  }
  cut(c:number,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,rx=0){
    return this.fit(new T.OctahedronGeometry(1).scale(w,h,d),c,x,y,z,rx,0,rz);
  }
  step(c:number,y:number,h:number,b:number,t:number,depth=1,x=0,z=0,rx=0){
    const g=new T.CylinderGeometry(t,b,h,8).rotateY(PI/8).scale(1,1,depth);
    return this.fit(g,c,x,y,z,rx);
  }
  hoop(c:number,x:number,y:number,z:number,r:number,thick:number,rx=0,ry=0,n=24){
    return this.fit(new T.TorusGeometry(r,thick,5,n),c,x,y,z,rx,ry);
  }
  arc(c:number,x:number,y:number,z:number,r:number,thick:number,a:number,sweep:number) {
    const g=new T.TorusGeometry(r,thick,5,Math.max(6,Math.ceil(7*sweep)),sweep);
    return this.fit(g,c,x,y,z,0,0,a);
  }
  // Sweep an enamel crease through a set of (x, y, z, half-span, relief)
  // control rows. A diamond cross section catches light on four planes.
  // The two widths can close independently, unlike scaled octahedra.
  ridge(c:number,rows:Ridge[]){
    const xyz:number[]=[],indices:number[]=[];
    for(let i=0;i<rows.length;i++){
      const [x,y,z,w,d]=rows[i],p=rows[Math.max(0,i-1)],q=rows[Math.min(rows.length-1,i+1)];
      const dx=q[0]-p[0],dy=q[1]-p[1],length=Math.hypot(dx,dy);
      const u=length>1e-5?w*dy/length:w,v=length>1e-5?-w*dx/length:0;
      xyz.push(x-u,y-v,z,x,y,z+d,x+u,y+v,z,x,y,z-d);
      if(i===0)continue;
      for(let j=0;j<4;j++){
        const a=(i-1)*4+j,b=(i-1)*4+((j+1)%4);
        indices.push(a,b,b+4,a,b+4,a+4);
      }
    }
    const last=(rows.length-1)*4;
    indices.push(2,1,0,3,2,0,last,last+1,last+2,last,last+2,last+3);
    const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(xyz,3)).setIndex(indices);
    const f=g.toNonIndexed();g.dispose();f.computeVertexNormals();
    return this.fit(f,c,0,0,0);
  }
  beam(c:number,p:P3,q:P3,w:number,d=w){
    const a=vec(...p),b=vec(...q),mid=a.clone().lerp(b,.5),axis=b.sub(a);
    const g=new T.BoxGeometry(w,axis.length(),d);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP,axis.normalize()));
    return this.fit(g,c,mid.x,mid.y,mid.z);
  }
  bake(){
    const g=mergeGeometries(this.geo,false);
    if(!g)throw new Error('Enemy geometry merge failed');
    this.geo.forEach(t=>t.dispose());this.geo.length=0;
    g.computeBoundingSphere();return g;
  }
}

// One interior mark per enemy, projected once in the breastplate's own
// coordinate frame. Shared armor geometry stays immutable; no decals in air
// when the sentinel recoils or when the camera moves across the contact.
class EnamelScar {
  readonly basis=new T.Matrix4();
  readonly cut=new T.Vector4(1,0,0,0);
  readonly breakup={value:0};
  stamp(stage:number){
    const tilt=stage===1?-.69:stage===2?.14:stage===3?1.14:stage===5?1.45:.74;
    this.cut.set(Math.cos(tilt),Math.sin(tilt),stage===4?1:stage===5?2:0,1);
  }
  frame(rig:T.Group){
    if(this.cut.w<=0&&this.breakup.value<=0)return;
    rig.updateWorldMatrix(true,false);
    this.basis.copy(rig.matrixWorld).invert();
  }
  reset(){this.cut.w=0;this.breakup.value=0}
}
const bodyMat=(scar:EnamelScar)=>{
  const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.39});
  // Keep the scale of armour plates readable through the 80ms hit pulse.
  // Only the rim reaches bloom; a white additive silhouette erases all relief.
  surface.onBeforeCompile=shader=>{
    shader.uniforms.etchBasis={value:scar.basis};
    shader.uniforms.etchLine={value:scar.cut};
    shader.uniforms.etchBreak=scar.breakup;
    shader.fragmentShader='uniform mat4 etchBasis; uniform vec4 etchLine; uniform float etchBreak;\n'+
      shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float flint=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.);
      float brass=clamp(dot(diffuseColor.rgb,vec3(.58,.34,.08))*1.9,0.,1.);
      totalEmissiveRadiance *= vec3(.029,.048,.06)+vec3(.139,.116,.083)*brass+vec3(.79,.71,.54)*flint;
      // The low sun leaves the reverse of lacquer almost black. Reflect a
      // thin cold skylight ribbon there, keeping the warm brass a separate
      // colour and well below the glare threshold between impacts.
      vec3 reflected=reflect(-normalize(vViewPosition),normal);
      float sky=smoothstep(-.48,.68,reflected.y);
      float satin=1.-smoothstep(.0,.21,abs(reflected.y+.19*reflected.x-.39));
      float gilt=smoothstep(.024,.225,diffuseColor.r-diffuseColor.b);
      vec3 edge=mix(vec3(.018,.046,.073),vec3(.17,.075,.014),gilt);
      totalEmissiveRadiance+=diffuseColor.rgb*(.21+.22*sky);
      totalEmissiveRadiance+=edge*(.105+.16*sky+.66*flint+.48*satin);
      if(etchLine.w>0.||etchBreak>0.){
        vec3 world=cameraPosition-vViewPosition*mat3(viewMatrix);
        vec3 local=(etchBasis*vec4(world,1.)).xyz;
        if(etchLine.w>0.){
          vec2 pt=local.xy-vec2(0.,1.128);
          float along=dot(pt,etchLine.xy);
          float offset=dot(pt,vec2(-etchLine.y,etchLine.x));
          // A parry cleaves into two diverging cracks; the three cuts
          // leave a single short-lived curve with a different inclination.
          float d=offset+.022*sin(8.*along)+.004*sin(42.*along);
          if(etchLine.z>1.5){
            // Angular stepped fissure. A bolt and a parry must stay
            // distinguishable even if the display removes all colour.
            float tooth=abs(fract(along*4.3+.2)-.5)-.25;
            float fork=abs(offset+abs(along)*.66-.02*sin(44.*along));
            d=min(abs(offset+.22*tooth),fork+max(0.,-along));
          }else if(etchLine.z>.5)d=min(abs(d),abs(along-.014*cos(offset*22.)));
          float aa=clamp(.5*fwidth(d),.001,.019);
          float fade=smoothstep(.0,.56,etchLine.w)*(1.-smoothstep(.29,.686,length(pt)));
          fade*=smoothstep(-.13,.077,local.z)*(1.-smoothstep(.35,.48,local.z));
          float line=1.-smoothstep(.005,.019+aa,abs(d));
          float trace=1.-smoothstep(0.,.082+aa,abs(d));
          vec3 charge=mix(vec3(.028,1.43,.96),vec3(1.78,.85,.093),min(1.,etchLine.z));
          totalEmissiveRadiance+=fade*(charge*(line+.315*trace)+vec3(.42,.33,.18)*line);
        }
        if(etchBreak>0.){
          // Small chips shear along the last blow, starting at the feet.
          // This is visual only: the puppet is already absent from AI/lock.
          vec3 chip=floor(local*vec3(15.,19.,14.));
          float grain=fract(sin(dot(chip,vec3(13.47,71.61,26.89)))*14359.61);
          float reveal=local.y+.32*local.x+.18*local.z+.36*grain+.033*sin(local.x*28.);
          float edgeOfBreak=reveal+0.26-etchBreak*3.12;
          if(edgeOfBreak<0.)discard;
          totalEmissiveRadiance+=vec3(1.49,.58,.054)*(1.-smoothstep(.01,.137,edgeOfBreak));
        }
      }
    `);
  };
  return surface;
};
const glowMat=(c:number,s=1)=>new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(s)});
const stage=(root:T.Object3D,x=0,y=0,z=0)=>{
  const node=new T.Group();node.position.set(x,y,z);root.add(node);return node;
};
const flatDist=(p:V3,q:V3)=>Math.hypot(q.x-p.x,q.z-p.z);
const yawTo=(p:V3,q:V3)=>Math.atan2(q.x-p.x,p.z-q.z);
const dir=(a:number)=>vec(Math.sin(a),0,-Math.cos(a));
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const geomCache=new Map<string,T.BufferGeometry>();
const coreGem=new T.OctahedronGeometry(1),disk=new T.RingGeometry(.96,1,96),ray=new T.CylinderGeometry(1,1,1,8);
const tapered=new T.CylinderGeometry(.9,.18,1,16,1,true);
const BOSS_WARN=new T.Color(0xffdf65),EMBER_WARN=new T.Color(0xff6121);
function ornament(parent:T.Object3D,key:string,build:()=>Foundry,mat:T.Material,x=0,y=0,z=0){
  let g=geomCache.get(key);if(!g){g=build().bake();geomCache.set(key,g)}
  const o=new T.Mesh(g,mat);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o;
}
function gem(parent:T.Object3D,m:T.Material,x:number,y:number,z:number,w:number,h:number,d=w){
  const o=new T.Mesh(coreGem,m);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
}
function effect(parent:T.Object3D,g:T.BufferGeometry,c:number,strength:number){
  const m=glowMat(c,strength);m.transparent=true;m.side=T.DoubleSide;m.depthWrite=false;
  m.blending=T.AdditiveBlending;m.forceSinglePass=true;
  const o=new T.Mesh(g,m);o.frustumCulled=false;parent.add(o);o.visible=false;
  return o;
}
type LightMesh=ReturnType<typeof effect>;
function emberStroke(parent:T.Object3D){
  const n=58,g=new T.RingGeometry(1.27,2.15,n,1,-.86,1.72),uv=g.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setXY(i,(i%(n+1))/n,Math.floor(i/(n+1)));
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms:{age:{value:0},pressure:{value:1}},
    vertexShader:`
      varying vec2 brush;
      void main(){brush=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      uniform float age,pressure;
      varying vec2 brush;
      void main(){
        float x=brush.x,v=brush.y;
        float a=smoothstep(.0,.22,x)*(1.-smoothstep(.65,1.,x));
        float whorl=.014*sin(37.*x-3.*age)+.012*sin(69.*x+9.*v);
        float d=v-.69-whorl;
        float aa=clamp(fwidth(v),.0,.08);
        float line=1.-smoothstep(.01,.045+aa,abs(d));
        float filament=1.-smoothstep(.003,.017+aa,abs(d-.16-.057*sin(9.*x)));
        float dry=smoothstep(.1+.36*(1.-a),.69,v)*(1.-smoothstep(.7,.84,v));
        vec3 color=vec3(.085,.005,.002)+vec3(.79,.033,.001)*dry
                    +vec3(1.73,.77,.09)*line+vec3(.84,.16,.023)*filament;
        gl_FragColor=vec4(color,pressure*(1.-age*age)*a*min(.93,.63*dry+.76*line+.87*filament));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  mesh.visible=false;mesh.renderOrder=8;parent.add(mesh);
  return mesh;
}
function pointRod(o:LightMesh,a:V3,b:V3,r:number){
  const d=b.clone().sub(a),len=d.length();o.position.lerpVectors(a,b,.5);
  o.scale.set(r,len,r);
  if(len>.001)o.quaternion.setFromUnitVectors(UP,d.multiplyScalar(1/len));
}
function robe(){
  const b=new Foundry();
  b.step(ink,.5,.46,.32,.23,.73).step(gold,.697,.043,.284,.256,.76)
    .step(lacquer,.975,.48,.235,.379,.71).step(gold,1.22,.062,.38,.421,.68)
    .step(ink,1.295,.11,.429,.31,.76).cut(gold,0,1.167,.249,.123,.207,.053)
    .step(ink,1.582,.31,.154,.215,.84).step(rim,1.716,.041,.214,.253,.83)
    .step(lacquer,1.792,.122,.257,.169,.82).cut(gold,0,1.798,.202,.042,.183,.065)
    .step(gold,1.846,.047,.176,.128,.89).cut(gold,0,.766,.226,.155,.084,.048);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const y=1.13-i*.109;
      b.box(lacquer,s*.197,y,.21,.261,.141,.063,0,.32*s,.41*s)
        .box(gold,s*.197,y-.06,.242,.26,.018,.034,0,.32*s,.41*s);
    }
    b.cut(ink,.186*s,.46,.135,.19,.434,.138,.22*s)
      .cut(gold,.19*s,.446,.243,.065,.23,.024,.22*s)
      .cut(lacquer,s*.42,1.264,0,.247,.197,.27,.26*s)
      .cut(gold,s*.514,1.316,.063,.194,.072,.233,.28*s)
      .cut(lacquer,s*.124,1.522,.105,.101,.182,.078,.2*s)
      .cut(gold,.117*s,1.439,.157,.019,.132,.02,.28*s)
      .cut(ink,s*.112,.235,-.128,.103,.295,.07,.2*s);
    // Recurved bronze crest, lacquer visor and cheek plates. The paired
    // horns split against the sky while the red slit stays unobstructed.
    b.ridge(gold,[[s*.124,1.672,-.09,.048,.051],[s*.198,1.776,-.116,.052,.061],
      [s*.296,1.843,-.16,.033,.042],[s*.371,1.916,-.207,.022,.025],[s*.383,2.047,-.264,.003,.004]])
      .ridge(lacquer,[[s*.065,1.754,.204,.026,.031],[s*.159,1.706,.169,.045,.045],
        [s*.254,1.65,.086,.027,.036],[s*.294,1.657,-.017,.006,.012]])
      .ridge(rim,[[s*.006,1.609,.189,.009,.011],[s*.117,1.641,.164,.015,.017],
        [s*.195,1.668,.124,.005,.012]])
      .ridge(patina,[[s*.192,1.636,-.053,.064,.092],[s*.221,1.521,-.109,.082,.094],
        [s*.299,1.412,-.197,.007,.006]])
      .ridge(gold,[[s*.102,1.162,.303,.009,.008],[s*.156,1.219,.286,.017,.012],
        [s*.317,1.311,.212,.025,.021],[s*.411,1.331,.178,.006,.006]])
      .ridge(ink,[[s*.165,1.243,.065,.093,.131],[s*.328,1.363,.079,.148,.199],
        [s*.611,1.427,.038,.089,.146],[s*.774,1.558,-.079,.001,.001]])
      .ridge(gold,[[s*.263,1.453,.169,.016,.018],[s*.391,1.503,.126,.027,.027],
        [s*.614,1.502,.062,.018,.02],[s*.778,1.567,-.075,.002,.003]]);
    for(let i=0;i<3;i++){
      const x=.40+i*.033,y=1.354-i*.103,z=.056-i*.051;
      b.ridge(i===1?patina:lacquer,[[s*x,y,z,.051,.106],[s*(x+.144),y-.013,z-.106,.072,.139],
        [s*(x+.251),y-.057,z-.164,.052,.091],[s*(x+.331),y-.022,z-.283,.003,.005]])
        .cut(gold,s*(x+.183),y-.023,z-.009,.054,.019,.023,-.36*s);
    }
    b.ridge(lacquer,[[s*.215,.762,.102,.094,.144],[s*.297,.56,.082,.121,.152],
      [s*.374,.33,.061,.106,.132],[s*.458,.166,.014,.003,.005]])
      .ridge(patina,[[s*.237,.668,.239,.033,.012],[s*.293,.531,.241,.052,.016],
        [s*.412,.253,.153,.003,.004]])
      .ridge(gold,[[s*.029,.686,.221,.012,.009],[s*.15,.618,.286,.013,.009],
        [s*.313,.664,.227,.015,.013],[s*.376,.709,.174,.004,.006]]);
  }
  b.hoop(gold,0,1.168,.261,.146,.016,0,0,12)
    .cut(lacquer,0,.485,.256,.127,.262,.053)
    .cut(rim,0,.493,.311,.039,.122,.008)
    .cut(ink,0,1.458,.168,.079,.092,.028)
    .step(patina,1.365,.099,.18,.169,.91);
  return b;
}
function trailingSash(){
  const b=new Foundry();
  // Local origin at the knot, in the rotating waist frame.
  for(const s of [-1,1]){
    const rise=s<0?.073:0;
    b.ridge(damson,[[s*.11,0,0,.091,.025],[s*.234,-.063,-.161,.127,.029],
      [s*.364,-.274,-.229,.113,.023],[s*.386,-.43,-.406,.079,.019],
      [s*.503,-.551+rise,-.633,.063,.013],[s*.601,-.694+rise,-.784,.002,.003]])
      .ridge(garnet,[[s*.174,-.041,.011,.032,.014],[s*.289,-.184,-.156,.054,.016],
        [s*.329,-.376,-.28,.048,.011],[s*.439,-.576+rise,-.547,.002,.004]]);
  }
  return b;
}
function wrist(){
  const b=new Foundry().step(lacquer,-.31,.58,.114,.091)
    .step(gold,-.521,.072,.13,.133).cut(ink,0,-.676,0,.111,.156,.109)
    .step(ink,-.231,.101,.134,.115).step(gold,-.187,.023,.129,.125)
    .step(patina,-.389,.16,.131,.168,.93).step(gold,-.307,.036,.162,.181);
  for(const s of [-1,1])b.ridge(lacquer,[[s*.141,-.189,.041,.002,.002],[s*.115,-.295,.06,.05,.08],
    [s*.103,-.487,.04,.035,.082],[s*.062,-.576,.065,.006,.012]]);
  return b;
}
function blade(){
  return new Foundry().step(gold,.036,.246,.043,.036)
    .box(lacquer,0,-.103,0,.07,.31,.069)
    .cut(rim,0,-.266,0,.056,.119,.056)
    .box(gold,0,.143,0,.37,.066,.09).cut(rim,0,.151,0,.095,.131,.127)
    .cut(ink,0,.937,0,.088,.822,.044)
    .box(rim,-.011,.714,0,.106,1.06,.046)
    .cut(ink,.03,.82,0,.051,.74,.043);
}
function orbShell(){
  const b=new Foundry().hoop(ink,0,0,0,.54,.092).hoop(gold,0,0,.075,.556,.028)
    .hoop(patina,0,0,-.12,.439,.061).hoop(rim,0,0,.102,.431,.016);
  for(let i=0;i<8;i++){
    const a=i*PI/4,x=Math.sin(a),y=Math.cos(a);
    const blade:Ridge[]=[],spine:Ridge[]=[];
    for(let j=0;j<6;j++){
      const u=j/5,h=.347+(i%2?.408:.558)*u,d=a-.36+.73*u*u,
        x0=h*Math.sin(d),y0=h*Math.cos(d),z=.112-.181*u,B=Math.sin(u*PI);
      blade.push([x0,y0,z,.011+.133*B,.018+.133*B]);
      spine.push([x0,y0,z+.013+.133*B,.004+.022*B,.005+.017*B]);
    }
    b.ridge(i%2?patina:lacquer,blade).ridge(i%2?gold:rim,spine)
      .cut(gold,.536*x,.536*y,.146,.039,.11,.036,-a)
      .cut(ink,.365*x,.365*y,-.05,.096,.133,.107,-a);
  }
  return b;
}
function eyeFrame(){
  const b=new Foundry().hoop(lacquer,0,0,0,.872,.034).hoop(gold,0,0,0,.877,.016,.41);
  for(let j=0;j<3;j++){
    const a=j*TAU/3;
    b.arc(rim,0,0,.021,.919,.012,a,1.527).arc(patina,0,0,.021,.955,.013,a+.19,1.527);
    for(let i=0;i<4;i++){
      const d=a+.075*i;
      b.cut(i===0?gold:patina,.926*Math.sin(d),.926*Math.cos(d),.021,.033,i===0?.133:.046,.056,-d);
    }
  }
  return b;
}
function lids(){
  const b=new Foundry()
  for(const s of [-1,1]){
    const lid:Ridge[]=[],line:Ridge[]=[];
    for(let j=0;j<=10;j++){
      const u=j/10,h=Math.sin(PI*u),x=.769*(2*u-1),y=s*.329*h,z=.411-.263*(1-h);
      lid.push([x,y,z,.008+.055*h,.004+.091*h]);
      line.push([x,y-.043*s*h,z+.061*h,.004+.009*h,.009+.027*h]);
    }
    b.ridge(ink,lid).ridge(gold,line);
  }
  return b;
}
function bodyOfStone(){
  const b=new Foundry();
  b.step(ink,12,8.75,3.43,3.54,.72).step(grout,16.4,7,2.91,4.87,.753)
    .step(gold,12.8,.63,3.76,3.57,.859).step(ink,13.43,.71,3.94,3.88,.8)
    .step(gold,13.99,.21,3.94,3.81,.85).step(marble,20.97,5.5,4.42,6.65,.71)
    .step(grout,23.69,1.07,6.18,4.97,.71).step(ink,24.84,2.3,2.95,1.98,.81)
    .step(gold,25.71,.36,2.58,2.69,.85)
    .step(marble,28.04,4.64,1.83,2.44,.856).step(ink,30.5,.68,2.69,2.51,.85)
    .step(gold,30.87,.26,2.67,2.67,.87).step(chalk,31.25,.6,2.54,2.41,.8)
    .box(ink,0,28.41,1.991,4.25,.83,.36).cut(gold,0,29.19,2.173,.47,2.12,.88)
    .cut(ink,0,20.95,3.64,3.34,4.01,1.152).hoop(gold,0,21.17,4.573,1.739,.217)
    .hoop(ink,0,21.17,4.599,1.45,.14).cut(gold,0,13.24,3.07,1.7,1.85,.52)
    .cut(grout,0,13.24,3.29,1.39,1.46,.5);
  for(const s of [-1,1]){
    for(let k=0;k<3;k++){
      b.box(k%2?chalk:marble,s*(1.96+.18*k),15.06+1.27*k,2.027+.214*k,3.38+.5*k,1.282,.737,0,.21*s,.163*s)
        .box(grout,s*(1.96+.18*k),14.614+1.27*k,2.058+.214*k,3.35+.47*k,.127,.862,0,.21*s,.163*s);
    }
    b.box(ink,s*4.535,11.02,0,2.739,4.93,5.07,0,0,.29*s)
      .box(marble,s*4.69,11.21,.114,2.753,4.81,5.09,0,0,.29*s)
      .box(gold,s*5.18,9.52,.125,2.805,.31,5.126,0,0,.29*s)
      .box(marble,s*1.88,9.28,3.27,2.87,5.48,1.15,0,.19*s,.107*s)
      .box(grout,s*1.88,10.82,3.842,2.79,.24,.287,0,.19*s,.107*s)
      .box(ink,s*.891,28.97,1.961,2.31,.459,.45,0,0,s*.193)
      .box(chalk,s*1.279,27.349,1.633,1.979,1.72,.771,0,.197*s,.26*s)
      .box(gold,s*2.336,28.64,.1,.573,6.6,2.321,0,0,-.139*s)
      .cut(ink,s*2.29,27.31,-.51,.982,3.761,1.272,.01)
      .cut(gold,s*3.664,21.863,2.333,2.288,3.29,1.177,.48*s)
      .box(chalk,3.74*s,21.224,2.973,3.023,3.8,.753,0,.318*s,-.19*s)
      .beam(grout,[.5*s,17.37,3.666],[5.067*s,21.476,3.02],.458,.321)
      .beam(gold,[1.71*s,22.72,3.974],[5.85*s,23.498,2.73],.212,.29);
    // Split temple cornices, jade-veined cheek mask and folded chest wings.
    b.ridge(ink,[[.09*s,30.62,.28,.43,2.18],[2.35*s,30.59,.27,.52,1.97],
      [3.91*s,30.81,.11,.285,1.16],[4.67*s,31.26,-.54,.021,.02]])
      .ridge(gold,[[.08*s,31.03,1.56,.091,.141],[2.19*s,31.04,1.55,.11,.216],
        [3.78*s,31.11,1.171,.08,.16],[4.71*s,31.33,-.53,.014,.017]])
      .ridge(patina,[[.36*s,29.68,2.09,.26,.25],[1.08*s,29.5,2.37,.352,.244],
        [2.46*s,29.76,1.77,.287,.271],[3.243*s,30.14,.739,.016,.02]])
      .ridge(ink,[[1.83*s,27.91,2.07,.411,.189],[1.94*s,26.65,1.931,.552,.27],
        [2.46*s,25.57,.54,.087,.103]])
      .ridge(chalk,[[.54*s,27.4,2.045,.17,.341],[.86*s,26.81,2.073,.28,.332],
        [1.71*s,26.24,1.63,.12,.24],[2.32*s,26.07,.43,.007,.012]])
      .ridge(gold,[[.22*s,23.85,3.63,.074,.17],[2.46*s,24.61,2.68,.164,.191],
        [4.62*s,24.95,1.69,.117,.121],[6.21*s,25.84,.47,.02,.02]])
      .ridge(ink,[[1.89*s,23.4,1.967,.91,.74],[3.81*s,24.17,1.574,1.01,1.14],
        [5.11*s,24.68,.652,.521,.986],[6.43*s,25.871,.1,.008,.015]])
      .ridge(patina,[[3.67*s,12.49,.38,.611,.801],[4.31*s,10.91,.862,.97,1.14],
        [5.13*s,8.13,.101,.72,1.03],[5.669*s,6.84,-.591,.078,.124]]);
    for(let j=0;j<4;j++){
      const x=s*(2.48+j*.49);
      b.cut(j%2?grout:gold,x,12.92,3.541-.183*j,.137,.272,.103)
        .cut(j%2?marble:grout,s*(1.43+j*.57),9.4-j*.22,3.941,.111,1.393,.08,.092*s)
        .cut(gold,s*(1+j*.343),19.48-.177*j,4.716-.287*j,.104,.121,.106);
    }
  }
  for(let j=0;j<12;j++){
    const a=j*TAU/12,h=j%3?.261:.652;
    b.cut(j%3?gold:rim,Math.sin(a)*2.03,21.17+Math.cos(a)*2.03,4.66,.11,h,.15,-a);
  }
  b.hoop(ink,0,21.17,4.407,2.062,.166)
    .cut(ink,0,26.78,2.08,.621,1.042,.4)
    .cut(gold,0,26.88,2.493,.186,.629,.09)
    .step(gold,31.66,.18,2.19,2.14,.79)
    .step(ink,31.832,.238,2.12,1.95,.78);
  return b;
}
function stoneArm(sign:number){
  const b=new Foundry().box(ink,0,-3.9,0,2.89,8.4,3.13)
    .box(marble,0,0,0,4.78,4.21,5.62).box(grout,0,1.824,0,5.05,.38,5.92)
    .box(chalk,0,2.302,0,5.33,.59,6.21).box(gold,0,-1.72,0,4.89,.368,5.79)
    .box(ink,0,-.25,2.811,2.75,2.75,.394,0,0,PI/4)
    .hoop(gold,0,-.245,3.063,1.238,.207)
    .box(chalk,0,-4.15,0,3.56,3.5,4.067)
    .box(gold,0,-5.66,0,3.63,.373,4.19)
    .cut(grout,0,-6.69,0,2.232,2.062,2.23);
  for(let j=0;j<3;j++){
    const y=2.12-1.62*j;
    b.ridge(j===1?marble:grout,[[1.54*sign,y-.22,.07,.83,2.91],
      [3.28*sign,y,-.36,.852,2.36],[4.12*sign,y+.34,-.64,.432,1.87],
      [5.023*sign,y+1.41,-1.418,.069,.051]])
      .ridge(j===1?patina:gold,[[2.07*sign,y+.071,2.658,.115,.18],
        [3.189*sign,y+.33,1.793,.121,.14],[4.159*sign,y+.553,1.291,.092,.15],
        [5.06*sign,y+1.465,-1.412,.019,.024]]);
  }
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    b.cut(rim,Math.sin(a)*1.61,Math.cos(a)*1.61-.245,2.893,.124,.233,.167,-a);
  }
  return b;
}
function stoneFist(){
  const b=new Foundry().box(ink,0,-4.01,0,3.192,7.53,3.668)
    .step(marble,-3.12,6.032,2.51,2.188).step(gold,-.365,.639,2.36,2.36)
    .step(grout,-5.56,.44,2.58,2.58).step(gold,-6.14,.265,2.59,2.59)
    .box(grout,0,-7.73,0,3.805,3.269,4.13);
  for(let i=0;i<4;i++)b.box(chalk,-1.525+i*1.013,-8.36,1.35,.915,2.83,2.076,.078);
  return b;
}
function foundation(){
  const b=new Foundry();
  for(const s of [-1,1]){
    b.box(ink,2.98*s,6,0,3.423,12,4.615)
      .box(marble,3.21*s,4.23,0,3.86,6.128,5.018,0,0,.039*s)
      .box(grout,3.08*s,.92,.73,4.48,1.76,7.112)
      .box(chalk,3.119*s,1.927,.79,4.28,.442,6.824)
      .box(ink,2.98*s,4.918,2.511,3.369,3.352,.684,0,0,PI*.25)
      .box(gold,2.98*s,4.917,2.723,2.913,2.902,.642,0,0,PI*.25)
      .box(marble,2.98*s,4.918,3.003,2.589,2.581,.609,0,0,PI*.25);
  }
  return b;
}
function corona(){
  const b=new Foundry().hoop(gold,0,0,0,9.131,.172,0,0,64).hoop(ink,0,0,0,8.716,.195,0,0,64);
  for(let i=0;i<36;i++){
    const a=i*TAU/36;
    b.cut(i%3?gold:rim,Math.sin(a)*9.348,Math.cos(a)*9.348,0,.161,i%3?.415:.871,.117,-a);
    if(i%3===0){
      b.arc(patina,0,0,.039,8.211,.104,a+.05,.42)
        .arc(rim,0,0,.261,8.05,.052,a+.03,.21)
        .cut(gold,Math.sin(a)*7.823,Math.cos(a)*7.823,0,.241,.97,.213,-a);
    }
  }
  return b;
}


/** Positions are feet (centre for an orb). 'target' is the moving world-space
 * anchor shared by lock-on, slash impacts, curved projectiles and the HUD. */
export class Enemy {
  readonly name:string;
  readonly height:number;
  readonly radius:number;
  readonly maxHealth:number;
  readonly maxPosture=100;
  readonly position:V3;
  readonly target=vec();
  readonly aim=vec();
  private readonly reach=vec();
  private readonly inward=new T.Quaternion();
  private readonly orient=new T.Quaternion();
  readonly model:T.Group;
  readonly rig:T.Group;
  readonly halo:T.Group;
  readonly arms:T.Group[]=[];
  readonly hands:T.Group[]=[];
  readonly weak:T.Mesh[]=[];
  readonly scar=new EnamelScar();
  readonly inlay=bodyMat(this.scar);
  readonly glow=glowMat(0xff4a1e,3);
  readonly fx:T.Group;
  readonly seals?:ColossusSeals;
  readonly beams:LightMesh[]=[];
  readonly sigils:V3[]=[];
  readonly seed:number;
  readonly slash?:ReturnType<typeof emberStroke>;
  readonly globe?:LightMesh;
  readonly tail?:LightMesh;
  readonly flare?:LightMesh;
  readonly boltDir=vec();
  readonly returnAim=vec();
  boltAge=-1;
  reflected=false;
  // Set only by a returning bolt hitting its own caster. CombatSystem
  // consumes this once, after all enemy physics substeps have resolved.
  reflectedImpact=false;
  alive=true;
  // Record the actual culling decision; an invisible model alone is not permission to show it.
  culledByRange=false;
  health:number;
  posture=100;
  telegraph=0;
  phase=1;
  heading=PI;
  mode:Mode='idle';
  attack:EnemyAttack='melee';
  timer=0;
  duration=0;
  cooldown=0;
  flash=0;
  recoil=0;
  repulsed=false;
  readonly blockedPoint=vec();
  private readonly impactGoal=vec();
  private readonly elbow=vec();
  private readonly pole=vec();
  alerted=0;
  cycle=0;
  hit=false;
  weakPoint=false;
  windHeading=PI;
  sweepRadius=0;
  attackSide=1;
  constructor(scene:T.Object3D,readonly id:string,readonly kind:EnemyKind,readonly home:V3,index:number){
    const big=kind==='boss',orb=kind==='orb';
    this.seed=1.93*index+.39;
    this.name=big?'上古镇殿巨傀':orb?'噬魂妖瞳':'上古机关傀儡';
    this.height=big?32:orb?1.6:2.04;
    this.radius=big?5.6:orb?.85:.59;
    this.health=this.maxHealth=big?1420:orb?57:82;
    this.cooldown=.65+(index%3)*.38;
    this.position=home.clone();
    this.target.copy(home);this.target.y+=big?21:orb?0:1.2;
    this.model=stage(scene);this.model.name=this.name+' '+id;
    this.model.position.copy(home);this.rig=stage(this.model);
    this.halo=stage(this.rig);
    this.fx=stage(scene);this.fx.name='印 · '+id;
    const mat=this.inlay,root=this.rig;
    if(big){
      ornament(this.model,'plinth',foundation,mat);
      ornament(root,'silica',bodyOfStone,mat);
      this.halo.position.set(0,22.8,-5.7);
      ornament(this.halo,'sunwheel',corona,mat);
      this.weak.push(gem(root,this.glow,0,21.17,4.63,1.14,1.52,1.12));
      this.weak.push(gem(root,this.glow,0,28.42,2.23,1.72,.28,.39));
      for(const sign of [-1,1]){
        const arm=stage(root,sign*7.25,21.81,0),fist=stage(arm,0,-6.78,0);
        this.arms.push(arm);this.hands.push(fist);
        ornament(arm,'stoneArm'+sign,()=>stoneArm(sign),mat);ornament(fist,'fist',stoneFist,mat);
        this.weak.push(gem(arm,this.glow,0,-.245,3.063,.87,1.01,.81));
      }
      const lightning=new Foundry();
      for(let i=0;i<15;i++){
        const p=(n:number):P3=>[Math.sin(n*2.7)*.98,n*3.8,Math.sin(n*7.72)*.89];
        lightning.beam(0xffffff,p(i),p(i+1),.3);
        if(i%3===1)lightning.beam(0xffffff,p(i+1),[p(i)[0]+2.9,p(i)[1]-1,p(i)[2]],.109);
      }
      const fork=lightning.bake();
      this.seals=new ColossusSeals(this.fx);
      for(let i=0;i<5;i++){
        this.beams.push(effect(this.fx,fork,0xffce72,5.4));
        this.sigils.push(vec());
      }
      this.globe=effect(this.fx,ray,0xff4f12,4.8);
      this.tail=effect(this.fx,ray,0xffce98,5.6);
      this.flare=effect(this.fx,tapered,0xffd273,1.85);
    }else if(orb){
      ornament(this.halo,'eye',orbShell,mat);
      const band=stage(root),lid=stage(root);this.arms.push(band,lid);
      ornament(band,'rotor',eyeFrame,mat);
      ornament(lid,'aperture',lids,mat);
      gem(lid,this.glow,0,0,.146,.338,.317,.25);
      gem(lid,mat,0,0,.38,.051,.246,.051);
      this.globe=effect(this.fx,coreGem,0xff3311,5);this.tail=effect(this.fx,tapered,0xff4122,3.4);
      this.globe.scale.setScalar(.24);
      this.globe.material.blending=T.NormalBlending;
      this.tail.material.opacity=.52;
      this.flare=effect(root,disk,0xff5122,3.8);
    }else{
      ornament(root,'robe',robe,mat);
      this.halo.position.set(0,.772,-.145);
      ornament(this.halo,'sash',trailingSash,mat);
      gem(root,this.glow,0,1.167,.311,.058,.13,.03);
      gem(root,this.glow,0,1.584,.179,.149,.021,.021);
      for(const sign of [-1,1]){
        const arm=stage(root,sign*.425,1.246,0);
        this.arms.push(arm);
        ornament(arm,'wrist',wrist,mat);
      }
      const hand=stage(this.arms[0],0,-.665,0);this.hands.push(hand);
      ornament(hand,'edge',blade,mat);gem(hand,this.glow,0,.908,.026,.053,.862,.027);
      this.flare=effect(hand,coreGem,0xff4218,2.48);
      this.flare.position.y=.934;this.flare.scale.set(.132,1,.122);
      this.slash=emberStroke(this.model);
    }
  }
  state(mode:Mode,duration=0){
    this.mode=mode;this.timer=this.duration=duration;this.repulsed=false;
    this.telegraph=mode==='wind'?.001:0;
  }
  cancelEffects(){
    for(const item of this.fx.children)item.visible=false;
    if(this.slash)this.slash.visible=false;
    if(this.flare)this.flare.visible=false;
    this.boltAge=-1;this.reflected=false;
  }
  /** Articulate the individual enamel plates; preserve the actual aim anchor
   * even while the colossus bends for a slam or loses its posture. */
  pose(t:number,p:Player){
    const big=this.kind==='boss',orb=this.kind==='orb';
    this.model.position.copy(this.position);this.model.rotation.y=PI-this.heading;
    const age=this.duration-this.timer,wind=ease(this.telegraph);
    const recoil=this.flash/.08,stun=this.mode==='stunned'?Math.sin(PI*age/this.duration)**.46:0;
    const wave=Math.sin(t*2.3+this.seed);
    this.inlay.emissive.setScalar(recoil*(this.repulsed?.48:.76));
    this.glow.color.setHex(big?(this.phase===3?0xff6d1c:0xffab29):0xff3216).lerp(big?BOSS_WARN:EMBER_WARN,wind)
      .multiplyScalar((big?3:2.3)+wind*3+.23*wave);
    const root=this.rig;
    if(big){
      this.seals!.update(this);
      const quake=this.mode==='quake';
      const lift=this.attack==='quake'?(this.mode==='wind'?Math.sin(wind*PI*.78)*(1-ease((wind-.77)/.23)):0):0;
      const kneel=(this.attack==='quake'?(quake?1-ease(age/1.15):ease((wind-.76)/.24)):0);
      const rise=this.attack==='thunder'?(this.mode==='thunder'?1-ease(age/.53):wind):0;
      root.position.y=wave*.115-4.76*kneel-3.89*stun;
      root.rotation.x=.025*kneel+.113*stun-recoil*.006;
      this.halo.rotation.z=t*(.055+.042*this.phase)+.19*wind;
      this.halo.position.y=22.8+.21*wave;
      for(let i=0;i<2;i++){
        this.arms[i].rotation.x=-.096-.053*wave-1.59*lift-2.66*rise+.097*kneel;
        this.arms[i].rotation.z=(i*2-1)*(.076+.27*rise+.26*lift);
        this.hands[i].rotation.x=-.178-.052*wave-.514*lift+.175*kneel;
      }
      const above=p.position.y-this.position.y;
      this.weakPoint=above>=16&&above<=36;
      if(above<7&&flatDist(p.position,this.position)<16){
        this.target.copy(this.position).addScaledVector(dir(this.heading),2.53);
        this.target.y+=2.28;
      }else{
        let socket=above>26?1:0;
        if(this.weakPoint&&socket===0){
          const x=p.position.x-this.position.x,z=p.position.z-this.position.z;
          const side=x*Math.cos(this.model.rotation.y)-z*Math.sin(this.model.rotation.y);
          if(Math.abs(side)>5.9)socket=side>0?3:2;
        }
        this.weak[socket].getWorldPosition(this.target);
      }
    }else if(orb){
      this.halo.rotation.z=t*1.19+this.seed+wind;
      this.arms[0].rotation.set(t*.54,t*1.16,0);
      const lid=this.arms[1],blink=sat(1-Math.abs((t+this.seed)%5.8-2)/.113);
      const dilate=wind>0?1+.31*wind:1-.91*blink;
      lid.scale.set(1+.078*wind,stun>.01?.21:dilate,1);
      lid.position.z=.07*wind;
      root.rotation.x=clamp(Math.atan2(this.position.y-p.position.y-1.2,flatDist(p.position,this.position)),-1.16,1.16);
      root.rotation.z=stun*1.23;
      root.scale.setScalar(1+.11*wind+.044*wave);
      this.flare!.visible=this.mode==='wind';
      this.flare!.scale.setScalar(1.31-.82*wind);
      this.target.copy(this.position);
    }else{
      // The damage test occurs at wind -> slash. Sweep through centre on
      // that exact frame, not 190 ms later, so a parry stops on contact.
      const striking=this.mode==='slash',drawing=this.mode==='wind';
      const release=sat((this.telegraph-.705)/.295);
      const repel=striking&&this.repulsed;
      const recoilArc=repel?Math.sin(PI*sat(age/.391))**.76:0;
      const cut=repel ? .5*(1-ease(age/.152)):striking?1-.5*(1-sat(age/.156))**2:.5*release*release;
      const end=striking?1-ease((age-.12)/.275):1;
      const brace=striking?end:ease(this.telegraph/.68);
      const side=this.attackSide,sweep=side*(1-2*cut)*1.114,tilt=.335*side;
      root.position.y=.081+.063*wave+.097*brace-.112*stun;
      this.halo.rotation.set(.063*wave+.14*brace+.27*recoil-.13*stun,
        .083*Math.sin(t*3.1+this.seed)-side*.32*brace+side*.58*cut*end,.037*wave);
      root.rotation.y=side*(.86*brace-1.93*cut*end);
      root.rotation.x=.071*brace+.43*stun+.239*cut*end-.087*recoil-.235*recoilArc;
      root.rotation.z=side*(.127*recoilArc+.047*stun);
      this.arms[1].rotation.z=.49*recoilArc;
      const arm=this.arms[0],hand=this.hands[0];
      arm.rotation.set(-.376-.07*wave,0,-.083);
      this.arms[1].rotation.x=-.092+.75*brace-.091*wave;
      hand.rotation.set(2.19,side*.21,.25);
      if(brace>.001){
        // Aim each articulated link in its own parent space. Avoid Euler
        // flips as alternating diagonal cuts pass the vertical meridian.
        const v=this.reach,q=this.orient,inv=this.inward.copy(root.quaternion).invert();
        const x=Math.sin(sweep),z=Math.cos(sweep);
        const goal=this.impactGoal.set(2.08*x*Math.cos(tilt),1.194+2.08*x*Math.sin(tilt),.103+2.08*z);
        const intercept=repel?1-ease(age/.139):0;
        if(intercept>0)goal.lerp(this.blockedPoint,intercept);
        goal.sub(root.position).applyQuaternion(inv).sub(arm.position);
        v.set(.23+.84*x,.22*x*side-.093,z).normalize().applyQuaternion(inv);
        if(intercept>0){
          // Project the articulated wrist onto the guard contact. The end
          // of a repelled stroke cannot continue through the hero's body.
          const distance=goal.length(),upper=.665,lower=1.749;
          if(distance>.05){
            const axis=this.elbow.copy(goal).multiplyScalar(1/distance);
            const pole=this.pole.set(-1,.42,-.13);
            pole.addScaledVector(axis,-pole.dot(axis)).normalize();
            const along=clamp((upper*upper+distance*distance-lower*lower)/(2*distance),-upper,upper);
            axis.multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
            v.lerp(axis.normalize(),intercept).normalize();
          }
        }
        arm.quaternion.slerp(q.setFromUnitVectors(DOWN,v),brace);
        v.copy(goal).applyQuaternion(inv.copy(arm.quaternion).invert()).sub(hand.position).normalize();
        hand.quaternion.slerp(q.setFromUnitVectors(UP,v),brace);
      }
      this.flare!.visible=drawing;
      this.flare!.material.opacity=.11+.59*wind;
      const slash=this.slash!;
      slash.visible=(striking&&age<(repel ? .026 : .226))||(drawing&&release>.32);
      if(slash.visible){
        slash.position.set(0,1.194,.103);
        slash.rotation.set(PI*.5,0,tilt,'ZXY');
        slash.rotateZ(PI*.5-sweep-.675*side);
        slash.material.uniforms.age.value=striking?sat(age/.226):0;
        slash.material.uniforms.pressure.value=repel?.62:striking?1:ease((release-.32)/.68);
        slash.scale.setScalar(repel?clamp(this.blockedPoint.z/1.91,.35,1.07):1.02+.142*cut);
      }
      this.target.copy(this.position);this.target.y+=root.position.y+1.16;
      this.scar.frame(root);
    }
  }
}

type Fragments={node:T.InstancedMesh;origin:V3;life:number;scale:number;remnant?:Enemy};
const chip=new T.Object3D();
const debrisShape=new T.OctahedronGeometry(.122);
const debrisMaterial=glowMat(0xffbe56,3.4);
const segment=new T.Line3(),closest=vec(),body=vec(),tailStart=vec();

export class EnemyManager {
  readonly enemies:Enemy[]=[];
  private heldFormationSentry:Enemy|null=null;
  /** Only the dedicated array lesson stages one idle sentry at its home.
   * Nothing about ordinary alert, motion, hit or damage is changed. */
  holdFormationSentry(e:Enemy|null){
    this.heldFormationSentry=e?.alive&&e.kind==='melee'&&this.enemies.includes(e)?e:null;
  }
  holdingFormationSentry(e:Enemy){return this.heldFormationSentry===e&&e.alive}
  private readonly shards:Fragments[]=[];
  private readonly boss?:Enemy;
  private elapsed=0;
  private readonly orbCover=new CombatCover();
  private readonly orbRay=new T.Ray();
  private readonly orbDelta=vec();
  private readonly orbEntry=vec();
  private readonly orbGroundA=vec();
  private readonly orbGroundB=vec();
  constructor(private readonly scene:T.Scene,private readonly world:Terrain,enabled=true,private readonly scriptedOrbFlight=false){
    if(!enabled)return;
    const spawn=(camp:number,kind:EnemyKind,x=0,z=0)=>{
      const [cx,cz]=GUARD_CAMPS[camp];
      const home=kind==='boss'?world.bossSite.clone():vec(cx+x,world.ground(cx+x,cz+z)+(kind==='orb'?5.15:0),cz+z);
      const n=this.enemies.length;
      const e=new Enemy(scene,'guardian-'+camp+'-'+n,kind,home,n);
      this.enemies.push(e);return e;
    };
    spawn(0,'melee',0,3);
    spawn(1,'melee',-4,3);spawn(1,'orb',5,-5);
    spawn(2,'melee',-5,3);spawn(2,'melee',6,-3);
    spawn(3,'orb',-6,0);spawn(3,'orb',6,-3);
    spawn(4,'melee',-6,4);spawn(4,'melee',6,4);spawn(4,'orb',0,-6);
    this.boss=spawn(5,'boss');
  }
  nearest(pos:V3,range:number){
    let best:Enemy|null=null,dist=range;
    for(const e of this.enemies){
      if(!e.alive)continue;
      const d=Math.min(e.position.distanceTo(pos),e.target.distanceTo(pos))-e.radius;
      if(d<=dist){dist=d;best=e}
    }
    return best;
  }
  cleared(x:number,z:number,radius:number){
    // Chasing a guardian out of its leash must never release a seal.
    return !this.enemies.some(e=>e.alive&&Math.hypot(e.home.x-x,e.home.z-z)<=radius);
  }
  markers():MapMarker[]{
    return this.enemies.filter(e=>e.alive).map(e=>({
      id:e.id,x:e.position.x,z:e.position.z,label:e.name,kind:e.kind==='boss'?'boss':'enemy',active:true
    }));
  }
  resetThreat(){
    for(const e of this.enemies){
      if(!e.alive)continue;
      e.cancelEffects();e.reflectedImpact=false;e.scar.reset();e.state('idle');e.posture=e.maxPosture;e.alerted=e.flash=e.recoil=0;
      e.position.copy(e.home);e.target.copy(e.home);e.target.y+=e.kind==='boss'?21:e.kind==='orb'?0:1.22;
      e.heading=PI;e.model.position.copy(e.position);e.cooldown=.95;e.hit=false;e.weakPoint=false;
    }
  }
  damage(e:Enemy,amount:number,posture:number,stroke=0){
    if(!e.alive||!Number.isFinite(amount)||!Number.isFinite(posture))return;
    const big=e.kind==='boss',broken=e.mode==='stunned';
    e.health=Math.max(0,e.health-Math.max(0,amount)*(broken?1.35:1)*(e.weakPoint?1.55:1));
    e.flash=.08;e.alerted=6;
    e.inlay.emissive.setScalar(.83);
    if(e.kind==='melee'&&stroke){e.scar.stamp(stroke);e.scar.frame(e.rig)}
    e.recoil=big?0:Math.min(4.3,.91+.047*Math.max(0,posture));
    if(e.health<=0){
      const remnant=e.kind==='melee'&&e.model.visible?e:undefined;
      e.alive=false;e.state('dead');e.cancelEffects();e.model.visible=!!remnant;e.posture=0;
      // Hold the contact through hitstop. Break up the visible surface
      // only *after* the player's blade has exited the silhouette.
      const cloud=new T.InstancedMesh(debrisShape,debrisMaterial,big?282:37);
      cloud.visible=!remnant;cloud.frustumCulled=false;this.scene.add(cloud);
      if(remnant){
        // Hide the separate blade inlay at contact so it cannot survive
        // as a bright orphan line in the disintegrating silhouette.
        remnant.hands[0].children.forEach(o=>{if(o instanceof T.Mesh&&o.material===remnant.glow)o.visible=false});
        remnant.model.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=false});
      }
      this.shards.push({node:cloud,origin:e.position.clone(),life:0,scale:big?12:1,remnant});
      if(big){
        e.flare!.visible=true;e.flare!.scale.set(2.61,510,2.61);
        e.flare!.position.copy(e.home);e.flare!.position.y+=255;
      }
      return;
    }
    if(broken)return;
    e.posture=Math.max(0,e.posture-Math.max(0,posture)*(big?.34:1));
    if(e.posture===0){
      e.state('stunned',big?2.31:1.46);e.cooldown=.44;
      if(e.kind!=='orb')e.cancelEffects();
    }
  }
  private scatter(dt:number){
    for(let n=this.shards.length-1;n>=0;n--){
      const sh=this.shards[n],big=sh.scale>1;
      sh.life+=dt;
      const e=sh.remnant;
      if(e&&e.model.visible){
        const k=sat(sh.life/.235),lift=k*(2-k);
        e.model.position.set(sh.origin.x-.42*lift*Math.sin(e.heading),
          sh.origin.y+.093*Math.sin(PI*k),sh.origin.z+.42*lift*Math.cos(e.heading));
        e.rig.rotation.x-=.97*dt*(1-k);
        e.inlay.emissive.setScalar(.83*(1-ease(sh.life/.081)));
        e.scar.breakup.value=ease((sh.life-.042)/.188);
        e.scar.frame(e.rig);
        const light=1-ease((sh.life-.042)/.113);
        e.glow.color.setRGB(2.4*light,.59*light,.034*light);
        e.model.visible=k<1;
      }
      if(e&&sh.life<.066)continue;
      sh.node.visible=true;
      const f=(sh.life-(e ? .066 : 0))/(big?3.76:.85);
      if(f>=1){sh.node.removeFromParent();sh.node.dispose();this.shards.splice(n,1);continue}
      for(let i=0;i<sh.node.count;i++){
        const a=i*2.39996,rad=sh.scale*((e ? .31 : .14)+f*1.62)*(.6+.4*Math.sin(i*43.214));
        chip.position.copy(sh.origin);
        chip.position.x+=Math.sin(a+f)*rad;chip.position.z+=Math.cos(a+f)*rad;
        chip.position.y+=sh.scale*(.04+(i%21)/21*(big?2.56:1.85)+f*(3.61+Math.sin(i))-4.86*f*f);
        chip.rotation.set(a+f*11,a*2,f*16);
        const size=Math.max(.001,1-ease(f))*(big?4.7:1)*(.66+.39*Math.cos(i));
        if(e){
          chip.position.x-=.31*Math.sin(e.heading);chip.position.z+=.31*Math.cos(e.heading);
          // Let little flecks detach from the front rather than popping
          // a column of unscaled golden rhombi on the final contact frame.
          const v=ease((sh.life-.051-(i%21)*.0058)/.086);
          chip.scale.set(.227*size*v,.67*size*v,.305*size*v);
        }else chip.scale.setScalar(size);
        chip.updateMatrix();sh.node.setMatrixAt(i,chip.matrix);
      }
      sh.node.instanceMatrix.needsUpdate=true;
    }
    const beam=this.boss?.flare;
    if(beam&&!this.boss?.alive)beam.material.opacity=.18+.034*Math.sin(this.elapsed*1.86);
  }
  private pointAt(e:Enemy,p:Player,rate:number,dt:number){
    e.heading=angle(e.heading+clamp(angle(yawTo(e.position,p.position)-e.heading),-rate*dt,rate*dt));
  }
  private release(e:Enemy,time:number){
    if(!e.alive||e.mode==='stunned')return;
    e.state('recover',time);
    if(e.kind==='boss')e.cancelEffects();
  }
  private orbObstructed(a:V3,b:V3){
    const colliders=this.world.colliders;
    if(!colliders||!this.world.terrain)return false;
    // ground(x,z) reports the highest walkable floor, even an overhead
    // gate roof. Slabs block the orb only where it meets their real box.
    // Keep the small clearance already used by this bolt for terrain.
    if(mountainBlocks(this.world,this.orbGroundA.copy(a).addScaledVector(UP,.18),
      this.orbGroundB.copy(b).addScaledVector(UP,.18)))return true;
    const length=this.orbDelta.subVectors(b,a).length();
    if(length<1e-5)return false;
    this.orbCover.refresh(colliders,this.elapsed);
    this.orbRay.set(a,this.orbDelta.divideScalar(length));
    const cell=(n:number)=>Math.floor(n/16);
    const endX=cell(Math.max(a.x,b.x)),endZ=cell(Math.max(a.z,b.z));
    for(let x=cell(Math.min(a.x,b.x));x<=endX;x++)for(let z=cell(Math.min(a.z,b.z));z<=endZ;z++){
      const boxes=this.orbCover.columns.get(x*2048+z);
      if(!boxes)continue;
      for(const box of boxes){
        if(box.containsPoint(a))return true;
        const p=this.orbRay.intersectBox(box,this.orbEntry);
        if(p&&p.distanceToSquared(a)<=length*length+1e-9)return true;
      }
    }
    return false;
  }
  private bolt(e:Enemy,dt:number,p:Player,hit:Impact){
    if(e.boltAge<0)return;
    const sphere=e.globe!,tail=e.tail!;
    e.boltAge+=dt;
    const start=sphere.position;
    segment.start.copy(start);
    const target=e.reflected?e.target:body;
    if(e.reflected)e.boltDir.subVectors(target,start).normalize();
    start.addScaledVector(e.boltDir,dt*(e.reflected?28:10.5));
    segment.end.copy(start);segment.closestPointToPoint(target,true,closest);
    // The formation lesson's intercept and returning parry keep their
    // own existing flight/receipt, not the ordinary hostile-cover rule.
    const ordinary=!e.reflected&&!this.scriptedOrbFlight&&!!this.world.terrain&&!!this.world.colliders;
    const reaches=target.distanceToSquared(closest)<1.07;
    // A player in front of a wall can be hit first. A bulging hit sphere
    // on its far side must not be mistaken for an exposed player.
    const reachesOpen=reaches&&(!ordinary||!this.orbObstructed(segment.start,target));
    if(ordinary&&!reachesOpen&&this.orbObstructed(segment.start,segment.end)){
      e.cancelEffects();
      return;
    }
    if(!e.reflected)this.onIncomingOrbSweep?.(segment.start,segment.end);
    // Do not draw a tail beyond the actual travelled distance. On a
    // reversal that would otherwise cross both the shield and the hand.
    const travelled=e.boltAge*(e.reflected?28:10.5);
    tail.visible=travelled>.22;
    if(tail.visible)pointRod(tail,tailStart.copy(start).addScaledVector(e.boltDir,-Math.min(travelled,e.reflected?2.33:1.28)),start,e.reflected?.096:.118);

    sphere.rotation.set(e.boltAge*4,e.boltAge*6,0);
    if(reachesOpen){
      if(e.reflected){this.damage(e,68,100);e.reflectedImpact=true;e.cancelEffects();return}
      if(hit(14,e,'orb')==='parry'){
        e.reflected=true;e.boltAge=0;tail.visible=false;
        e.boltDir.subVectors(e.target,start).normalize();
        sphere.material.color.setRGB(1.7,4.87,4.69);tail.material.color.copy(sphere.material.color);
        return;
      }
      e.cancelEffects();
    }else if(e.boltAge>5.8||!ordinary&&start.y<this.world.ground(start.x,start.z)-.18)e.cancelEffects();
  }
  /** A real, intact strand stops footwork, not facing, attacks or timers. */
  silkBound?:(e:Enemy)=>boolean
  private sentry(e:Enemy,dt:number,t:number,p:Player,hit:Impact){
    const bound=this.silkBound?.(e)
    const orb=e.kind==='orb',pos=e.position,from=flatDist(pos,p.position),y=Math.abs(p.position.y-pos.y);
    const leash=flatDist(e.home,p.position);
    const chase=leash<(orb?42:31)&&y<(orb?33:6.4)&&(from<(orb?31:20)||e.alerted>0);
    if(chase)e.alerted=Math.max(e.alerted,2);
    if(e.recoil>.01){
      if(!bound)pos.addScaledVector(dir(e.heading),-dt*e.recoil);
      e.recoil*=Math.exp(-13*dt);
    }
    if(e.mode==='wind'){
      e.telegraph=sat(1-e.timer/e.duration);
      if(e.timer<=0){
        if(orb){
          e.globe!.visible=e.tail!.visible=true;
          e.globe!.material.color.setRGB(4.95,.17,.032);e.tail!.material.color.copy(e.globe!.material.color);
          e.globe!.position.copy(e.position);
          e.boltDir.subVectors(body,e.position).normalize();
          if(e.boltDir.lengthSq()<.1)e.boltDir.copy(UP);
          e.boltAge=0;e.reflected=false;
          e.cooldown=2.55;this.release(e,.54);
        }else{
          e.state('slash',.398);e.hit=true;
          if(from<3.96&&y<2.14&&(from<.8||Math.abs(angle(yawTo(e.position,p.position)-e.heading))<1.18)){
            const blocked=hit(16,e,'melee')==='parry';
            e.repulsed=blocked&&e.alive&&e.posture>0;
            if(e.repulsed){
              const localYaw=PI-e.heading,dx=p.position.x-pos.x,dz=p.position.z-pos.z;
              const k=Math.max(.19,1-.84/Math.max(.01,from));
              e.blockedPoint.set(k*(dx*Math.cos(localYaw)-dz*Math.sin(localYaw)),
                1.22+p.position.y-pos.y,k*(dz*Math.cos(localYaw)+dx*Math.sin(localYaw)));
            }
          }
        }
      }
    }else if(e.mode==='slash'){
      if(!bound&&!e.repulsed&&from>1.65&&e.timer>.29)pos.addScaledVector(dir(e.heading),dt*5.4);
      if(e.timer<=0){this.release(e,.66);e.cooldown=.92}
    }else if(e.mode==='idle'){
      const dest=e.returnAim.copy(e.home);
      if(chase){
        this.pointAt(e,p,orb?6.4:5.2,dt);
        if(orb){
          const a=e.seed+t*.38;
          dest.x+=5.6*Math.sin(a);dest.z+=4.86*Math.cos(a);
        }else{
          dest.copy(p.position).addScaledVector(dir(e.heading),-1.85);
          if(from<1.3)dest.copy(pos).addScaledVector(dir(e.heading),-1);
        }
        if(e.cooldown<=0&&(orb?e.boltAge<0&&from<35:from<3.04&&y<1.81&&Math.abs(angle(yawTo(pos,p.position)-e.heading))<.64)){
          e.attack=orb?'orb':'melee';e.attackSide=e.cycle++%2?-1:1;e.state('wind',.45);
        }
      }else{
        dest.x+=2.1*Math.sin(e.seed+t*.66);dest.z+=2*Math.cos(e.seed+t*.48);
        const a=yawTo(pos,dest);
        e.heading=angle(e.heading+clamp(angle(a-e.heading),-dt*2.8,dt*2.8));
      }
      const distance=flatDist(pos,dest);
      if(!bound&&distance>.01){
        const step=Math.min(1,dt*(chase?(orb?3.64:4.13):2.17)/distance);
        pos.x+=(dest.x-pos.x)*step;pos.z+=(dest.z-pos.z)*step;
      }
    }
    if(!e.alive)return;
    const away=flatDist(e.home,pos);
    if(away>17)pos.lerp(e.home,1-17/away);
    const y0=this.world.ground(pos.x,pos.z);
    pos.y=orb?Math.max(y0+1.91,e.home.y+Math.sin(t*1.41+e.seed)*.64):y0;
    if(!orb&&constrainBodies(p,e))pos.y=this.world.ground(pos.x,pos.z);
    if(orb)this.bolt(e,dt,p,hit);
  }

  private choose(e:Enemy,p:Player){
    const rotation:EnemyAttack[][]=[['quake','laser','thunder'],['thunder','quake','laser','thunder'],['laser','thunder','quake','laser','thunder']];
    const set=rotation[e.phase-1];
    e.attack=set[e.cycle++%set.length];
    if(e.attack==='quake'&&p.position.y-e.position.y>6)e.attack='thunder';
    e.attackSide=e.cycle%2?1:-1;
    e.state('wind',e.attack==='thunder'?1.22:e.attack==='laser'?.99:.91);
    e.hit=false;e.windHeading=yawTo(e.position,p.position);
    e.aim.copy(body);e.sweepRadius=0;
    // Freeze the strike locations before casting, so movement beats the tell.
    for(let i=0;i<e.sigils.length;i++){
      const at=e.sigils[i].copy(p.position);
      if(i){
        const a=e.windHeading+(i-1)*PI/2;
        at.addScaledVector(dir(a),7.46);
      }
      at.y=this.world.ground(at.x,at.z);
    }
  }
  private colossus(e:Enemy,dt:number,t:number,p:Player,hit:Impact){
    const d=flatDist(e.position,p.position),y=p.position.y-e.position.y;
    e.phase=e.health/e.maxHealth>.66?1:e.health/e.maxHealth>.33?2:3;
    if(e.mode==='idle'){
      if(d>100||Math.abs(y)>76)return;
      this.pointAt(e,p,2.3,dt);
      if(e.cooldown<=0&&(d<73||e.alerted>0))this.choose(e,p);
      return;
    }
    if(e.mode==='recover'||e.mode==='stunned')return;
    let wind=e.mode==='wind';
    if(wind){
      e.telegraph=sat(1-e.timer/e.duration);
      if(e.timer<=0){
        const cast=e.attack;
        if(cast!=='thunder'&&cast!=='laser'&&cast!=='quake')return;
        e.state(cast,cast==='quake'?1.76:cast==='laser'?1.67:.54);
        e.cancelEffects();wind=false;
      }
    }
    const progress=sat(1-e.timer/e.duration),intensity=.34+.52*progress+.11*Math.sin(t*23);
    const power=e.phase-1;
    if(e.attack==='quake'){
      if(!wind){
        const prev=e.sweepRadius,r=2+progress*(64+10*power);
        e.sweepRadius=r;
        const wave=e.globe!;
        wave.visible=true;wave.position.copy(e.position);wave.position.y+=.44;
        wave.scale.set(r,.84,r);wave.material.opacity=.077*(1-progress);
        if(!e.hit&&d>prev-1.48&&d<r+1.06&&y<1.22&&y>-3.6){
          e.hit=true;hit(26+power*4,e,'quake');
        }
      }
    }else if(e.attack==='laser'){
      // Sweep across a frozen chord, not through the player's live position.
      const bias=e.attackSide*1.06*(wind?-1:2*progress-1);
      const a=e.windHeading+bias;
      e.heading=a;
      const f=dir(a),origin=e.position.clone().addScaledVector(f,2.18);
      origin.y+=28.47;
      const range=Math.max(4,flatDist(e.position,e.aim));
      const at=e.position.clone().addScaledVector(f,range);at.y=e.aim.y;
      const end=at.sub(origin).normalize().multiplyScalar(137).add(origin);
      const shaft=e.globe!,spine=e.tail!;
      shaft.visible=true;spine.visible=!wind;
      pointRod(shaft,origin,end,wind?.132:1.04);
      pointRod(spine,origin,end,.286);
      shaft.material.opacity=wind?intensity:.31+.04*Math.cos(t*24);
      if(!wind&&!e.hit){
        segment.set(origin,end);segment.closestPointToPoint(body,true,closest);
        if(closest.distanceToSquared(body)<2.57){e.hit=true;hit(22+power*4,e,'laser')}
      }
    }else if(e.attack==='thunder'){
      const count=1+2*power,r=3.28+.23*power;
      let inStrike=false;
      for(let i=0;i<count;i++){
        const at=e.sigils[i],bolt=e.beams[i];
        if(wind){
          bolt.visible=false;
        }else{
          bolt.visible=true;bolt.position.copy(at);
          bolt.rotation.y=i+t*1.32;bolt.material.opacity=1-ease(progress);
          bolt.scale.set(1+.22*Math.sin(t*62),1.43,1);
          if(flatDist(at,p.position)<r&&p.position.y-at.y<81)inStrike=true;
        }
      }
      // The afterglow is cosmetic. Evading on the impact frame evades it all.
      if(!wind&&!e.hit){e.hit=true;if(inStrike)hit(24+power*5,e,'thunder')}
    }
    if(!wind&&e.timer<=0)this.release(e,1.13-.219*power);
  }
  // Treat the giant as a tapered, non-grabbable column. Keep tangent speed,
  // never cancel the vertical component of a flight or a plunging attack.
  private bodyContact(p:Player,dt:number){
    const e=this.boss;
    if(!e?.alive||p.health<=0)return;
    const x=p.position.x-e.position.x,z=p.position.z-e.position.z;
    if(x*x+z*z>=36)return;
    const y=p.position.y-e.position.y;
    if(y<-2||y>=32)return;
    const r=6-1.8*ease((y-11)/9)-1.63*ease((y-24)/5);
    const d=Math.hypot(x,z);
    if(d>=r)return;
    const nx=d>.001?x/d:Math.sin(e.heading),nz=d>.001?z/d:-Math.cos(e.heading);
    // Soft, bounded separation, including loading a saved position inside.
    const push=Math.min(36*dt,(r-d)*(1-Math.exp(-29*dt)));
    p.position.x+=nx*push;p.position.z+=nz*push;
    const v=p.velocity;
    if(v){
      const into=Math.min(0,v.x*nx+v.z*nz);
      v.x-=nx*into;v.z-=nz*into;
    }
  }
  /** Read-only callback with reused vectors; consume within this substep. */
  onIncomingOrbSweep?: (from:V3,to:V3)=>void
  update(dt:number,t:number,p:Player,onHit:Impact){
    if(!Number.isFinite(dt)||dt<=0)return;
    this.elapsed=t;
    // Substep fast beam/bolt crossings, including after a slow browser frame.
    const steps=Math.max(1,Math.ceil(Math.min(dt,.3)*60)),h=Math.min(dt,.3)/steps;
    this.bodyContact(p,Math.min(dt,.3));
    body.copy(p.position);body.y+=1.16;
    for(const e of this.enemies){
      if(!e.alive)continue;
      const far=e.home.distanceToSquared(p.position)>145*145;
      e.model.visible=!far||e.kind==='boss';
      e.culledByRange=!e.model.visible;
      e.scar.cut.w=Math.max(0,e.scar.cut.w-Math.min(.3,dt)/.362);
      if(far&&e.mode==='idle'&&e.boltAge<0&&e.flash===0)continue;
      if(this.holdingFormationSentry(e)){
        // Walking right up to it or actually hitting it starts the normal
        // spar. Reading the HUD from the entrance is not provocation.
        if(e.alerted>0||flatDist(e.position,p.position)<=6.5)this.heldFormationSentry=null;
        else{e.pose(t,p);continue;}
      }
      for(let i=0;i<steps&&e.alive;i++){
        e.timer=Math.max(0,e.timer-h);
        e.cooldown=Math.max(0,e.cooldown-h);e.alerted=Math.max(0,e.alerted-h);e.flash=Math.max(0,e.flash-h);
        if(e.mode==='stunned'&&e.timer<=0){e.posture=100;e.state('recover',.24)}
        if(e.mode==='recover'&&e.timer<=0)e.state('idle');
        if(!e.alerted&&e.mode==='idle')e.posture=Math.min(e.maxPosture,e.posture+h*11.4);
        if(e.kind==='boss')this.colossus(e,h,t,p,onHit);
        else this.sentry(e,h,t,p,onHit);
      }
      if(e.alive)e.pose(t,p);
    }
    this.scatter(dt);
  }
}

