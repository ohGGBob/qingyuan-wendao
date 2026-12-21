import * as T from 'three';
const count=16,TAU=Math.PI*2;
// The field's jade cloud shader is intentionally green. The basket in turn
// produces its own white vapor: independent ink ramps, three depth planes,
// and a clear (never glazed) opening in front of the Silver Moon's eyes.
export class BasketMist {
 readonly mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>;
 private readonly offsets:T.InstancedBufferAttribute;
 private readonly shapes:T.InstancedBufferAttribute;
 constructor(parent:T.Group,private compact:boolean){
  const base=new T.PlaneGeometry(2,2),geo=new T.InstancedBufferGeometry();
  geo.index=base.index;geo.setAttribute('position',base.getAttribute('position'));geo.setAttribute('uv',base.getAttribute('uv'));
  this.offsets=new T.InstancedBufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage);
  this.shapes=new T.InstancedBufferAttribute(new Float32Array(4*count),4).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('origin',this.offsets);geo.setAttribute('shape',this.shapes);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
   vertexShader:`
    attribute vec3 origin; attribute vec4 shape; varying vec2 vUv; varying vec2 shade;
    void main(){
      vUv=uv*2.-1.;shade=shape.zw;vec2 local=position.xy*shape.xy;
      float c=cos(shape.z),s=sin(shape.z);local=mat2(c,s,-s,c)*local;
      vec4 eye=modelViewMatrix*vec4(origin,1.);eye.xy+=local;gl_Position=projectionMatrix*eye;
    }`,
   fragmentShader:`
    varying vec2 vUv;varying vec2 shade;
    float n(vec2 p){return fract(sin(dot(p,vec2(41.37,73.11)))*4157.58);}
    float smoothNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(n(i),n(i+vec2(1,0)),f.x),mix(n(i+vec2(0,1)),n(i+vec2(1,1)),f.x),f.y);}
    void main(){
      vec2 z=vUv;float wave=smoothNoise(z*3.15+shade.x*3.);
      float fine=smoothNoise(z*8.1+wave+shade.x);
      float d=dot(z,z)+.35*(wave-.5)+.19*(fine-.5);
      float density=(1.-smoothstep(.15,.96,d))*(.39+.61*wave)*shade.y;
      if(density<.02)discard;
      gl_FragColor=vec4(mix(vec3(.67,.73,.78),vec3(.99,.98,.94),.64*wave+.36*fine),density);
    }`});
  this.mesh=new T.Mesh(geo,mat);this.mesh.frustumCulled=false;this.mesh.renderOrder=4;
  this.mesh.visible=false;this.mesh.name='银月 · 花篮白雾';parent.add(this.mesh);
 }
 draw(pos:T.Vector3,hand:T.Vector3,dissolve:number,t:number){
  const n=this.compact?11:16;this.mesh.visible=dissolve>.002;
  this.mesh.geometry.instanceCount=this.mesh.visible?n:0;if(!this.mesh.visible)return 0;
  for(let i=0;i<n;i++){
   const j=i+.5,a=TAU*j/n+.09*Math.sin(.64*t+j),ring=i%3;
   const x=pos.x+(.37+.07*ring)*Math.cos(a),z=pos.z+(.32+.04*ring)*Math.sin(a);
   const y=pos.y+.27+(i%5)*.264+.055*Math.sin(t*.61+i);
   const q=T.MathUtils.smootherstep(dissolve,0,1),r=(.21+.04*ring)*(.65+.35*dissolve);
   this.offsets.setXYZ(i,T.MathUtils.lerp(hand.x,x,q),T.MathUtils.lerp(hand.y+.11,y,q),T.MathUtils.lerp(hand.z,z,q));
   this.shapes.setXYZW(i,r*1.35,r*.82,.42*Math.sin(.44*t+j*2),(.34+.12*Math.cos(3*j))*Math.min(1,dissolve*1.8));
  }
  this.offsets.needsUpdate=this.shapes.needsUpdate=true;return n;
 }
}
