import * as T from 'three'
import type {Player} from '../types'
import type {CharacterSculptor} from './CharacterSculptor'

const clamp = T.MathUtils.clamp
export type Drapery = 'robe'|'belt'|'hair'|'sleeve'
type Fold = { rest:T.Vector3; target?:T.Vector3; slack:number; bow:number }
type Point = { p:T.Vector3, old:T.Vector3, anchor:T.Vector3, maxStep:number, fold?:Fold }
type Edge = { a:number,b:number,len:number,k:number }
interface Panel {
  mount:T.Object3D; frame:T.Matrix4; cols:number; rows:number; points:Point[]; links:Edge[]
  mesh:T.Mesh; color:T.Color; group:Drapery; length:number; side:number; width:number
}
const V = (x=0,y=0,z=0)=>new T.Vector3(x,y,z)

/**
 * Compact object-space Verlet sheets. Because the frame is attached to the
 * character, a long teleport never becomes a huge impulse. The top seam is
 * reprojected from the moving bone before each step and all diagonals, hems,
 * and bend links are solved in metres, not pixels.
 */
export class ClothSim {
  private strips:Panel[]=[]
  private inverse=new T.Matrix4()
  private joint=new T.Matrix4()
  private carried=new T.Matrix4()
  private back=V()
  private outward=V()
  private seam=V()
  private previousStep=0
  private previousPosition=V()
  private lastForward=0
  private lastLateral=0
  private delta=V()
  private dir=V()
  private diff=V()
  private fresh=true
  private clock=0
  private origin:T.Object3D
  private lastYaw=0
  constructor(private character:CharacterSculptor){
    this.origin=character.parts.base
    for(const s of character.cloth)this.add(s.mount,s.group,s.length,s.width,s.side,s.color,s.offset)
  }
  add(mount:T.Object3D,group:Drapery,length:number,width:number,side:number,color:T.Color,offset:T.Vector3){
    const fitted=this.character.riverCoat&&group!=='hair'
    const cols=group==='robe'?7:group==='sleeve'?4:3
    const rows=group==='robe'?15:group==='hair'?12:10
    const points:Point[]=[],links:Edge[]=[],ix:number[]=[],uv:number[]=[],colors:number[]=[]
    const addLink=(a:number,b:number,k:number)=>links.push({a,b,k,len:points[a].p.distanceTo(points[b].p)})
    const g=new T.BufferGeometry()
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const u=i/(cols-1),v=j/(rows-1),n=i+j*cols
      const edge=group==='robe'?.43:group==='hair'?-.46:group==='belt'?-.18:.27
      const x=(u-.5)*width,z=group==='robe'?.025*Math.cos((u-.5)*Math.PI):0
      const anchor=offset.clone().add(V(x,0,z))
      const p=anchor.clone().add(V(x*edge*v+.053*side*v*v,-length*v*(1-.052*u),v*.074))
      if(fitted){
        const across=u*2-1,bow=1-across*across
        if(group==='robe'){
          // Wrap the top edge around the waist and cut a scalloped hem.
          // Rest lengths, diagonals and the rendered seam share one curve.
          anchor.z=offset.z+.071*bow
          const lobe=Math.sin(2*Math.PI*u)**2
          p.copy(anchor).add(V(x*(.216+.034*lobe)*v,-length*v*(.948+.098*lobe),
            v*(.081-.025*bow+.008*Math.cos(6*Math.PI*u))))
        }else if(group==='sleeve'){
          anchor.z+=.014*bow
          p.copy(anchor).add(V(-.43*x*v+.006*side*v,-length*v*(.844+.159*bow),.029*v))
        }else if(group==='belt')p.copy(anchor).add(V(-.28*x*v+.032*side*v,-length*v*(1-.065*u),.027*v))
      }
      const fold=fitted?{rest:p.clone(),target:group==='sleeve'?V():undefined,slack:.004+.025*v*v,
        bow:(anchor.z-offset.z-.071)*(1-.39*v)}:undefined
      points.push({anchor,p,fold,old:p.clone(),maxStep:j?p.distanceTo(points[n-cols].p)*1.09:0});uv.push(u,v)
      if(i)addLink(n,n-1,.94)
      if(j)addLink(n,n-cols,.99)
      if(i&&j){addLink(n,n-cols-1,.42);addLink(n-1,n-cols,.42);ix.push(n-cols-1,n-1,n,n-cols-1,n,n-cols)}
      if(j>1)addLink(n,n-cols*2,.39)
      colors.push(1,1,1)
    }
    g.setIndex(ix)
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(points.length*3),3).setUsage(T.DynamicDrawUsage))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.88,metalness:0,vertexColors:true})
    const dye=group==='robe'?1:group==='sleeve'?.65:.12
    mat.customProgramCacheKey=()=> 'cloth-'+group
    mat.onBeforeCompile = shader=>{
      shader.vertexShader='varying vec2 silkUV;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsilkUV = uv;')
      shader.fragmentShader='varying vec2 silkUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float x=abs(silkUV.x-.5)*2.;
        float hem=1.-smoothstep(.002,.007,abs(silkUV.y-.946));
        float trim=1.-smoothstep(.012,.033,abs(x-.89));
        vec2 knot=vec2(x,(silkUV.y-.67)*4.);
        float lozenge=1.-smoothstep(.008,.032,abs(dot(vec2(1.),abs(knot))-.504));
        float spine=(1.-smoothstep(.012,.036,x))*(1.-smoothstep(.272,.32,abs(knot.y)));
        float leaf=1.-smoothstep(.008,.026,abs(length((knot-vec2(.125,.02))*vec2(1.,.62))-.124));
        float jacquard=max(lozenge,max(spine,leaf));
        float weft=0.5+0.5*sin(49.*silkUV.x+sin(9.*silkUV.y));
        float thread=max(max(trim,hem)*.65,jacquard*.42)*${dye.toFixed(2)};
        vec3 greyJade=diffuseColor.rgb*.67+vec3(.039,.093,.098);
        diffuseColor.rgb=mix(diffuseColor.rgb,greyJade,thread);
        diffuseColor.rgb*=.85+.12*silkUV.y+.045*weft;
      `).replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*.29;\n#include <opaque_fragment>')
    }
    const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true
    mesh.name='织物 · '+group
    this.origin.add(mesh)
    if(fitted&&group==='robe')this.character.bindRidingTrain(mesh)
    this.strips.push({mount,frame:new T.Matrix4(),cols,rows,points,links,mesh,color,group,length,side,width})
    return mesh
  }
  reset(){this.fresh=true;this.previousStep=0}
  update(dt:number,p:Player,t:number){
    const {x,y:vertical,z}=p.velocity,a=p.yaw
    // During dialogue the actor still breathes and the sleeves still move,
    // but the frozen capsule's last input velocity is not a wind source.
    const stationary=!this.fresh&&p.mode==='ground'&&this.previousPosition.distanceToSquared(p.position)<1e-12
    this.previousPosition.copy(p.position)
    const forward=stationary?0:x*Math.sin(a)-z*Math.cos(a),strafe=stationary?0:x*Math.cos(a)+z*Math.sin(a)
    const turn=this.fresh?0:clamp(Math.atan2(Math.sin(a-this.lastYaw),Math.cos(a-this.lastYaw))/Math.max(.01,dt),-2.5,2.5)
    this.lastYaw=a
    this.character.animateDetail(t,clamp(Math.abs(forward)/22,0,1.2))
    if(dt<=0&&!this.fresh)return
    const time=clamp(dt,.001,.066),steps=Math.ceil(time*84),h=time/steps
    const surge=this.fresh?0:clamp((forward-this.lastForward)/time,-31,44)
    const sway=this.fresh?0:clamp((strafe-this.lastLateral)/time,-31,31)
    this.lastForward=forward;this.lastLateral=strafe
    this.origin.updateWorldMatrix(true,false)
    this.inverse.copy(this.origin.matrixWorld).invert()
    for(const sheet of this.strips){
      const {mount,cols,rows,points,links,side,group}=sheet
      // River owns six bound hair meshes; never draw the two legacy cards
      // on top. Cloth and non-River hairstyles keep their original solver.
      if(group==='hair') {
        sheet.mesh.visible=!this.character.riverActive
        if(!sheet.mesh.visible)continue
      }
      const n=points.length
      mount.updateWorldMatrix(true,false)
      this.joint.multiplyMatrices(this.inverse,mount.matrixWorld)
      const hair=group==='hair',robe=group==='robe',sleeve=group==='sleeve',belt=group==='belt'
      const fitted=!!points[0].fold
      const lean=hair?1.21:robe?.84:1,wind=clamp(forward,-7,36)
      const friction=Math.exp(-h*(hair?6.1:robe?8.5:9.5))
      const {back,seam,outward}=this
      back.setFromMatrixColumn(this.joint,2);back.y=0;back.normalize()
      outward.setFromMatrixColumn(this.joint,0);outward.y=0;outward.normalize().multiplyScalar(side)
      seam.copy(points[(cols-1)>>1].anchor).applyMatrix4(this.joint)
      // Move *both* history samples into the new mount's frame before
      // applying inertia. A spin changes the torso axes in a single fixed
      // step. Transporting the collar, but allowing the hem to lag behind,
      // prevents the ribbon from stretching through the body to catch up.
      this.carried.copy(sheet.frame).invert().premultiply(this.joint)
      sheet.frame.copy(this.joint)
      for(let j=0;j<n;j++){
        const {p,old,anchor,fold}=points[j],v=Math.floor(j/cols)/(rows-1)
        fold?.target?.copy(fold.rest).applyMatrix4(this.joint)
        if(this.fresh||j<cols){
          p.copy(fold?.rest??anchor).applyMatrix4(this.joint)
          if(j>=cols&&!fold){
            p.y-=v*sheet.length
            p.addScaledVector(back,.104*v).addScaledVector(outward,.041*v*v)
          }
          old.copy(p);continue
        }
        const amount=1-(sleeve?.17:hair?.35:robe?.43:.31)*v*v*(2-v)
        p.lerp(this.diff.copy(p).applyMatrix4(this.carried),amount)
        old.lerp(this.diff.copy(old).applyMatrix4(this.carried),amount)
      }
      for(let s=0;s<steps;s++){
        const clock=this.clock+h*(s+1)
        // Verlet stores displacement, not velocity. If an update is split
        // differently, rescale the previous displacement to the new dt.
        const damping=friction*(s===0&&this.previousStep?clamp(h/this.previousStep,.4,2.5):1)
        for(let j=cols;j<n;j++){
          const {p,old}=points[j],v=Math.floor(j/cols)/(rows-1)
          const phase=clock*5.1-v*8.2+side*1.68+(j%cols)*.39
          this.delta.subVectors(p,old).multiplyScalar(damping)
          old.copy(p)
          if(fitted)this.dir.set(lean*(-strafe*.6-sway*.19+turn*4+(robe?0:side*.36)+Math.sin(phase)*1.72),
            -16.5+Math.sin(phase*.87)*1.83+clamp(-vertical*.46,-7,12),
            (robe?1.6:1.1)+Math.cos(phase)*1.52+wind*lean*1.16+surge*.24)
          else this.dir.set(lean*(-strafe*.77-sway*.28+turn*7+side*1.5+Math.sin(phase)*3.3),
            -14.58+Math.sin(phase*.87)*2.8+clamp(-vertical*.46,-7,12),
            (hair?7:robe?4:3)+Math.cos(phase)*2+wind*lean*1.72+surge*.34)
          p.add(this.delta).addScaledVector(this.dir,h*h)
        }
        for(let pass=0;pass<5;pass++){
          for(const e of links){
            const a=points[e.a].p,b=points[e.b].p
            const movableA=e.a>=cols,movableB=e.b>=cols
            if(!movableA&&!movableB)continue
            this.diff.subVectors(b,a)
            const d=Math.max(1e-6,this.diff.length())
            this.diff.multiplyScalar((1-e.len/d)*e.k*(movableA&&movableB?.5:1))
            if(movableA)a.add(this.diff)
            if(movableB)b.sub(this.diff)
          }
          for(let i=cols;i<n;i++){
            const p=points[i].p,v=Math.floor(i/cols)/(rows-1)
            p.y=Math.max(.03,p.y)
            // Project in the animated torso's coordinates rather than
            // keeping a fixed Z plane behind a rotating character.
            if(robe||hair){
              const behind=back.x*(p.x-seam.x)+back.z*(p.z-seam.z)
              const min=fitted?.070*v-.009+points[i].fold!.bow:(robe?.089:.066)*v-.017
              if(behind<min)p.addScaledVector(back,min-behind)
            }else if(belt){
              const across=outward.x*(p.x-seam.x)+outward.z*(p.z-seam.z)
              const min=.036*v-.017
              if(across<min)p.addScaledVector(outward,min-across)
            }else if(sleeve&&fitted){
              // Keep the loose fold on the elbow's underside while casting.
              // Its own end can flutter; it cannot turn into a free flag.
              const {target,slack}=points[i].fold!
              this.diff.subVectors(p,target!)
              const dist=this.diff.lengthSq()
              if(dist>slack*slack)p.copy(target!).addScaledVector(this.diff,slack/Math.sqrt(dist))
            }else if(sleeve&&p.y<1.32&&p.y>.60){
              // A crossed arm is allowed; only push out of the trunk.
              const radius=Math.hypot(p.x,p.z),min=.153*Math.min(1,v*2.12)
              if(radius>1e-5&&radius<min){
                const k=min/radius;p.x*=k;p.z*=k
              }
            }
          }
        }
        // Tensile limiter: distribute hard changes along the warp from the
        // seam outwards, and apply the same correction to the old sample.
        // Moving only p would inject artificial energy at the next step.
        for(let i=cols;i<n;i++){
          const {p,old,maxStep}=points[i]
          this.diff.subVectors(p,points[i-cols].p)
          const d2=this.diff.lengthSq()
          if(d2>maxStep*maxStep){
            this.diff.multiplyScalar(maxStep/Math.sqrt(d2)-1)
            p.add(this.diff);old.add(this.diff)
          }
        }
      }
      const g=sheet.mesh.geometry,pos=g.getAttribute('position'),col=g.getAttribute('color')
      const color=sheet.color
      for(let j=0;j<n;j++){
        const {x,y,z}=points[j].p
        pos.setXYZ(j,x,y,z);col.setXYZ(j,color.r,color.g,color.b)
      }
      pos.needsUpdate=true;col.needsUpdate=true;g.computeVertexNormals()
    }
    this.fresh=false;this.clock+=time;this.previousStep=h
  }
  dispose(){
    if(this.character.riverCoat)this.character.bindRidingTrain()
    for(const s of this.strips){s.mesh.removeFromParent();s.mesh.geometry.dispose();(s.mesh.material as T.Material).dispose()}
    this.strips.length=0
  }
}
