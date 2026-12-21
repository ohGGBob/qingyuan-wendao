import * as T from 'three';
import {seedGenerator, texture} from '../CanonAtelier';

type Sample=(x:number,z:number)=>number;
type Point=T.Vector3;
type RNG=ReturnType<typeof seedGenerator>;
type Shade=number|T.Color;
export interface RetreatGardenDetail {
 readonly root:T.Group;
 update(timeSeconds:number):void;
 dispose():void;
}
const {abs,cos,sin,hypot,PI,max,min,pow,floor}=Math;
const {smoothstep}=T.MathUtils, tau=2*PI;
const tint=(shade:Shade)=>typeof shade==='number'?new T.Color(shade):shade.clone();
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);

/*
 * A single six-patch cutout atlas. Pine fans are painted from horizontal
 * wood out, fronds from the foot up. All the paint is confined to loading
 * this little garden; there are no assets to fetch or per-frame repaints.
 */
function paintLeaves(){
 return texture(1536,768,c=>{
  const r=seedGenerator(308572);
  function lance(x:number,y:number,u:number,v:number,w:number,color:string|CanvasGradient){
   const n=max(.1,hypot(u,v)),a=-v*w/n,b=u*w/n;
   c.fillStyle=color;c.beginPath();c.moveTo(x,y);
   c.quadraticCurveTo(x+u*.42+a,y+v*.42+b,x+u,y+v);
   c.quadraticCurveTo(x+u*.65-.67*a,y+v*.65-.67*b,x,y);c.fill();
  }
  function stem(x:number,y:number,a:number,b:number,u:number,v:number,w:number,hue:string|CanvasGradient){
   c.strokeStyle=hue;c.lineWidth=w;c.beginPath();c.moveTo(x,y);
   c.quadraticCurveTo(a,b,u,v);c.stroke();
  }
  const gray=(n:number)=>'rgb('+[n|0,(n*1.016)|0,(n*.918)|0].join(',')+')';
  const begin=(i:number)=>{
   c.save();c.translate((i%3)*512,floor(i/3)*384);c.beginPath();c.rect(5,5,502,374);c.clip();
  };
  begin(0);
  for(let j=0;j<7;j++){
   const x1=257+(j-3)*61+r(-17,17),y1=96+abs(j-3)*31+r(-17,16);
   stem(255,379,x1,300,x1,y1,6,'#67503c');
   for(let i=0;i<23;i++){
    const fx=r(-47,47),x=x1+fx,y=y1+r(-28,49)+.017*fx*fx;
    stem(x1,y1+67,x,y+29,x,y,2,'#4a4133');
    const k=r(126,191)+.41*(146-y);
    for(let l=0;l<22;l++){
     const a=r(-1.38,1.38)+fx*.004,h=r(18,49);
     lance(x,y,sin(a)*h,-cos(a)*h,r(2.8,6.3),gray(k+r(-26,43)+23*cos(a)));
    }
   }
  }
  c.restore();
  begin(1);
  for(let j=-4;j<=4;j++){
   const x0=r(230,276),u=j*47+r(-13,14),h=r(256,339)-abs(j)*48,sag=r(16,42)+abs(j)*21;
   const grad=c.createLinearGradient(x0,378,x0+u,386-h-sag);
   grad.addColorStop(0,'#314130');grad.addColorStop(.46,'#8caa74');grad.addColorStop(1,'#ffeba5');
   stem(x0,378,x0+u*.31,378-h*.65-sag*1.7,x0+u,378-h,3.6,grad);
   const p=(t:number)=>[x0+u*t*(.62+.38*t),378-h*t-(.30*h+3.4*sag)*t*(1-t)];
   for(let i=0;i<=12;i++)for(const s of [-1,1]){
    const f=.12+i*.069+s*.009,[x,y]=p(f),[a,b]=p(f+.03);
    const angle=Math.atan2(b-y,a-x)+s*(1.05-f*.50),n=(.24+.76*sin(PI*f))*r(34,55);
    lance(x,y,n*cos(angle),n*sin(angle),n*.29,grad);
   }
  }
  c.restore();
  begin(2);
  for(let j=0;j<81;j++){
   const x=r(129,370),h=r(95,316),u=x*.68-166+r(-96,87);
   const grad=c.createLinearGradient(x,382,x,382-h);
   grad.addColorStop(0,'#28382e');grad.addColorStop(.47,gray(r(80,176)));grad.addColorStop(1,gray(r(186,250)));
   const end=382-h+.56*abs(u);
   c.fillStyle=grad;c.beginPath();c.moveTo(x,384);
   c.quadraticCurveTo(x+u*.122-10,380-h*.83,x+u,end);
   c.quadraticCurveTo(x+u*.122+7,380-h*.8,x+5,384);c.fill();
   if(j%6===0){
    stem(x+u,end,x+u+12,end-18,x+u+18,end-51,2.1,'#cbbd8a');
    for(let p=0;p<6;p++)lance(x+u+p*3,end-p*7,p%2===0?9:-7,-11,3.9,'#f3dba1');
   }
  }
  c.restore();
  begin(3);
  for(let j=0;j<18;j++){
   const x=r(104,421),y=r(47,258),x0=r(211,301),h=383-y;
   stem(x0,383,x-24,383-h*.43,x,y,3.2,'#a08c52');
   for(let k=0;k<5;k++){
    const f=k*.139+.06,u=x0+2*(x-x0-24)*f*(1-f)+(x-x0)*f*f,v=383-h*f*(.86+.14*f);
    lance(u,v,(k%2===1?-1:1)*r(17,49),r(-37,9),r(8,12),'#809a61');
   }
   for(let p=0;p<5;p++){
    const a=tau*p/5+.36*j;
    lance(x,y,17*cos(a),12*sin(a),13,j%3===0?'#e09c67':'#fff3c3');
   }
   c.fillStyle='#cf7737';c.beginPath();c.arc(x,y,3.92,0,tau);c.fill();
  }
  c.restore();
  // Clusters of copper-tipped star leaves and fine young bamboo.
  for(const tile of [4,5]){
   begin(tile);
   for(let branch=0;branch<11;branch++){
    const u=r(59,461),v=r(72,236);
    stem(254,382,282+(u-262)*.65,236,u,v,r(2.1,4.7),'#695547');
    for(let j=0;j<(tile===4?26:12);j++){
     const x=u+r(-49,47),y=v+r(-42,65),a=r(0,PI),tone=r(119,234)+.17*(121-y);
     if(tile===4)for(let i=-2;i<=2;i++){
      const b=a+i*.73,l=23-abs(i)*3;
      lance(x,y,cos(b)*l,sin(b)*l,8,gray(tone));
     }else{
      const k=.7+1.73*(x/512)+r(-.31,.43),l=r(42,112);
      lance(x,y,cos(k)*l,sin(k)*l,l*.13,gray(tone));
     }
    }
   }
   c.restore();
  }
 },{willReadFrequently:true});
}

