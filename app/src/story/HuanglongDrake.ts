import * as T from 'three'

// Original fire-cloud spirit. Its teeth, breath, turning spine and moving mouth
// are geometry. The eye effect can project the same mouth used by the vortex.
const {sin,cos,PI}=Math
const {lerp,smootherstep:s,clamp}=T.MathUtils
const TAU=PI*2
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
type V=T.Vector3
type Joint=readonly [x:number,y:number,z:number,r:number]
type Jaw=readonly [x:number,y:number,ry:number,rz:number]
type Knot=readonly [x:number,y:number,z:number]
const ink=0x3a0b1a,wine=0x72131a,brick=0xaf2723,flame=0xf0521b,hot=0xff8c23,
      gold=0xffcc55,honey=0xffe69a,pearl=0xfffadc,black=0x180918

/** Batch hard crests, curved whiskers, carved jaws and teeth by articulation,
 * not by ornament. Both sides have their own eye socket and visible fang. */
class Face {
  private readonly points:number[]=[]
  private readonly colors:number[]=[]
  private readonly cells:number[]=[]
  private readonly dye=new T.Color()
  private readonly accent=new T.Color()
  private readonly n:number
  private readonly low:boolean
  constructor(low:boolean){this.low=low;this.n=low?8:14}
  private sample(p:V,tint:number,weight=1,accent=tint,fade=0){
    this.points.push(p.x,p.y,p.z)
    const c=this.dye.setHex(tint)
    if(fade)c.lerp(this.accent.setHex(accent),fade)
    this.colors.push(c.r*weight,c.g*weight,c.b*weight)
  }
  private stitch(first:number,count:number,n:number){
    for(let i=0;i<count-1;i++)for(let j=0;j<n;j++){
      const a=first+i*n+j,b=first+i*n+(j+1)%n
      this.cells.push(a,b,a+n,b,b+n,a+n)
    }
  }
  profile(rows:readonly Jaw[],base:number,top:number){
    const first=this.points.length/3
    for(const [x,y,ry,rz] of rows)for(let j=0;j<this.n;j++){
      const a=TAU*j/this.n
      this.sample(vec(x,y+cos(a)*ry,sin(a)*rz),cos(a)>.4?top:base,.78+.22*cos(a))
    }
    this.stitch(first,rows.length,this.n)
  }
  oval(x:number,y:number,z:number,rx:number,ry:number,rz:number,tilt:number,tint:number,light=1){
    const first=this.points.length/3,n=this.n,stacks=this.low?5:8
    for(let i=0;i<=stacks;i++)for(let j=0;j<n;j++){
      const a=PI*i/stacks,b=TAU*j/n,u=-cos(a)*rx,w=cos(b)*sin(a)*ry
      this.sample(vec(x+u*cos(tilt)-w*sin(tilt),y+u*sin(tilt)+w*cos(tilt),z+rz*sin(b)*sin(a)),tint,light*(.89+.11*cos(b)))
    }
    this.stitch(first,stacks+1,n)
  }
  horn(p:readonly Joint[],base:number,tip:number,flatten=1,slender=false){
    const first=this.points.length/3,n=slender?(this.low?3:5):this.low?5:8
    const nodes=p.map(([x,y,z])=>vec(x,y,z))
    const path=new T.CatmullRomCurve3(nodes,false,'catmullrom',.43)
    const steps=nodes.length*(slender?3:this.low?1:2)
    const up=vec(),edge=vec(),axis=vec(0,0,1)
    for(let i=0;i<=steps;i++){
      const u=i/steps,at=path.getPoint(u),tangent=path.getTangent(u)
      up.crossVectors(axis,tangent).normalize()
      edge.crossVectors(tangent,up).normalize()
      const id=u*(p.length-1),k=Math.min(Math.floor(id),p.length-2)
      const r=lerp(p[k][3],p[k+1][3],id-k)
      for(let j=0;j<n;j++){
        const a=TAU*j/n
        this.sample(at.clone().addScaledVector(up,r*cos(a)).addScaledVector(edge,flatten*r*sin(a)),
          base,(.72+.28*cos(a))*(slender?1.11:1),tip,s(u,.25,.97))
      }
    }
    this.stitch(first,steps+1,n)
  }
  mesh(mat:T.ShaderMaterial,name:string){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    g.setAttribute('dye',new T.Float32BufferAttribute(this.colors,3))
    g.setIndex(this.cells)
    g.computeVertexNormals()
    const m=new T.Mesh(g,mat);m.name=name
    return m
  }
}

