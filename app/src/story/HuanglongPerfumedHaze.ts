import * as T from 'three';
import type {PursuitTime} from './HuanglongPursuitRules';
import type {Glyphs} from './HuanglongPursuitArt';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=V(0,1,0),TAU=Math.PI*2;
const {smootherstep:s}=T.MathUtils,{cos,sin,PI}=Math;
const near=(p:T.Vector3,x=0,y=0,z=0)=>p.clone().add(V(x,y,z));

function shadow(){
 const p=new T.Shape();
 p.moveTo(-.39,-.68);p.bezierCurveTo(-.23,-.42,-.22,-.01,-.16,.13);
 p.quadraticCurveTo(-.09,.23,.001,.25);p.quadraticCurveTo(-.08,.33,-.075,.49);
 p.bezierCurveTo(-.069,.63,.067,.69,.12,.56);p.quadraticCurveTo(.162,.47,.115,.41);
 p.quadraticCurveTo(.098,.31,.043,.25);p.bezierCurveTo(.24,.18,.17,-.04,.2,-.19);
 p.quadraticCurveTo(.28,-.34,.37,-.68);p.quadraticCurveTo(0,-.63,-.39,-.68);
 return new T.ShapeGeometry(p,14);
}
function pendantMesh(){
 const form=new T.Shape();
 for(let i=0;i<16;i++){
  const a=TAU*i/16,x=.071*cos(a),y=.120*sin(a);
  if(!i)form.moveTo(x,y);else form.lineTo(x,y);
 }
 form.closePath();
 const geo=new T.ExtrudeGeometry(form,{depth:.026,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2,steps:1});
 const core=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xd0bb78,metalness:.053,roughness:.51,emissive:0xb58445,emissiveIntensity:.15}));
 const trim=new T.Mesh(new T.TorusGeometry(.048,.0038,6,24),new T.MeshBasicMaterial({color:0xffedbb,toneMapped:false}));
 trim.position.z=.036;trim.scale.set(1,1.7,1);
 const tie=new T.Mesh(new T.TorusGeometry(.016,.003,6,13),new T.MeshBasicMaterial({color:0x9b784e}));
 tie.position.y=.133;core.add(trim,tie);core.name='乐上师 · 淡黄玉佩（非铜灯）';
 return core;
}

/** A mouth-borne illusion and its dispersal. Layered soft alpha only
 * occupies the lotus clearing; the jade and the copper lamp are distinct. */
