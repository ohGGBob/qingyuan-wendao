import * as T from 'three'
import {everydayGeometry} from './EverydayFigures'
import type {PortraitRole,Profile} from './PortraitPerformance'

const meshes=new Map<string,T.BufferGeometry>()
const linen=new T.MeshStandardMaterial({roughness:.96,metalness:.0,vertexColors:true,side:T.DoubleSide})
type Ring=[height:number,radius:number,depth:number,x?:number,z?:number]

// The elder at the village retains the previously approved geometry,
// byte for byte. He is not part of the new group of bystanders.
function elder(profile:Profile){
    const xyz:number[]=[],rgb:number[]=[],idx:number[]=[]
    function piece(colour:string,rings:Ring[],count=8){
      const c=new T.Color(colour),off=xyz.length/3
      for(let row=0;row<rings.length;row++){
        const [y,w,d,x=0,z=0]=rings[row]
        for(let i=0;i<count;i++){
          const a=Math.PI*2*i/count
          xyz.push(x+w*Math.sin(a),y,z-d*Math.cos(a))
          rgb.push(c.r,c.g,c.b)
          if(!row)continue
          const left=off+count*(row-1)+i,right=off+count*(row-1)+(i+1)%count
          idx.push(left,left+count,right,right,left+count,right+count)
        }
      }
    }
    const [robe,hem,lining]=profile.cloth
    const build=1+(profile.features.build||0)*.162
    const hair=profile.features.hairColor||'#292329'
    const skin='#ac7655'
    piece(robe,[[.426,.215*build,.178],[.64,.198*build,.164],[.95,.159*build,.119],
      [1.17,.184*build,.128],[1.367,.215*build,.114],[1.478,.078,.066]])
    piece(hem,[[.397,.214*build,.183],[.457,.219*build,.188]],10)
    piece(hem,[[.903,.178*build,.14],[1.036,.172*build,.138]])
    piece(lining,[[1.255,.006,.006,0,-.132],[1.424,.089,.033,0,-.079],[1.48,.061,.05,0,-.041]])
    for(const s of [-1,1]){
      piece('#1a2027',[[0,.062,.127,.103*s,-.043],[.071,.061,.107,.103*s,-.028],
        [.28,.061,.068,.098*s,.004],[.48,.075,.077,.097*s,.004]],6)
      piece(robe,[[.79,.092,.09,.30*build*s,-.10],[1.08,.087,.084,.26*build*s,0],
        [1.36,.085,.078,.19*build*s,0],[1.41,.017,.026,.17*build*s,0]],6)
      piece(skin,[[.73,.024,.019,.30*build*s,-.116],[.85,.037,.032,.30*build*s,-.094]],6)
    }
    piece(skin,[[1.442,.058,.058],[1.52,.045,.077,0,-.023],[1.6,.083,.103,0,-.012],[1.69,.077,.09]])
    piece(hair,[[1.48,.068,.052,0,.056],[1.648,.088,.061,0,.048],[1.694,.081,.042,0,.034]])
    piece(hair,[[1.652,.092,.118],[1.727,.076,.097],[1.763,.022,.045,0,.023],
      [1.79,.048,.052,0,.04],[1.825,.002,.002,0,.045]])
    piece('#524136',[[1.625,.094,.119],[1.663,.095,.121]])
    piece(hair,[[1.471,.004,.006,0,-.119],[1.531,.038,.024,0,-.092]])
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geometry.setIndex(idx);geometry.computeVertexNormals()
    return geometry
}

/** Far actors share one draw per casting. The near actor, body proportions,
 * gait and root orientation are still owned by CharacterSculptor. */
export function distantGeometry(role:PortraitRole,profile:Profile,hooded=true){
  const key=role==='huntRider'&&!hooded?'huntRider:open':role
  let geometry=meshes.get(key)
  if(!geometry){
    geometry=role==='father'?elder(profile):everydayGeometry(role,profile,hooded)
    meshes.set(key,geometry)
  }
  return geometry
}
export function distantActor(role:PortraitRole,profile:Profile){
  const proxy=new T.Mesh(distantGeometry(role,profile),linen)
  proxy.name='远景 · 衣冠剪影'
  proxy.rotation.y=Math.PI
  proxy.castShadow=proxy.receiveShadow=true
  return proxy
}


