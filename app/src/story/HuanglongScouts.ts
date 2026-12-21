import * as T from 'three'

const {sin,cos,PI,abs,max,min}=Math
const {smootherstep:s,lerp}=T.MathUtils
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const noise=(x:number)=>{const a=sin(x*163.37+9.17)*17656.7821;return a-Math.floor(a)}
const COUNT=300, ONE=100

// A hundred in the first company, then two equal companies. Empty lanes
// follow the four footprints of the burnt houses, not a flat disc emitter.
function slots(){
  const row:{x:number;z:number}[]=[]
  for(let j=0;j<12;j++)for(let col=0;col<21;col++){
    if(col>=3&&col<=9&&j>=3&&j<=9)continue
    if(col>=14&&j<=6)continue
    if((col===0&&(j===0||j===11))||(col===20&&j>=10))continue
    row.push({x:6.09+col*1.07,z:-6.77+j*1.148})
  }
  // The three brightest figures start between, not inside, the buildings.
  const set=row.flatMap(a=>[a,{x:-a.x,z:a.z}])
  const all=set.map((_,i)=>set[(i*137+16)%COUNT])
  for(const [i,x,z] of [[0,7.16,4.7],[100,-8.23,3.56],[200,8.23,1.27]]){
    const a=all.findIndex(a=>abs(a.x-x)<.12&&abs(a.z-z)<.12)
    if(a>=0)[all[i],all[a]]=[all[a],all[i]]
  }
  const aisle=[0,0]
  return all.map(({x,z},i)=>{
    const side=x<0?-1:1,lead=i%ONE===0,group=Math.floor(i/ONE)
    const seed=noise(i+300)*2*PI
    const lane=(z+6.77)/12.63
    const initialX=x
    const wait=lead?0:(1-lane)*.43+noise(i)*.13
    const landing=lead?4.08:i%ONE===99?4.80:4.08+wait+.13*noise(i+2100)
    const startZ=-53+10*lane+.39*sin(seed)
    const endY=(lead?28.38:25.76+noise(i+600)*2.22)+noise(i+1800)*.07
    const turn=(side>0?.8:-.8)+cos(seed)*1.73
    // Existing eaves extend beyond the four plinths. Move their ranks
    // into two open approach lanes; the lamp-side close pair stays put.
    const col=Math.round((abs(x)-6.09)/1.07),j=Math.round((z+6.77)/1.148)
    const underEaves=(j===2&&col===0)||((j===3||j===4)&&col<=2)||(j===5&&col>0&&col<=2)||
      (j===7&&(col===10||col>=18))||(j===8&&(col<=2||col===10))||
      (j===9&&(col<=1||col===10))||(j===10&&((col>=6&&col<=10)||col===17||col===18))||
      (j===11&&(col<=3||(col>=8&&col<=18)))
    const nearPillar=i===86
    if((underEaves||i===62)&&!lead&&!nearPillar){
      const p=i===62?40:aisle[side===1?1:0]++,c=(Math.floor(p/2)*11)%21
      x=side*(6.18+c*1.065+.049*sin(seed))
      z=-7.95-(p%2)*1.17+.062*cos(seed)
    }
    const home=side*(abs(x)<16.4?12.3:24.6)
    const facing=Math.atan2(home-x,(abs(x)<16.4?.6:-3.2)-z)
    const leaving=lead?.021: .108+.219*noise(i+900)
    return {
      x:x+.029*sin(seed),z:z+.042*cos(seed),y:endY,facing,wait,landing,startZ,
      startX:initialX*.56+side*(1.93+.51*group)+.41*cos(seed),
      startY:46.7+1.66*sin(seed)+.63*group,
      dx:sin(turn)*(3.24+noise(i+1200)*3.07),dz:cos(turn)*(3.84+noise(i+1500)*3.62),
      seed,side,lead,group,leaving,nearPillar,searchSlot:i===84||i===86,haze:1.25+.32*noise(seed),
      tint:new T.Color(lead?[0x26c4ed,0xab86fc,0xff9c3b][group]:[0xe2ca88,0x8bcbd3,0xcab1da][i%3]),
    }
  })
}

