import * as T from 'three'

const V=T.Vector3,Y=new V(0,1,0),v=(x:number,y:number,z:number)=>new V(x,y,z)
const sun=v(-.45,.70,-.55).normalize(),pi=Math.PI
type Layer=[y:number,w:number,d:number,x?:number,z?:number]
type Colour=number
const id=new T.Quaternion()
/** One draw per articulated part. Dawn-independent painted value ramps; the
 * distant insert consumes neither a light nor a shadow pass in the open map. */
class Brush{
 private pos:number[]=[]
 private rgb:number[]=[]
 private idx:number[]=[]
 private stamp(g:T.BufferGeometry,c:Colour,xyz:T.Vector3,scale:T.Vector3,q=id,radiant=false){
  const from=this.pos.length/3,base=new T.Color(c)
  g.applyMatrix4(new T.Matrix4().compose(xyz,q,scale))
  const p=g.getAttribute('position'),no=g.getAttribute('normal'),n=new V()
  for(let j=0;j<p.count;j++){
   this.pos.push(p.getX(j),p.getY(j),p.getZ(j))
   n.fromBufferAttribute(no,j)
   const k=radiant?1:.69+.40*n.dot(sun)+.075*Math.max(0,n.y)
   this.rgb.push(base.r*(.084+k),base.g*k,base.b*(.905*k+.028))
  }
  if(g.index)for(let i=0;i<g.index.count;i++)this.idx.push(from+g.index.getX(i))
  else for(let i=0;i<p.count;i++)this.idx.push(from+i)
  g.dispose()
  return this
 }
 box(c:Colour,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,shine=false){
  return this.stamp(new T.BoxGeometry(),c,v(x,y,z),v(w,h,d),new T.Quaternion().setFromAxisAngle(v(0,0,1),rz),shine)
 }
 orb(c:Colour,x:number,y:number,z:number,w:number,h:number,d:number,shine=false){
  return this.stamp(new T.SphereGeometry(1,12,9),c,v(x,y,z),v(w,h,d),id,shine)
 }
 pipe(c:Colour,a:T.Vector3,b:T.Vector3,r:number,tip=r,count=12){
  const dir=b.clone().sub(a)
  return this.stamp(new T.CylinderGeometry(tip,r,1,count),c,a.clone().lerp(b,.5),v(1,dir.length(),1),new T.Quaternion().setFromUnitVectors(Y,dir.normalize()))
 }
 column(c:Colour,x:number,z:number,y:number,to:number,r:number,tip=r,count=18){
  return this.pipe(c,v(x,y,z),v(x,to,z),r,tip,count)
 }
 rings(c:Colour,layers:Layer[],n=16){
  const pos:number[]=[],idx:number[]=[]
  for(let k=0;k<layers.length;k++){
   const [y,w,d,x=0,z=0]=layers[k]
   for(let j=0;j<n;j++){
    const a=pi*2*j/n
    pos.push(x+Math.sin(a)*w,y,z-Math.cos(a)*d)
    const l=(k-1)*n+j,r=(k-1)*n+(j+1)%n
    if(k)idx.push(l,l+n,r,r,l+n,r+n)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals()
  return this.stamp(g,c,new V(),v(1,1,1))
 }
 bend(c:Colour,p:T.Vector3[],r:number){
  return this.stamp(new T.TubeGeometry(new T.CatmullRomCurve3(p),Math.max(12,4*p.length),r,7,false),c,new V(),v(1,1,1))
 }
 mesh(m:T.Material){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
  g.setIndex(this.idx)
  return new T.Mesh(g,m)
 }
}
type Palette={robe:number,edge:number,lining:number,skin:number,hat:number}
const amber=0xe1a650,brass=0xc78c53,cream=0xffedbe,black=0x211b22,wood=0x67352b,lacquer=0x903b28
const server={robe:0x426264,edge:0x223e41,lining:0xdac698,skin:0xe1ab82,hat:0x263737}
const host={robe:0x797275,edge:0x4d464f,lining:0xc5b492,skin:0x975f46,hat:0x382826}
const guard={robe:0x242129,edge:0x13131b,lining:0x6d685d,skin:0xd0a487,hat:0x252129}
const bystander={robe:0x873c30,edge:0x512824,lining:0xddb778,skin:0xbb855e,hat:0x55372a}
const scribe={robe:0x747b67,edge:0x364541,lining:0xddd9b8,skin:0xe1b387,hat:0x313235}
function face(p:Palette){
 const b=new Brush(),wide=p===host?1.29:p===bystander?1.09:1,hair=0x20191d
 b.rings(p.skin,[[-.121,.024*wide,.035,0,-.037],[-.089,.060*wide,.071,0,-.029],[-.056,.079*wide,.090,0,-.018],
  [.015,.087*wide,.106,0,-.004],[.065,.085*wide,.095],[.114,.071*wide,.066],[.14,.008,.006]],20)
 b.orb(hair,0,.043,.033,.096*wide,.119,.088)
 b.rings(hair,[[.043,.092*wide,.112],[.091,.098*wide,.108],[.136,.066*wide,.073],[.152,.009,.01]],20)
 if(p===server||p===scribe){
  b.rings(p.hat,[[.061,.102,.114],[.096,.106,.119],[.161,.088,.086],[.169,.001,.001]])
  b.rings(p.lining,[[.068,.104,.117],[.074,.105,.118]])
  b.box(p.edge,0,.036,.129,.044,.165,.023)
 }else{
  b.orb(hair,0,.158,.045,.051,.052,.064)
  b.column(p.hat,0,.041,.13,.153,.065)
  b.pipe(p===guard?0x817766:brass,v(-.081,.156,.05),v(.078,.156,.05),.006,.004)
 }
 for(const s of [-1,1]){
  b.orb(p.skin,s*.082*wide,-.012,.01,.018,.029,.018)
  b.orb(hair,s*.086*wide,.04,.006,.011,.059,.029)
  const x=.035*s*wide
  b.orb(0xe8d4b8,x,.003,-.1015,.018,.006,.004)
  b.orb(black,x-.002*s,.003,-.105,.0075,.006,.003)
  b.orb(0xffebbc,x-.004*s,.005,-.108,.0017,.0017,.001,true)
  b.pipe(hair,v(.014*s*wide,.020,-.111),v(.059*s*wide,.028,-.084),.004,.003)
 }
 b.rings(p.skin,[[-.040,.017,.014,0,-.105],[-.032,.012,.019,0,-.111],[.017,.007,.008,0,-.105]],9)
 b.orb(0x633931,0,-.070,-.105,.023,.0027,.003)
 if(p===host||p===bystander){
  for(const s of [-1,1])b.pipe(hair,v(.002*s,-.051,-.108),v(.036*s,-.062,-.097),.004,.002)
  b.orb(hair,0,-.106,-.066,.034,.022,.026)
 }
 return b
}
function coat(p:Palette){
 const b=new Brush(),big=p===host,a=big?1.54:p===bystander?1.12:1
 b.rings(p.robe,[[-.027,.159*a,.121*a],[.10,.165*a,.130*a],[.243,.19*a,.145*a],[.409,.211*a,.121*a],
  [.473,.206*a,.103*a],[.531,.077,.067]])
 b.rings(p.skin,[[.478,.065,.065],[.612,.046,.050,0,-.02]])
 b.rings(p.edge,[[.003,.168*a,.13*a],[.098,.17*a,.135*a]])
 b.rings(p.lining,[[.065,.172*a,.135*a],[.074,.172*a,.136*a]])
 for(const s of [-1,1]){
  b.bend(p.lining,[v(.061*s,.523,-.054),v(.061*s,.488,-.10*a),v(0,.392,-.126*a)],.015)
  b.bend(p.edge,[v(.073*s,.515,-.061),v(.071*s,.474,-.108*a),v(0,.368,-.13*a)],.009)
 }
 b.bend(p.edge,[v(-.06,.49,-.087*a),v(.007,.373,-.135*a),v(.104*a,.237,-.122*a),v(.138*a,.092,-.086*a)],.017)
 b.orb(brass,.027,.056,-.133*a,.025,.026,.008)
 return b
}
function seated(p:Palette){
 const b=new Brush(),k=p===host?1.3:1
 b.column(wood,0,0,.01,.47,.125,.086).column(lacquer,0,0,.422,.49,.22)
 for(const s of [-1,1]){
  const x=.115*s*k
  b.pipe(p.robe,v(x*.65,.572,0),v(x,.476,-.32),.128,.103)
  b.pipe(p.edge,v(x,.48,-.31),v(x,.085,-.29),.097,.069)
  b.orb(0x28202a,x,.058,-.33,.064,.058,.137)
  b.orb(p.robe,x,.477,-.298,.108,.095,.103)
  if(p!==host||s<0){
   const a=v(.186*s*k,1.004,0),e=v(.264*s*k,.720,.04),h=v(.216*s*k,.739,-.246)
   b.pipe(p.robe,a,e,.087,.089);b.orb(p.robe,e.x,e.y,e.z,.091,.094,.087)
   b.pipe(p.robe,e,h,.091,.07)
   b.orb(p.skin,h.x,.747,-.274,.043,.031,.074)
  }
 }
 b.rings(p.robe,[[.414,.157*k,.153],[.557,.183*k,.14],[.686,.153*k,.107]])
 return b
}
function ewer(sign:number){
 const b=new Brush(),ink=0x225b60,ceramic=0xebeac6
 b.column(ink,0,0,0,.016,.054)
 b.rings(ceramic,[[.012,.047,.047],[.043,.065,.065],[.083,.071,.071],[.115,.061,.061],[.139,.033,.033],[.151,.033,.033],[.151,.001,.001]],20)
 b.column(ink,0,0,.146,.158,.038,.035).column(brass,0,0,.158,.170,.011,.007)
 for(const y of [.055,.063,.099])b.column(ink,0,0,y,y+.004,.070,.070)
 for(let i=0;i<10;i++){
  const a=2*pi*i/10
  b.orb(ink,.070*Math.sin(a),.081,.070*Math.cos(a),.004,.009,.004)
 }
 const start=v(sign*.054,.079,0),turn=v(sign*.108,.106,0),lip=v(.149*sign,.185,0)
 b.pipe(ceramic,start,turn,.026,.019)
 b.pipe(ceramic,turn,lip,.019,.011)
 b.pipe(ink,lip.clone().lerp(turn,.054),lip,.013,.013)
 b.bend(0x9f6432,[v(0,.125,-.049),v(0,.204,-.074),v(0,.244,-.038),v(0,.249,0),v(0,.244,.038),v(0,.204,.074),v(0,.125,.049)],.009)
 b.pipe(0x66342a,v(0,.249,-.032),v(0,.249,.032),.011)
 return b
}
function tray(){
 const b=new Brush()
 b.box(0x5e2926,0,.0125,0,.572,.025,.305)
 for(const s of [-1,1]){
  b.box(lacquer,0,.034,s*.147,.572,.028,.012)
  b.box(brass,0,.049,s*.147,.572,.004,.013)
  b.box(lacquer,s*.281,.034,0,.01,.025,.285)
  b.box(amber,s*.302,.05,0,.050,.013,.109)
 }
 b.column(0x27524e,0,.069,.025,.034,.062,.071)
 b.column(cream,0,.069,.034,.057,.069,.083)
 for(let j=0;j<9;j++){
  const a=pi*2*j/9
  b.orb(j%3===0?0xd47539:0x719144,.049*Math.sin(a),.061,.069+.049*Math.cos(a),.018,.012,.017)
 }
 for(let j=0;j<3;j++){
  const a=pi*2*j/3
  b.orb(0xffda92,.021*Math.sin(a),.067,.069+.021*Math.cos(a),.023,.019,.02)
 }
 return b
}

function room(){
 const b=new Brush(),post=0x582e28,rug=0x75342c
 b.box(0x48261e,0,-.052,.7,6.6,.08,7.88)
 for(let j=-9;j<=9;j++)b.box(j%2?0x825030:0x795139,j*.366,-.011,.70,.36,.019,7.87)
 for(const s of [-1,1]){
  b.box(post,s*3.21,1.78,0,.09,3.6,6.44)
  b.box(post,0,1.78,s<0?-3.2:4.63,6.5,3.6,.095)
  b.box(0xbb7a54,s*1.905,1.20,2.565,2.59,2.43,.050)
  b.box(post,s*.638,1.18,2.516,.084,2.34,.168)
  b.box(0x54241f,s*1.93,.405,2.541,2.506,.777,.093)
  for(let i=0;i<4;i++){
   const x=s*(1.01+.610*i)
   b.box(0x8a523b,x,1.57,2.56,.582,1.52,.053)
   b.box(0xffcf82,x,1.57,2.524,.502,1.335,.027,0,true)
   for(const g of [-1,1]){
    b.box(post,x+.119*g,1.57,2.503,.018,1.34,.027)
    b.box(post,x,1.57+.469*g,2.503,.509,.039,.027)
    b.box(post,x,1.57+.373*g,2.503,.509,.024,.027)
   }
   b.box(0x80422c,x,1.57,2.491,.246,.256,.018,pi/4)
   b.box(0xf1ac5d,x,1.57,2.475,.185,.19,.012,pi/4)
  }
  for(let i=0;i<9;i++){
   const z=-2.96+.65*i
   b.box(i%2?0xb06a47:0xb7734a,3.118*s,1.49,z,.062,2.95,.649)
   b.box(post,3.075*s,1.47,z-.295,.075,3.04,.06)
   b.box(0x672d25,3.042*s,.496,z,.075,.963,.65)
   b.box(post,3.042*s,2.211,z,.079,.062,.65)
   if(s===1){
    const x=i*.714-2.84
    b.box(post,x,1.68,-3.107,.705,3.36,.085)
    b.box(0xa36b4a,x,1.43,-3.05,.63,1.85,.08)
    b.box(0xe5af6c,x,1.46,-2.995,.428,1.506,.019)
    for(const sign of [-1,1])b.box(brass,x,1.46+sign*.536,-2.968,.192,.192,.021,pi/4)
    const ax=x-.09
    b.pipe(0x896334,v(ax,.704,-2.975),v(ax+.11,1.354,-2.975),.018,.015)
    b.pipe(0x826039,v(ax+.11,1.354,-2.975),v(ax+.16,2.18,-2.975),.013,.009)
    for(let j=0;j<6;j++){
     const l=j%2?1:-1,y=1.019+.148*j,xx=x+.015*(j-2)
     b.pipe(0x81512d,v(xx,y,-2.96),v(xx+.124*l,y+.101,-2.96),.014,.002)
    }
   }
  }
  b.column(0x532215,s*1.806,1.949,-.016,.045,.235)
  b.column(wood,s*1.806,1.949,.045,.533,.08,.108)
  b.column(lacquer,s*1.806,1.949,.528,.597,.211)
  b.column(0x53676a,s*1.806,1.949,.597,.785,.102,.155)
  b.column(0x8b7a4e,s*1.806,1.949,.77,.792,.159)
  for(let j=0;j<12;j++){
   const a=j*(pi*2/12),length=.164+.035*(j%4)
   const tip=v(s*1.806+length*Math.cos(a),.947+.132*(j%4),1.949+length*Math.sin(a))
   b.bend(0x456347,[v(s*1.806,.761,1.949),v(s*1.806+length*.51*Math.cos(a),tip.y+.045,1.949+length*.5*Math.sin(a)),tip],.014)
  }
  for(const z of [-1.85,1.91]){
   const x=s*2.28
   b.column(0x38191a,x,z,2.535,3.375,.017)
   b.orb(0xc63820,x,2.34,z,.215,.242,.215)
   b.orb(0xffa336,x,2.31,z,.215,.154,.215,true)
   for(const y of [2.117,2.526])b.column(0x6c4024,x,z,y,y+.046,.137)
   b.column(brass,x,z,1.946,2.124,.025,.011)
  }
 }
 b.box(0x4e2920,0,2.94,2.612,6.39,1.276,.108)
 b.box(0x4a211f,0,3.34,.62,6.6,.13,7.86)
 b.box(brass,0,2.392,2.516,6.45,.018,.082)
 b.column(0x412024,0,0,0,.004,1.655,1.655,42)
 b.column(0xa36b43,0,0,.004,.006,1.571,1.571,42)
 b.column(rug,0,0,.006,.008,1.552,1.552,42)
 b.column(0x41201c,0,0,.008,.03,.85,.91,32)
 b.column(post,0,0,.018,.706,.196,.124,22)
 b.column(0x361b1e,0,0,.669,.732,.543,.768,32)
 b.column(0x69261e,0,0,.73,.799,.844,.85,56)
 b.column(0x824627,0,0,.796,.7995,.85,.85,56)
 b.column(0xbc7c45,0,0,.799,.7997,.803,.803,56)
 b.column(0x924f31,0,0,.7996,.8000,.792,.792,56)
 b.column(brass,0,0,.754,.769,.852,.852,56)
 b.column(0xbf7744,0,0,.8000,.8002,.245,.245,40)
 b.column(0x86432a,0,0,.8002,.8004,.239,.239,40)
 for(const s of [-1,1]){
  const x=s*.472,z=-.277
  b.column(0x744331,x,z,.8,.804,.124)
  b.column(cream,x,z,.804,.871,.063,.113)
  b.column(0xa83f26,x,z,.871,.874,.108)
  for(let k=0;k<5;k++)b.orb(k%2?0x89a341:0xe89645,x+.06*Math.cos(1.27*k),.881,z+.06*Math.sin(1.27*k),.031,.026,.033)
  b.column(0xc9b283,.651*s,.086,.8,.848,.027,.043)
  b.column(0x6e3922,.651*s,.086,.848,.851,.036)
 }
 return b
}
function leaf(){
 const b=new Brush()
 b.box(wood,0,1.161,0,.596,2.322,.066)
 b.box(0xe2ab6a,0,1.532,-.036,.478,1.283,.016)
 for(const s of [-1,1]){
  b.box(0x6e3928,s*.119,1.53,-.056,.023,1.28,.025)
  b.box(0x6e3928,0,1.53+.45*s,-.056,.50,.024,.025)
  b.box(0x82452f,0,.468+s*.315,-.049,.469,.024,.022)
 }
 b.box(0x733826,0,1.536,-.064,.194,.194,.026,pi/4)
 b.box(0xffd484,0,1.536,-.081,.139,.139,.012,pi/4)
 b.orb(brass,0,.676,-.060,.038,.038,.019)
 return b
}

export class WineStage{
 readonly paint=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false,toneMapped:false})
 readonly root=new T.Group()
 readonly decor=this.add(room(),'红毡 · 圆桌')
 readonly doors=[this.add(leaf(),'左门'),this.add(leaf(),'右门')]
 readonly tray=this.add(tray(),'漆盘 · 时蔬')
 readonly shadow=this.add(new Brush().box(0x673422,0,0,.005,.595,.0002,.331),'盘影')
 readonly shade=[-1,1].map(()=>this.add(new Brush().orb(0x642d21,0,0,0,.082,.0003,.078),'壶影'))
 readonly jugs=[this.add(ewer(-1),'案左青瓷壶'),this.add(ewer(1),'案右青瓷壶')]
 readonly shoulders=[new V(),new V()]
 readonly stall=this.add(coat(server),'青衣 · 送酒人')
 readonly hem=this.add(new Brush().rings(server.robe,[[-.40,.218,.170],[-.217,.201,.164],[.027,.156,.115]])
   .rings(server.edge,[[-.417,.219,.174],[-.388,.219,.174]]),'袍摆')
 readonly head=this.add(face(server),'小厮')
 readonly legs=[0,1].map(()=>({
   shin:this.add(new Brush().column(server.edge,0,0,0,1,.052,.084),'绑腿'),
   thigh:this.add(new Brush().column(server.robe,0,0,0,1,.084,.087),'膝'),
   shoe:this.add(new Brush().orb(0x2d2326,0,.048,-.031,.057,.048,.116).orb(0x826349,0,.017,-.034,.059,.017,.119),'布鞋')
 }))
 readonly guest=this.sit(host,.969,.562,pi/2,'灰衫')
 readonly watcher=this.sit(guard,.042,-1.083,-2.71,'黑衣')
 readonly port=this.sit(bystander,1.008,-.497,2.021,'赭衣')
 readonly clerk=this.sit(scribe,-.928,-.617,-2.17,'儒衫')
 readonly waiterArms=[this.arm(server),this.arm(server)]
 readonly takingArm=this.arm(host)
 readonly handAnchor=v(.97,1.018,.304)
 readonly mouth=this.add(new Brush().orb(0x512c2a,0,0,0,.023,.004,.003),'停口',this.guest.head)
 readonly cry=this.add(new Brush().orb(0x4a2121,0,0,0,.021,.008,.003),'出声',this.watcher.head)
 private readonly target=new V()
 private readonly pole=new V()
 private readonly dir=new V()
 private readonly elbow=new V()
 private readonly cuff=new V()
 private readonly bottom=new V()
 private readonly knee=new V()
 private readonly joint=new V()
 constructor(){
  this.root.name='包间 · 案上两壶';this.root.visible=false
  this.mouth.position.set(0,-.07,-.109);this.cry.position.copy(this.mouth.position)
 }
 /** Separate insert after the interruption. Only mounted by chapter 122. */
 seatJinzhi(){
  const p={robe:0x9b4d59,edge:0x593047,lining:0xe5ac86,skin:0xe7b698,hat:0x261a22}
  const lady=this.sit(p,1.27,-.10,1.74,'小金芝')
  lady.seat.scale.setScalar(.95)
  const hair=new Brush().orb(p.hat,0,.076,.060,.101,.132,.087)
  for(const sign of [-1,1]){
   hair.orb(p.hat,.077*sign,.159,.044,.055,.056,.059)
   hair.bend(p.hat,[v(.077*sign,.067,-.021),v(.079*sign,-.052,.002),v(.094*sign,-.185,-.076)],.019)
   hair.orb(0xe39b78,.097*sign,.118,-.012,.022,.023,.024)
   hair.pipe(brass,v(.090*sign,.098,-.013),v(.102*sign,.022,-.019),.003)
   hair.orb(0xffedc5,.102*sign,.018,-.019,.008,.012,.008)
  }
  this.add(hair,'金钗',lady.head)
  return lady
 }
 private add(b:Brush,name:string,parent:T.Object3D=this.root){
  const m=b.mesh(this.paint);m.name=name;parent.add(m);return m
 }
 private sit(p:Palette,x:number,z:number,yaw:number,name:string){
  const seat=this.add(seated(p),name+' · 座')
  seat.position.set(x,.008,z);seat.rotation.y=yaw
  const coatPart=this.add(coat(p),name+' · 衣',seat)
  coatPart.position.set(0,.537,0)
  const head=this.add(face(p),name+' · 面',seat)
  head.position.set(0,1.251,-.042)
  this.add(new Brush().rings(p.skin,[[1.075,.053,.058],[1.256,.054,.057,0,-.036]]),name+' · 颈',seat)
  return {seat,coat:coatPart,head}
 }
 private arm(p:Palette){
  const sleeve=new Brush().column(p.robe,0,0,0,1,.082,.073).orb(p.robe,0,0,0,.082,.245,.082)
  const fore=new Brush().column(p.robe,0,0,0,1,.077,.065).orb(p.robe,0,0,0,.077,.232,.077)
   .column(p.edge,0,0,.781,.976,.074,.073).column(p.lining,0,0,.907,.942,.074)
   .column(p.skin,0,0,.963,1.236,.032,.029)
  const glove=new Brush().orb(p.skin,0,0,0,.042,.034,.045)
  for(let i=-1;i<=1;i++)glove.orb(p.skin,.020,-.012,.020*i,.024,.015,.010)
  glove.orb(p.skin,-.024,.022,-.012,.019,.013,.034)
  return {upper:this.add(sleeve,'袖'),fore:this.add(fore,'袖缘'),palm:this.add(glove,'握'),length:0}
 }
 private link(mesh:T.Mesh,a:T.Vector3,b:T.Vector3){
  mesh.position.copy(a);this.target.subVectors(b,a)
  mesh.scale.y=this.target.length();mesh.quaternion.setFromUnitVectors(Y,this.target.normalize())
 }
 private reach(arm:ReturnType<WineStage['arm']>,a:T.Vector3,h:T.Vector3,s:number){
  const first=.306,lower=.356
  const d=this.dir.subVectors(h,a),r=d.length()
  d.normalize();arm.length=r
  const pole=s===0?this.pole.set(.628,.045,-.722):this.pole.set(.93*s,-.40,.55)
  pole.addScaledVector(d,-pole.dot(d)).normalize()
  const projection=(first*first-lower*lower+r*r)/(2*r)
  const elbow=this.elbow.copy(a).addScaledVector(d,projection).addScaledVector(pole,Math.sqrt(Math.max(0,first*first-projection*projection)))
  const end=this.cuff.copy(elbow).lerp(h,.813)
  this.link(arm.upper,a,elbow);this.link(arm.fore,elbow,end)
  arm.palm.position.copy(h);arm.palm.rotation.y=s<0?pi:0
 }
 draw(m:import('./WardWineMotion').WardWineMotion){
  this.tray.position.copy(m.tray)
  this.shadow.position.copy(m.tray).setY(.801);this.shadow.visible=m.tray.y<.824
  for(let i=0;i<2;i++){
   const s=i*2-1
   this.doors[i].position.set(s*(.298+.602*m.door),0,2.695+m.rattle)
   this.jugs[i].position.copy(m.jugs[i]);this.jugs[i].rotation.z=i?m.tilt:0
   const shade=this.shade[i]
   shade.position.copy(m.jugs[i]);const onTray=Math.abs(shade.position.x-m.tray.x)<.169
   const h=onTray?m.tray.y+.025:.8
   shade.scale.setScalar(Math.max(0,1-(shade.position.y-h)*8))
   shade.visible=shade.scale.x>0;shade.position.y=h+.0012
  }
  this.stall.position.copy(m.waist)
  this.stall.rotation.x=-m.lean*.19
  this.hem.position.copy(m.waist);this.hem.rotation.z=.040*Math.sin(pi*m.walk)
  this.head.position.set(0,.642,-.045).applyQuaternion(this.stall.quaternion).add(m.waist)
  this.head.rotation.set(-.113-.219*m.lean,-(.254+.426*Math.max(0,1-Math.abs(2-m.walk)))*(1-m.lean),0)
  for(let i=0;i<2;i++){
   const s=i*2-1,leg=this.legs[i]
   leg.shoe.position.copy(m.feet[i]);leg.shoe.position.y+=.008
   const low=this.bottom.copy(leg.shoe.position);low.y+=.068
   const hip=this.joint.copy(m.waist);hip.x+=s*.091
   const knee=this.knee.copy(hip).lerp(low,.495);knee.z-=.076+.116*m.bow+.58*m.feet[i].y
   this.link(leg.shin,low,knee);this.link(leg.thigh,knee,hip)
   const start=this.shoulders[i].set(s*.197,.431,0).applyQuaternion(this.stall.quaternion).add(m.waist)
   this.reach(this.waiterArms[i],start,m.palms[i],s)
  }
  this.reach(this.takingArm,this.handAnchor,m.drinkHand,0)
  this.takingArm.palm.rotation.z=m.tilt
  const q=m.phase==='halt'?T.MathUtils.smoothstep(m.age,0,.21):0
  this.watcher.head.rotation.y=.146*q;this.watcher.head.rotation.x=-.061+.096*q
  this.cry.scale.y=1+1.34*q*(1-T.MathUtils.smoothstep(m.age,.29,.63))
  this.cry.visible=m.phase==='halt'&&m.age<.65
  const watch=m.walk<2?.875:.875*(1-T.MathUtils.smoothstep(m.walk,2,5))
  this.guest.head.rotation.y=watch
  this.guest.head.rotation.x=.045*watch
  this.mouth.scale.y=1+1.43*Number(m.phase==='ask'||m.phase==='admit'||m.phase==='hurry')*Math.max(0,Math.sin(17*m.age))
  this.port.head.rotation.y=.34*q;this.clerk.head.rotation.y=-.52*q
 }
 dispose(){
  this.root.removeFromParent()
  this.root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
  this.root.clear();this.paint.dispose()
 }
}