// Small depth-writing cutouts rather than transparent billboard layers.
// Both material passes use the same atlas coordinates and anchored gusts.
class Sprigs{
 private readonly matrices:T.Matrix4[]=[];
 private readonly colors:T.Color[]=[];
 private readonly patches:number[]=[];
 readonly clock={value:0};
 put(tile:number,p:Point,w:number,h:number,yaw:number,tilt:number,roll:number,color:Shade){
  this.matrices.push(new T.Matrix4().compose(p,new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,roll,'YXZ')),vec(w,h,w)));
  this.colors.push(tint(color));this.patches.push(tile);
 }
 batch(){
  const needle=paintLeaves();
  const geo=new T.PlaneGeometry(1,1,2,2).translate(0,.5,0);
  geo.setAttribute('spray',new T.InstancedBufferAttribute(new Float32Array(this.patches),1));
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,map:needle,alphaTest:.395});
  const depth=new T.MeshDepthMaterial({map:needle,alphaTest:.395,side:T.DoubleSide,depthPacking:T.RGBADepthPacking});
  for(const m of [mat,depth]){
   m.customProgramCacheKey=()=>m===depth?'retreat-cutout-shadows-1':'retreat-cutout-leaves-1';
   m.onBeforeCompile=shader=>{
    shader.uniforms.windMoment=this.clock;
    shader.vertexShader='uniform float windMoment; attribute float spray; varying vec2 leafFace;\n'+shader.vertexShader
     .replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #ifdef USE_MAP
       vMapUv = (uv+vec2(mod(spray,3.),1.-floor(spray/3.)))/vec2(3.,2.);
      #endif
     `)
     .replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 birth=instanceMatrix[3].xyz;
      float phase=dot(birth.xz,vec2(.77,.42))-.94*windMoment;
      float flick=.68*sin(phase)+.32*cos(phase*1.93+uv.x*1.91+windMoment*.44);
      float tip=smoothstep(.025,.985,uv.y);
      transformed.z+=(flick*tip+(1.-4.*position.x*position.x)*.58*tip)*(.048+.006*spray);
      transformed.x+=.026*tip*flick;
      leafFace=vec2(tip,spray);
     `);
    if(m!==depth)shader.fragmentShader='varying vec2 leafFace;\n'+shader.fragmentShader
     .replace('#include <opaque_fragment>',`
      float slope=.53+leafFace.x*.49;
      vec3 sky=vec3(.45,.55,.63);
      vec3 luster=vec3(.58,.33,.13)*pow(leafFace.x,3.);
      outgoingLight=outgoingLight*.44 + diffuseColor.rgb*slope*(sky+luster);
      outgoingLight+=vec3(.049,.11,.14)*smoothstep(8.,35.,1./gl_FragCoord.w);
      #include <opaque_fragment>
     `);
   };
  }
  const mesh=new T.InstancedMesh(geo,mat,this.matrices.length);
  mesh.name='亭野 · 松针、蕨羽、芒穗和野花';mesh.castShadow=mesh.receiveShadow=true;
  this.matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,this.colors[i])});
  mesh.customDepthMaterial=depth;mesh.computeBoundingSphere();mesh.boundingSphere!.radius+=.54;
  return {mesh,dispose(){mesh.dispose();geo.dispose();mat.dispose();depth.dispose();needle?.dispose()}};
 }
}

