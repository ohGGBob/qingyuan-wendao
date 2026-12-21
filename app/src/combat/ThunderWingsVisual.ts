import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, ShaderMaterial,
  type Object3D, type Vector3
} from 'three'

const { sin, cos, PI, max, min } = Math
const ramp = (t:number) => min(1,max(0,t))
const ease = (t:number) => { t=ramp(t); return t*t*(3-2*t) }

/**
 * The long silver-white feathers at the start of the blink. Each pinion is
 * its own cambered cubic, rather than a mirrored decal. The broad leading
 * spar, staggered flight feathers and short coverts have separate depths.
 * Distances in metres relative to the shoulder. Local -Z faces the viewer.
 */
type Quill = [number,number,number,number,number,number,number,number,number]
const flights:Quill[] = [
  [.13,.07, .20,-.24, .26,-.60, .47,-.76,.102],
  [.15,.09, .26,-.30, .42,-.52, .72,-.73,.119],
  [.19,.14, .40,-.23, .55,-.57, 1.02,-.69,.134],
  [.24,.21, .51,-.16, .67,-.46, 1.30,-.57,.146],
  [.33,.31, .62,-.06, .96,-.41, 1.63,-.37,.157],
  [.44,.40, .79,.10, 1.16,-.23, 1.90,-.14,.162],
  [.52,.5, 1.03,.20, 1.35,-.05, 2.15,.16,.163],
  [.60,.57,1.13,.31, 1.56,.18, 2.34,.47,.162],
  [.66,.66,1.25,.44, 1.82,.43, 2.49,.85,.157],
  [.70,.71,1.45,.60, 1.99,.70, 2.54,1.24,.146],
  [.68,.69,1.48,.77, 2.06,1.06, 2.46,1.62,.129],
  [.59,.61,1.23,.84, 1.70,1.20, 2.08,1.68,.089]
]
const coverts:Quill[] = [
  [.10,.06, .15,-.07, .31,-.36, .53,-.37,.080],
  [.15,.10, .30,-.14, .42,-.29, .80,-.31,.102],
  [.18,.15, .38,-.04, .59,-.29, 1.08,-.19,.106],
  [.24,.19, .51,.04, .74,-.14, 1.31,-.02,.122],
  [.32,.26, .66,.09, .90,.04, 1.54,.23,.124],
  [.39,.36, .72,.20, 1.13,.17, 1.71,.52,.119],
  [.43,.42, .88,.30, 1.33,.45, 1.85,.82,.114],
  [.48,.52, .93,.60, 1.43,.64, 1.84,1.11,.098],
  [.42,.45, .85,.77, 1.10,.66, 1.48,1.21,.082]
]
const shoulder:Quill[] = [
  [.06,.04, .12,.00, .23,-.16, .48,-.13,.071],
  [.08,.06, .19,.12, .38,-.03, .73,.01,.085],
  [.08,.08, .24,.22, .48,.08, .93,.21,.092],
  [.12,.11, .34,.36, .61,.19, 1.12,.46,.101],
  [.13,.14, .46,.51, .75,.33, 1.32,.68,.094],
  [.15,.17, .56,.63, .75,.50, 1.45,.97,.079],
  [.09,.04, .36,.80, .97,.60, 1.17,1.15,.073],
  [.07,.05, .28,.61, .63,.76, .89,1.04,.055]
]

