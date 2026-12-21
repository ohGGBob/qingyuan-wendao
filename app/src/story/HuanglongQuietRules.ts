import {MathUtils} from 'three';
import type {HuanglongFirstDuelStage} from '../combat/HuanglongFirstDuelSense';

// The signal is not a spell unlock and no part of this interlude enters
// the campaign save. These actions refer to the isolated on-stage effects.
export type QuietStage='climb'|Extract<HuanglongFirstDuelStage,'attune'|'fire'|'recall'|'message'|'return'|'council'>;
export const quietSteps={
 climb:'西阶上楼',attune:'二楼静室',fire:'紫罗极火',recall:'收火',message:'白光传讯',
 return:'应讯回殿',council:'众人聚首',
} as const satisfies Record<QuietStage,string>;
export function isQuietStage(id:string):id is QuietStage{return Object.hasOwn(quietSteps,id)}
export const quietScene=(id:string)=>id==='attune'||id==='fire'||id==='recall'||id==='message';
export const standSeconds=1.26;
export const noteIn=1.05;
export const noteAway=2.02;
export const inhaleStart=.24;
export const inhaleEnd=1.25;
export const releaseEnd=1.98;
export function sealPose(id:string,t:number,page:number){
 const s=MathUtils.smootherstep;
 const pose=id==='attune'?s(t,.14,1.39):id==='return'?1-s(t,.03,standSeconds):quietScene(id)?1:0;
 const release=id==='recall'?page?1:s(t,inhaleEnd,releaseEnd):id==='message'||id==='return'?1:0;
 return {pose,release};
}
export type QuietProof={
 stage:string;page:number;
 settled:boolean;between:boolean;absorbed:boolean;
 through:boolean;outside:boolean;
};
export const blankQuiet=():QuietProof=>({stage:'',page:-1,settled:false,between:false,absorbed:false,through:false,outside:false});