const stoneNoise=`
 varying vec3 vLocalBank;
 varying float vBank;
 float grain(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1094,.1117,.1328));
  a+=dot(a,a.yxz+19.27);return fract((a.x+a.y)*a.z);
 }
 float paper(vec2 p){
  vec2 d=fract(p),a=floor(p);d=d*d*(3.-2.*d);
  return mix(mix(grain(a),grain(a+vec2(1,0)),d.x),mix(grain(a+vec2(0,1)),grain(a+1.),d.x),d.y);
 }
`;

/** Vertex data for laid shale, eroded pine bark and the ground wash. */
class Land {
 private xyz:number[]=[];
 private rgb:number[]=[];
 private key:number[]=[];
 private ids:number[]=[];
 at(p:Point,c:T.Color,key:number){
  this.xyz.push(p.x,p.y,p.z);this.rgb.push(c.r,c.g,c.b);this.key.push(key);return this.key.length-1;
 }
 tri(a:number,b:number,c:number){this.ids.push(a,b,c)}
 quad(a:number,b:number,c:number,d:number){this.ids.push(a,b,d,b,c,d)}
 finish(ground:boolean){
  const g=new T.BufferGeometry(),m=new T.MeshLambertMaterial({vertexColors:true});
  if(ground){
   m.polygonOffset=true;m.polygonOffsetFactor=-.2;m.polygonOffsetUnits=-1;
  }
  g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
  g.setAttribute('bank',new T.Float32BufferAttribute(this.key,1));
  g.setIndex(this.ids);g.computeVertexNormals();g.computeBoundingSphere();
  m.customProgramCacheKey=()=>ground?'retreat-moss-lichen-1':'retreat-pine-shale-1';
  m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vLocalBank; varying float vBank; attribute float bank;\n'+shader.vertexShader
    .replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vLocalBank=position;
     vBank=bank;
    `);
   shader.fragmentShader=stoneNoise+shader.fragmentShader
    .replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 land=vLocalBank.xz;
    `+(ground?`
     float swale=paper(land*.73+.59*paper(land*2.7));
     float tufts=paper(land*5.72+.87*swale);
     float speckle=paper(land*32.48+tufts);
     float edge=vBank+(swale-.5)*.72+(tufts-.5)*.28;
     if(edge<.44)discard;
     float drying=smoothstep(.48,.79,tufts*.42+swale*.54+.12*speckle);
     diffuseColor.rgb*=mix(vec3(.78,.81,.93),vec3(1.31,1.20,1.08),drying)*(.83+.3*speckle);
    `:`
     float nearRock=1.-smoothstep(6.,27.,1./gl_FragCoord.w);
     vec3 chip=normalize(cross(dFdx(vLocalBank),dFdy(vLocalBank)));
     float bank=step(0.,vBank);
     vec2 line=vec2(land.x+.67*land.y-vLocalBank.y*.19, vLocalBank.y+.25*land.y-.14*land.x);
     float fold=paper(line*1.28);
     float facet=paper(line*vec2(3.2,2.3)+.7*fold);
     float river=paper(line*vec2(1.61,9.17)+1.12*facet+.94*fold);
     float pore=paper(line*vec2(18.13,26.24)+.63*river);
     float iron=1.-smoothstep(.034,.13,abs(.49-river-.24*(facet-.5)));
     float cleft=paper(line.yx*vec2(3.7,41.)+facet*1.8);
     float mineral=mix(.88,.46+.58*facet+.27*pore+.22*river-.108*iron,nearRock);
     float sun=clamp(dot(chip,vec3(-.61,.63,-.47))*.74+.35,0.,1.);
     diffuseColor.rgb*=mix(.54+.21*facet+.59*cleft+.15*pore,mineral,bank);
     diffuseColor.rgb*=mix(vec3(.68,.74,.77),vec3(1.59,1.38,1.22),sun);
     vec2 cap=land*vec2(2.3,2.82)+vec2(fold,-fold)*.71;
     float lichen=paper(cap*2.91+.47*pore);
     float cover=smoothstep(.47,.67,.4*facet+.16*pore+.24*lichen+.2*river);
     float upper=clamp(vBank,0.,1.);
     diffuseColor.rgb*=1.+upper*(lichen-.5)*.42*nearRock;
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.04,1.22,.63),cover*upper);
     diffuseColor.rgb+=vec3(.063,.093,.014)*upper*nearRock*smoothstep(.75,.80,lichen);
     diffuseColor.rgb+=vec3(.083,.063,.041)*pow(max(0.,river-.17),4.)*sun*nearRock;
    `))
    .replace('#include <opaque_fragment>',`
     outgoingLight=outgoingLight*.81+diffuseColor.rgb*vec3(.17,.23,.27);
     // Warm bounce catches the broken edges facing the two existing lamps.
     float spill=max(0.,1.-length(vec3(abs(vLocalBank.x)-1.7,
         (vLocalBank.y-2.25)*.79,vLocalBank.z-1.5))*.25);
     outgoingLight+=diffuseColor.rgb*vec3(.58,.22,.047)*spill*spill;
     outgoingLight+=vec3(.049,.11,.14)*smoothstep(8.,35.,1./gl_FragCoord.w);
     #include <opaque_fragment>
    `);
  };
  const mesh=new T.Mesh(g,m);mesh.name=ground?'亭野 · 苔径碎洼':'亭野 · 青岩层理与盘根';
  mesh.receiveShadow=true;mesh.castShadow=!ground;
  return {mesh,dispose(){g.dispose();m.dispose()}};
 }
}