function plumage(){
  const p:number[]=[], vane:number[]=[], indices:number[]=[]
  for(const sign of [-1,1])for(const [row,set] of [flights,coverts,shoulder].entries()){
    for(const [i,[ax,ay,bx,by,cx,cy,dx,dy,h]] of set.entries()){
      const n=row===0 ? 19 : 13
      for(let j=0;j<=n;j++){
        const u=j/n,s=1-u
        const x=s*s*s*ax+3*s*s*u*bx+3*s*u*u*cx+u*u*u*dx
        const y=s*s*s*ay+3*s*s*u*by+3*s*u*u*cy+u*u*u*dy
        const vx=s*s*(bx-ax)+2*s*u*(cx-bx)+u*u*(dx-cx)
        const vy=s*s*(by-ay)+2*s*u*(cy-by)+u*u*(dy-cy)
        const w=h*Math.pow(Math.max(.0001,sin((.105+.895*u)*PI)),.81)/Math.hypot(vx,vy)
        for(const side of [-1,-.56,0,.56,1]){
          const f=w*side*(side<0?1.07:.92)
          const keel=(.044-.044*side*side)*sin(PI*u)
          // Stagger adjacent vanes in depth. The upper rachis curls back,
          // separating the spar from the trailing edge in a three-quarter view.
          p.push(sign*(x-vy*f),y+vx*f,-.054-.081*x-.14*u-.072*row-.008*i-keel-.019*side)
          vane.push(u,side,row,i)
        }
        if(j===0)continue
        const a=p.length/3-10
        for(let k=0;k<4;k++)indices.push(a+k,a+5+k,a+1+k,a+5+k,a+6+k,a+1+k)
      }
    }
  }
  return new BufferGeometry().setAttribute('position',new Float32BufferAttribute(p,3))
    .setAttribute('vane',new Float32BufferAttribute(vane,4)).setIndex(indices)
}