export class HuanglongPerfumedHaze {
 private readonly cloud:T.InstancedMesh<T.PlaneGeometry,T.ShaderMaterial>;
 private readonly visions:T.InstancedMesh<T.ShapeGeometry,T.MeshBasicMaterial>;
 readonly pendant=pendantMesh();
 private readonly node=new T.Object3D();
 constructor(parent:T.Group,private reduced:boolean,private compact:boolean){
  this.cloud=new T.InstancedMesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   transparent:true,depthWrite:false,depthTest:true,forceSinglePass:true,side:T.DoubleSide,toneMapped:false,
   uniforms:{density:{value:0},time:{value:0}},
   vertexShader:`
    varying vec2 vUv; varying float seed;
    void main(){
     vUv=uv*2.-1.;
     seed=dot(instanceMatrix[3].xyz,vec3(.68,.5,.37));
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    uniform float density,time; varying vec2 vUv; varying float seed;
    float h(vec2 p){return fract(sin(dot(p,vec2(71.87,32.34)))*25879.29);}
    float noise(vec2 p){vec2 b=floor(p),v=fract(p);v=v*v*(3.-2.*v);
     return mix(mix(h(b),h(b+vec2(1,0)),v.x),mix(h(b+vec2(0,1)),h(b+vec2(1,1)),v.x),v.y);}
    void main(){
     vec2 uv=vUv;float n=noise(uv*3.8+seed+vec2(time*.082,0.));
     float inner=1.-smoothstep(.14,.99,dot(uv,uv)+(n-.5)*.3);
     float a=inner*(.48+.52*n)*density;
     if(a<.009)discard;
     gl_FragColor=vec4(mix(vec3(.57,.13,.33),vec3(.99,.57,.68),n),a);
    }`,
  }),22);
  this.cloud.name='白莲外 · 从银月唇边散开的香雾';
  this.cloud.frustumCulled=false;this.cloud.renderOrder=7;
  this.visions=new T.InstancedMesh(shadow(),new T.MeshBasicMaterial({
   transparent:true,opacity:0,depthWrite:false,depthTest:true,side:T.DoubleSide,color:0xffb5c8,toneMapped:false
  }),6);
  this.visions.name='雾中成双的影 · 幻象';this.visions.frustumCulled=false;this.visions.renderOrder=8;
  for(const o of [this.cloud,this.visions]){
   o.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  parent.add(this.cloud,this.visions,this.pendant);
  this.hide();
 }
 hide(){this.cloud.visible=this.visions.visible=this.pendant.visible=false;}
 draw(q:PursuitTime,camera:T.Camera,w:T.Vector3,lip:T.Vector3,freePalm:T.Vector3,fx:Glyphs,visible:(p:T.Vector3)=>boolean){
  const {stage,elapsed:t}=q,expel=stage==='lotusFragrance',show=stage==='lotusAmber',blow=stage==='lotusEcho',clock=this.reduced?0:q.clock;
  if(!expel&&!show&&!blow){
   this.hide();return {mouth:false,haze:0,seenHaze:0,visions:0,jade:false,sweep:false};
  }
  const spread=expel?s(t,.04,1.54):1;
  const clear=blow?s(t,.38,1.37):0,cloudPower=spread*(1-clear),node=this.node;
  const cam=camera.getWorldPosition(V()),here=this.compact?16:22;
  const side=cam.clone().sub(w).setY(0).normalize().cross(Y);
  let seenHaze=0;
  this.cloud.visible=cloudPower>.015;this.cloud.count=this.cloud.visible?here:0;
  this.cloud.material.uniforms.density.value=.22*Math.min(1,cloudPower*3.9)*(1-.73*clear);
  this.cloud.material.uniforms.time.value=clock;
  if(this.cloud.visible){
   for(let i=0;i<here;i++){
    const ring=i%4,u=i/(here-1),a=i*2.39996+.095*sin(clock+i);
    const local=near(w,(.78+ring*.19)*cos(a),.62+2.07*u+.14*sin(i),(.79+ring*.155)*sin(a));
    const travel=expel?s(t,.028*i,.76+.030*i):1;
    node.position.copy(lip).lerp(local,travel)
     .addScaledVector(side,clear*(1.24+.47*u))
     .addScaledVector(Y,expel?.17*sin(PI*travel):clear*.24);
    node.quaternion.copy(camera.quaternion);
    node.rotateZ(.32*sin(i*1.412+clock*.24));
    const strength=.095+.71*travel+.14*sin(i)**2;
    node.scale.set(strength*(1+.26*clear),strength*(.72+.16*sin(i)),1);
    node.updateMatrix();this.cloud.setMatrixAt(i,node.matrix);
    if(visible(node.position))seenHaze++;
   }
   this.cloud.instanceMatrix.needsUpdate=true;
  }
  // A brief pink filament starts at the lips, not at the basket or hand.
  const exhale=expel?s(t,.04,.32)*(1-s(t,.74,1.19)):0;
  if(exhale>.009){
   const aim=near(w,.51,1.76,.23),stop=lip.clone().lerp(aim,spread),delta=stop.clone().sub(lip);
   for(let j=0;j<3;j++){
    let prev=lip;
    for(let k=1;k<=11;k++){
     const u=k/11,a=j*TAU/3+u*5.3,p=lip.clone().addScaledVector(delta,u)
      .addScaledVector(side,.11*sin(a)*sin(PI*u)).addScaledVector(Y,.11*cos(a)*sin(PI*u));
     fx.ray(prev,p,(.020+.012*sin(PI*u))*exhale,j%2?0xf3a8bf:0xdb799d);prev=p;
    }
   }
  }
  const tease=show?s(t,.77,1.64):blow?1-s(t,.15,.89):0;
  this.visions.visible=tease>.015;this.visions.count=this.visions.visible?(this.compact?4:6):0;
  this.visions.material.opacity=.27*tease;
  let known=0;
  if(this.visions.visible){
   const row=camera.getWorldDirection(V()).setY(0).normalize();
   for(let i=0;i<this.visions.count;i++){
    const group=i>>1,sign=i%2?1:-1,sep=(group-.71)*.94+sign*.14;
    node.position.copy(w).addScaledVector(side,sep+clear*.78)
     .addScaledVector(row,(.58-.48*group)).addScaledVector(Y,1.20+.20*group+.045*sign);
    node.quaternion.copy(camera.quaternion);node.rotateZ(sign*.13+.052*sin(clock*.63+group));
    node.scale.set(.59+group*.08,.86+.142*group+sign*.082,1);node.updateMatrix();
    this.visions.setMatrixAt(i,node.matrix);if(visible(node.position))known++;
   }
   this.visions.instanceMatrix.needsUpdate=true;
  }
  const held=show?s(t,.18,.76):blow?1-s(t,1.61,2.04):0,gem=this.pendant;
  gem.position.copy(freePalm).add(V(0,.030,.032));gem.quaternion.copy(camera.quaternion);
  gem.scale.setScalar(.88*held);gem.visible=held>.01;
  const fan=blow?s(t,.29,.64)*(1-s(t,1.11,1.57)):0;
  let sweep=false;
  if(fan>.015){
   const tip=near(w,0,1.71,0).addScaledVector(side,1.45*clear),origin=gem.position;
   for(let i=0;i<12;i++){
    const theta=i/11,p=tip.clone().addScaledVector(side,(theta-.5)*(1.01+2.31*clear))
     .addScaledVector(Y,.65*sin(PI*theta)+1.51*(theta-.5)),k=.85+.15*cos(i);
    const mid=origin.clone().lerp(p,.57).addScaledVector(Y,.27*sin(PI*theta));
    fx.ray(origin,mid,.026*fan*k,i%3?0xffd178:0xffedab);fx.ray(mid,p,.016*fan*k,0xf2bb5e);
    if(visible(p)&&visible(mid))sweep=true;
   }
  }
  return {mouth:exhale>.59&&visible(lip),haze:cloudPower,seenHaze,visions:known,jade:held>.9&&gem.visible&&visible(gem.position),sweep:sweep&&fan>.64,copperDistinct:true};
 }
}