type Streams=Record<'center'|'sweep'|'mood'|'tint'|'lilt',T.InstancedBufferAttribute>
function geometry(data:Streams,cloth:boolean,compact:boolean){
  const g=new T.InstancedBufferGeometry()
  const points:number[]=[],colors:number[]=[],indices:number[]=[]
  function vert(x:number,y:number,z:number,c:number,brightness=1){
    const tint=new T.Color(c).multiplyScalar(brightness)
    points.push(x,y,z)
    colors.push(tint.r,tint.g,tint.b)
  }
  if(cloth){
    // A single assembled travelling outfit, posed in the vertex shader.
    // Thin paired rings keep gold piping crisp; no colour is interpolated
    // all the way from a bright cuff down to the opposite side of a robe.
    const joint:number[]=[]
    const body=0,tabard=1,face=2,hair=3,raised=4,free=5,boot=6
    const coal=0x19232f,ink=0x212c3d,moss=0x254556,blue=0x33596d,peacock=0x477177
    const cloud=0x9ea99b,flax=0xe0c798,copper=0x976241,vermilion=0x823532,black=0x1b1823
    const skin=0xb27e5f,light=0xd9aa82
    const add=(x:number,y:number,z:number,c:number,brightness:number,bone:number,side=0)=>{
      vert(x,y,z,c,brightness)
      joint.push(bone,side)
    }
    const rings=(rows:number[][],steps:number,bone=body,side=0)=>{
      let n=0
      for(const [x,y,z,r,d,base] of rows){
        for(let i=0;i<steps;i++){
          const u=PI*2*i/steps
          const a=points.length/3
          const front=cos(u),right=sin(u)
          const fold=bone===tabard&&y<-.05?(.055+.028*sin(y*5))*cos(u*(compact?3:5)):0
          const hem=bone===tabard&&y<-.36?.049*cos(u*2-.65)*min(1,-2*y):0
          const isHair=bone===face&&front<.32
          const c=isHair?black:base
          const lit=(.76+.32*cos(u-.82)-fold*2)*(bone===tabard&&y<-.31?.80:1)
          add(x+r*right*(1+fold),y+hem,z+d*front*(1+fold),c,lit,bone,side)
          if(n){
            const next=i+1===steps?a+1-steps:a+1
            indices.push(a-steps,next-steps,a,a,next-steps,next)
          }
        }
        n++
      }
    }
    const strip=(rows:number[][],bone=body,side=0)=>{
      let n=0
      for(const [x,y,z,w,c] of rows){
        const a=points.length/3
        add(x-w,y,z,c,.73,bone,side)
        add(x+w,y,z,c,1.08,bone,side)
        if(n)indices.push(a-2,a-1,a,a,a-1,a+1)
        n++
      }
    }
    rings([
      [0,-.604,-.040,.254,.168,ink],
      [0,-.577,-.039,.256,.168,copper],
      [0,-.553,-.039,.256,.168,moss],
      [0,-.295,-.011,.211,.142,blue],
      [0,-.053,0,.157,.122,ink],
      [0,.015,0,.158,.121,copper],
      [0,.065,0,.149,.127,coal],
      [0,.116,0,.149,.126,moss],
      [0,.314,0,.218,.145,blue],
      [0,.374,-.003,.224,.133,peacock],
      [0,.424,-.025,.104,.099,ink],
      [0,.430,-.023,.078,.076,skin],
    ],compact?7:10,tabard)
    // Folded mantle, double collar and a sash outside the lower pleats.
    rings([
      [0,.263,-.004,.246,.166,moss],
      [0,.284,-.002,.242,.165,copper],
      [0,.303,-.002,.249,.175,coal],
      [0,.387,-.005,.217,.148,ink],
      [0,.434,-.009,.114,.108,cloud],
      [0,.451,-.008,.089,.096,flax],
    ],compact?6:9)
    for(const side of [-1,1]){
      strip([[-.078*side,.428,.081,.021,flax],[-.103*side,.374,.149,.028,cloud],
             [.018*side,.297,.18,.024,moss],[.111*side,.108,.092,.024,ink]])
      strip([[.011*side,-.069,.139,.028,ink],[.082*side,-.266,.151,.064,moss],
             [.131*side,-.514,.151,.059,coal],[.146*side,-.539,.157,.039,copper],
             [.148*side,-.56,.153,.016,moss]],tabard,side)
    }
    strip([[0,.265,-.181,.114,coal],[0,.077,-.15,.066,moss],[.014,-.064,-.144,.063,ink],
           [.017,-.36,-.193,.074,blue],[.04,-.48,-.213,.035,copper],[.035,-.52,-.217,.001,coal]],tabard)
    strip([[0,.183,-.171,.001,flax],[0,.119,-.164,.026,copper],[0,.083,-.164,.001,flax]])
    rings([
      [0,.424,.044,.052,.046,skin],
      [0,.485,.027,.086,.086,light],
      [0,.587,.017,.102,.097,skin],
      [0,.635,.006,.089,.085,black],
    ],compact?6:10,face)
    // Narrow fleece-edged headdress with woven binding and a low crown.
    rings([
      [0,.563,.001,.135,.125,black],
      [0,.581,.003,.146,.134,copper],
      [0,.606,.006,.142,.129,vermilion],
      [0,.622,.002,.134,.124,coal],
      [0,.684,-.013,.097,.091,ink],
      [0,.710,-.018,.052,.049,black],
      [0,.727,-.019,.020,.024,flax],
      [0,.758,-.023,0,0,copper],
    ],compact?6:10,hair)
    strip([[0,.552,-.086,.064,black],[.007,.462,-.11,.071,black],
           [-.014,.345,-.173,.053,black],[.025,.205,-.174,.021,coal],
           [.047,.129,-.182,.001,black]],hair)
    strip([[.019,.594,-.131,.019,vermilion],[.015,.421,-.144,.013,copper],
           [-.024,.36,-.188,.015,vermilion],[-.016,.293,-.186,.009,vermilion]],hair)
    if(!compact){
      for(const sign of [-1,1]){
        strip([[sign*.039,.555,.109,.027,black],[sign*.038,.546,.111,.023,coal]],face)
        strip([[sign*.089,.583,.053,.017,black],[sign*.074,.508,.076,.014,black],
               [sign*.095,.417,.078,.003,black]],face)
      }
      strip([[0,.560,.113,.004,light],[0,.508,.128,.016,skin],[0,.491,.106,.010,skin]],face)
    }
    for(const sign of [-1,1]){
      const ready=sign>0,kind=ready?raised:free
      const cuff=ready?.102:-.107,reach=ready?.144:.033
      rings([
        [.303*sign,cuff-.016,reach+.047,.055,.049,coal],
        [.314*sign,cuff,reach,.093,.073,copper],
        [.316*sign,cuff+.016,reach-.009,.096,.086,cloud],
        [.30*sign,cuff+.043,reach-.012,.101,.095,blue],
        [.300*sign,.171,ready?.021:-.036,.100,.088,moss],
        [.238*sign,.304,-.018,.092,.089,blue],
        [.192*sign,.357,-.010,.078,.072,ink],
        [.162*sign,.389,-.013,.009,.020,coal],
      ],compact?4:6,kind,sign)
      rings([
        [.309*sign,cuff-.097,reach+.032,.016,.020,skin],
        [.309*sign,cuff-.048,reach+.048,.043,.052,light],
        [.309*sign,cuff+.021,reach+.052,.032,.037,skin],
      ],compact?3:5,kind,sign)
      rings([
        [.107*sign,-.748,.038,.059,.104,coal],
        [.107*sign,-.694,.036,.060,.109,0x40302c],
        [.104*sign,-.624,.004,.061,.063,black],
        [.098*sign,-.453,-.002,.073,.066,ink],
      ],compact?4:5,boot,sign)
    }
    g.setAttribute('joint',new T.Float32BufferAttribute(joint,2))
    g.setAttribute('clothColor',new T.Float32BufferAttribute(colors,3))
  }else{
    // The two quads form a soft palm-light and its tapering wake.
    for(let mode=0;mode<2;mode++){
      const a=mode*4
      points.push(0,-1,mode,1,-1,mode,1,1,mode,0,1,mode)
      indices.push(a,a+1,a+2,a,a+2,a+3)
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setIndex(indices)
  for(const [name,attribute] of Object.entries(data))g.setAttribute(name,attribute)
  g.instanceCount=0
  return g
}

const attrs=`
 attribute vec4 lilt;   // bend, wind, speed, surveying
 attribute vec4 center; // place, visibility
 attribute vec4 mood;   // facing, lean, fold and leader
 attribute vec4 tint;   // RGB, breath
 attribute vec4 sweep;  // vector from the body to the end of the wake, intensity
`
function costume(){
  return new T.ShaderMaterial({
    toneMapped:false,side:T.DoubleSide,
    vertexShader:attrs+`
      attribute vec3 clothColor;
      attribute vec2 joint;
      varying vec4 tone;
      void main(){
        vec3 p=position;
        float hem=smoothstep(.0,.6,-p.y);
        float bend=lilt.x;
        float seed=lilt.y;
        float lift=clamp(lilt.z,0.,1.);
        float tilt=mood.y-.71*bend;
        float side=joint.y;
        float wait=lilt.w;
        float roll=.079*seed+.039*mood.z;
        if(joint.x>1.5 && joint.x<3.5){
          // Eyeline turns before the shoulders. The hat and nape move
          // together rather than shearing along a projected screen card.
          float yaw=.39*seed+.22*wait;
          vec2 neck=p.xz;
          p.x=neck.x*cos(yaw)+neck.y*sin(yaw);
          p.z=neck.y*cos(yaw)-neck.x*sin(yaw);
          float nod=.29*bend+.10*wait;
          float dy=p.y-.447;
          p.y=.447+dy*cos(nod)-p.z*sin(nod);
          p.z=p.z*cos(nod)+dy*sin(nod);
        }
        if(joint.x>5.5){
          p.y+=(.073+.043*side)*lift+max(0.,side*mood.z)*.09*wait;
          p.z+=side*(.102*lift+.049*wait*seed)-.23*lift;
          p.x+=.013*mood.z;
        }else if(joint.x>4.5){
          float wrist=smoothstep(.0,.42,.363-p.y);
          p.z+=wrist*(.097*seed-.15*lift);
          p.x-=wrist*(.041*wait+.09*lift);
          p.y+=wrist*(.072+.076*seed)*lift;
        }else if(joint.x>3.5){
          float sleeve=smoothstep(.12,.28,.36-p.y);
          p.y+=sleeve*(.058+.018*seed+.032*bend);
          p.z+=sleeve*(.038+.17*mood.y);
        }else if(joint.x>2.5){
          p.x+=mood.z*.085*smoothstep(.12,.46,.59-p.y);
          p.z-=.14*lift*smoothstep(.04,.36,.62-p.y);
        }else if(joint.x>.5 && joint.x<1.5){
          p.z-=hem*(.228*lift+.043*seed);
          p.x+=hem*(.029*mood.z+.038*lift*side);
        }
        // Weight transfers to one foot; bend from the waist, not the
        // sole. The raised palm stays at the common light anchor.
        float receive=joint.x>3.5&&joint.x<4.5?1.-smoothstep(.0,.24,.358-p.y):1.;
        float hinge=(.71*bend+tilt+.12*wait)*receive;
        float torso=max(0.,p.y);
        p.y+=torso*(cos(hinge)-1.)-p.z*sin(hinge)*smoothstep(-.015,.24,p.y);
        p.z+=torso*sin(hinge);
        p.x+=torso*roll*receive+.023*seed*(1.-hem);
        float twist=.06*wait+.084*mood.z*torso+.192*lift*seed;
        vec3 axis=vec3(sin(mood.x+twist),0.,cos(mood.x+twist));
        p=vec3(axis.z,0.,-axis.x)*p.x+vec3(0.,p.y,0.)+axis*p.z;
        float zenith=.93+.24*position.y+.09*seed;
        tone=vec4(clothColor*zenith*tint.w,center.w);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(center.xyz+p,1.);
      }`,
    fragmentShader:`
      varying vec4 tone;
      void main(){
        if(tone.a<.999 && tone.a<=fract(dot(floor(gl_FragCoord.xy),vec2(.3723,.7319))))discard;
        gl_FragColor=vec4(tone.rgb,1.);
        #include <colorspace_fragment>
      }`,
  })
}
function sheen(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,
    blending:T.NormalBlending,forceSinglePass:true,
    vertexShader:attrs+`
      varying vec3 tex;
      varying vec4 tone;
      varying float rank;
      void main(){
        float k=position.x,g=position.y;
        vec3 dir=vec3(cos(mood.x),0.,-sin(mood.x));
        vec3 hand=dir*.31+vec3(sin(mood.x),0.,cos(mood.x))*(.215+.17*mood.y)+vec3(0.,.17,0.);
        vec4 head=modelViewMatrix*vec4(center.xyz+hand,1.);
        rank=mood.w;
        tex=position;
        if(position.z<.5){
          float radius=mix(.308,.49,rank)+mix(.085,1.20,rank)*sweep.w;
          head.xy+=vec2(k*2.-1.,g)*radius;
          tone=vec4(tint.rgb,center.w*(.78+.30*rank+.30*sweep.w));
        }else{
          vec4 end=modelViewMatrix*vec4(center.xyz+hand+sweep.xyz,1.);
          vec2 axis=end.xy*head.z-head.xy*end.z;
          vec2 normal=vec2(-axis.y,axis.x)/max(.0001,length(axis));
          float width=mix(.120,.55,rank)*(.6+.47*sweep.w);
          head=mix(head,end,k);
          head.xy+=normal*g*width;
          tone=vec4(tint.rgb,center.w*sweep.w*(.54+.84*rank));
        }
        gl_Position=projectionMatrix*head;
      }`,
    fragmentShader:`
      varying vec3 tex;
      varying vec4 tone;
      varying float rank;
      void main(){
        vec3 ink=tone.rgb;
        float alpha;
        if(tex.z<.5){
          vec2 d=vec2(tex.x*2.-1.,tex.y);
          float rr=dot(d,d);
          float light=exp(-rr*6.)*.49+exp(-rr*74.)*.9;
          float rays=exp(-abs(d.x)*43.-abs(d.y)*4.)+exp(-abs(d.y)*47.-abs(d.x)*3.);
          alpha=light+rays*(.48+.68*rank);
          ink=mix(ink*.61,vec3(1.),exp(-rr*107.)*.95);
        }else{
          float t=tex.x,v=abs(tex.y)/(1.0-.74*t);
          float edge=exp(-v*v*4.),heart=exp(-v*v*49.);
          alpha=(edge*.67+heart*.89)*pow(1.-t,.76);
          ink=mix(ink*(.18+.85*edge),vec3(1.),heart*.84);
        }
        if(alpha*tone.a<.006)discard;
        gl_FragColor=vec4(ink,min(1.,tone.a*alpha));
        #include <colorspace_fragment>
      }`,
  })
}