// Beam paths and vanes run the identical deformation in shoulder space. The
// shoulder moves first; the tips flex behind and then overtake on the return.
const backPose=/* glsl */`
uniform float openWing, sweep, fit, curl, phase, bank;
vec3 wingPose(vec3 point){
  float ax=abs(point.x),side=sign(point.x);
  float outboard=smoothstep(.095,2.55,ax);
  float lift=smoothstep(.05,1.50,point.y);
  float lag=sin(3.14159265*openWing);
  float flex=outboard*(.85+.15*lift);
  float fold=clamp(1.-openWing+.22*lag*flex,0.,1.);
  // The elbow opens sideways before the entire wing beats down.
  float hinge=smoothstep(.06,.96,ax);
  float delay=1.-.40*outboard;
  float beat=sweep*hinge*delay+sweep*outboard*.66;
  float roll=fold*(.34+.53*lift);
  float sy=point.y*cos(roll)-sin(roll)*ax*.72;
  float sx=ax*(1.-.61*fold)+.097*point.y*sin(roll);
  float flick=sin(phase-1.8*ax+side*.17)*curl;
  float tip=flex*(flick+.19*(1.-fit));
  point.x=side*fit*(sx+.13*beat-.08*tip);
  // The lowest primary should brake first, not pass through the ground
  // as the elbow drives downward (flat-ground minimum: ~0.13 m).
  float reach=.47+.21*smoothstep(-.70,.16,point.y);
  point.y=sy-.09*fold-reach*beat+tip-.16*fold*hinge;
  point.z-=fold*(.09+.60*flex)+.18*beat+.095*flick*hinge+.26*lag*flex;
  // Roll around the wrist, beyond the short coverts, rather than scaling
  // both fans uniformly. The leading edge bites into the downstroke and
  // the long outer vanes pitch back. Keep the lowest tips clear of ground.
  float wrist=smoothstep(.68,2.42,ax);
  float torque=wrist*(.49*sweep-.32*lag+.56*flick);
  float dy=point.y-.48,dz=point.z+.39;
  float co=cos(torque),sn=sin(torque);
  point.y+=((co-1.)*dy-sn*dz)*smoothstep(-.89,.15,point.y);
  point.z+=sn*dy+(co-1.)*dz;
  // Local +X points to camera-left. Tuck the inside wing as the other
  // shoulders the turn, then level out during the braking beat.
  float lean=bank*side*hinge;
  point.x*=1.+.13*min(0.,lean);
  point.y+=lean*(.17+.16*wrist)*smoothstep(-.86,.06,point.y);
  point.z+=.24*lean*wrist;
  return point;
}
`
const featherVertex=backPose+/* glsl */`
attribute vec4 vane;
varying vec4 v;
varying vec2 wingAt;
void main(){
  v=vane;wingAt=vec2(abs(position.x),position.y);
  // Feather-by-feather torsion around the rachis. The bend also vanishes
  // at the pointed tip, so both edges always meet.
  vec3 quill=wingPose(position);
  quill.z+=vane.y*sin(3.14159265*vane.x)*(.91-.27*vane.z)
    *(.060*sweep+.25*curl*sin(phase-.55*vane.w));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(quill,1.);
}`
const featherFragment=/* glsl */`
varying vec4 v;
varying vec2 wingAt;
uniform float fade, glint, pulse;
void main(){
  float u=v.x,x=v.y,a=abs(x);
  float aa=clamp(fwidth(x)*.45,.012,.26);
  float rib=1.-smoothstep(.014,.046+aa,a);
  float lip=1.-smoothstep(.72,.97,a);
  float line=u*78.-a*(7.+3.*u)+v.w*1.61;
  float notch=smoothstep(.72,1.,a)*smoothstep(.37,.96,sin(line));
  float detail=1.-smoothstep(.7,4.,fwidth(line));
  float stroke=.61*sin(line)+.28*sin(line*1.67)+.11*sin(line*3.32);
  float fringe=(1.-smoothstep(.020,.075+aa,abs(x-.76)));
  // A silver leading half against a recessed, cool blue lower web.
  float light=.065+.31*u+.32*smoothstep(-.33,.28,x)+.17*(1.-a);
  light+=.090*stroke*detail+.041*cos(v.w*2.2)-.042*v.z;
  light*=.54+.46*smoothstep(.04,.57,u);
  vec3 jet=vec3(.004,.019,.044);
  vec3 mid=vec3(.068,.236,.323);
  vec3 metal=mix(jet,mid,smoothstep(.03,.43,light));
  metal=mix(metal,vec3(.84,.955,1.06),smoothstep(.275,.77,light));
  // Root recess, silver bevel and discontinuous pale shaft. No overlaid
  // additive sheets: avoid blowing out the player's silhouette in bloom.
  metal=mix(jet,metal,.07+.93*lip);
  float at=clamp((wingAt.x+.27*wingAt.y)/2.88,0.,1.);
  float flash=1.-smoothstep(.02,.18,abs(at-glint));
  float heel=1.-smoothstep(.12,.56,wingAt.x);
  float warm=smoothstep(1.1,1.9,v.z)*heel;
  vec3 silk=mix(vec3(.56,.84,.965),vec3(.92,.65,.32),warm);
  metal=mix(metal,silk,clamp(rib*(.64+.18*pulse)+fringe*.27+flash*.34,0.,1.));
  metal+=vec3(.13,.28,.39)*flash*(.24+.75*rib);
  // Feather tips remain crisp while the inside of the fold is dark.
  // The valley air pass samples **depth**, not object colour. A transparent
  // plume that records no depth is fogged as if it were the mountain behind
  // it. Write a feather surface, reserving holes as it dissolves so the
  // distant view does not leave a wing-shaped clear patch in the haze.
  float coverage=smoothstep(.0,.91,fade);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  if(fade<.018||grain>=coverage)discard;
  float opacity=min(1.,fade/max(coverage,.001))*(.98-.25*notch);
  gl_FragColor=vec4(metal,opacity);
  #include <colorspace_fragment>
}`

