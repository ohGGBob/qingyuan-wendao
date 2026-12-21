import * as T from 'three';
import type {Collider} from '../types';
import {HarborKit,EMBANKMENT,FAR_Z,WALL_Z,SURFACE,abs,max,min,V} from './harbor/HarborKit';
import {firstLight,canal} from './harbor/FirstLight';
import {buildQuay,bowDepth,quayTop} from './harbor/Quay';
import {banks} from './harbor/Riverside';
import {porterSheds} from './harbor/DockSheds';
import {closeSideStreets,harborRecovery} from './harbor/WaterfrontLimits';

/** This is the quiet corner landing, not the footprint of the whole city.
 * Local axes: the ship's boarding point = (0,0,0); +X down the towpath,
 * -Z toward the landing, +Z out over the canal. +Y is up.
 * Pass an unused scene (or hide the previous district before activating this one).
 * All externally visible positions, floor queries and colliders are WORLD-space.
 * origin is copied at construction and may be reused immediately by the caller. */
export interface JiayuanDock{
  readonly root:T.Group;
  readonly spawn:T.Vector3;
  readonly waterLevel:number;
  readonly colliders:Collider[];
  /** bow → landing → turn → shore → lane (north) or cityView (east).
   * shore → stairHead → steps is the little washing stair at the canal's edge. */
  readonly markers:Record<'bow'|'landing'|'turn'|'shore'|'lane'|'cityView'|'stairHead'|'steps',T.Vector3>;
  readonly worldEdge:number;
  readonly canon:true;
  /** Exposes the engine's PhysicsWorld methods, without registering a global map. */
  terrain(x:number,z:number):number;
  ground(x:number,z:number,fromY?:number):number;
  surface(x:number,z:number):'stone'|'water';
  ripple(x:number,z:number,amplitude?:number):void;
  /** Run after Physics.update; true only if the player was actually recovered.
   * This resets the passed position and velocity, never a camera or probe query. */
  recover(position:T.Vector3,velocity?:T.Vector3):boolean;
  /** Absolute scene clock in seconds. Call once before rendering. */
  update(time:number):void;
  /** Includes the private mirror render target. Safe to invoke more than once. */
  dispose():void;
}

export function makeJiayuanDock(scene:T.Scene,origin=new T.Vector3()):JiayuanDock{
  const o=origin.clone();
  if(!Number.isFinite(o.x+o.y+o.z))throw new RangeError('Invalid dock origin');
  const k=new HarborKit(o);
  let sun=false,fill=false;
  scene.traverseVisible(mesh=>{
    if(mesh instanceof T.DirectionalLight)sun=true;
    if(mesh instanceof T.HemisphereLight)fill=true;
  });
  firstLight(k,sun,fill);
  const water=canal(k);
  buildQuay(k);banks(k);closeSideStreets(k);porterSheds(k);
  k.flush();scene.add(k.root);
  k.root.updateMatrixWorld(true);
  function floor(x:number,z:number){
    if(z<=WALL_Z)return EMBANKMENT;
    if(z>=FAR_Z)return .34;
    if(abs(x)<=1.504&&z<=-.61&&(z<=-2.35||abs(x)<=.951))return quayTop(z);
    if(abs(x-5.96)<=1.72&&z<WALL_Z+3.08)return EMBANKMENT-.159*(1+min(7,Math.floor((z-WALL_Z)/.384)));
    if(abs(x+3.7)<=5.2&&abs(z-.65)<=bowDepth(x)+.03)return 0;
    if(abs(x)<=.95&&z<=.65&&z>-.61)return 0;
    return SURFACE-.11;
  }
  const terrain=(x:number,z:number)=>o.y+floor(x-o.x,z-o.z);
  function ground(x:number,z:number,fromY=Infinity){
    let y=terrain(x,z);
    for(const c of k.colliders){
      const b=c.box;
      if(x>=b.min.x&&x<=b.max.x&&z>=b.min.z&&z<=b.max.z&&b.max.y<=fromY+.001)y=max(y,b.max.y);
    }
    return y;
  }
  const point=(x:number,z:number)=>new V(o.x+x,o.y+floor(x,z),o.z+z);
  const markers={bow:point(0,0),landing:point(0,-2.88),turn:point(0,-9),
    shore:point(0,-13.51),lane:point(0,-28.11),cityView:point(17.61,-13.51),stairHead:point(5.96,-13.51),steps:point(5.96,-8.79)};
  const waterLevel=o.y+SURFACE;
  const recover=harborRecovery(k,floor,water.ripple,waterLevel);
  let closed=false;
  return {
    root:k.root,colliders:k.colliders,markers,spawn:markers.bow.clone(),
    waterLevel,worldEdge:max(abs(o.x),abs(o.z))+323,canon:true,terrain,ground,
    recover,
    surface:(x,z)=>terrain(x,z)<waterLevel?'water':'stone',ripple:water.ripple,
    update(t){
      if(closed||!Number.isFinite(t))return;
      k.time.value=t;
      for(const animate of k.animations)animate(t);
    },
    dispose(){
      if(closed)return;
      closed=true;k.root.removeFromParent();
      const geo=new Set<T.BufferGeometry>(),material=new Set<T.Material>(),textures=new Set<T.Texture>();
      k.root.traverse(mesh=>{
        if(mesh instanceof T.DirectionalLight)mesh.shadow.dispose();
        if(!(mesh instanceof T.Mesh))return;
        if(mesh instanceof T.InstancedMesh)mesh.dispose();
        geo.add(mesh.geometry);
        if(mesh===water.mirror)return;
        for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
          material.add(m);
          if(m.map instanceof T.Texture)textures.add(m.map);
        }
      });
      water.mirror.dispose();textures.forEach(tx=>tx.dispose());material.forEach(m=>m.dispose());geo.forEach(g=>g.dispose());
      k.animations.length=0;k.root.clear();
    }
  };
}