// The apron and the pre-existing stepping stones sit 19–46 mm above
// the terrain. Match the heightfield's NE diagonal and stay below both.
function gardenFloor(sample:Sample){
 const land=new Land(),dark=new T.Color(0x395d53),moss=new T.Color(0x8ca66a),grit=new T.Color(0xb39b83);
 const half=19,cols=4*half+1;
 for(let v=0;v<cols;v++)for(let u=0;u<cols;u++){
  const x=u*.5-half,z=v*.5-half;
  const edge=smoothstep(min(half-abs(x),half-abs(z)),0,5.6);
  const shift=sin(z*.73+x*.45)*.17+.32*cos(z*.92-x*.46);
  const center=z>3?.78*sin(.51*z-.47):0;
  const path=1-smoothstep(abs(x-center)+.28*shift,.41,1.68);
  const outer=max(abs(x)-2.195,abs(z)-2.705);
  const color=dark.clone().lerp(moss,.46+.32*sin(.32*x-.21*z)+shift*.35);
  color.lerp(grit,path*(.82+shift*.16)).multiplyScalar(.55+.47*smoothstep(outer,0,.7));
  const e=land.at(vec(x,sample(x,z)+.008,z),color,edge);
  if(u&&v)land.quad(e-cols-1,e-1,e,e-cols);
 }
 return land.finish(true);
}

/* Split faces at a few ledges. The bedding planes lean with the bank;
 * a pale beveled band caps a darker undercut instead of a poly sphere. */