// Static shoulder-space paths. The moving pulse follows the vein continuously
// from root to tip; avoid per-frame random discharges and full-screen flashes.
function pinionVeins(){
  const p:number[]=[], tangent:number[]=[], mark:number[]=[], indices:number[]=[]
  for(const sign of [-1,1]){
    const ridge=(x:number,y:number)=>-.28-.19*Math.min(1,x*.87)-.029*y
    function path(points:[number,number][],width:number,kind:number){
      for(let j=0;j<points.length;j++){
        const [x,y]=points[j],[px,py]=points[max(0,j-1)],[nx,ny]=points[min(points.length-1,j+1)]
        const u=j/(points.length-1),idx=p.length/3
        for(const s of [-1,1]){
          p.push(x*sign,y,ridge(x,y))
          tangent.push((nx-px)*sign,ny-py,ridge(nx,ny)-ridge(px,py))
          mark.push(s,width*(.15+.85*sin(PI*u)**.72),kind,u)
        }
        if(j)indices.push(idx-2,idx-1,idx, idx-1,idx+1,idx)
      }
    }
    // Discharges stay outboard of the neck. Two small satellite paths fork
    // away from the leading tongue, then fade before reaching the trailing edge.
    path([[.13,.04],[.32,.25],[.42,.24],[.68,.55],[.63,.43],[.89,.65],[1.04,.61],
      [1.27,.86],[1.22,.72],[1.59,.98],[1.72,.95],[2.02,1.14],[1.99,1.08],[2.43,1.55]],.036,0)
    path([[.68,.53],[.77,.40],[.87,.43],[1.02,.22],[1.00,.29],[1.27,.19],[1.55,.30]],.024,0)
    path([[1.49,.93],[1.72,.79],[1.68,.74],[1.86,.64],[2.04,.70],[1.99,.62],[2.35,.49]],.018,0)
    path([[.27,.06],[.45,.02],[.41,-.04],[.70,-.16],[.78,-.11],[1.05,-.29],[1.35,-.32]],.018,0)
    // Swept quill-like gusts. Thin, tapered, not a bright disc behind the actor.
    for(let j=0;j<3;j++){
      const a:[number,number][]=[]
      for(let i=0;i<=28;i++){
        const t=i/28
        if(j===0)a.push([.22+2.29*t,.15+2.64*t-4.11*t*t+3.13*t*t*t])
        else if(j===1)a.push([.63+1.98*t,.35+.48*t-.96*t*t+.88*t*t*t])
        else a.push([.22+1.87*t,-.04-.53*sin(PI*t*.80)+.37*t*t])
      }
      path(a,j===0?.022:.015,1)
    }
  }
  return new BufferGeometry().setAttribute('position',new Float32BufferAttribute(p,3))
    .setAttribute('wingTangent',new Float32BufferAttribute(tangent,3))
    .setAttribute('mark',new Float32BufferAttribute(mark,4)).setIndex(indices)
}
const veinVertex=backPose+/* glsl */`
attribute vec3 wingTangent;
attribute vec4 mark;
varying vec4 route;
void main(){
  vec3 a=position;
  a.y+=mark.z*curl*.43*sin(phase+4.*mark.w);
  vec4 p=modelViewMatrix*vec4(wingPose(a),1.);
  vec3 d=(modelViewMatrix*vec4(wingPose(a+.05*wingTangent)-wingPose(a),0.)).xyz;
  vec2 dir=d.xy*(-p.z)+p.xy*d.z;
  vec2 side=dot(dir,dir)>1.e-9?normalize(vec2(-dir.y,dir.x)):vec2(1.,0.);
  p.xy+=side*mark.x*mark.y*clamp(-p.z*.15,.65,1.42);
  route=vec4(mark.x,mark.w,mark.z,clamp(abs(position.x)/2.54,0.,1.));
  gl_Position=projectionMatrix*p;
}`
const veinFragment=/* glsl */`
varying vec4 route;
uniform float fade,glint,pulse;
void main(){
  float gust=route.z;
  float a=abs(route.x);
  float pulseAt=1.-smoothstep(.02,.31,abs(route.w-glint));
  float charge=mix(.44+.55*pulse,.26+.60*pulseAt,gust);
  float core=1.-smoothstep(.03,.58,a);
  vec3 silver=mix(vec3(.014,.115,.23),vec3(.91,1.74,2.06),core);
  vec3 wind=mix(vec3(.069,.4,.43),vec3(.68,.96,.93),core);
  vec3 c=mix(silver,wind,gust);
  float tip=smoothstep(.0,.065,route.y)*(1.-smoothstep(.78,1.,route.y));
  float alpha=(1.-smoothstep(.50,1.,a))*tip*fade*min(.995,charge+.44*pulseAt);
  gl_FragColor=vec4(c,alpha);
  #include <colorspace_fragment>
}`

