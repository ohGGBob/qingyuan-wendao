import type {XiQuestion} from './WardXiRules'

/** Han Li is thinking it through, not acquiring a world-map survey.
 * Two independent ink passes share one skyline. No coordinates, valley
 * locator, pilgrimage shortcut or icon for undiscovered places. */
export function landmarkInk(q:XiQuestion){
 if(!q.drawn||q.page==='detour'||typeof window!=='undefined'&&window.innerHeight<690)return null
 const box=document.createElement('div')
 box.dataset.landmark=String(q.drawn)
 box.style.cssText='grid-column:1 / -1;margin:.15rem 0 .45rem;max-width:390px;width:100%;align-self:center;pointer-events:none'
 const hill=(q.drawn&1)>0,temple=(q.drawn&2)>0
 box.setAttribute('role','img')
 box.setAttribute('aria-label',hill?(temple?'太南寺在太南山上，山在广贵城西四十里':'广贵城西四十里是太南山'):'山上有太南寺')
 // Authored SVG paths only. Selections change visibility, never the text or HTML from storage.
 box.innerHTML=`<svg viewBox="0 0 340 84" style="display:block;width:100%;max-height:92px" aria-hidden="true">
 <path fill="#0c202a" d="M0 0H340V84H0Z"/>
 <path fill="#24414a" d="M0 58L27 44 42 47 70 25 94 41 121 30 155 53 198 42 231 58 266 44 298 56 332 41 340 44V76H0Z"/>
 <path fill="#5c836f" opacity=".29" d="M0 62L37 58 53 42 87 47 105 35 129 56 162 57 199 62 231 48 257 57 295 59 340 48V70H0Z"/>
 <g fill="none" stroke="#a1cbc2" stroke-linecap="round">
 <path d="M8 62Q35 60 47 48L60 47 76 31 87 30 111 49 128 50Q139 61 167 63"/>
 <path d="M22 57L43 53 50 51M78 36L66 51 45 58M95 42L104 55 116 56" opacity=".5"/>
 </g>
 <g opacity="${temple?1:0}">
 <path fill="#ba8d5c" d="M76 22H90V31H76Z"/>
 <path stroke="#f3d197" stroke-width="1.8" fill="#26383c" d="M69 22Q80 21 83 14Q86 21 97 22L94 24H72Z"/>
 <path stroke="#f3d197" d="M83 11V16M74 31H92M97 18L110 13H116"/>
 <text fill="#ffe0a6" x="121" y="19" font-size="13">太南寺</text>
 </g>
 <g opacity="${hill?1:0}">
 <path stroke="#f1c88c" stroke-dasharray="2 4" stroke-width="1.5" d="M282 54Q201 65 125 56" fill="none"/>
 <path fill="#efce96" d="M288 40L299 45H276Z M271 48V52H303V48Z M279 46V53H295V46Z"/>
 <path fill="none" stroke="#f1c88c" d="M134 53L124 56 132 61"/>
 <text fill="#e5d5ac" x="82" y="78" font-size="13" text-anchor="middle">太南山</text>
 <text fill="#ffdfaa" x="201" y="50" font-size="13" text-anchor="middle">西行四十里</text>
 <text fill="#e5d5ac" x="287" y="76" font-size="13" text-anchor="middle">广贵城</text>
 </g></svg>`
 return box
}
