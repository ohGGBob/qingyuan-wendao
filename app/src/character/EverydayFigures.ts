import * as T from 'three'
import type {PortraitRole, Profile} from './PortraitPerformance'

// One casting, two levels of detail. These are cuts of cloth, not body
// scales: the ankle, hand and face landmarks stay in the original rig frame.
export const garmentCuts = {
  work:     {yoke:1.04, waist:1.03, skirt:.93, sleeve:.78, drop:.54, slit:.13},
  traveller:{yoke:.98, waist:.96, skirt:1.01, sleeve:.96, drop:.32, slit:.12},
  court:    {yoke:.94, waist:.90, skirt:1.14, sleeve:1.31, drop:.13, slit:.032},
  scholar:  {yoke:.91, waist:.93, skirt:1.04, sleeve:1.25, drop:.17, slit:.067},
  mantle:   {yoke:1.08, waist:.98, skirt:1.07, sleeve:1.02, drop:.235, slit:.086},
  runner:   {yoke:.94, waist:.88, skirt:.87, sleeve:.75, drop:.46, slit:.18}
} as const
type Cut=keyof typeof garmentCuts
type Casting=Exclude<PortraitRole,'father'>
const fittings:Record<Casting,Cut>={
  physician:'scholar',broad:'work',traveller:'traveller',youth:'runner',
  dockBroker:'traveller',dockStrongman:'work',coveredPorter:'mantle',
  blueGuest:'scholar',ochreGuest:'traveller',huntRider:'mantle',houseLady:'court',youngMiss:'court'
}
type XYZ=[number,number,number]
type Section=[y:number,xRadius:number,zRadius:number,x?:number,z?:number]
type Path=[x:number,y:number,z:number,r:number,depth?:number]
type Edge=[x:number,y:number,z:number,halfWidth:number]
const {sin,cos,PI,abs,max}=Math, tau=2*PI
const shade=(a:string,f:number)=>'#'+new T.Color(a).multiplyScalar(f).getHexString()

// Seams use their own vertices: a strip may have a different colour and
// normal on either side. Only the final indexed mesh enters the scene.
class Tailor {
  private p:number[]=[]
  private c:number[]=[]
  private idx:number[]=[]
  private dye=new T.Color()
  private vertex(col:string,x:number,y:number,z:number,light=1){
    this.dye.set(col).multiplyScalar(light)
    this.p.push(x,y,z);this.c.push(this.dye.r,this.dye.g,this.dye.b)
    return this.p.length/3-1
  }
  private join(row:number,i:number,n:number,forward:boolean){
    if(!row)return
    const a=this.p.length/3-1-n,b=i===0?a+n-1:a-1
    if(forward)this.idx.push(b,a,b+n,a,a+n,b+n)
    else this.idx.push(b,b+n,a,a,b+n,a+n)
  }
  private end(base:number,n:number,flip:boolean){
    for(let i=1;i<n-1;i++){
      if(flip)this.idx.push(base,base+i+1,base+i)
      else this.idx.push(base,base+i,base+i+1)
    }
  }
  loft(col:string,rings:Section[],n=10,fold=0,slit=0){
    const start=this.p.length/3
    rings.forEach(([y,w,d,x=0,z=0],j)=>{
      for(let k=0;k<n;k++){
        const a=tau*k/n,s=sin(a),c=cos(a),fall=max(0,1-y),groove=fold*fall*(.58*cos(5*a+.35)+.42*sin(7*a))
        const lift=slit*fall*(Math.pow(abs(s),8)+.29*sin(a+.25))
        this.vertex(col,x+w*s*(1+groove),y+lift,z-d*c*(1+groove),.97+1.45*groove)
        this.join(j,k,n,false)
      }
    })
    this.end(start,n,false);this.end(this.p.length/3-n,n,true)
  }
  // Parallel transport avoids an abrupt twist where the wrist turns in.
  tube(col:string,line:Path[],n=7){
    const start=this.p.length/3
    const d=new T.Vector3(),u=new T.Vector3(1,0,0),v=new T.Vector3()
    line.forEach(([x,y,z,r,h=r],j)=>{
      const a=line[max(0,j-1)],b=line[Math.min(line.length-1,j+1)]
      d.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      if(abs(u.dot(d))>.97){
        if(abs(d.z)>.95)u.set(0,1,0)
        else u.set(0,0,1)
      }
      u.addScaledVector(d,-u.dot(d)).normalize();v.crossVectors(d,u)
      for(let k=0;k<n;k++){
        const a=tau*k/n,b=cos(a)*r,c=sin(a)*h
        this.vertex(col,x+b*u.x+c*v.x,y+b*u.y+c*v.y,z+b*u.z+c*v.z)
        this.join(j,k,n,true)
      }
    })
    this.end(start,n,true);this.end(this.p.length/3-n,n,false)
  }
  tape(col:string,...points:Edge[]){
    for(let j=0;j<points.length;j++){
      const [x,y,z,r]=points[j],a=points[max(0,j-1)],b=points[Math.min(points.length-1,j+1)]
      const dy=b[1]-a[1],dx=b[0]-a[0],w=r/(Math.hypot(dx,dy)||1)
      const i=this.vertex(col,x+w*dy,y-w*dx,z,.88)
      this.vertex(col,x-w*dy,y+w*dx,z,1.02)
      if(j)this.idx.push(i-2,i-1,i,i,i-1,i+1)
    }
  }
  face(col:string,a:XYZ,b:XYZ,c:XYZ){
    this.idx.push(this.vertex(col,...a),this.vertex(col,...b),this.vertex(col,...c,.93))
  }
  finish(name:string){
    const g=new T.BufferGeometry()
    g.name=name
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere()
    return g
  }
}