// Curved and angular branches share a single static ribbon buffer. No
// additive shell, per-frame random noise, screen flash, light or particle pool.
type Point=[number,number,number]
function forks(refusal=false){
  const p:number[]=[], tangents:number[]=[], brush:number[]=[], indices:number[]=[]
  function stroke(points:Point[],width:number,power:number){
    const n=points.length-1
    for(let i=0;i<=n;i++){
      const u=i/n,prev=points[max(0,i-1)],next=points[min(n,i+1)]
      const b=p.length/3,h=sin(PI*u)
      for(const side of [-1,1]){
        p.push(...points[i]);tangents.push(next[0]-prev[0],next[1]-prev[1],next[2]-prev[2])
        brush.push(side,width*(.09+.91*h),power*(.36+.64*h),u)
      }
      if(i)indices.push(b-2,b-1,b,b-1,b+1,b)
    }
  }
  for(const side of [-1,1]){
    const mirror=(v:Point[]):Point[]=>v.map(([x,y,z])=>[side*x,y,z])
    if(refusal){
      stroke(mirror([[.29,1.23,.15],[.45,1.31,.17],[.60,1.35,.19],[.73,1.49,.17]]),.039,1)
      stroke(mirror([[.37,1.15,.15],[.50,1.21,.17],[.64,1.29,.19]]),.024,.77)
      continue
    }
    // Two hooked silver forks, with their heels and fallen vanes at the
    // point of arrival. They stay in the scene if the player runs on.
    const branch:Point[]=side>0?
      [[1.01,1.68,.07],[1.24,1.36,.16],[1.14,1.39,.24],[1.38,1.05,.29],
        [1.18,1.12,.29],[1.10,.89,.28],[.81,.69,.33],[.93,.71,.35],[.64,.43,.25],[.73,.31,.16],[.40,.12,.10]]:
      [[.91,1.39,.09],[1.19,1.19,.19],[1.06,1.03,.27],[1.18,1.09,.28],
        [1.09,.82,.34],[.90,.74,.37],[.70,.54,.25],[.82,.58,.15],[.63,.25,.14],[.28,.10,.10]]
    stroke(mirror(branch),.029,1)
    stroke(mirror([[1.10,.88,.28],[1.24,.78,.24],[1.21,.65,.22],[1.45,.41,.18]]),.018,.90)
    stroke(mirror([[.51,.87,.15],[.60,.56,.21],[.46,.59,.21],[.60,.21,.32]]),.018,.75)
    const heel:Point[]=[]
    for(let i=0;i<=12;i++){
      const t=i/12
      heel.push([side*(.11+1.06*sin(2.2*t)),.064+.17*t*t+.027*sin(i*2.7),
        .44*cos(2.43*t)])
    }
    stroke(heel,.025,.91)
    // One broken ellipse rolls out around the heels instead of a flat flash.
    for(let j=0;j<2;j++){
      const tail:Point[]=[]
      for(let i=0;i<=28;i++){
        const t=i/28,phase=.13+j*.93+2.40*t
        tail.push([side*(1.24+.29*j)*sin(phase),.045+.075*t+.14*j*t*t,
          side*(.71+.15*j)*cos(phase)])
      }
      stroke(tail,j===0?.032:.025,j===0?.86:.68)
    }
    stroke(mirror([[.57,.10,.31],[.86,.11,.33],[1.09,.19,.24],[1.27,.22,.18]]),.017,.82)
    for(let j=0;j<7;j++){
      const a=2.399963*j+.61*side,x=.47+.61*(.5+.5*cos(a)),y=.79+.50*sin(a),z=.21*cos(a*3)
      stroke(mirror([[x-.06,y-.10,z],[x,y,z-.02],[x+.064,y+.15,z-.04]]),.025,.78)
    }
  }
  return new BufferGeometry().setAttribute('position',new Float32BufferAttribute(p,3))
    .setAttribute('pathTangent',new Float32BufferAttribute(tangents,3))
    .setAttribute('brush',new Float32BufferAttribute(brush,4)).setIndex(indices)
}
const sparkVertex=/* glsl */`
attribute vec3 pathTangent;
attribute vec4 brush;
varying vec3 stroke;
uniform float arrivalWake;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  vec3 t=(modelViewMatrix*vec4(pathTangent,0.)).xyz;
  vec2 dir=t.xy*(-p.z)+p.xy*t.z;
  vec2 side=dot(dir,dir)>1.e-9?normalize(vec2(-dir.y,dir.x)):vec2(1.,0.);
  // The confirmed tail can run straight underneath the chase camera.
  // Taper that foreground section so it does not turn into two wide
  // rails over the scene. Keep the actual endpoint and its convergence.
  float depth=-p.z;
  float tail=max(smoothstep(1.65,4.40,depth),smoothstep(.62,.93,brush.w));
  float clarity=mix(1.,tail,arrivalWake);
  p.xy+=side*brush.x*brush.y*clamp(depth*.15,.62,1.58)*mix(.36,1.,clarity);
  stroke=vec3(brush.x,brush.z*smoothstep(.40,1.4,depth)*mix(.10,1.,clarity),brush.w);
  gl_Position=projectionMatrix*p;
}`
const sparkFragment=/* glsl */`
varying vec3 stroke;
uniform float fade, amber, travel;
void main(){
  float a=abs(stroke.x);
  vec3 dark=mix(vec3(.014,.099,.20),vec3(.31,.061,.008),amber);
  vec3 silver=mix(vec3(.94,1.50,1.82),vec3(1.43,.60,.20),amber);
  vec3 c=mix(dark,silver,1.-smoothstep(.17,.67,a));
  float taper=1.-smoothstep(.72,1.,a);
  float tail=1.-smoothstep(.1,.65,travel-stroke.z);
  gl_FragColor=vec4(c,fade*stroke.y*taper*tail);
  #include <colorspace_fragment>
}`
const common={transparent:true,side:DoubleSide,forceSinglePass:true,depthTest:true,depthWrite:false,toneMapped:false}
const spark=(geometry:BufferGeometry,cut:boolean)=>new Mesh(geometry,new ShaderMaterial({
  ...common,vertexShader:sparkVertex,fragmentShader:sparkFragment,
  uniforms:{fade:{value:0},amber:{value:cut?1:0},travel:{value:0},arrivalWake:{value:0}}
}))