function shelf(land:Land,r:RNG,sample:Sample,x:number,z:number,rx:number,rz:number,height:number,yaw:number,rock:Shade){
 const n=height<.16?6:9,base=sample(x,z);
 const dx=cos(yaw),dz=sin(yaw),run=r(-.38,.28),rise=r(-.31,.34),c=tint(rock);
 const ring=Array.from({length:n},(_,i)=>{
  const a=tau*(i+r(-.27,.27))/n;
  const u=Math.sign(cos(a))*pow(abs(cos(a)),.53)*r(.79,1.12);
  const v=Math.sign(sin(a))*pow(abs(sin(a)),.49)*r(.78,1.11);
  return [u,v,.16*u+.057*v+r(-.075,.089)];
 });
 const bands=height<.16?[[1,-.34,.43],[.88,.66,.78],[.54,.85,1.11]]:height>2.3?
  [[.97,-.61,.34],[1,.13,.69],[.61,.43,.71],[.64,.51,.92],[.47,.82,.88],[.21,.96,1.06]]:
  [[.98,-.48,.28],[.95,.19,.63],[.76,.49,.49],[.96,.58,.95],[.87,.84,.79],[.63,.96,1.26]];
 let prev:number[]=[];
 for(const [rad,k,dim] of bands){
  const line=ring.map(([u,v,tilt])=>{
   const a=(u*rad*r(.95,1.05)+run*k)*rx,b=(v*rad*r(.95,1.05)+rise*k)*rz;
   const xx=x+a*dx-b*dz,zz=z+a*dz+b*dx;
   const y=k<0?min(sample(xx,zz),base)+height*k:base+height*(k+tilt);
   const hue=c.clone().multiplyScalar(dim*r(.82,1.23));
   if(k>.83)hue.lerp(new T.Color(0xa8ae8d),r(.1,.34));
   return land.at(vec(xx,y,zz),hue,k>.76?1:.21);
  });
  if(prev.length)line.forEach((v,i)=>{const j=(i+1)%n;land.quad(prev[i],v,line[j],prev[j])});
  prev=line;
 }
 const cap=land.at(vec(x+(rx*run*dx-rz*rise*dz)*.93,base+height*.995,z+(rz*rise*dx+rx*run*dz)*.93),c.multiplyScalar(1.22),.89);
 for(let i=0;i<n;i++)land.tri(cap,prev[(i+1)%n],prev[i]);
}

/** A continuous, tapered, scarred trunk with a transported section,
 * plus finger roots and the horizontal shelves carrying each crown. */
function bough(land:Land,path:Point[],diameter:number,sections:number,color:T.Color,phase:number){
 const curve=new T.CatmullRomCurve3(path);
 const steps=(path.length-1)*(sections>6?4:sections===6?2:1);
 const U=vec(1,0,0),V=vec(0,0,0),p=U.clone(),t=p.clone();
 for(let j=0;j<=steps;j++){
  const f=j/steps;curve.getPoint(f,p);curve.getTangent(f,t);
  if(abs(U.dot(t))>.972)U.set(0,0,1);
  V.crossVectors(t,U).normalize();U.crossVectors(V,t).normalize();
  const rad=.5*diameter*(1-.93*f)*(1+.36*pow(1-f,8));
  for(let k=0;k<sections;k++){
   const a=k*tau/sections,fold=sin(a*3+phase+f*4)*.14+.92;
   const knot=p.clone().addScaledVector(U,cos(a)*rad*fold).addScaledVector(V,sin(a)*rad);
   const tone=color.clone().multiplyScalar((.73+.36*sin(a*5+phase))*(.53+.54*smoothstep(f,0,.29)));
   const b=land.at(knot,tone,-1);
   if(j){
    const c=k===sections-1?b+1-sections:b+1;
    land.quad(b-sections,c-sections,c,b);
   }
  }
 }
 return curve;
}

function pine(land:Land,plants:Sprigs,r:RNG,sample:Sample,x:number,z:number,h:number,angle:number,lean:number,far=false,copper=false){
 const y=sample(x,z),gold=tint(copper?0xffc15d:0xbcad53),mint=tint(copper?0xd05b24:far?0x487977:0x4e8662);
 const bark=tint(far?0x50666a:0x775544);
 const local=(u:number,v:number,g:number)=>vec(x+h*(u*cos(angle)-v*sin(angle)),y+h*g,z+h*(u*sin(angle)+v*cos(angle)));
 const main=[local(0,0,-.082),local(-.061*lean,.025,.16),local(-.018*lean,.022,.36),
  local(.167*lean,.025,.627),local(.131*lean,.009,.781),local(.28*lean,.062,.97)];
 const trunk=bough(land,main,h*(copper?.051:.077),far?5:10,bark,z);
 if(!far)for(let i=0;i<6;i++){
  const a=i*1.03+x,l=r(.103,.225);
  const end=local(cos(a)*l,sin(a)*l,0);end.y=sample(end.x,end.z)-.069;
  const neck=main[1].clone().lerp(main[0],.48),half=neck.clone().lerp(end,.46);
  half.y=sample(half.x,half.z)+.052*h*.25;
  bough(land,[neck,half,end],h*.052,5,bark,a);
 }
 const arms=far?6:10;
 for(let i=0;i<arms;i++){
  const a=i*2.41+angle,dx=cos(a),dz=sin(a),f=.26+.717*i/(arms-1);
  const k=f*5,j=floor(k),start=far?main[j].clone().lerp(main[j+1],k-j):trunk.getPoint(f);
  const span=h*(1.21-f*.74)*r(.21,.447),lift=h*r(.019,copper?.19:.13);
  const elbow=start.clone().add(vec(dx*span*.57,-h*.051*sin(i*2.73+x),dz*span*.57));
  const top=start.clone().add(vec(dx*span,lift,dz*span));
  bough(land,[start,elbow,top],h*.026*(1.24-f*.58),far?4:6,bark,a);
  for(let l=far?0:-1;l<=(far?0:1);l++){
   const arm=top.clone().lerp(elbow,l===0?.016:.525);
   arm.x-=l*dz*span*.41;arm.z+=l*dx*span*.41;
   const offset=r(-.016,.027);if(l!==0)arm.y+=h*offset;
   if(l!==0)bough(land,[elbow,arm],h*.01,4,bark,a+3);
   const w=h*(far?.72:.423)*r(.66,1.27)*(1-.21*f);
   const tintK=mint.clone().lerp(gold,(copper?1:far?.15:.68)*r(.05,.76)).multiplyScalar(.69+.52*f);
   for(let q=0;q<(far?3:4);q++){
    const tilt=q===0?1.31:r(.21,.81),yaw=a+q*1.36;
    plants.put(copper?4:0,arm,w,w*(q===0?.73:copper?r(.39,.63):r(.26,.47)),yaw,tilt,r(-.12,.12),tintK.clone().multiplyScalar(r(.74,1.25)));
   }
  }
 }
}

