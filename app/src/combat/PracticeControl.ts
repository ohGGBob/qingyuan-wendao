/** Rehearsal controls only. No damage, cooldown or resource mutation here. */
export type PracticeCommand='B'|'O'|'F'|'X'|'Y'|'U'|'K'|'Q'|'V'|'N'|'L'|'I'|'P'
export type PracticeHint={name:string;reason?:string}
export type PracticeControls=Partial<Record<PracticeCommand,PracticeHint>>
type Fan={state:string;activeShield:boolean;complete:boolean}
type Beetles={state:string;busy:boolean;complete:boolean}
export function fanControls(fan:Fan,qi:number):PracticeControls{
 const {state,complete}=fan
 return {
  F:{name:state==='off'?'持扇':'唤陪练',reason:complete?'本轮结束，按 F8 返回':state==='off'||state==='between'?undefined:'让当前珠靶或火凤先走完'},
  X:{name:'挥扇追珠',reason:state==='off'?'先按 F 持三焰扇':state!=='chase'?'现在没有可追的红珠':qi<12?'灵力不足，挥扇需 12 点':undefined},
  Y:{name:fan.activeShield?'火盾已成':'凝火盾',reason:fan.activeShield?'火盾仍在，等它收势再结':state!=='shot'&&state!=='between'?'等陪练发珠的阶段再凝火盾':qi<8?'灵力不足，结盾需 8 点':undefined},
 }
}
export function beetleControls(e:Beetles):PracticeControls{
 return {
  F:{name:e.state==='quiet'?'开匣':e.state==='recall'?'归匣中':'召回',reason:e.state==='recall'?'等虫群归匣，可以重新开匣':undefined},
  X:{name:'指挥啃噬',reason:e.state==='quiet'?'先按 F 打开育虫匣':e.state==='recall'?'虫群正在归匣':e.busy?'虫群正啃噬这件练具；可按 F 收回':undefined},
 }
}
export const fanPrompt=(f:Fan)=>{
 if(f.complete||f.state==='done'||f.state==='flight'||f.state==='shot'&&f.activeShield)return null
 return f.state==='chase'?'X':f.state==='shot'?'Y':'F'
}
export const beetlePrompt=(e:Beetles)=>{
 if(e.complete||e.state==='recall')return null
 return e.busy||e.state==='quiet'?'F':'X'
}