// One small path mesh for both cues. Its leading end only sketches a
// direction during takeoff, never a promised destination. After the cut
// it trails the actual final 4.95 m of the second (committed) sweep.
// Use the route samples, not an unswept straight chord across a slope.
const wakeSteps=18
function wakeMesh(){
  const count=6*(wakeSteps+1)*2
  const mark:number[]=[],idx:number[]=[]
  for(let strip=0;strip<6;strip++){
    const layer=strip%3
    for(let i=0;i<=wakeSteps;i++){
      const u=i/wakeSteps,n=mark.length/4
      for(const side of [-1,1])mark.push(side,[.079,.043,.022][layer]*(.09+.91*sin(PI*u)),1-.16*layer,u)
      if(i)idx.push(n-2,n-1,n,n-1,n+1,n)
    }
  }
  const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(count*3,3))
    .setAttribute('pathTangent',new Float32BufferAttribute(count*3,3))
    .setAttribute('brush',new Float32BufferAttribute(mark,4)).setIndex(idx)
  const mesh=spark(g,false)
  mesh.name='风雷翅 · 定向风痕'
  mesh.frustumCulled=false
  return mesh
}

function traceWake(mesh:ReturnType<typeof wakeMesh>,at:Vector3,yaw:number,heights:readonly number[],stride:number,outgoing:boolean){
  mesh.rotation.y=-yaw
  mesh.position.copy(at)
  mesh.material.uniforms.arrivalWake.value=outgoing?0:1
  const p=mesh.geometry.getAttribute('position'),d=mesh.geometry.getAttribute('pathTangent')
  let n=0
  for(const side of [-1,1])for(let layer=0;layer<3;layer++){
    const first=n
    for(let i=0;i<=wakeSteps;i++){
      const t=i/wakeSteps,h=sin(PI*t),step=outgoing?i:i-wakeSteps
      const floor=outgoing?(i?heights[i-1]:at.y):heights[heights.length+step-1]
      // Paired strokes converge ahead; at the exit they flare past the
      // ankles and curl up. Offset filaments split off the main arc.
      const x=side*((outgoing?.42*(1-t)+.62*h:.86-.49*t+.41*h)+layer*(.09+.06*h))
      const y=floor-at.y+.105+(outgoing?.20*(1-t)+.19*h:.11+.50*t*t+.14*h)
        +layer*(.04+.15*h)+.04*side*sin(t*4.1)
      for(let k=0;k<2;k++)p.setXYZ(n++,x,y,-step*stride)
    }
    for(let j=first;j<n;j+=2){
      const a=max(first,j-2),b=min(n-2,j+2)
      for(let k=0;k<2;k++)d.setXYZ(j+k,p.getX(b)-p.getX(a),p.getY(b)-p.getY(a),p.getZ(b)-p.getZ(a))
    }
  }
  p.needsUpdate=d.needsUpdate=true
}