const stream=()=>new T.InstancedBufferAttribute(new Float32Array(COUNT*4),4).setUsage(T.DynamicDrawUsage)

/** Visual time only: the three faster lights never declare an escape,
 * casualty, reward or other result. The independent fog owns the last cut. */
export class HuanglongScouts{
  private readonly list=slots()
  private readonly data:Streams={center:stream(),sweep:stream(),mood:stream(),tint:stream(),lilt:stream()}
  private readonly figures
  private readonly lights
  private readonly tips=[v(),v(),v()]
  private firstVisible=false
  private firstCount=0
  private laterCount=0
  private scattered=0
  private bright=0
  private dead=false
  constructor(parent:T.Object3D,private readonly reduced:boolean,compact:boolean){
    this.figures=new T.Mesh(geometry(this.data,true,compact),costume())
    this.lights=new T.Mesh(geometry(this.data,false,compact),sheen())
    this.figures.name='前峰 · 同衣法士'
    this.lights.name='前峰 · 掌心星与三道遁光'
    this.lights.renderOrder=2
    for(const mesh of [this.figures,this.lights]){
      mesh.visible=mesh.frustumCulled=false
      parent.add(mesh)
    }
    this.reset()
  }
  get arrived(){return this.firstCount}
  get arrivedSecond(){return this.laterCount}
  get diverged(){return this.scattered}
  get leads(){return this.bright}
  leader(index:number,out:T.Vector3){
    const a=this.tips[index]
    return a?out.copy(a):out.set(NaN,NaN,NaN)
  }
  /** Centre of a first-company palm light; the public object is a copy. */
  searcher(index:number,out:T.Vector3){
    const {center,mood}=this.data
    if(!this.firstVisible||!Number.isInteger(index)||index<0||index>=ONE||center.getW(index)<=.001)
      return out.set(NaN,NaN,NaN)
    const yaw=mood.getX(index),d=.215+.17*mood.getY(index)
    return out.set(center.getX(index)+.31*cos(yaw)+d*sin(yaw),
                   center.getY(index)+.17,center.getZ(index)-.31*sin(yaw)+d*cos(yaw))
  }
  private reset(){
    this.firstVisible=false
    for(const a of this.tips)a.set(NaN,NaN,NaN)
    this.firstCount=this.laterCount=this.scattered=this.bright=0
    for(const mesh of [this.figures,this.lights]){
      mesh.visible=false
      mesh.geometry.instanceCount=0
    }
  }
  update(first:number,second:number,escape:number,clock:number){
    this.reset()
    if(this.dead||!Number.isFinite(first+second+escape+clock))return
    const {center,mood,tint,sweep,lilt}=this.data
    this.firstVisible=first>=0&&escape<.66
    const subtle=this.reduced?.19:1
    let count=0
    for(const k of this.list){
      const age=k.group===0?first:second
      if(age<0)continue
      const here=age>=k.landing
      if(here){if(k.group===0)this.firstCount++;else this.laterCount++}
      const e=here?max(0,escape-k.leaving):0
      if(e>.102)this.scattered++
      if(k.lead&&e>=.23)this.bright++
      if(here&&escape>=1.66)continue
      const q=min(1,max(0,(age-k.wait)/(k.landing-k.wait)))
      const arrive=s(q,.755,1)
      const fly=.70*s(q,.035,.816)+.30*s(q,.30,.816)
      const spread=k.lead?s(e,.105,1.47):k.searchSlot?s(e,.588,1.59):s(e,.872,1.61)
      const jump=k.lead?s(e,0,.222):k.searchSlot?s(e,0,.57):s(e,0,.87)
      const edge=1-s(escape,k.lead?1.28:.874+.18*sin(k.seed),k.lead?1.66:k.haze)
      if(edge<=0)continue
      const drift=subtle*arrive*(1-jump)
      const pulse=sin(clock*2.1+k.seed)
      const x=lerp(k.startX,k.x,fly)+drift*.029*pulse
      const z=lerp(k.startZ,k.z,fly)+drift*.026*cos(clock*1.7+k.seed)
      const bend=k.searchSlot&&first>=0&&here?(.64+.36*cos(clock*3.3+k.seed)*subtle)*s(age,4.16,4.81)*(1-jump):0
      const y=lerp(lerp(k.startY,34.14+sin(k.seed),fly),k.y,arrive)+drift*.111*pulse-bend*.167
      let px=x,py=y,pz=z
      let length=0,dx=0,dy=0,dz=0
      if(e>0){
        const side=k.group===1?-1:1
        const top=k.group===0
        const awayX=k.lead?(top?.2:side*23.36)-k.x:k.dx
        const awayZ=k.lead?(top?-18.3:-14.38)-k.z:k.dz
        const raise=k.lead?(top?9.53:6.01):8.28+.92*cos(k.seed)
        const loft=k.lead?(top?14.08:3.35):1.38
        px+=awayX*spread
        py+=raise*jump+loft*spread
        pz+=awayZ*spread
        length=k.lead?s(e,.016,.28)*(1-.4*s(e,1.18,1.55)):s(e,.023,.44)*.80
        dx=-awayX;dz=-awayZ;dy=-loft-(1-jump)*raise*2.81
        const tail=length*(k.lead?(this.reduced?5.41:8.65):1.59)/max(.001,Math.hypot(dx,dy,dz))
        dx*=tail;dy*=tail;dz*=tail
      }else{
        length=s(q,.035,.24)*(1-s(q,.75,.988))*.67
        dz=-length*(1-s(q,.713,.94))*2.09
        dy=length*(.52+1.50*arrive)
        dx=-.18*k.side*length
      }
      let look=lerp(k.facing*arrive,k.lead&&k.group===0?PI:Math.atan2(-dx,-dz),jump)
      const lean=(.48-.23*arrive)*length+.085*drift*sin(clock*1.71+k.seed)
      if(k.nearPillar){
        // Pivot about the lit palm. A shoulder moves off the stone post
        // without changing the close-up focus or the timing of the lift.
        const target=look+1.015*arrive*(1-jump)
        const reach=.215+.17*(lean+.71*bend)
        px+=.31*(cos(look)-cos(target))+reach*(sin(look)-sin(target))
        pz+=.31*(sin(target)-sin(look))+reach*(cos(look)-cos(target))
        look=target
      }
      lilt.setXYZW(count,bend,subtle*cos(clock*1.74+k.seed),length,arrive*(1-jump))
      const opacity=s(age,-.021,.185)*edge
      center.setXYZW(count,px,py,pz,opacity)
      mood.setXYZW(count,look,lean+.71*bend,pulse*subtle,k.lead?1:0)
      tint.setXYZW(count,k.tint.r,k.tint.g,k.tint.b,.93+.10*pulse*subtle)
      sweep.setXYZW(count,dx,dy,dz,length)
      if(k.lead&&opacity>.001)this.tips[k.group].set(px,py,pz)
      count++
    }
    if(!count)return
    for(const a of [center,mood,tint,sweep,lilt])a.needsUpdate=true
    for(const mesh of [this.figures,this.lights]){
      mesh.geometry.instanceCount=count
      mesh.visible=true
    }
  }
  dispose(){
    if(this.dead)return
    this.reset()
    this.dead=true
    for(const mesh of [this.figures,this.lights]){
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }
}
