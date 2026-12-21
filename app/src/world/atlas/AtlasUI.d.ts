export interface AtlasUI {
  readonly root:HTMLElement;
  readonly dialog:HTMLDialogElement;
  readonly active:boolean;
  update(x:number,z:number,force?:boolean,notify?:boolean,y?:number,grounded?:boolean):void;
  nightLevel(time:number):number;
  drawCompass(ctx:CanvasRenderingContext2D,x:number,z:number,scale:number):void;
  toggle():void; open():void; close():void; dispose():void;
}
export function mountAtlasUI(config?:{container?:HTMLElement;obstructions?:import('./AtlasScenery.js').AtlasLayer['obstructions'];onToggle?:(open:boolean)=>void;onReturn?:()=>void}):AtlasUI;
