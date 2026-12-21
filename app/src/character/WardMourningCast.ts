import * as T from 'three';
import type {WardAudienceRoom} from '../world/harbor/WardAudienceRoom';
import type {SalonDuo} from './SalonDuo';
import {WardHouseholdCast} from './WardHouseholdCast';

const mourning=['li','liu','yan','wang'] as const;
const tint=[0xe3dace,0xdbdedb,0xede6d8,0xd7d6d0];
function under(o:T.Object3D,ancestor:T.Object3D){
 for(let p:T.Object3D|null=o;p;p=p.parent)if(p===ancestor)return true;
 return false;
}
/** Borrow the established four faces only at the reveal, dress them in
 * reversible muted funeral cloth, and never expose props from the previous
 * night. This is an audience glimpse, not the conversation after it. */
export class WardMourningCast{
 readonly cast:WardHouseholdCast;
 private readonly restored=new Map<T.Mesh,T.Material|T.Material[]>();
 private readonly fresh=new Set<T.Material>();
 constructor(scene:T.Scene,room:WardAudienceRoom,duo:SalonDuo,claim:(held:boolean)=>void){
  this.cast=new WardHouseholdCast(room,duo,claim);
  this.cast.root.name='二层 · 缟素初见';scene.add(this.cast.root);
 }
 get visible(){return this.cast.active&&this.cast.root.visible;}
 pose(time:number){
  const c=this.cast;c.pose('beforeLi',1,0,time);
  c.letter.visible=false;
  const actors=c.actors;
  if(!actors)return;
  actors.caihuan.frame.visible=false;
  // On first reveal only, clone surface materials. The existing salon and
  // the captured original garments remain unmodified even after a retry.
  if(this.restored.size)return;
  for(const [idx,id] of mourning.entries()){
   const person=actors[id],parts=person.actor.parts;
   const glaze=new Map<T.MeshStandardMaterial,T.MeshStandardMaterial>();
   person.frame.traverse(o=>{
    if(!(o instanceof T.Mesh)||!under(o,person.hem.mesh)&&(
     !under(o,parts.waist)&&!under(o,parts.chest)&&!o.name.startsWith('织物')||
     under(o,parts.neck)||under(o,parts.sword)||under(o,parts.sky)||under(o,parts.satchel)||under(o,parts.scabbard)||
     parts.arms.some(a=>under(o,a.hand))
    ))return;
    const earlier=o.material,match=(mat:T.Material)=>{
     if(!(mat instanceof T.MeshStandardMaterial)||mat.metalness>.48)return mat;
     const saved=glaze.get(mat);if(saved)return saved;
     const copy=mat.clone();const pale=new T.Color(tint[idx]);
     const luminance=mat.color.r*.2126+mat.color.g*.7152+mat.color.b*.0722;
     copy.color.copy(pale).multiplyScalar(.72+.245*Math.sqrt(luminance));
     copy.roughness=Math.max(.79,copy.roughness);copy.metalness=Math.min(.12,copy.metalness);
     if(copy.emissiveIntensity>0){copy.emissive.setScalar(0);copy.emissiveIntensity=0;}
     glaze.set(mat,copy);this.fresh.add(copy);return copy;
    };
    const after=Array.isArray(earlier)?earlier.map(match):match(earlier);
    if(Array.isArray(after)&&Array.isArray(earlier)?after.some((m,i)=>m!==earlier[i]):after!==earlier){
     this.restored.set(o,earlier);o.material=after;
    }
   });
  }
 }
 park(){
  for(const [mesh,material] of this.restored)mesh.material=material;
  for(const clone of this.fresh)clone.dispose();
  this.restored.clear();this.fresh.clear();this.cast.park();
 }
}
