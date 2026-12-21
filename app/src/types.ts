import type {Box3,Vector3} from 'three';
export type Mode='ground'|'air'|'climb'|'fly'|'plunge';
export interface Player {position:Vector3;velocity:Vector3;yaw:number;mode:Mode;health:number;maxHealth:number;qi:number;maxQi:number;stamina:number;maxStamina:number;stones:number;herbs:number;pearls:number;invulnerable:number}
export interface Collider {box:Box3;climbable?:boolean}
export interface MapMarker {id:string;x:number;z:number;label:string;kind:'waypoint'|'herb'|'chest'|'pearl'|'enemy'|'boss'|'story';active?:boolean}
