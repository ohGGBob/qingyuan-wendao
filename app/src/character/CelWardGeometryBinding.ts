import {Mesh,type BufferGeometry,type Object3D} from 'three';
import {installCelFaceNormals,travelCelNormalProfile,type CelNormalField} from './CelFaceNormals';

/** Bind to the hero only. Sculpt rebuilds do not replace the face group,
 * but they replace its mesh children and geometries during live sliders. */
export class CelWardGeometryBinding{
 private current:BufferGeometry|undefined;
 private field:CelNormalField|undefined;
 private enabled=true;
 constructor(private readonly group:Object3D){}
 private find(){
  let head:BufferGeometry|undefined;
  this.group.traverse(o=>{
   if(!head&&o instanceof Mesh&&o.userData.celPart==='head')head=o.geometry;
  });
  return head;
 }
 sync(){
  const g=this.find();
  if(g===this.current)return;
  this.field?.dispose();this.field=undefined;this.current=g;
  if(g&&this.enabled)this.field=installCelFaceNormals(g,travelCelNormalProfile);
 }
 setEnabled(active:boolean){
  if(active===this.enabled)return;
  this.enabled=active;
  if(!active){this.field?.dispose();this.current=undefined;this.field=undefined}
  else{this.current=undefined;this.sync()}
 }
 dispose(){
  this.field?.dispose();this.field=undefined;this.current=undefined;this.enabled=false;
 }
}