// Nearly flush, asymmetrically worn path. Base, cut corners and centre
// all conform to the existing slope; no new footstep or collision plane.
function waterworn(land:Land,sample:Sample){
 const r=seedGenerator(88178);
 function slab(x:number,z:number,u:number,v:number,yaw:number){
  const value=tint(0xb5b0a1).multiplyScalar(r(.68,1.01));
  const pt=(s:number,t:number,d:number,c:T.Color)=>{
   const xx=x+s*u*cos(yaw)-t*v*sin(yaw),zz=z+s*u*sin(yaw)+t*v*cos(yaw);
   return land.at(vec(xx,sample(xx,zz)+d,zz),c,.07);
  };
  const cen=pt(0,0,.017,value);
  const corners=[[-1,-.58],[-.76,-1],[.66,-1],[1,-.51],[1,.58],[.68,1],[-.8,1],[-1,.7]];
  const points=corners.map(([s,t])=>{
   const a=s*r(.84,1.08),b=t*r(.84,1.08);
   return [pt(a,b,.009,value.clone().multiplyScalar(.37)),pt(a*.936,b*.93,.015,value.clone().multiplyScalar(r(.74,.93)))];
  });
  for(let j=0;j<points.length;j++){
   const [p,q]=points[j],[u,v]=points[(j+1)%points.length];
   land.quad(p,q,v,u);land.tri(cen,v,q);
  }
 }
 for(let k=0;k<16;k++){
  const z=3.086+k*.678, x=.78*sin(.51*z-.47)+r(-.109,.09);
  const width=r(.42,.69),yaw=r(-.106,.133);
  slab(x,z,width,r(.217,.316),yaw);
  if(k%3!==1)slab(x-width-.26,z+.043,.19,.19,-yaw*2.3);
 }
 // A few windrows of fallen star leaves line the turn, not floating
 // particle effects. Their fold stays within the height of the tread.
 for(const [x,z,rx,rz] of [[-1.71,3.37,.41,.41],[-1.1,5.43,.54,.9],[1.39,4.2,.75,.63],[.99,8.11,.9,1.13],
   [-2.59,.9,.28,2.11],[2.65,.4,.31,1.15],[-.69,10.27,.51,1.2]]){
  for(let j=0;j<23;j++){
   const xx=x+r(-rx,rx),zz=z+r(-rz,rz),angle=r(0,tau),w=r(.019,.062);
   const color=tint([0xce7945,0xd79b52,0xe0b167,0xba6a3f][floor(r(0,4))]);
   const p=(a:number,b:number,d:number,f:number)=>{
    const u=xx+w*(a*cos(angle)-b*sin(angle)),v=zz+w*(a*sin(angle)+b*cos(angle));
    return land.at(vec(u,sample(u,v)+d,v),color.clone().multiplyScalar(f),0);
   };
   const left=p(-1,0,.012,.73),tip=p(.91,0,.019,1.17);
   land.tri(left,p(-.16,.61,.015,.82),tip);land.tri(left,tip,p(.18,-.46,.011,1.24));
  }
 }
}