function carve(low:boolean) {
  const h=new Face(low), j=new Face(low)
  // Blunt nose, a high bridge and a cheek that wraps around the neck.
  h.profile([[-.965,.018,.012,.025],[-.91,.057,.108,.18],[-.78,.087,.153,.24],
    [-.63,.052,.116,.24],[-.41,.102,.164,.26],[-.20,.138,.213,.36],
    [.062,.104,.333,.38],[.30,.039,.306,.308],[.46,.011,.197,.23],[.5,.01,.025,.025]],brick,flame)
  h.profile([[-.90,-.050,.004,.035],[-.82,-.066,.038,.224],[-.61,-.067,.038,.246],
    [-.34,-.09,.048,.28],[-.05,-.115,.087,.30],[.13,-.135,.064,.16],[.20,-.125,.005,.026]],wine,hot)
  h.oval(-.06,-.144,0,.229,.213,.213,.39,ink)
  h.horn([[-.74,.18,0,.04],[-.44,.253,0,.056],[-.25,.343,0,.073],
    [.04,.42,0,.095],[.44,.616,0,.018],[.66,.717,0,0]],hot,honey,.58)
  // The lower jaw turns about the cheek. The skin under the chin stays thick
  // enough to read against a bright sky even in the wide 390px portrait shot.
  j.profile([[-.89,-.267,.001,.01],[-.817,-.284,.059,.16],[-.70,-.299,.078,.218],
    [-.445,-.328,.077,.234],[-.19,-.307,.078,.255],[.03,-.25,.091,.217],
    [.18,-.132,.086,.16],[.23,-.11,.01,.018]],hot,wine)
  j.oval(-.53,-.247,0,.31,.035,.158,.05,0xcf3436)
  j.horn([[-.73,-.326,0,.054],[-.536,-.486,0,.053],[-.30,-.46,0,.032],
    [-.10,-.516,0,.001]],flame,gold,.64)
  for(const side of [-1,1]){
    const z=(value:number)=>value*side
    // Forward ivory fang and small backward-curved teeth. Leave a real slit
    // of sky between the teeth rather than painting it onto the muzzle.
    h.horn([[-.759,-.066,z(.167),.056],[-.754,-.182,z(.176),.042],
      [-.708,-.284,z(.164),.005]],gold,pearl,.80)
    for(const x of [-.60,-.46,-.328]){
      h.horn([[x,-.084,z(.19),.037],[x+.039,-.183,z(.198),.001]],honey,pearl)
    }
    for(const x of [-.638,-.472]){
      j.horn([[x,-.249,z(.169),.043],[x+.031,-.155,z(.174),.003]],gold,pearl)
    }
    h.oval(-.82,.116,z(.209),.066,.035,.024,-.35,ink)
    // A swept jaw and a narrow lip catch the warm reflection from below.
    h.horn([[-.917,.100,z(.167),.008],[-.805,.054,z(.237),.009],[-.679,.093,z(.248),.011],
      [-.517,.146,z(.242),.001]],hot,gold,.91,true)
    h.horn([[-.916,-.022,z(.113),.003],[-.82,-.035,z(.223),.011],[-.538,-.045,z(.261),.011],
      [-.306,-.074,z(.289),.016],[-.188,-.05,z(.34),0]],gold,hot,.78,true)
    j.horn([[-.856,-.287,z(.109),.005],[-.698,-.318,z(.222),.01],[-.397,-.337,z(.239),.014],
      [-.174,-.303,z(.256),.022],[.077,-.187,z(.211),.003]],hot,gold,.93,true)
    h.horn([[-.93,.102,z(.162),.016],[-.83,.19,z(.199),.034],[-.707,.181,z(.198),.012]],gold,flame)
    h.oval(-.071,-.008,z(.299),.244,.132,.105,.24,wine)
    h.horn([[-.307,.066,z(.313),.003],[-.261,.014,z(.342),.018],[-.154,-.041,z(.39),.069],
      [.086,-.063,z(.383),.081],[.317,.057,z(.338),.013]],brick,flame,.62)
    if(!low){
      h.horn([[-.307,.052,z(.303),.006],[-.226,-.021,z(.388),.009],[-.092,-.055,z(.44),.016],
        [.089,-.046,z(.433),.017],[.32,.059,z(.36),0]],hot,gold,.74,true)
      h.horn([[-.243,-.075,z(.334),.016],[-.17,-.143,z(.346),.024],[-.06,-.172,z(.359),.03],
        [.336,-.155,z(.412),0]],wine,hot,.89,true)
    }
    h.oval(-.183,.159,z(.338),.196,.101,.05,.37,ink)
    h.oval(-.201,.159,z(.378),.130,.056,.035,.32,0xffab21,1.10)
    h.oval(-.225,.153,z(.404),.063,.054,.013,.27,gold,1.13)
    h.oval(-.236,.149,z(.422),.022,.054,.009,-.12,black)
    h.oval(-.253,.174,z(.43),.013,.011,.007,0,pearl,1.27)
    h.horn([[-.404,.094,z(.256),0],[-.332,.148,z(.356),.017],[-.201,.206,z(.418),.022],
      [-.009,.266,z(.402),.028],[.234,.277,z(.382),.001]],black,wine,.7,true)
    // Narrow oblique brow, gold temple and two curved antlers.
    h.horn([[-.404,.148,z(.231),.008],[-.254,.222,z(.383),.051],
      [-.053,.31,z(.402),.083],[.201,.361,z(.427),.035],[.446,.446,z(.468),0]],flame,honey,.68)
    if(!low){
      h.horn([[-.355,.173,z(.311),.004],[-.198,.249,z(.436),.017],[.061,.33,z(.448),.021],
        [.308,.403,z(.435),0]],gold,honey,.74,true)
      h.horn([[-.691,.117,z(.223),.004],[-.528,.111,z(.263),.008],[-.412,.143,z(.275),.01],
        [-.243,.261,z(.319),.001]],brick,hot,.7,true)
      h.horn([[-.403,.071,z(.264),.003],[-.286,.086,z(.349),.009],[-.144,.091,z(.397),.009],
        [-.015,.155,z(.383),0]],hot,honey,.80,true)
    }
    h.horn([[-.232,.052,z(.298),.037],[.055,.042,z(.406),.042],[.307,.196,z(.373),.026],
      [.42,.224,z(.38),.001]],flame,gold,.64)
    h.horn([[.084,.29,z(.193),.12],[.26,.521,z(.239),.087],[.506,.628,z(.263),.062],
      [.751,.72,z(.28),.035],[.966,.917,z(.306),.001]],brick,honey,.94)
    h.horn([[.431,.606,z(.246),.062],[.468,.795,z(.234),.034],[.603,.959,z(.249),.001]],gold,honey)
    if(!low)h.horn([[.153,.348,z(.29),.008],[.294,.541,z(.332),.015],
      [.502,.628,z(.326),.011],[.741,.715,z(.312),.003]],hot,gold,.79,true)
    // Layered flame lappets on each temple, hooked ends like brushwork.
    for(let i=0;i<5;i++){
      const a=.214-i*.117,length=.78+.12*cos(i*2.4),offset=.42-i*.147
      h.horn([[.015,a,z(.265),.067],[.29,a+.015,z(.335),.125],
       [.52,a+offset*.39,z(.37),.081],[length,a+offset*.61,z(.27),.046],
       [length+.38,a+offset+.124,z(.213),.001]],i%2===0?brick:wine,flame,.56)
      if(!low||i%2===0)h.horn([[.151,a+.045,z(.334),.017],[.306,a+.069,z(.394),.028],
       [.529,a+.036+offset*.39,z(.413),.022],[length+.18,a+offset*.82+.064,z(.267),0]],hot,gold,.61)
    }
    h.horn([[-.778,.041,z(.21),.028],[-.95,.056,z(.327),.021],[-1.054,.216,z(.389),.018],
      [-.899,.349,z(.502),.014],[-.644,.426,z(.485),.01],[-.355,.57,z(.436),.003]],gold,honey,1,true)
    if(!low)j.horn([[-.62,-.281,z(.177),.022],[-.531,-.399,z(.264),.016],[-.18,-.486,z(.38),.015],
      [.127,-.392,z(.449),.012],[.348,-.405,z(.524),.008],[.63,-.598,z(.578),.002]],hot,honey,1,true)
  }
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,toneMapped:false,
    vertexShader:`attribute vec3 dye;
      varying vec3 paint,n;
      void main() {
        paint=dye;n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 paint,n;
      void main(){
        vec3 N=normalize(n+vec3(.0001));
        N=N.z<0.?-N:N;
        float rim=pow(1.-abs(N.z),3.);
        float sun=clamp(.26+.77*dot(N,normalize(vec3(-.25,.71,.65))),0.,1.);
        vec3 c=paint*(.72+.39*sun)+vec3(.28,.067,.006)*rim*smoothstep(.015,.34,paint.r);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
  return {upper:h.mesh(mat,'焰蛟 · 额角与金须'),lower:j.mesh(mat,'焰蛟 · 獠牙下颌')}
}


// Three independent poses, expressed relative to the convergence of the
// two streams. Each joint reaches the cloud in turn, from snout to tail.
const watch:readonly Knot[]=[
  [-1.40,-1.79,.77],[-.66,-1.45,.51],[.52,-1.09,-.13],[1.65,-1.03,-.65],
  [2.57,-1.42,-.62],[2.66,-2.10,.09],[1.73,-2.46,.59],[.39,-2.47,.34],
  [-.14,-2.84,-.38],[.50,-3.21,-.74],[1.90,-3.04,-.08],[3.16,-2.62,.61]
]
const swallow:readonly Knot[]=[
  [-1.07,-.04,.70],[-.44,.26,.5],[.51,.67,-.17],[1.53,.75,-.73],
  [2.44,.26,-.52],[2.43,-.41,.13],[1.57,-.75,.69],[.40,-.73,.40],
  [-.31,-1.10,-.41],[.42,-1.47,-.66],[1.56,-1.37,.03],[2.91,-.64,.52]
]
const grown:readonly Knot[]=[
  [-2.74,-1.21,1.22],[-1.74,.04,.66],[-.60,.97,-1.03],[1.47,1.03,-1.45],
  [2.66,.34,-.40],[2.13,-.92,.52],[.47,-1.41,.81],[-.72,-1.93,-.05],
  [-.12,-2.52,-1.1],[1.19,-2.72,-1.14],[2.54,-2.35,.07],[3.45,-1.52,.69]
]

function moving(n:number,item=3){
  return new T.BufferAttribute(new Float32Array(n*item),item).setUsage(T.DynamicDrawUsage)
}
function grid(length:number,width:number,batches=1){
  const list:number[]=[]
  for(let k=0;k<batches;k++)for(let i=0;i<length-1;i++)for(let j=0;j<width-1;j++){
    const a=(k*length+i)*width+j
    list.push(a,a+1,a+width,a+1,a+1+width,a+width)
  }
  return list
}

class Coil {
  private readonly path=new T.CatmullRomCurve3(watch.map(()=>vec()),false,'catmullrom',.49)
  private readonly tangent=vec()
  private readonly dorsal=vec()
  private readonly around=vec()
  private readonly a=vec()
  private readonly b=vec()
  private readonly c=vec()
  private readonly point=vec()
  private readonly sides:number
  private readonly length:number
  private readonly row:T.BufferAttribute
  private readonly normal:T.BufferAttribute
  private readonly rail:T.BufferAttribute
  private readonly phase={value:0}
  private readonly circle:{a:number;b:number}[]
  readonly shell:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  readonly sail:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  constructor(low:boolean){
    const n=this.length=low?68:114,d=this.sides=low?10:16
    this.circle=Array.from({length:d+1},(_,j)=>({a:cos(j*TAU/d),b:sin(j*TAU/d)}))
    this.row=moving((d+1)*n)
    this.normal=moving((d+1)*n)
    this.rail=moving(3*n)
    const g=new T.BufferGeometry(),r=new T.BufferGeometry()
    const uv=new T.BufferAttribute(new Float32Array((d+1)*n*2),2)
    const fringe=new T.BufferAttribute(new Float32Array(3*n*2),2)
    for(let i=0;i<n;i++){
      for(let j=0;j<=d;j++)uv.setXY((d+1)*i+j,i/(n-1),j/d)
      for(let j=0;j<3;j++)fringe.setXY(i*3+j,i/(n-1),j/2)
    }
    g.setAttribute('position',this.row);g.setAttribute('normal',this.normal);g.setAttribute('uv',uv);g.setIndex(grid(n,d+1))
    r.setAttribute('position',this.rail);r.setAttribute('uv',fringe);r.setIndex(grid(n,3))
    this.shell=new T.Mesh(g,new T.ShaderMaterial({
      side:T.DoubleSide,toneMapped:false,uniforms:{age:this.phase},
      vertexShader:`varying vec2 q;varying vec3 N;
        void main(){q=uv;N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 q;varying vec3 N;uniform float age;
        void main(){
          vec3 n=normalize(N+vec3(.00001));
          float shine=smoothstep(-.45,.87,dot(n,normalize(vec3(-.38,.65,.54))));
          float ridge=pow(1.-abs(n.z),2.5);
          float belly=smoothstep(.295,.355,.5-abs(q.y-.5));
          vec2 lattice=vec2(q.x*29.,q.y*12.);
          float arc=fract(lattice.y)-.5;
          float curl=abs(fract(lattice.x+.5*floor(lattice.y)+1.44*arc*arc)-.5);
          float line=1.-smoothstep(.025,.061+.04*clamp(fwidth(lattice.x),0.,1.),curl);
          float scaleDetail=1.-smoothstep(.28,.85,fwidth(lattice.x)+fwidth(lattice.y));
          float plate=.64+.36*smoothstep(.02,.16,abs(fract(lattice.x*.96)-.5));
          vec3 shell=mix(vec3(.058,.001,.006),vec3(.84,.068,.007),.13+shine*.78);
          shell*=1.-.29*scaleDetail*(1.-smoothstep(.032,.145,curl))*smoothstep(.022,.052,curl);
          float pulse=.65+.35*sin(q.x*27.-age*3.8);
          shell+=scaleDetail*line*vec3(.37,.116,.016)*pulse;
          float silk=abs(abs(q.y-.5)-.198+.014*sin(q.x*36.));
          shell+=vec3(1.10,.46,.055)*(1.-smoothstep(.007,.018,silk))*(.53+shine*.4);
          shell=mix(shell,plate*vec3(1.11,.347,.052)*(.65+.44*shine),belly);
          gl_FragColor=vec4(shell+ridge*vec3(.77,.18,.025),1.);
          #include <colorspace_fragment>
        }`
    }))
    this.shell.name='焰蛟 · 连鳞起伏';this.shell.frustumCulled=false
    this.sail=new T.Mesh(r,new T.ShaderMaterial({
      side:T.DoubleSide,toneMapped:false,uniforms:{age:this.phase},
      vertexShader:`varying vec2 q;
        void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 q;uniform float age;
        void main(){
          float u=q.x*117.-5.3*q.y-age*1.9;
          float turn=fract(u*.15915);
          float pulse=.65+.35*sin(44.*q.x-age*2.5+3.*q.y);
          float lash=.27*(1.-smoothstep(.05,.66,turn))+smoothstep(.63,1.,turn)*.27;
          if(q.y>1.-lash)discard;
          vec3 color=mix(vec3(.27,.005,.007),vec3(1.33,.228,.011),smoothstep(.04,.91,q.y+lash));
          color+=vec3(.58,.392,.049)*pulse*smoothstep(.62,.98,q.y+lash);
          color+=vec3(.61,.24,.016)*(1.-smoothstep(.01,.034,abs(q.y+lash-.856)));
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`
    }))
    this.sail.name='焰蛟 · 刃焰脊帆';this.sail.frustumCulled=false
  }
  get brow(){return this.path.points[0]}
  get tail(){return this.path.points[this.path.points.length-1]}
  bend(clock:number,amplitude:number,entry:number,show:boolean,grow:number){
    this.phase.value=clock
    const knots=this.path.points,n=knots.length
    for(let i=0;i<n;i++){
      const u=i/(n-1)
      const dive=show?1:s(entry,1.86+.62*u,2.55+.50*u)
      const pose=watch[i],coiled=swallow[i],full=grown[i]
      const k=knots[i],swim=clock*1.92-8.91*u
      const wake=amplitude*(.075+.10*u+.082*grow)
      k.set(
        lerp(lerp(pose[0],coiled[0],dive),full[0],grow)+wake*.64*sin(swim+.75),
        lerp(lerp(pose[1],coiled[1],dive),full[1],grow)+wake*sin(swim),
        lerp(lerp(pose[2],coiled[2],dive),full[2],grow)+wake*1.2*cos(swim)
      )
      if(!show){
        // Rise into the cloud, then tuck behind its front layer.
        k.x-=sin(PI*dive)*(.44-.3*u)
        k.z-=.98*dive
      }
    }
    const nrow=this.length,d=this.sides
    this.path.getPoint(0,this.a);this.b.copy(this.a)
    for(let i=0;i<nrow;i++){
      const u=i/(nrow-1),t=this.tangent,a=this.dorsal,b=this.around,p=this.point
      this.path.getPoint(Math.min(1,(i+1)/(nrow-1)),this.c)
      t.subVectors(this.c,this.a).normalize()
      a.set(-t.y,t.x,0).normalize();b.crossVectors(t,a).normalize()
      const r=(.307-.147*u+.037*sin(PI*u*2.2))*(1+1.50*grow)*(1-.99*s(u,.71,1))
      for(let j=0;j<=d;j++){
        const col=this.circle[j],idx=i*(d+1)+j
        p.copy(a).multiplyScalar(col.a).addScaledVector(b,col.b)
        this.normal.setXYZ(idx,p.x,p.y,p.z)
        p.multiplyScalar(r).add(this.b)
        this.row.setXYZ(idx,p.x,p.y,p.z)
      }
      const wave=.62+.38*sin(u*94.-clock*2.2)
      const crest=r*(.27+wave*.69)
      for(let j=0;j<3;j++){
        const w=j*.5
        p.copy(this.b).addScaledVector(a,r*.76+w*crest)
          .addScaledVector(t,w*w*crest*.73).addScaledVector(b,w*.042*sin(u*73.-clock*2.))
        this.rail.setXYZ(i*3+j,p.x,p.y,p.z)
      }
      this.a.copy(this.b);this.b.copy(this.c)
    }
    this.row.needsUpdate=true;this.normal.needsUpdate=true;this.rail.needsUpdate=true
  }
}


// Small repeatable current map. No image dependency, lighting changes or
// per-frame texture upload. The lower tier halves its size in both axes.
function currentMap(low:boolean) {
  const n=low?64:128
  const values=new Uint8Array(n*n*4)
  let state=730
  const next=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  for(let i=0;i<3;i++){
    const layer=new Float32Array(n*n)
    let strength=1,norm=0
    for(let m=4;m<=n/2;m*=2){
      const source=Float32Array.from({length:m*m},next)
      norm+=strength
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const u=x*m/n,v=y*m/n,u0=Math.floor(u),v0=Math.floor(v)
        const u1=(u0+1)%m,v1=(v0+1)%m,a=s(u-u0,0,1),b=s(v-v0,0,1)
        layer[y*n+x]+=strength*lerp(
          lerp(source[v0*m+u0],source[v0*m+u1],a),
          lerp(source[v1*m+u0],source[v1*m+u1],a),b)
      }
      strength*=.58
    }
    for(let j=0;j<n*n;j++){values[4*j+i]=Math.round(layer[j]*255/norm);values[4*j+3]=255}
  }
  const t=new T.DataTexture(values,n,n,T.RGBAFormat)
  t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=T.RepeatWrapping
  t.needsUpdate=true
  return t
}

function sprites(n:number){
  const g=new T.BufferGeometry()
  const uv=new T.BufferAttribute(new Float32Array(n*8),2),faces:number[]=[]
  for(let i=0;i<n;i++){
    const a=i*4
    uv.setXY(a,-1,-1);uv.setXY(a+1,1,-1);uv.setXY(a+2,1,1);uv.setXY(a+3,-1,1)
    faces.push(a,a+1,a+2,a,a+2,a+3)
  }
  g.setAttribute('uv',uv);g.setIndex(faces)
  return g
}

class CinderCloud {
  readonly mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  readonly map:T.DataTexture
  private readonly pull={value:0}
  private readonly scale={value:0}
  private readonly density={value:0}
  private readonly age={value:0}
  private readonly target={value:vec()}
  constructor(low:boolean){
    this.map=currentMap(low)
    const n=low?12:19,g=sprites(n)
    const p=new T.BufferAttribute(new Float32Array(n*12),3)
    const size=new T.BufferAttribute(new Float32Array(n*12),3)
    for(let i=0;i<n;i++){
      // A continuous dark bed, then irregular, individually lit, rolling lips.
      const bottom=i<3
      const a=TAU*(i-3)/(n-3)
      const x=bottom?(i-1)*1.58:2.25*cos(a)+.12*cos(a*11)
      const y=bottom?-.12:.77*sin(a)+.12*sin(a*7)
      const w=bottom?2.06:1.16+.27*cos(i*7.31)
      const h=bottom?1.41:.93+.24*sin(i*1.97)
      for(let j=0;j<4;j++){
        p.setXYZ(i*4+j,x,y,bottom?.56+i*.02:1.35+i*.034)
        size.setXYZ(i*4+j,w,h,i*.713)
      }
    }
    g.setAttribute('position',p);g.setAttribute('extent',size)
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({
      transparent:true,depthWrite:false,toneMapped:false,
      uniforms:{pull:this.pull,spread:this.scale,amount:this.density,age:this.age,target:this.target,field:{value:this.map}},
      vertexShader:`
        attribute vec3 extent;
        uniform float age,spread,pull;
        uniform vec3 target;
        varying vec2 q;
        varying float seed;
        void main(){
          q=uv;seed=extent.z;
          float phase=age*.77+seed;
          vec3 cloud=position;
          cloud.xy+=vec2(.105*sin(phase),.13*cos(phase*1.13));
          cloud.xy*=spread;
          float turn=pull*1.86;
          cloud.xy=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*cloud.xy;
          vec4 eye=modelViewMatrix*vec4(mix(cloud,target,pull),1.);
          eye.xy+=q*extent.xy*spread*(1.-pull*.87)*(.96+.053*cos(phase*1.7));
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`
        uniform float age,amount;
        uniform sampler2D field;
        varying vec2 q;
        varying float seed;
        void main(){
          vec2 p=q*vec2(.39,.441)+seed;
          vec3 a=texture2D(field,p+vec2(age*.057,-age*.086)).rgb;
          vec3 b=texture2D(field,p*1.83+a.rg*.23+vec2(-age*.075,-age*.17)).bgr;
          float w=.60*a.g+.40*b.b;
          float rim=.824-length(q+(a.rg-.5)*.201)+.50*(w-.5);
          float hard=smoothstep(.005,.152,rim);
          float edge=1.-smoothstep(.014,.063,abs(rim-.127));
          float plume=smoothstep(.35,.86,w+.11*b.r+.059*q.y);
          float vein=1.-smoothstep(.007,.043,abs(w+a.r*.4-.729));
          vec3 c=mix(vec3(.085,.001,.006),vec3(1.21,.064,.008),.14+.80*plume);
          c+=vec3(.76,.227,.018)*(edge*(.13+.82*plume)+.33*vein*plume);
          c*=.74+.27*smoothstep(-.62,.66,q.y);
          float alpha=amount*hard*(.69+.27*a.r);
          if(alpha<.004)discard;
          gl_FragColor=vec4(c,alpha);
          #include <colorspace_fragment>
        }`
    }))
    this.mesh.name='焰蛟 · 赤云覆首';this.mesh.frustumCulled=false;this.mesh.renderOrder=44
  }
  update(t:number,weight:number,span:number,siphon:number,mouth:V){
    this.mesh.visible=weight>.006&&span>.01
    this.pull.value=siphon;this.age.value=t;this.scale.value=span
    this.density.value=weight;this.target.value.copy(mouth)
  }
}

