import {
  CircleGeometry, Color, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh,
  IcosahedronGeometry, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, ShaderMaterial, Vector3,
} from 'three';
import {FROST_SWARM_SIZE, FROST_WINGS_PER_CREATURE, type FrostCentipedeSwarmCore} from './FrostCentipedeSwarmCore';

const BODY_KNOTS=10, PER_LEG=2, FOG_PER=6;
const ROT_Y = new Vector3(0,1,0);
const wingGeometry=()=>{
  const g = new CircleGeometry(1,8);
  const p=g.attributes.position;
  for (let i=1;i<p.count;i++){
    const y=p.getY(i), x=p.getX(i);
    p.setXYZ(i,x*Math.pow(1-.5*Math.abs(y),1.5)+.31*y,y,.24*x*y);
  }
  p.needsUpdate=true;g.computeVertexNormals();return g;
};
const fogMaterial=()=>new ShaderMaterial({
  transparent:true,depthWrite:false,side:DoubleSide,
  uniforms:{uTime:{value:0}},
  vertexShader:`
    attribute float fogStrength;
    varying vec2 vUv;
    varying float vFog;
    void main() {
      vUv=uv;vFog=fogStrength;
      vec4 eye=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
      float sx=length(instanceMatrix[0].xyz), sy=length(instanceMatrix[1].xyz);
      gl_Position=projectionMatrix*(eye+vec4(position.x*sx,position.y*sy,0.,0.));
    }
  `,
  fragmentShader:`
    uniform float uTime;
    varying vec2 vUv;
    varying float vFog;
    void main(){
      vec2 q=vUv*2.-1.;
      float waves=.10*sin(4.2*q.x+5.0*q.y+uTime)+.07*sin(8.*q.y-6.*q.x-uTime*.5);
      float falloff=1.-smoothstep(.12,.99,length(q*vec2(.92,1.12))+waves);
      vec3 color=mix(vec3(.56,.76,.86),vec3(.88,.96,.98),falloff);
      gl_FragColor=vec4(color, falloff*vFog);
    }
  `
});

export class FrostCentipedeSwarmVisual {
  readonly root=new Group();
  readonly shell: InstancedMesh;
  readonly wings: InstancedMesh;
  readonly legs: InstancedMesh;
  readonly eyes: InstancedMesh;
  readonly trails: InstancedMesh;
  private readonly pose=new Object3D();
  private readonly offset=new Vector3();
  private readonly heading=new Quaternion();
  private readonly transformed=new Vector3();
  private readonly nativeFog;
  private readonly fogStrength;

  constructor() {
    const shellMat=new MeshStandardMaterial({color:0xe6f7f9,roughness:.37,metalness:.07,emissive:0x4b839c,emissiveIntensity:.32});
    const legMat=new MeshStandardMaterial({color:0xa9dbe7,roughness:.5});
    const wingMat=new MeshStandardMaterial({color:0xc0f4ff,emissive:0x488c9f,emissiveIntensity:.37,roughness:.29,metalness:.17,side:DoubleSide});
    const eyeMat=new MeshStandardMaterial({color:0x1e4663,emissive:0x305976,emissiveIntensity:.4});
    this.shell=new InstancedMesh(new IcosahedronGeometry(1,1),shellMat,FROST_SWARM_SIZE*BODY_KNOTS);
    this.legs=new InstancedMesh(new IcosahedronGeometry(1,0),legMat,FROST_SWARM_SIZE*BODY_KNOTS*PER_LEG);
    this.wings=new InstancedMesh(wingGeometry(),wingMat,FROST_SWARM_SIZE*FROST_WINGS_PER_CREATURE);
    this.eyes=new InstancedMesh(new IcosahedronGeometry(1,0),eyeMat,FROST_SWARM_SIZE*2);
    this.nativeFog=fogMaterial();
    const fg=new PlaneGeometry(1,1);
    this.fogStrength=new InstancedBufferAttribute(new Float32Array(FROST_SWARM_SIZE*FOG_PER),1);
    this.fogStrength.setUsage(DynamicDrawUsage);
    fg.setAttribute("fogStrength",this.fogStrength);
    this.root.add(this.shell,this.legs,this.wings,this.eyes);
    this.trails=new InstancedMesh(fg,this.nativeFog,FROST_SWARM_SIZE*FOG_PER);
    this.trails.renderOrder=25;
    this.root.add(this.trails);
    for(const m of [this.shell,this.legs,this.wings,this.eyes,this.trails]) { m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled=false; }
    const tint=new Color();
    for (let i=0;i<this.shell.count;i++) {
      const knot=i%BODY_KNOTS;
      this.shell.setColorAt(i,tint.setHSL(.51+knot*.005,.28,.75+.11*Math.sin(knot*.9)));
    }
    this.root.name='twelve-four-winged-frost-centipedes';
    this.root.visible=false;
  }