function beds(land:Land,plants:Sprigs,sample:Sample,r:RNG){
 const boulder=(x:number,z:number,rx:number,rz:number,h:number,angle:number)=>{
  shelf(land,r,sample,x,z,rx,rz,h,angle,tint([0x708381,0x768785,0x62737b,0x899087][floor(r(0,4))]));
 };
 function clump(x:number,z:number,h:number,tile:number,shade:Shade){
  const phase=r(-PI,PI),point=vec(x,sample(x,z)-.033,z);
  for(let j=0;j<(tile===1?4:3);j++){
   const w=tile===1?1.91:tile===2?1.09:1.02;
   plants.put(tile,point,w*h,h*r(.78,1.12),phase+1.81*j,r(-.16,.24),r(-.12,.12),tint(shade).multiplyScalar(r(.82,1.2)));
  }
 }
 const islands=[
  [-2.57,4.32,1.01,.65,.31],[-3.77,5.13,1.06,.78,.61],[-5.11,5.76,1.32,.63,.88],
  [-6.91,4.28,1.83,.89,.71],[-4.76,2.6,1.72,.81,.73],[-7.73,.18,1.67,1.16,1.68],
  [2.46,4.47,.76,.53,.36],[4.01,4.65,1.33,.48,.73],[5.9,3.47,1.11,.89,1.37],
  [-4.15,1.26,1.17,.96,.59],[-5.81,1.57,1.54,.64,.95],[3.54,.11,1.09,.63,.81],
  [5.04,-1.27,1.71,.98,1.11],[5.37,-3.46,1.58,.8,.62],[7.31,-5.43,1.46,1.23,1.372],
  [8.01,-8.64,2.44,1.29,1.54],[4.17,-9.04,1.33,1.27,.95],[5.61,-11.18,1.45,1.08,1.91],
  [3.76,-13.21,1.6,.9,1.25],[-5.99,-6.84,2.37,1.13,1.15],[-7.34,-10,2.23,1.31,1.45],
  [-8.46,-12.56,2.19,1.42,.82],[-3.58,-11.48,1.24,.84,.88],[-11.97,-2.18,2.53,1.72,1.9],
 ];
 for(const [x,z,a,b,h] of islands){
  boulder(x,z,a,b,h,r(-.65,.3));
  for(let i=0;i<4;i++){
   const u=x+r(-a,a),v=z+r(.55,1.16)*b;
   if(abs(u)<1.72)continue;
   const rx=r(.181,.52);
   boulder(u,v,rx,rx*r(.48,.98),rx*r(.48,1.14),r(-.52,.53));
   clump(u,v+rx,r(.37,.97),i%3===1?1:2,i%2?0x80a662:0xc1cb7f);
  }
 }
 // Narrow, scattered runs of moss and maidenhair soften the edges of
 // the paving, not the playable apron itself or the camera's entry.
 for(const sign of [-1,1]){
  for(let i=0;i<96;i++){
   const z=r(-14,8),x=sign*r(2.69,4.36),spray=i%3===0;
   clump(x,z,r(.26,.81),spray?1:2,spray?0xb9d991:0x91ad75);
   if(i%5===0)clump(x+.21*sign,z-.04,r(.31,.68),3,0xf2e3c0);
  }
  for(let i=0;i<157;i++){
   const z=r(-15,14),x=sign*r(1.34,3.3);
   if(abs(z)<2.85&&abs(x)<2.58)continue;
   const rx=r(.046,.192);
   boulder(x,z,rx,rx*r(.41,.9),rx*r(.29,.69),r(-.58,.46));
   if(i%3===1)clump(x,z,r(.13,.36),2,0xb8c378);
  }
  for(let i=0;i<94;i++){
   const x=sign*r(5.6,17),z=r(-16.5,15);
   clump(x,z,r(.67,1.68),i%5===1?1:2,i%3===0?0x748b5f:0x89a16a);
  }
 }
 for(const [x,z] of [[-1.72,3.52],[-2.4,3.27],[1.76,3.45],[2.31,2.94],[-1.74,6.47],[-2.85,6.28],[-2.6,2.11]]){
  clump(x,z,.58,1,0x9bbc95);clump(x+.08,z+.19,.52,3,0xfff6cb);
 }
 for(const [x,z,scale] of [[3.89,-5.47,.76],[4.75,-4.63,.62],[5.52,-7.89,.99],[-7.84,6.87,1.82],
   [-2.42,11.33,1.46],[2.74,10.78,1.69],[-3.42,13.08,1.82],[3.43,13.21,1.47],[-6.53,14.37,2.03]]){
  const verge=z>9;
  boulder(x,z,scale,scale*.62,scale*(verge?.27:.62),r(-.91,.55));
  for(let i=0;i<12;i++){
   const angle=r(0,tau),u=x+scale*.94*cos(angle),v=z+scale*.73*sin(angle);
   if(abs(u)<1.64)continue;
   clump(u,v,r(.62,1.34)*scale*(verge?.36:.71),i%3===1?5:2,i%2===0?0x809d64:0x678f64);
  }
 }
}

