import * as T from 'three'
import type {Atelier} from './DockTailoring'
import type {PortraitRole} from './PortraitPerformance'

type SalonRole='houseLady'|'youngMiss'
export function isSalonRole(role?:PortraitRole):role is SalonRole{
  return role==='houseLady'||role==='youngMiss'
}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {PI,sin,cos,pow}=Math,tau=2*PI
const {lerp:mix,smoothstep:smooth}=T.MathUtils
const sides=[-1,1] as const

/** A gathered coiled roll for the seated hostess; the other uses two low
 * loops and unbound ends. A shared, five-petal hairpin repeats at two scales.
 * These are original tailoring and styling choices, not canonical colours. */
export function salonHair(role:SalonRole,hair:T.Object3D,w:number,fabric:T.Material[],ink:T.Material,
  {patch,mesh,strip,loft,join}:Atelier){
  const youth=role==='youngMiss',[silk,,pearl,cord,gold]=fabric
  let headdress=hair
  function blossom(x:number,y:number,z:number,k:number){
    for(let j=0;j<5;j++){
      const a=tau*j/5+.207
      mesh(headdress,patch(6,9,(u,v)=>{
        const r=k*(.002+.015*v),s=k*(u-.5)*.017*pow(sin(v*PI),.61)
        const lift=.004*cos(tau*u)*sin(PI*v)+.004*sin(PI*v)+.002*cos(a)
        return V(x+r*sin(a)+s*cos(a),y+r*cos(a)-s*sin(a),z-lift*k)
      }),pearl)
    }
    mesh(headdress,new T.IcosahedronGeometry(k*.0049,1),gold,x,y,z-k*.009)
  }
  for(const s of sides){
    // Single fine chain and a small pear-shaped terminal. The join sits
    // inside the lobe; neither bead nor stud floats against the cheek.
    const x=s*(.078*w+.002),drop=youth?.018:.030
    mesh(hair,new T.IcosahedronGeometry(.0028,1),gold,x,-.044,-.010)
    strip(hair,gold,[[x,-.044,-.010],[x+s*.003,-.049,-.011],
      [x+s*.001,-.044-drop,-.013]],.00078,.00079,false,V(.78,0,.56*s))
    const bead=loft(hair,pearl,[[-.006,.0006,.0006],[-.003,.0037,.0032],
      [.001,.0038,.0036],[.007,.0004,.0004]],9)
    bead.position.set(x+s*.001,-.046-drop,-.013)

    // Curled temple wisps have a different centreline on each side.
    for(let i=0;i<(youth?3:2);i++){
      const d=.004*i
      strip(hair,ink,[[s*.025,.121,.031],[s*.067,.084,-.034],
        [s*(.081+d),.035,-.041],[s*(.080+d),-.024,-.049-d],
        [s*(.074+d),-.071,-.061],[s*(.081+d),-.098+i*.014,-.062+.008*s],
        [s*(.075+d),(youth?-.149:-.115)+i*.019,-.075+.008*s]],
        .006-i*.00073,.0022,true,V(.473,0,s*.86))
    }
  }

  if(youth){
    const pivot=new T.Group(),tails=new T.Group()
    pivot.name='簪下发绦'
    pivot.position.set(0,.084,.058)
    tails.position.copy(pivot.position).negate()
    hair.add(pivot);pivot.add(tails)
    for(const s of sides){
      // Several sections coil over one another, leaving an opening in the
      // loop. A pair of narrow ribbon ends picks up the red collar binding.
      for(let k=0;k<5;k++)mesh(hair,patch(8,32,(u,v)=>{
        const a=tau*v+.031*k,b=tau*u+.34*k
        const d=.0136+.0037*cos(4*a+k)
        return V(s*(.076+(.034+d*cos(b))*cos(a)+.002*k),
          .098+(.038+d*cos(b))*sin(a)+.009*s*cos(a),
          .04+.021*cos(a)+.0105*k+d*sin(b))
      },true),ink)
      for(let j=0;j<6;j++){
        const dx=j*.0057,offset=j*.009
        strip(tails,ink,[[s*(.076+dx),.115,.082],[s*(.068+dx),.023,.092+offset*.4],
          [s*(.078+dx),-.104,.091+offset*.79],[s*(.090+dx),-.203,.141+offset*.62],
          [s*(.081+dx),-.303,.156+offset*.75],[s*(.126+dx),-.42+.041*sin(j*1.47),.147+offset]],
          .027,.011,true,V(.89,0,-s*.39))
      }
      for(const e of [-1,1])strip(tails,cord,[[s*.09,.076,.041],[s*.103,.048,.035],
        [s*(.113+.008*e),-.043,.042+.009*e],[s*(.095+.007*e),-.113,.071],
        [s*(.119+.009*e),-.188+.03*e,.087]],.009,.002,true,V(.2,0,s*.94))
      blossom(s*.103,.093,.002,.895)
      blossom(s*.081,.113,-.013,.547)
      strip(hair,gold,[[s*.077,.127,.021],[s*.092,.14,.009],[s*.106,.144,.008]],.0013,.0012)
    }
    join(tails)
  }else{
    // The visitor-specific comb may move 5 cm. Do not move a fitted
    // scalp (or an earring) with it, or the bare skull can break through.
    headdress=new T.Group();headdress.name='盘髻';hair.add(headdress)
    // The top coil is ovoid and swept back, with thin alternating silk ribs
    // that taper into the pin at its base.
    for(let k=0;k<12;k++){
      const start=tau*k/12
      mesh(headdress,patch(7,23,(u,v)=>{
        const a=start+u*.651+.76*v,r=pow(sin(PI*v),.51)
        const b=.0067*sin(PI*u)
        return V(sin(a)*r*(.069+b),.071+.126*v-.009*r*cos(a),.053+cos(a)*r*(.074+b)+.011*v)
      }),ink)
    }
    mesh(headdress,patch(42,9,(u,v)=>{
      const a=tau*u,r=.076+.004*sin(v*PI)
      return V(r*sin(a),.124+.016*v+.017*cos(a)+.011*sin(a),.053+r*cos(a))
    },true),silk)
    for(const t of [0,.016])mesh(headdress,patch(40,2,(u,v)=>{
      const a=tau*u
      return V(.078*sin(a),.122+t+.0028*v+.017*cos(a)+.011*sin(a),.053+.078*cos(a))
    },true),gold)
    const pin=mesh(headdress,new T.CylinderGeometry(.0021,.00128,.196,9),gold,-.004,.147,.028)
    pin.rotation.z=1.368
    for(const s of sides){
      blossom(s*.078,.147-.013*s,.011,s<0?1.22:.84)
      for(let k=0;k<2;k++){
        const x=s*(.088+k*.006),y=.15-.016*s-.018*k
        strip(headdress,gold,[[.079*s,.143-.012*s,.013],[x,.137-.012*s,.01],
          [x+s*.003,y-.056,.006]],.0009,.0009)
        mesh(headdress,new T.IcosahedronGeometry(.0033,1),pearl,x+s*.003,y-.056,.006)
      }
    }
    // Bake pin and bead offsets too: the bent ornaments all use the same
    // hair-space coordinates, including the non-indexed terminal beads.
    for(const q of headdress.children)if(q instanceof T.Mesh){
      q.updateMatrix();q.geometry.applyMatrix4(q.matrix)
      q.position.set(0,0,0);q.rotation.set(0,0,0);q.scale.setScalar(1)
    }
    join(headdress)
    const pinCap=new T.Object3D()
    pinCap.name='横钗帽 · 扶正'
    pinCap.position.set(-.004-.098*sin(1.368),.147+.098*cos(1.368),.028)
    headdress.add(pinCap)
  }
}

