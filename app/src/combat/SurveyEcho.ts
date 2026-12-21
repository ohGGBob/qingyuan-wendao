import {BufferGeometry, Float32BufferAttribute, Matrix4, Mesh, Object3D, ShaderMaterial} from 'three'

/**
 * A brief spiritual afterimage of ONE responding witness. Reuse the actual
 * rig's local triangles and current joint transforms, never a saved pose.
 * The small rigid parts form one draw even without WEBGL_multi_draw.
 */
function bind(rig:Object3D) {
  const parts:Mesh[]=[],pos:number[]=[],normal:number[]=[],section:number[]=[],indices:number[]=[]
  rig.traverseVisible(node=>{
    if(!(node instanceof Mesh))return
    const {geometry:g}=node,p=g.getAttribute('position'),n=g.getAttribute('normal')
    if(!p||!n)return
    const base=section.length,part=parts.length
    parts.push(node)
    for(let i=0;i<p.count;i++){
      pos.push(p.getX(i),p.getY(i),p.getZ(i))
      normal.push(n.getX(i),n.getY(i),n.getZ(i))
      section.push(part)
    }
    const index=g.index
    for(let i=0;i<(index?index.count:p.count);i++)indices.push(base+(index?index.getX(i):i))
  })
  // Only the rehearsal rig is eligible. Do not send an arbitrary imported
  // character's hierarchy to the uniform palette.
  if(!parts.length||parts.length>32)return
  const frames=parts.map(()=>new Matrix4())
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3))
  geometry.setAttribute('normal',new Float32BufferAttribute(normal,3))
  geometry.setAttribute('part',new Float32BufferAttribute(section,1))
  geometry.setIndex(indices)
  const material=new ShaderMaterial({
    depthTest:false, depthWrite:false, transparent:true, toneMapped:false,
    uniforms:{pose:{value:frames},hold:{value:0}},
    vertexShader:`
      attribute float part;
      uniform mat4 pose[${parts.length}];
      varying vec3 vEye;
      varying vec3 vN;
      void main() {
        mat4 joint=modelViewMatrix*pose[int(part)];
        mat3 m=mat3(joint);
        vec3 size2=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
        vN=normalize(m*(normal/max(size2,vec3(0.000001))));
        vec4 eye=joint*vec4(position,1.0);
        vEye=-eye.xyz;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform float hold;
      varying vec3 vEye;
      varying vec3 vN;
      void main(){
        float f=1.0-clamp(abs(dot(normalize(vEye),normalize(vN))),0.0,1.0);
        float rim=smoothstep(0.12,0.82,f);
        vec3 light=mix(vec3(0.05,0.52,0.48),vec3(1.,0.90,0.55),rim);
        gl_FragColor=vec4(light,hold*mix(0.19,0.87,rim));
        #include <colorspace_fragment>
      }`,
  })
  const layer=new Mesh(geometry,material)
  layer.name='神识回照'
  layer.frustumCulled=false
  layer.renderOrder=710
  layer.raycast=()=>{}
  rig.add(layer)
  return {rig,layer,parts,frames}
}

export class SurveyEcho {
  private readonly inverse=new Matrix4()
  private binding?:ReturnType<typeof bind>
  show(rig:Object3D,energy:number) {
    if(!rig.parent||!rig.visible||!(energy>.005)||!Number.isFinite(energy)){this.clear();return}
    if(this.binding?.rig!==rig){this.clear();this.binding=bind(rig)}
    const b=this.binding
    if(!b)return
    rig.updateWorldMatrix(true,true)
    this.inverse.copy(rig.matrixWorld).invert()
    for(let i=0;i<b.parts.length;i++)b.frames[i].multiplyMatrices(this.inverse,b.parts[i].matrixWorld)
    b.layer.material.uniforms.hold.value=Math.min(1,energy)
  }
  clear(){
    const b=this.binding
    if(!b)return
    b.layer.removeFromParent()
    b.layer.material.dispose()
    b.layer.geometry.dispose()
    this.binding=undefined
  }
}