// Face points along -Z. The wrapper preserves the pre-existing half turn.
// A high collar sits below a real chin, not in place of the lower face.
function portrait(t:Tailor,role:Casting,profile:Profile,skin:string,hair:string,hooded:boolean){
  const [robe,hem,lining,sash,metal]=profile.cloth
  const female=role==='houseLady'||role==='youngMiss',width=1+.081*(profile.features.width||0)
  const w=.091*width,jaw=.072*width-(female?.009:0),h=profile.features.chin||0
  const hairRim=shade(hair,1.85),cheek=shade(skin,.86)
  const y=1.487-.009*h
  t.loft(cheek,[[1.405,.073,.065],[1.515,.055,.054,0,.002]],9)
  t.loft(skin,[[y,.026,.031,0,-.067],[y+.027,jaw,.073,0,-.027],[1.568,w,.097,0,-.013],
    [1.616,w*1.02,.105,0,-.004],[1.66,w*.95,.095],[1.706,w*.66,.075]],16)
  for(const s of [-1,1]){
    const e=s*w
    t.loft(cheek,[[1.54,.008,.011,e*.97,.002],[1.574,.017,.019,e,-.002],[1.611,.009,.012,e,.008]],6)
    const rise=(profile.features.tilt||0)*.009
    t.tape(profile.brow,[.016*s,1.612,-.112,.003],[e*.516,1.62+rise,-.101,.006],[e*.803,1.613+rise,-.078,.0015])
    // A tiny almond with a nested iris rather than a single slit.
    const eye=1.589+(profile.features.eyes||0)*.002
    t.tape('#362022',[e*.173,eye-.001,-.112,.001],[e*.418,eye+.002,-.106,.009],[e*.626,eye+.003+rise,-.096,.006],[e*.731,eye+.004+rise,-.086,.001])
    t.tape('#dfcab1',[e*.208,eye-.001,-.113,.001],[e*.425,eye+.001,-.107,.0055],[e*.649,eye+.001+rise,-.096,.0025])
    t.tape('#36211b',[e*.362,eye+.001,-.109,.0049],[e*.486,eye+.001,-.108,.0063])
    t.face('#ffeed3',[e*.39,eye+.005,-.11],[e*.434,eye+.005,-.11],[e*.425,eye+.001,-.11])
    t.tape(hair,[s*w*.812,1.65,-.066,.011],[s*w*.929,1.613,-.049,.009],[s*w*.961,1.579,-.037,.004])
  }
  const nose:XYZ=[0,1.56,-.132],bridge:XYZ=[0,1.612,-.108]
  t.face(skin,[-.014,1.555,-.109],bridge,nose)
  t.face(skin,[.014,1.555,-.109],nose,bridge)
  t.face(shade(skin,.66),[.014,1.555,-.109],[-.014,1.555,-.109],nose)
  t.tape('#844d3c',[-.026,1.528,-.103,.001],[0,1.527,-.108,.0033],[.026,1.528,-.103,.001])
  t.loft(hair,[[1.492,.061,.041,0,.061],[1.609,w*1.065,.082,0,.038],[1.657,w*1.085,.096,0,.022]],12)
  t.loft(hair,[[1.636,w*1.068,.108,0,.004],[1.676,w*1.075,.113,0,.008],
    [1.716,w*.847,.09,0,.022],[1.748,.035,.05,0,.036]],14)
  for(const s of [-1,1]){
    t.tape(hair,[0,1.648,-.105,.012],[s*w*.61,1.65,-.088,.016],[s*w*.86,1.625,-.055,.015])
    if(role==='physician'||role==='dockStrongman'||role==='dockBroker'){
      t.tape(hair,[.005*s,1.542,-.113,.004],[.031*s,1.536,-.106,.007],[s*.05,1.514,-.093,.001])
    }
  }
  if(role==='physician'||role==='dockStrongman'){
    const low=role==='physician'?1.303:1.447
    t.loft(hair,[[low,.006,.005,.016,-.168],[low+.031,.025,.014,.007,-.154],
      [1.486,.051,.031,0,-.093],[1.52,.058,.024,0,-.076]],9)
    t.tape(hairRim,[-.031,1.491,-.122,.006],[-.019,1.452,-.145,.003],[.011,low+.014,-.174,.002])
  }
  if(role==='coveredPorter'){
    // Three superposed courses of thatch, dark bamboo binding at the rim.
    t.loft('#90744c',[[1.613,.299,.308],[1.646,.246,.26],[1.773,.053,.058],[1.793,.019,.021]],20)
    t.loft('#4d4435',[[1.607,.304,.314],[1.62,.306,.31]],20)
    t.loft('#a1865a',[[1.684,.194,.204],[1.693,.185,.194]],20)
    for(const s of [-1,1])t.tube(hem,[[s*.139,1.63,-.019,.006],[s*.052,1.483,-.067,.005],[0,1.461,-.06,.005]],4)
  }else if(role==='huntRider'&&hooded){
    t.loft(sash,[[1.431,.153,.114,0,.052],[1.62,.131,.136,0,.026],[1.712,.114,.13],[1.789,.024,.043,0,.049]],12)
    for(const s of [-1,1])t.tape(hem,[0,1.719,-.132,.017],[s*.099,1.65,-.115,.024],[s*.12,1.445,-.12,.035])
  }else if(role==='dockBroker'||role==='blueGuest'){
    const high=role==='blueGuest'?1.805:1.756
    t.loft(hem,[[1.649,.106,.123],[1.697,.105,.12],[high,.078,.095,.026,.029]],10)
    t.loft(sash,[[1.64,.107,.124],[1.665,.108,.125]],12)
    t.loft(metal,[[1.64,.012,.006,0,-.124],[1.666,.016,.009,0,-.124]],6)
  }else if(role==='youngMiss'){
    for(const s of [-1,1]){
      t.loft(hair,[[1.642,.022,.041,.087*s,0],[1.703,.047,.052,.099*s,.014],[1.753,.026,.033,.08*s,.015]],9)
      t.loft(sash,[[1.658,.042,.051,.092*s,.003],[1.675,.045,.055,.092*s,.005]],9)
      t.tube(hair,[[.092*s,1.646,.046,.026],[.108*s,1.46,.105,.035],[.138*s,1.263,.153,.009]])
      t.tape(lining,[s*.104,1.674,-.048,.01],[s*.125,1.57,-.036,.009],[s*.137,1.498,-.057,.005])
    }
  }else{
    const low=role==='broad'||role==='dockStrongman'||role==='traveller'
    const top=low?1.743:role==='houseLady'?1.815:1.807
    if(!low||role==='traveller'){
      const r=role==='houseLady'?.077:.049
      t.loft(hair,[[top-.108,.034,.039,0,.039],[top-.046,r,.064,0,.052],[top-.016,r*.85,.047,0,.056],[top,.027,.036,0,.048]],10)
      t.loft(role==='houseLady'?metal:sash,[[top-.087,r*.92,.062,0,.052],[top-.067,r,.063,0,.052]],10)
      if(role==='houseLady'||role==='physician')t.tube(metal,[[-.134,top-.058,.058,.005],[.121,top-.042,.054,.005],[.134,top-.04,.053,.012]],6)
    }
    if(low||role==='ochreGuest'||role==='youth'){
      const band=role==='broad'?sash:role==='traveller'?hem:robe
      t.loft(band,[[1.633,.105*width,.115],[1.655,.107*width,.118],[1.673,.103*width,.116]],12)
      t.tape(band,[.054,1.664,.115,.021],[.126,1.605,.149,.018],[.163,1.512,.158,.012],[.179,1.494,.162,.004])
      t.tape(band,[.063,1.652,.108,.021],[.133,1.618,.111,.016],[.154,1.567,.121,.004])
    }
    if(role==='broad'||role==='youth'||role==='huntRider'||role==='ochreGuest'){
      t.tube(hair,[[0,1.702,.074,.034],[.024,1.613,.143,.052],[.008,1.42,.168,.049],[.037,1.218,.19,.029],[.025,1.154,.173,.005]],8)
    }
  }
}