class Breath {
  readonly mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private readonly pos:T.BufferAttribute
  private readonly age={value:0}
  private readonly strength={value:0}
  private readonly n:number
  private readonly arms:number
  constructor(low:boolean){
    const n=this.n=low?20:38,arms=this.arms=low?4:6
    const g=new T.BufferGeometry()
    this.pos=moving(arms*n*2)
    const uv=new T.BufferAttribute(new Float32Array(arms*n*4),2)
    for(let j=0;j<arms;j++)for(let i=0;i<n;i++)for(let k=0;k<2;k++)
      uv.setXY((j*n+i)*2+k,i/(n-1),k*2-1)
    g.setAttribute('position',this.pos);g.setAttribute('uv',uv);g.setIndex(grid(n,2,arms))
    const mat=new T.ShaderMaterial({
      transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
      uniforms:{age:this.age,strength:this.strength},
      vertexShader:`varying vec2 q;
        void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float age,strength;varying vec2 q;
        void main(){
          float u=q.x;
          float v=abs(q.y);
          float beat=fract(u*2.4-age*1.68);
          float tip=smoothstep(.35,.94,beat)*(1.-smoothstep(.93,.999,beat));
          float thread=1.-smoothstep(.02,.35,v);
          float foam=.2+.8*tip;
          float a=strength*(1.-v*v)*(.25+.58*foam+.30*thread)*smoothstep(.004,.22,u);
          gl_FragColor=vec4(vec3(1.55,.275+.49*thread*foam,.035+.169*thread*tip),a);
          #include <colorspace_fragment>
        }`
    })
    mat.forceSinglePass=true
    this.mesh=new T.Mesh(g,mat)
    this.mesh.name='焰蛟 · 六道吞云';this.mesh.frustumCulled=false;this.mesh.renderOrder=46
  }
  update(t:number,mouth:V,amount:number,pull:number,amplitude:number){
    this.mesh.visible=amount>.002
    if(!this.mesh.visible)return
    this.strength.value=amount;this.age.value=t
    const n=this.n
    for(let j=0;j<this.arms;j++){
      const seed=TAU*j/this.arms
      const theta=seed+amplitude*t*.41
      const size=1-.73*pull
      const startX=cos(theta)*2.96*size,startY=sin(theta)*1.23*size
      for(let i=0;i<n;i++){
        const u=i/(n-1),w=1-u,roll=theta+u*5.32,fade=sin(PI*u)
        const x=lerp(startX,mouth.x,u)+fade*cos(roll)*.61*size
        const y=lerp(startY,mouth.y,u)+fade*sin(roll)*.89*size
        const z=lerp(1.85,mouth.z,u)+.53*fade*cos(roll-1.2)
        const dx=mouth.x-startX+size*.61*(cos(PI*u)*PI*cos(roll)-5.32*fade*sin(roll))
        const dy=mouth.y-startY+size*.89*(cos(PI*u)*PI*sin(roll)+5.32*fade*cos(roll))
        const radius=(.024+.112*w)*(.72+.28*cos(seed*1.8))/Math.max(.02,Math.hypot(dx,dy))
        const idx=(j*n+i)*2
        this.pos.setXYZ(idx,x+dy*radius,y-dx*radius,z)
        this.pos.setXYZ(idx+1,x-dy*radius,y+dx*radius,z)
      }
    }
    this.pos.needsUpdate=true
  }
}