  update(c:FrostCentipedeSwarmCore,t:number){
    this.root.visible=c.visible;
    if (!c.visible) return;
    this.nativeFog.uniforms.uTime.value=t;
    for(let i=0;i<FROST_SWARM_SIZE;i++){
      const at=c.creaturePositions[i], angle=c.headings[i];
      this.heading.setFromAxisAngle(ROT_Y,angle);
      for(let j=0;j<BODY_KNOTS;j++){
        const part=i*BODY_KNOTS+j;
        const curl=.19*Math.sin(t*5-j*.52+i*.8)*(j/BODY_KNOTS);
        const z=.50-j*.148;
        const taper=Math.max(.39,1-j*.059);
        this.part(this.shell,part,at,curl,Math.sin(t*4+j*.36)*.035,z,
          .154*taper,.098*taper,j===0?.18:.125,0,0,0);
        for(let k=0;k<2;k++){
          const side=k===0?-1:1;
          this.part(this.legs,part*2+k,at,curl+side*.155*taper,-.046,z-.05,
            .115*taper,.021,.024,0,side*(.45+.13*Math.sin(t*8+j)),side*.32);
        }
      }
      for(let k=0;k<FROST_WINGS_PER_CREATURE;k++){
        const side=(k%2===0?-1:1), pair=Math.floor(k/2), flap=.48*Math.sin(t*22+pair*.86+i*.42)+.12;
        this.part(this.wings,i*4+k,at,side*(pair===0?.34:.29),.070,.23-.33*pair,
          .114-pair*.013,.40-pair*.068,1, -.71,side*.17,side*(1.11+flap));
      }
      for(let k=0;k<2;k++)this.part(this.eyes,i*2+k,at,k===0?-.094:.094,.063,.615,.045,.038,.040,0,0,0);
      // Fog is sampled between the actual cast origin and moving plume head, with two
      // local puffs in the orbit to cover the insects before the cold sinks to the corners.
      for(let f=0;f<FOG_PER;f++){
        const id=i*FOG_PER+f, progress=c.plumeT[i], isLocal=f<2;
        const fogAmt=(isLocal?c.shroud[i]*.43:(progress>0?Math.min(1,progress*13)*.19:0));
        const isSettled=(c.stage==='ward-check'||c.stage==='complete');
        const mix=isLocal?0:isSettled?.97+(f-2)*.009:1-(f-2)*Math.max(.044,progress*.09);
        if(isLocal) this.pose.position.copy(at);
        else this.pose.position.lerpVectors(c.plumeStart[i],c.plumePositions[i],mix);
        this.pose.position.x+=Math.sin(i*2.4+f*7+t*.5)*(isLocal?.20:.35);
        this.pose.position.y+=Math.sin(i*8+f*3+t*.6)*.18;
        this.pose.position.z+=Math.cos(i+f*3+t*.4)*.27;
        this.pose.rotation.set(0,0,0);
        const unit=isLocal ? 1.10+f*.32 : (isSettled ? 2.34 : .46+progress*1.1+(f-2)*.19);
        this.pose.scale.set(unit,unit*.62,1);this.pose.updateMatrix();
        this.trails.setMatrixAt(id,this.pose.matrix);this.fogStrength.setX(id,Math.max(0, fogAmt*(isLocal && isSettled?.60:1)));
      }
    }
    this.fogStrength.needsUpdate=true;
    for(const m of [this.shell,this.legs,this.wings,this.eyes,this.trails])m.instanceMatrix.needsUpdate=true;
  }

  private part(mesh:InstancedMesh,i:number,at:Vector3,x:number,y:number,z:number,sx:number,sy:number,sz:number,rx:number,ry:number,rz:number){
    this.transformed.copy(this.offset.set(x,y,z)).applyQuaternion(this.heading);
    this.pose.position.copy(at).add(this.transformed);
    this.pose.rotation.set(rx,ry,rz);this.pose.quaternion.premultiply(this.heading);
    this.pose.scale.set(sx,sy,sz);this.pose.updateMatrix();mesh.setMatrixAt(i,this.pose.matrix);
  }
  dispose(){
    for(const m of [this.shell,this.legs,this.wings,this.eyes,this.trails]){
      m.geometry.dispose();(m.material as MeshStandardMaterial).dispose();m.dispose();
    }
    this.root.removeFromParent();
  }
}