/** Bias tapes and quiet floral embroidery follow the same chest cross-section
 * as the robe. Nothing is drawn in screen space or fetched from an atlas. */
export function salonCoat(role:SalonRole,chest:T.Object3D,fabric:T.Material[],
  surface:(a:number,y:number,pad:number)=>T.Vector3,{patch,mesh,join,strip}:Atelier){
  const [silk,ink,linen,cord,gold]=fabric,youth=role==='youngMiss'
  const group=new T.Group();group.name=youth?'竹青 · 窄袄':'藕绛 · 如意肩';chest.add(group)
  for(const s of sides){
    // Repeated almond petals form an asymmetric scalloped shoulder panel.
    const panel=(u:number,v:number,pad=0)=>{
      const a=mix(.465+.47*v,PI,u)
      const edge=.312+.024*sin(8*a+.44*s)+.043*cos(a-.48)+(youth?.041:0)
      const y=mix(edge,.493+.012*cos(a),v)
      return surface(s*a,y,.009+.003*sin(PI*v)+pad-.021*smooth(u,.39,.48)*(1-smooth(u,.59,.7)))
    }
    mesh(group,patch(48,14,panel),youth?linen:ink)
    mesh(group,patch(48,2,(u,v)=>panel(u,v*.081,.0019)),youth?cord:gold)
    mesh(group,patch(48,2,(u,v)=>panel(u,.096+.041*v,.00187)),youth?silk:cord)
    for(let i=0;i<3;i++){
      const centre=.072+.108*i
      for(const d of [-1,1]){
        const leaf=(u:number,v:number)=>{
          const k=.013*(2*u-1)*sin(v*PI)
          return panel(centre+.039*d*v+k,.295+.241*v+.028*d+.018*u,.0037)
        }
        mesh(group,patch(5,10,leaf),youth?silk:cord)
      }
      mesh(group,patch(8,2,(u,v)=>panel(centre+.0062*cos(u*tau)*v,.289+.032*sin(u*tau)*v,.004),true),gold)
    }
    // Narrow over-lapel hugs the existing neckline and terminates below it.
    const border=(u:number,v:number,pad:number)=>{
      const a=.259+.612*v+.075*u
      return surface(s*a,.093+.371*v,.008+.003*cos(v*7)+pad)
    }
    mesh(group,patch(8,23,(u,v)=>border(u,v,0)),youth?ink:cord)
    for(const edge of [0,.88])mesh(group,patch(2,23,(u,v)=>border(edge+.12*u,v,.0019)),gold)
    const jewel=border(.5,.465,.007)
    mesh(group,new T.IcosahedronGeometry(.0065,1),gold,jewel.x,jewel.y,jewel.z)
    const tassel=border(.5,.389,.015)
    strip(group,cord,[jewel.toArray(),[jewel.x,.239,jewel.z-.005],tassel.toArray()],.0017,.0017)
    mesh(group,new T.IcosahedronGeometry(.0056,1),linen,tassel.x,tassel.y,tassel.z).scale.y=1.43
  }
  join(group)
}