class Heat {
  readonly mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private readonly n:number
  private readonly pos:T.BufferAttribute
  private readonly size:T.BufferAttribute
  constructor(low:boolean){
    const n=this.n=low?22:46
    const g=sprites(n)
    this.pos=moving(n*4);this.size=moving(n*4)
    g.setAttribute('position',this.pos);g.setAttribute('extent',this.size)
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({
      transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
      vertexShader:`attribute vec3 extent;
        varying vec2 q;varying float energy;
        void main(){
          q=uv;energy=extent.z;
          vec4 mv=modelViewMatrix*vec4(position,1.);
          mv.xy+=q*extent.xy*length(modelViewMatrix[0].xyz);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`varying vec2 q;varying float energy;
        void main(){
          float r=dot(q,q);
          float a=energy*(exp(-4.*r)+.35*exp(-19.*r));
          gl_FragColor=vec4(vec3(1.35,.292+.37*exp(-12.*r),.047),a);
          #include <colorspace_fragment>
        }`
    }))
    this.mesh.name='焰蛟 · 烬与余照';this.mesh.frustumCulled=false;this.mesh.renderOrder=48
  }
  private place(n:number,x:number,y:number,z:number,w:number,h:number,energy:number){
    for(let k=n*4;k<n*4+4;k++){
      this.pos.setXYZ(k,x,y,z)
      this.size.setXYZ(k,w,h,energy)
    }
  }
  update(t:number,mouth:V,tail:V,weight:number,power:number,grow:number,visible:boolean,amplitude:number){
    const w=1+grow
    this.place(0,mouth.x,mouth.y,mouth.z+.09,.54*w,.39*w,visible?.10+.62*power:0)
    this.place(1,tail.x,tail.y,tail.z,.49,.38,visible?.25:0)
    this.place(2,0,-.13,.42,4.05,1.97,weight*.26)
    for(let i=3;i<this.n;i++){
      const seed=i*2.41
      const u=(i*.347+t*(.19+.08*cos(i)))%1
      const size=.018+.026*(.5+.5*sin(seed*6.13))
      const x=cos(seed)*(2.68+grow*.49)+amplitude*sin(t*1.6+seed)*.29-.70*u
      const y=-1.93+u*3.65+.54*cos(seed*4.3)+.75*weight
      this.place(i,x,y,1.18+cos(seed*1.91),size,size*(1.65+1.56*u),
        sin(u*PI)*(.56+weight*.64+grow*.34))
    }
    this.pos.needsUpdate=true;this.size.needsUpdate=true
  }
}


export class HuanglongDrake {
  private readonly root=new T.Group()
  private readonly living=new T.Group()
  private readonly headRig=new T.Group()
  private readonly jaw:T.Mesh
  private readonly coil:Coil
  private readonly cloud:CinderCloud
  private readonly breath:Breath
  private readonly heat:Heat
  private readonly mouth=vec()
  private readonly lowerLip=vec()
  private readonly crown=vec()
  private readonly air:number
  private readonly motion:number
  private covered=false
  private full=false
  private disposed=false
  constructor(parent:T.Object3D,reduced:boolean,compact:boolean){
    this.motion=reduced?.15:1
    this.air=reduced?.21:1
    this.coil=new Coil(compact)
    this.cloud=new CinderCloud(compact)
    this.breath=new Breath(compact)
    this.heat=new Heat(compact)
    const {upper,lower}=carve(compact)
    this.jaw=lower
    this.root.name='离火 · 赤云之蛟'
    this.root.position.set(6,53,-30)
    this.root.visible=false
    this.headRig.add(upper,lower)
    this.living.add(this.headRig,this.coil.shell,this.coil.sail)
    this.root.add(this.living,this.cloud.mesh,this.breath.mesh,this.heat.mesh)
    parent.add(this.root)
  }
  get concealed(){return this.covered}
  get enlarged(){return this.full}
  head(out:T.Vector3):T.Vector3{
    if(this.disposed||!this.root.visible||!this.living.visible)return out.set(NaN,NaN,NaN)
    return this.root.localToWorld(out.copy(this.mouth))
  }
  /** Midpoint of the crest between the antlers, in world space. */
  perch(out:T.Vector3):T.Vector3{
    if(this.disposed||!this.root.visible||!this.living.visible)return out.set(NaN,NaN,NaN)
    return this.root.localToWorld(out.copy(this.crown))
  }
  update(stage:string,elapsed:number,clock:number,upward=0):void{
    if(this.disposed)return
    this.full=this.covered=false
    const cloud=stage==='cloud',show=stage==='discern',leave=stage==='draw'&&elapsed<1
    this.root.visible=(cloud||show||leave||stage==='wind')&&Number.isFinite(elapsed)&&elapsed>=0&&
      Number.isFinite(clock)&&clock>=0
    if(!this.root.visible)return
    // Evaluate from clocks, never from previous frames. Pausing, skipping a
    // frame or replaying does not bank extra energy or carry an eye lock.
    const t=Math.min(elapsed,60)
    const time=clock%16384
    const air=time*this.air
    const grow=leave?1:show?s(t,2.60,4.60):0
    const draw=show?s(t,.17,2.55):0
    const take=show?s(t,0,.31)*(1-s(t,2.08,2.56)):0
    const mass=cloud?.43*s(t,1.13,1.30)+.57*s(t,1.30,2.22):show?(1-.69*s(t,0,.38))*(1-s(t,1.82,2.55)):0
    const span=cloud?.14+.34*s(t,1.13,1.30)+.52*s(t,1.30,2.49)-.14*s(t,3.05,5.42):.86
    this.living.visible=!cloud||t<3.05
    if(this.living.visible){
      this.coil.bend(time,this.motion,cloud?t:0,show||leave,grow)
      const tilt=cloud?s(t,1.69,2.35)*(1-s(t,2.38,2.94)):0
      const flare=cloud?s(t,1.46,1.84)*(1-s(t,1.91,2.53)):0
      const size=1.03+1.52*grow+.075*flare
      const head=this.headRig
      head.position.copy(this.coil.brow)
      head.scale.setScalar(size)
      head.rotation.set(.018,.226+this.motion*(.074*sin(time*1.16)+.152*flare*sin(t*15)),
        .047+.034*this.motion*sin(time*2.13)-tilt*.78-.21*grow-.41*upward,'YXZ')
      const open=.055+.043*this.motion*(1+sin(time*1.73))+.245*flare+.256*take+.217*grow+.235*upward
      this.jaw.rotation.z=open
      this.mouth.set(-.80,-.088,0)
        .lerp(this.lowerLip.set(-.78,-.213,0).applyQuaternion(this.jaw.quaternion),.5)
        .multiplyScalar(size).applyQuaternion(head.quaternion).add(head.position)
      // Identical to the finished discern pose on draw(0), even when the
      // mount is requested directly. Collapse around the crown, not the fog.
      this.crown.set(.035,.513,0).multiplyScalar(size).applyQuaternion(head.quaternion).add(head.position)
    }else{
      this.mouth.set(0,0,0);this.crown.set(0,0,0)
    }
    const shrink=leave?Math.min(.9999,s(t,0,1)):0
    this.root.position.set(6,53,-30).addScaledVector(this.crown,shrink)
    this.root.scale.setScalar(1-shrink)
    this.cloud.update(air,mass,span,draw,this.mouth)
    this.breath.update(air,this.mouth,take,draw,this.motion)
    this.heat.update(air,this.mouth,this.coil.tail,mass,take,grow,this.living.visible,this.motion)
    this.covered=cloud&&!this.living.visible&&this.cloud.mesh.visible
    this.full=((show&&t>=4.6)||(leave&&t===0))&&this.living.visible&&!this.cloud.mesh.visible&&!this.breath.mesh.visible
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true
    this.root.visible=this.full=this.covered=false
    this.root.removeFromParent()
    const mats=new Set<T.Material>()
    this.root.traverse(node=>{
      if(node instanceof T.Mesh){
        node.geometry.dispose()
        for(const mat of Array.isArray(node.material)?node.material:[node.material])mats.add(mat)
      }
    })
    for(const mat of mats)mat.dispose()
    this.cloud.map.dispose()
    this.root.clear()
  }
}