/** Cosmetic only. No charge, hit, actor visibility or movement writes here. */
export class ThunderWingsVisual {
  readonly wings=new Group()
  private readonly uniform={
    openWing:{value:0},fade:{value:0},sweep:{value:0},glint:{value:-1},fit:{value:1},
    curl:{value:0},phase:{value:0},pulse:{value:0},bank:{value:0}
  }
  private readonly veins=new Mesh(pinionVeins(),new ShaderMaterial({
    ...common,vertexShader:veinVertex,fragmentShader:veinFragment,uniforms:this.uniform
  }))
  private readonly feathers=new Mesh(plumage(),new ShaderMaterial({
    ...common,depthWrite:true,vertexShader:featherVertex,fragmentShader:featherFragment,
    uniforms:this.uniform
  }))
  private readonly launch=spark(forks(),false)
  private readonly landing=spark(this.launch.geometry,false)
  private readonly stop=spark(forks(true),true)
  private readonly wake=wakeMesh()
  private turn=0
  private readonly still=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
  private mode:'idle'|'unfold'|'arrive'|'blocked'|'interrupted'='idle'
  private began=0

  constructor(scene:Object3D,root:Object3D){
    this.wings.name='风雷翅 · 银白长羽'
    this.wings.position.set(0,1.31,-.135)
    this.wings.add(this.feathers,this.veins);root.add(this.wings)
    this.veins.name='风雷翅 · 脊雷与乘风弧'
    this.veins.renderOrder=11
    this.feathers.renderOrder=10
    this.feathers.onBeforeRender=(_r,_s,cam)=>{
      // Perspective frustum ratio. Keep the tips in a slim portrait frame.
      const e=cam.projectionMatrix.elements
      this.feathers.material.uniforms.fit.value=min(1,max(.31,1.075*e[5]/e[0]))
    }
    this.launch.name='风雷翅 · 闪出银弧';this.landing.name='风雷翅 · 落点银弧';this.stop.name='风雷翅 · 折光'
    for(const m of [this.launch,this.landing,this.stop,this.wake]){m.renderOrder=12;scene.add(m)}
    this.clear()
  }
  unfold(now:number,from?:Vector3,yaw=0,turn=0,heights?:readonly number[],stride=0){
    this.clear();this.mode='unfold';this.began=now;this.turn=turn
    if(from&&heights&&heights.length>wakeSteps){
      traceWake(this.wake,from,yaw,heights,stride,true)
      this.wake.visible=true
    }
    this.draw(now)
  }
  arrive(now:number,from:Vector3,to:Vector3,yaw:number,heights?:readonly number[],stride=0,short=false){
    this.mode='arrive';this.began=now
    this.launch.position.copy(from);this.landing.position.copy(to)
    this.launch.rotation.y=this.landing.rotation.y=-yaw
    this.wake.visible=!!heights&&heights.length>wakeSteps
    if(this.wake.visible)traceWake(this.wake,to,yaw,heights!,stride,false)
    this.landing.material.uniforms.amber.value=short?.35:0
    this.stop.visible=false;this.draw(now)
  }
  deny(now:number,at:Vector3,yaw:number,interrupted:boolean){
    this.clear();this.mode=interrupted?'interrupted':'blocked';this.began=now
    this.stop.position.copy(at);this.stop.rotation.y=-yaw
    this.draw(now)
  }
  draw(now:number,at?:Vector3){
    if(this.mode==='idle')return
    const t=max(0,now-this.began),still=!!this.still?.matches
    const u=this.uniform
    const travel=this.mode==='arrive',release=this.mode==='unfold'
    if(!release&&t>=(travel?.56:.23)){this.clear();return}
    if(release){
      // The last 25 ms before commitment are a readable hold. This phase
      // is purely visual: no successful landing is implied on a refusal.
      const op=still?1:ease(t/.110)
      u.openWing.value=.105+.895*op
      u.bank.value=still?0:this.turn*op
      u.sweep.value=still?0:-.26*sin(PI*op)
      u.phase.value=still?0:op*3.30
      u.curl.value=still?0:.067*op
      u.glint.value=still?-1:op*.96
      u.pulse.value=still?.48:.15+.85*op
      u.fade.value=.22+.78*op
      if(at)this.wake.position.copy(at)
      this.wake.material.uniforms.fade.value=still?.50:.41+.58*op
      this.wake.material.uniforms.travel.value=still?0:.51*op
      this.wings.visible=true
    }else if(travel){
      // Carry the previous pose into arrival. Downstroke, brief rebound,
      // then fold into the back. Tip delay is computed separately on GPU.
      const f=ramp(t/.56),close=ease((t-.134)/.37)
      u.openWing.value=still?1:1-close
      u.bank.value=still?0:this.turn*(1-ease(t/.231))
      u.sweep.value=still?0:.83*ease(t/.170)-.99*ease((t-.17)/.163)+.16*ease((t-.333)/.15)
      u.phase.value=still?0:3.30+9.7*f
      u.curl.value=still?0:.067+.14*sin(PI*f)
      u.fade.value=1-ease((t-.204)/.338)
      u.glint.value=still?-1:.96-1.26*ease(t/.377)
      u.pulse.value=still?.48:1-.78*ease(t/.306)
      this.wings.visible=u.fade.value>.02
      const tail=ramp(t/.342)
      if(tail>=1)this.wake.visible=false
      this.wake.material.uniforms.fade.value=(still?.48:1)*(1-ease(tail))
      this.wake.material.uniforms.travel.value=still?0:1.17*tail
      for(const m of [this.launch,this.landing]){
        const near=m===this.landing
        const age=ramp(t/(near?.47:.205))
        m.visible=age<1
        const stretch=still?1:near?.75+.81*ease(age):1-.50*ease(age)
        m.scale.set(stretch,1,stretch)
        m.material.uniforms.fade.value=(1-ease(age))*(near?1:.72)
        m.material.uniforms.travel.value=still?0:age
      }
    }else{
      const u0=ease(t/.23)
      this.stop.visible=true;this.stop.material.uniforms.fade.value=1-u0
      this.stop.scale.x=still?1:1-.34*u0
      this.wings.visible=this.mode==='interrupted'&&t<.21
      u.openWing.value=still?1:1-ease(t/.205)
      u.fade.value=1-ease(t/.21);u.glint.value=-1
      u.pulse.value=0;u.curl.value=0;u.phase.value=0;u.sweep.value=0
    }
  }
  clear(){
    this.mode='idle'
    this.uniform.fade.value=this.uniform.curl.value=this.uniform.pulse.value=0
    this.uniform.glint.value=-1
    this.uniform.bank.value=this.turn=0
    this.wings.visible=this.launch.visible=this.landing.visible=this.stop.visible=this.wake.visible=false
  }
  dispose(){
    this.clear();this.wings.removeFromParent()
    for(const m of [this.feathers,this.veins,this.launch,this.landing,this.stop,this.wake]){
      m.removeFromParent();m.material.dispose()
      if(m!==this.landing)m.geometry.dispose()
    }
  }
}