export function everydayGeometry(role:Casting,profile:Profile,hooded=true){
  const t=new Tailor(),cut=fittings[role],fit=garmentCuts[cut]
  const [robe,hem,lining,sash,metal]=profile.cloth
  const broad=role==='broad'||role==='dockStrongman',cleric=role==='physician',court=cut==='court'
  const runner=cut==='runner',port=role==='coveredPorter',traveller=role==='traveller',guest=role==='blueGuest'
  const w=1+(profile.features.build||0)*.136
  const shoulder=fit.yoke*(1+(profile.features.shoulder||0)*.132),girth=fit.waist*w
  const hair=profile.features.hairColor||'#292329',ink=shade(hem,.62)
  const skin=role==='dockBroker'?'#b98156':role==='dockStrongman'?'#996043':port?'#887564':cleric?'#c69a77':broad?'#b17d58':traveller?'#bc8e68':'#dca888'
  const drop=fit.drop,sw=fit.skirt*w
  const wool=shade(robe,1.19),boot=shade(hem,.47),under=shade(lining,.78)
  // Feet keep the ground anchor of the old proxy, including an actual heel.
  for(const s of [-1,1]){
    const lean=(runner||traveller?.039:broad?.026:.008)*s,foot=(court?.083:broad?.133:.104)*s
    t.loft('#1a2027',[[0,.055,.134,foot,lean-.046],[.023,.056,.135,foot,lean-.046]],10)
    t.loft(boot,[[.022,.056,.134,foot,lean-.046],[.061,.056,.122,foot,lean-.044],
      [.095,.051,.072,foot,lean-.003],[.223,.06,.068,foot*.97,lean+.002]],10)
    t.loft(ink,[[.195,.066,.069,foot*.97,lean],[.301,.074,.074,foot*.972,lean*.93],
      [.453,.071,.067,foot*.956,lean*.72],[.551,.077,.081,foot*.815,lean*.47],[.813,.081,.083,.069*s,0]],9)
    t.loft(hem,[[.211,.065,.074,foot*.97,lean],[.243,.067,.074,foot*.97,lean]],9)
    if(broad||runner)for(let j=0;j<3;j++){
      const y=.101+j*.044
      t.tape(sash,[foot-.054,y+.022,lean-.046,.009],[foot,y,lean-.075,.008],[foot+.052,y-.012,lean-.047,.007])
    }
  }
  // Below the sash the pleats open towards a cut-away hem. A separate
  // overlapping front panel keeps the silhouette asymmetric from the side.
  const x0=runner?.054:court?.012:-.017
  t.loft(robe,[[drop,.245*sw,.192,x0,.018],[drop+.068,.237*sw,.187,x0,.014],
    [drop+(.934-drop)*.45,.202*sw,.165,x0*.64,.01],[.801,.176*w,.148],[.986,.154*girth,.126]],24,.139,fit.slit)
  t.loft(hem,[[drop-.004,.246*sw,.195,x0,.018],[drop+.035,.244*sw,.194,x0,.017]],24,.139,fit.slit)
  if(!broad){
    t.tape(wool,[-.03,.903,-.141,.059],[-.037,.784,-.158,.066],
      [-.047+x0*.7,(drop+.777)*.5,-.177,.071],[-.058*sw+x0,drop+.094,-.188,.087*sw])
    t.tape(sash,[-.083,.903,-.145,.008],[-.095,.764,-.16,.008],[-.128*sw+x0,drop+.091,-.184,.01])
  }else{
    t.tape(hem,[.003,.889,-.151,.125],[.008,.736,-.167,.137],[.035,.509,-.189,.155])
    t.tape(sash,[-.116,.534,-.193,.011],[.018,.519,-.194,.011],[.19,.541,-.192,.011])
  }
  // Side seams of the short outer jacket lie behind the crossed fronts.
  t.loft(robe,[[.894,.158*girth,.134],[1.025,.159*girth,.13],[1.184,.175*w,.136],
    [1.341,.208*shoulder,.126],[1.399,.174*shoulder,.094],[1.446,.077,.074]],16)
  if(guest||role==='dockBroker'||port||role==='huntRider'){
    t.loft(port?hem:sash,[[port?1.179:1.225,(port?.321:.258)*shoulder,.157,0,.018],
      [1.363,.254*shoulder,.151],[1.445,.107,.091]],14)
  }
  // Starting under the ear, the first lapel stops beneath the second. The
  // vest and the long tie are backed by solid cloth even from the rear.
  const pad=(guest||role==='dockBroker'||port||role==='huntRider')?.024:0
  t.loft(under,[[1.395,.085,.078,0,-.01],[1.453,.072,.073,0,-.005]],12)
  for(const s of [1,-1]){
    const extra=(s===1?0:.008),path:Edge[]=[
      [s*.059,1.449,-.063,.027],[s*.087,1.398,-.107-pad,.031],
      [s*.062,1.331,-.14-pad-extra,.033],[s*.008,1.24,-.153-pad-extra,.034]
    ]
    if(s===-1)path.push([.081,1.133,-.135,.035],[.145*girth,1.011,-.068,.024])
    t.tape(hem,...path)
    t.tape(lining,...path.map(([x,y,z,r])=>[x+s*.002,y,z-.004,r*.606] as Edge))
    t.tape(sash,...path.map(([x,y,z,r])=>[x-s*.019,y,z-.006,r*.105] as Edge))
  }
  t.loft(hem,[[.906,.175*girth,.149],[.988,.169*girth,.141],[1.017,.17*girth,.139]],16)
  t.loft(sash,[[.932,.178*girth,.152],[.979,.176*girth,.149]],16)
  t.loft(metal,[[.938,.025,.009,.006,-.151],[.961,.034,.01,.006,-.151],[.98,.026,.009,.006,-.149]],8)
  t.tape(sash,[.092*girth,.95,-.146,.019],[.087*girth,.806,-.145,.021],[.117*sw,.682,-.153,.016],[.139*sw,broad?.57:.493,-.155,.009])
  t.tape(metal,[.122*sw,broad?.588:.506,-.157,.004],[.145*sw,broad?.58:.505,-.157,.005])
  if(!cleric&&!court){
    t.loft(shade(metal,.63),[[.761,.039,.043,-.175*girth,-.071],[.789,.065,.058,-.171*girth,-.076],
      [.881,.057,.049,-.164*girth,-.069],[.905,.027,.028,-.155*girth,-.079]],8)
    t.tube(hem,[[-.157*girth,.96,-.072,.012],[-.173*girth,.894,-.082,.012]],6)
    t.tube(metal,[[-.176*girth,.88,-.075,.031],[-.176*girth,.895,-.075,.031]],7)
  }
  for(const s of [-1,1]){
    const folded=court||cleric||guest||role==='dockBroker'||(runner&&s<0)
    const akimbo=!folded&&((broad&&s<0)||(role==='ochreGuest'&&s>0))
    const grip=traveller&&s===1
    const dx=shoulder*s
    const upper:XYZ=[.177*dx,1.321,.001]
    const elbow:XYZ=[(akimbo?.326:folded?.273:.264)*dx,folded?1.052:1.055,grip?-.108:folded?-.063:.026]
    const wrist:XYZ=folded?[.079*s,1.009+.071*s,-.218]:
      akimbo?[.216*dx,.99,-.117]:grip?[.176,1.196,-.178]:
      [dx*.28,.816+(s>0?.019:0),-.087+.043*s]
    const tip:XYZ=folded?[-.044*s,wrist[1]+.015,-.253]:
      akimbo?[.13*dx,.943,-.155]:grip?[.104,1.266,-.162]:
      [wrist[0]-.02*s,wrist[1]-.118,wrist[2]-.043]
    const fore=(p:number):XYZ=>[elbow[0]+(wrist[0]-elbow[0])*p,elbow[1]+(wrist[1]-elbow[1])*p,elbow[2]+(wrist[2]-elbow[2])*p]
    const cuff=.084*fit.sleeve
    t.tube(robe,[[.159*dx,1.382,0,.043],[...upper,.081*w,.094],[.223*dx,1.23,elbow[2]*.44,.088*w,.09],
      [...elbow,.079*w,.091],[...fore(.48),cuff*.959,cuff*1.2],[...fore(.8),cuff,cuff*1.25]],10)
    t.tube(hem,[[...fore(.73),cuff*1.038,cuff*1.279],[...fore(.896),cuff*1.057,cuff*1.29],[...wrist,cuff*.94,cuff*1.14]],10)
    t.tube(broad?sash:under,[[...fore(.78),cuff*1.062,cuff*1.298],[...fore(.838),cuff*1.074,cuff*1.309]],10)
    const mid:XYZ=[(wrist[0]+tip[0])*.5,(wrist[1]+tip[1])*.5,(wrist[2]+tip[2])*.5]
    t.tube(skin,[[...fore(.958),.024,.029],[...mid,.034,.029],
      [(mid[0]+4*tip[0])/5,(mid[1]+4*tip[1])/5,(mid[2]+4*tip[2])/5,.027,.021],[...tip,.017,.012]],8)
    t.tube(skin,[[mid[0],mid[1]+.017,mid[2]-.009,.016],[mid[0]-.019*s,mid[1]-(folded?-.016:.012),mid[2]-.033,.01]],6)
  }
  if(traveller){
    // Folded canvas carrier tied high at the back, looped over one shoulder.
    t.loft(hem,[[.935,.133,.065,0,.164],[1.02,.168,.096,0,.176],[1.311,.164,.098,.01,.175],[1.374,.117,.075,0,.141]],12)
    for(const s of [-1,1]){
      t.tube(metal,[[.097*s,1.333,.249,.014],[.114*s,1.414,.078,.017],[.133*s,1.408,-.056,.018],
        [.14*s,1.26,-.153,.016],[.172*s,1.092,-.118,.015],[.176*s,1.037,.15,.017]],7)
    }
    t.loft(metal,[[1.166,.165,.101,0,.176],[1.193,.165,.102,0,.176]],12)
    for(const s of [-1,1])t.tube(sash,[[.085*s,.99,.239,.012],[.09*s,1.178,.27,.011],[.089*s,1.354,.255,.012]],5)
    t.tube(under,[[-.183,1.36,.21,.053],[-.149,1.36,.21,.063],[.114,1.36,.21,.062],[.173,1.36,.21,.05]],8)
  }
  portrait(t,role,profile,skin,hair,hooded)
  return t.finish('衣冠 · '+role+(role==='huntRider'&&hooded?' · 兜帽':''))
}