/**
 * Local metres about the pavilion's existing origin. The sample callback is
 * the same local height function as the paving; no registration as a floor,
 * world changes, artificial sky layer, or independent animation scheduler.
 */
export function makeRetreatGardenDetail(sample:Sample):RetreatGardenDetail{
 const root=new T.Group(),land=new Land(),plants=new Sprigs();
 root.name='闭关亭 · 岩畔松风';
 waterworn(land,sample);
 beds(land,plants,sample,seedGenerator(541780));
 const r=seedGenerator(209771);
 for(const [x,z,h,a,k] of [
  [-2.43,11.46,4.86,.11,1.95],[-9.18,3.03,4.93,-.6,1.45],[5.81,9.44,5.11,2.15,.83],
  [-11.91,-1.92,5.66,-.53,1.46],[7.84,-6.46,5.84,2.72,1.17],[-9.22,-12.36,4.27,.35,.81],
 ])pine(land,plants,r,sample,x,z,h,a,k);
 for(let i=0;i<39;i++){
  const angle=i*2.403,l=r(16.64,31.6),x=l*cos(angle),z=l*sin(angle);
  if(abs(x)<2.6||z< -15&&abs(x)<10.8||z>14&&x<0&&x> -13)continue;
  pine(land,plants,r,sample,x,z,r(2.6,7.03),r(0,tau),r(.46,1.13),true);
 }
 for(const [x,z,h,a,lean] of [[2.68,14.26,4.57,2.77,1.44],[-10.17,5.79,3.27,1.19,1.11],
   [-15.04,-4.1,4.84,.36,.77],[6.14,-10.07,4.36,-.31,.94],[-3.08,18.42,3.9,.9,1.53]]){
  pine(land,plants,r,sample,x,z,h,a,lean,false,true);
 }
 // Keep the line of sight to the existing stones. Narrow twig sprays
 // hang in the gaps rather than walling in the walkable trail.
 for(const [x,z,h] of [[-4.5,7.6,1.18],[-6.41,8.45,1.47],[-4.14,12.8,1.65],[6.3,-3.6,1.12],[4.38,-6.7,1.24]]){
  for(let j=0;j<4;j++){
   const u=x+r(-.51,.51),v=z+r(-.42,.42),y=sample(u,v),height=h*r(.61,1.21),yaw=r(0,tau);
   const a=vec(u,y-.1,v),b=vec(u+.14*cos(yaw),y+.52*height,v+.18*sin(yaw));
   const tip=vec(u+.34*cos(yaw),y+height,v+.41*sin(yaw));
   bough(land,[a,b,tip],.029,4,tint(0x725b43),v);
   for(let k=0;k<6;k++){
    const w=h*r(.37,.82),p=b.clone().lerp(tip,k/5);
    plants.put(5,p,w,w*.69,yaw+2.22*k,r(.44,1.32),r(-.24,.22),k%2===0?0xa6af68:0x739862);
   }
  }
 }
 const shade=seedGenerator(4823);
 for(const [x,z,w,d,h] of [[-19.8,21,4.81,3.12,2.9],[4.47,20.15,3,2,2.7],[-10.96,17.85,3.43,2.3,1.81],
   [-17.32,-21.1,3.89,2.34,4.16],[7.82,-20.8,3.64,3.58,4.82],[11.84,-18.12,4.87,3.58,7.42],
   [-16.03,-14.74,3.96,1.31,3.43],[-19.17,-9.98,5.34,2.41,3.49]]){
  for(let i=0;i<4;i++){
   const u=i===0?x:x+w*shade(-1,1),v=i===0?z:z+d*shade(.58,1.44),f=i===0?1:shade(.39,.77);
   shelf(land,shade,sample,u,v,w*f,d*f,h*f,shade(-.58,.27),0x648588);
  }
 }
 const floor=gardenFloor(sample),fixed=land.finish(false),leaves=plants.batch();
 root.add(floor.mesh,fixed.mesh,leaves.mesh);
 let disposed=false;
 const wind=plants.clock;
 return {root,update(t){if(Number.isFinite(t))wind.value=t},dispose(){
  if(disposed)return;
  disposed=true;root.removeFromParent();root.clear();
  leaves.dispose();fixed.dispose();floor.dispose();
 }};
}
