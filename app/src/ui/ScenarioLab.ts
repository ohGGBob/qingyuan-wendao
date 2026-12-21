import './scenario-lab.css';
import { EpisodeLedger } from './EpisodeLedger';
import { episodeSummary } from '../data/episodeLedger';
import {
  resolveScenario, scenarioEntries, scenarioRealms,
  type ScenarioEntry, type ScenarioRealm, type ScenarioLaunch, type ScenarioStatus,
} from '../data/scenarioLab';
import { searchAbilities } from '../data/abilitySearch';
import { originalForTrial } from '../data/techniqueLedger';
import { canonStatus } from '../story/CanonRules';
export { resolveScenario, scenarioEntries, scenarioRealms } from '../data/scenarioLab';
export type { ScenarioEntry, ScenarioLaunch, ScenarioRealm, ScenarioStatus } from '../data/scenarioLab';

export interface ScenarioLabOptions {
  /** Called only with a newly replayed, supported checkpoint. */
  onStart: (entry: ScenarioLaunch) => void;
  /** Used to suspend movement / camera while the native dialog is open. */
  onModal?: (open: boolean) => void;
  canOpen?: () => boolean;
  trialId?: string | null;
  onReturn?: () => void;
  showButton?: boolean;
}
const statusText: Record<ScenarioStatus, string> = {
  implemented: '可试游', locked: '未开放', preview: '仅预览',
};
const displayRealm = (realm: ScenarioRealm) => realm === '结丹' ? '结丹（金丹）' : realm;
const ordinal = (index: number) => String(index + 1).padStart(2, '0');

function element<K extends keyof HTMLElementTagNameMap>(name: K, cls: string, text = '') {
  const el = document.createElement(name);
  el.className = cls;
  el.textContent = text;
  return el;
}
function button(cls: string, label: string, handler: () => void, native=false) {
  const node = element('button', cls, label);
  node.type = 'button';
  if(native){
    // Closing a modal at pointerup exposes the canvas/underlying controls
    // before the touch gesture's compatibility click has been dispatched.
    node.classList.add('qy-lab-native-click');
    node.addEventListener('click',e=>{e.stopPropagation();if(!node.disabled)handler();});
    return node;
  }
  let contact:{id:number,x:number,y:number}|null=null,tapped=-Infinity;
  node.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&e.isPrimary)contact={id:e.pointerId,x:e.clientX,y:e.clientY};});
  node.addEventListener('pointercancel',e=>{if(contact?.id===e.pointerId)contact=null;});
  node.addEventListener('pointerup',e=>{
    if(e.pointerType!=='touch'||contact?.id!==e.pointerId)return;
    const start=contact;contact=null;
    if(node.disabled||Math.hypot(e.clientX-start.x,e.clientY-start.y)>12||!node.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
    tapped=performance.now();handler();
  });
  node.onclick=e=>{
    if((e as PointerEvent).pointerType==='touch')return;
    if(e.detail!==0&&!(e as PointerEvent).pointerType&&performance.now()-tapped<420)return;
    handler();
  };
  return node;
}

/** Cursor-key radio navigation without trapping Tab in a long chapter list. */
function radioGroup(label: string, cls: string, vertical: boolean) {
  const group = element('div', cls);
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-label', label);
  group.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');
  group.onkeydown = e => {
    const choices = Array.from(group.querySelectorAll('button'));
    const index = choices.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0 || !choices.length) return;
    let next: number;
    switch (e.key) {
      case 'ArrowUp': case 'ArrowLeft': next = (index + choices.length - 1) % choices.length; break;
      case 'ArrowDown': case 'ArrowRight': next = (index + 1) % choices.length; break;
      case 'Home': next = 0; break;
      case 'End': next = choices.length - 1; break;
      default: return;
    }
    e.preventDefault();
    choices[next].focus({ preventScroll: true });
    choices[next].click();
    choices[next].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  return group;
}

function markChoice(group: HTMLElement, id: string) {
  for (const node of group.querySelectorAll('button')) {
    const picked = node.dataset.choice === id;
    node.tabIndex = picked ? 0 : -1;
    node.setAttribute('aria-checked', String(picked));
  }
}

// Hand-drawn mountain layers, reflected ridges and a small flock. Decorative
// only; the vignette never pretends to be a screenshot of an unavailable map.
function inkPainting() {
  const picture = element('div', 'qy-lab-art');
  picture.setAttribute('aria-hidden', 'true');
  picture.innerHTML = `<svg viewBox="0 0 430 130" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <circle cx="287" cy="51" r="37" fill="none" stroke="currentColor" stroke-width=".6" opacity=".6"/>
    <circle cx="287" cy="51" r="29" fill="currentColor"/>
    <path fill="#90bab4" stroke="none" opacity=".68" d="M0 98V46l52 24 16-17 26 12 23-12 12 7 19-21 13 6 17-12 24 30 22-5 8 7 12-12 9 7 7-2 16 13 14-9 13 1 13-13 19 11 12-2 28 9 57-49v80Z"/>
    <path fill="#4d7f81" d="M0 95V67L21 51l23 6 30 15 16-4 39 11 20-10 19-19 8 9 11-6 12 15 12 1 8 7 10-3 20 9 34-10 17 2 17-15 11 3 17-26 25 17 12-5 16 11 32-9v45Z"/>
    <path fill="#254f56" d="M0 112V29l33 10 11 17 14 4 14 12 7-1 22 17 26-8 12 2 16-7 31 7 26 11 32-1 23-6 42 5 12-9 12 2 7-12 9 2 27-28 6 2 21-20 32 4v80Z"/>
    <path fill="#102e36" d="M0 130V58l24 3 28 18 13 9 36 5 21 5 67-1 29 2-38 8-60 1 66 3 56-5 28-4 63-8 16-7 10 2 26-16 7-1 10-8 30-8v75Z"/>
    <path fill="none" stroke="#152f38" stroke-width="1.35" stroke-linecap="round" d="M91 27q8 0 10 5 3-6 12-8M123 39q5 0 6 3 4-4 8-4M147 19q4-1 7 2 2-4 5-4"/>
    <path fill="none" stroke="currentColor" opacity=".83" d="M262 91h40m-20 4h-12m7 4h16m-22 4h12m-5 5h12m-30 4h20"/>
  </svg>`;
  return picture;
}

export class ScenarioLab {
  private readonly dialog = element('dialog', 'qy-lab');
  private readonly trigger: HTMLButtonElement;
  private readonly ledger = new EpisodeLedger({
    onSelect: id => {
      const entry = resolveScenario(id);
      if (!entry?.episode || !this.active) return;
      this.memory.set(entry.realm, id);
      this.pickRealm(entry.realm);
      this.scenes.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    }
  });
  private readonly realms = radioGroup('选择境界', 'qy-lab-realms', false);
  private readonly scenes = radioGroup('选择剧情片段或神通演练', 'qy-lab-list', true);
  private readonly lookup = element('input', 'qy-lab-search');
  private readonly matches = element('span', 'qy-lab-count');
  private readonly quick = element('div','qy-lab-quick');
  private readonly details = element('div', 'qy-lab-info');
  private readonly action = button('qy-lab-start', '进入试游', () => this.start());
  private readonly trial: ScenarioLaunch | null;
  private selected: ScenarioEntry;
  private readonly memory = new Map<ScenarioRealm, string>();
  private previousFocus: HTMLElement | null = null;
  private disposed = false;

  constructor(private readonly options: ScenarioLabOptions) {
    this.trial = resolveScenario(options.trialId);
    this.selected = this.trial ?? scenarioEntries.find(s => s.status === 'implemented') ?? scenarioEntries[0];
    // Wait for the same native click that dismisses dialogs. Opening on
    // pointerup lets a tablet's following tap land on the new backdrop
    // (or the × in a full-screen interlude) and close it immediately.
    this.trigger = button('qy-lab-trigger', this.trial ? '试游中 · F8' : '试游 · F8',
      () => this.toggle(), true);
    this.trigger.setAttribute('aria-haspopup', 'dialog');
    this.trigger.setAttribute('aria-keyshortcuts', 'F8');
    this.trigger.setAttribute('aria-expanded', 'false');
    this.trigger.dataset.trial = String(!!this.trial);
    if (options.showButton !== false) (document.querySelector('.ink-safe') ?? document.body).append(this.trigger);

    const heading = element('header', 'qy-lab-head');
    const title = element('h2', '', '问道试游');
    const close = button('qy-lab-close', '×', () => this.close(), true);
    close.setAttribute('aria-label', '关闭试游选段');
    close.setAttribute('aria-keyshortcuts', 'Escape');
    const subtitle = this.trial ? '试游中 · ' + this.trial.title : '剧情选段 · 战斗演练';
    const report = button('qy-lab-report', '动画覆盖 · ' + episodeSummary.excerpt + ' 片段 / ' + episodeSummary.verified + ' 整集', () => this.ledger.open());
    report.setAttribute('aria-haspopup', 'dialog');
    report.setAttribute('aria-label', '动画覆盖记录：共 ' + episodeSummary.all + ' 集，已测 ' + episodeSummary.excerpt + ' 个片段，整集通过 ' + episodeSummary.verified);
    heading.append(title, element('span', 'qy-lab-caption', subtitle), report, close);
    this.dialog.setAttribute('aria-label', title.textContent!);
    this.dialog.lang = 'zh-CN';
    this.dialog.oncancel = event => { event.preventDefault(); this.close(); };
    this.dialog.addEventListener('click', event => {
      if (event.target !== this.dialog) return;
      const box = this.dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) this.close();
    });
    // Window-level bindings in the scene must not receive a sword attack,
    // guard or movement action when the player uses a dialog control.
    for (const name of ['pointerdown', 'pointerup', 'pointercancel', 'keydown', 'keyup', 'wheel']) {
      this.dialog.addEventListener(name, event => event.stopPropagation());
      if (name.startsWith('pointer')) this.trigger.addEventListener(name, event => event.stopPropagation());
    }
    this.trigger.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.stopPropagation();
    });

    this.realms.dataset.realmCount=String(scenarioRealms.length);
    for (const realm of scenarioRealms) {
      const rows = scenarioEntries.filter(entry => entry.realm === realm);
      const count = rows.filter(entry => entry.status === 'implemented' && !entry.profile && !entry.drill).length;
      const drill = rows.some(entry => entry.status === 'implemented' && (entry.profile||entry.drill));
      const hint = drill ? (count ? '片段 · 演练' : '战斗演练') : count ? count + ' 段可玩' :
        rows.some(entry => entry.status === 'preview') ? '仅预览' : '未开放';
      const option = button('qy-lab-realm', '', () => this.pickRealm(realm));
      option.setAttribute('role', 'radio');
      option.dataset.choice = realm;
      option.append(element('b', '', displayRealm(realm)), element('small', '', hint));
      this.realms.append(option);
    }
    const search = element('div','qy-lab-searchbar');
    const field = element('label','qy-lab-searchfield');
    const label = element('span','qy-lab-search-label','找神通');
    this.lookup.type='search';
    this.lookup.placeholder='神识、威压、三焰扇…';
    this.lookup.maxLength=36;
    this.lookup.enterKeyHint='search';
    this.lookup.autocomplete='off';
    this.matches.setAttribute('aria-live','polite');
    this.lookup.addEventListener('input',(e)=>{if(!(e as InputEvent).isComposing)this.runLookup()});
    this.lookup.addEventListener('compositionend',()=>this.runLookup());
    field.append(label,this.lookup,this.matches);
    const quick = this.quick;
    quick.setAttribute('role','group');
    quick.setAttribute('aria-label','选演练，不改正式存档');
    for (const [id,text] of [['core-sense','结丹·神识'],['nascent-sense','元婴·神识'],['nascent-pressure','元婴·威压']]) {
      const row=resolveScenario(id);
      if(!row?.drill||row.episode)continue;
      const pick=button('qy-lab-preset',text,()=>{
        // Same selection and per-realm memory as the full tab. Never auto-start.
        this.memory.set(row.realm,id);
        this.pickRealm(row.realm);
        this.scenes.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({preventScroll:true});
      });
      pick.setAttribute('aria-label','选择'+text+'演练');
      pick.dataset.preset=id;
      quick.append(pick);
    }
    search.append(field,quick);
    const body = element('div', 'qy-lab-body');
    const page = element('section', 'qy-lab-preview');
    page.setAttribute('aria-label', '所选片段');
    this.details.setAttribute('aria-live', 'polite');
    this.details.setAttribute('aria-atomic', 'true');
    page.append(inkPainting(), this.details);
    body.append(this.scenes, page);

    const footer = element('footer', 'qy-lab-foot');
    const note = element('span', 'qy-lab-note', '试游使用临时进度，不影响正式存档。');
    footer.append(note);
    if (this.trial && options.onReturn) footer.append(button('qy-lab-back', '返回正式存档', () => {
      this.close();
      options.onReturn?.();
    }));
    footer.append(this.action);
    this.dialog.append(heading, this.realms, search, body, footer);
    document.body.append(this.dialog);
    window.addEventListener('keydown', this.onKey, true);
    this.memory.set(this.selected.realm, this.selected.id);
    this.pickRealm(this.selected.realm);
  }

  get active() { return this.dialog.open; }
  get selection() { return this.selected.id; }
  hideButton(hide: boolean) { this.trigger.hidden = hide; }

  open() {
    if (this.active || this.disposed || this.options.canOpen?.() === false) return;
    this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.dialog.showModal();
    this.trigger.setAttribute('aria-expanded', 'true');
    this.options.onModal?.(true);
    this.realms.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    this.scenes.querySelector('button[aria-checked="true"]')?.scrollIntoView({ block: 'nearest' });
  }
  close() {
    if (!this.active) return;
    this.ledger.close();
    this.dialog.close();
    this.trigger.setAttribute('aria-expanded', 'false');
    this.options.onModal?.(false);
    if (this.previousFocus?.isConnected) this.previousFocus.focus({ preventScroll: true });
    this.previousFocus = null;
  }
  toggle() { if (this.active) this.close(); else this.open(); }
  destroy() {
    this.disposed = true;
    this.close();
    window.removeEventListener('keydown', this.onKey, true);
    this.ledger.destroy();
    this.dialog.remove();
    this.trigger.remove();
  }

  private readonly onKey = (event: KeyboardEvent) => {
    if (this.ledger.active || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    if (event.code === 'F8' || event.key === 'F8') {
      if (!this.active && (event.target as HTMLElement | null)?.matches?.('input,textarea,select,[contenteditable]')) return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (!event.repeat) this.toggle();
      return;
    }
    if (!this.active) return;
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopImmediatePropagation();
      // A held Escape that just dismissed the episode ledger belongs to that press.
      // Keep the parent selector open until the player presses Escape again.
      if (!event.repeat) this.close();
      return;
    }
    if (event.key === 'Tab') {
      const choices = Array.from(this.dialog.querySelectorAll<HTMLElement>('button:not([disabled]):not([tabindex="-1"]),input:not([disabled])'));
      const first = choices[0], last = choices.at(-1);
      if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
        event.preventDefault(); event.stopImmediatePropagation();
        (event.shiftKey ? last : first)?.focus();
      }
    }
  };

  private runLookup() {
    const query=this.lookup.value.trim();
    if(!query){this.pickRealm(this.selected.realm);return}
    const rows=searchAbilities(query);
    this.dialog.dataset.searchSparse=String(rows.length<=2);
    this.matches.textContent=rows.length+' 项可演练';
    if(!rows.length){
      this.markPreset();
      this.scenes.replaceChildren(element('p','qy-lab-search-empty','没有匹配的可演练神通。'));
      this.details.replaceChildren(element('p','','试试「神识」或「威压」，也可点上方境界。'));
      this.action.disabled=true;
      this.action.textContent='没有匹配';
      return;
    }
    this.renderRows(rows,rows[0],true);
    this.scenes.scrollTop=0;
  }

  private pickRealm(realm: ScenarioRealm) {
    this.lookup.value='';this.matches.textContent='';delete this.dialog.dataset.searchSparse;
    const rows = scenarioEntries.filter(row => row.realm === realm);
    if (!rows.length) return;
    const preferred = rows.find(row => row.id === this.memory.get(realm)) ??
      rows.find(row => row.status === 'implemented') ?? rows[0];
    this.renderRows(rows,preferred,false);
    if (this.active) this.scenes.querySelector('button[aria-checked="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  private renderRows(rows:ScenarioEntry[],preferred:ScenarioEntry,search:boolean) {
    this.scenes.replaceChildren();
    for (const row of rows) {
      const item = button('qy-lab-item', '', () => this.pick(row));
      item.setAttribute('role', 'radio');
      item.dataset.choice = row.id;
      item.dataset.status = row.status;
      const number = search ? row.realm : (row.profile||row.drill) ? '演' : row.episode ? String(row.episode) : row.status === 'implemented' ? ordinal(scenarioEntries.indexOf(row)) : '◇';
      const seq = element('span', 'qy-lab-seq', number);
      seq.setAttribute('aria-hidden', 'true');
      item.append(seq, element('span', 'qy-lab-title', row.title),
        element('span', 'qy-lab-badge', this.trial?.id === row.id ? '当前试游'  : (row.profile||row.drill) ? '可演练' : row.episode && row.status === 'implemented' ? '可玩片段' : statusText[row.status]));
      this.scenes.append(item);
    }
    this.pick(preferred);
  }

  private markPreset(id?:string) {
    for (const button of this.quick.querySelectorAll<HTMLButtonElement>('[data-preset]')) {
      button.setAttribute('aria-pressed', String(id===button.dataset.preset));
    }
  }

  private mentalGuide(id: string) {
    const steps = id === 'nascent-pressure' ? [
      ['U', '走到低阶修士附近，释放灵压'],
      [null, '等低阶伏稳，出现「可收」'],
      ['U', '主动收压，同阶不被定身'],
    ] : id === 'nascent-sense' ? [
      ['K', '开启神识巡游，点选可辨的灵息；禁制只显方位'],
      ['U', '可向选中的目标遥压，这是演练玩法'],
      ['K / Esc', '收识回身；触屏点「收识回身」'],
      ['Shift+K / F', '回身后按 Shift+K 或点「近察」凝识，走近后按 F 或点「验明」'],
    ] : id === 'core-sense' ? [
      ['K', '转向想探查的方位，外放神识'],
      ['K', '对着回声凝识，禁制内不可见'],
      ['F', '循迹走近，出现「可近察」再确认'],
    ] : null;
    if (!steps) return null;
    const section = element('section', 'qy-lab-guide');
    section.setAttribute('aria-label', '操作顺序');
    const list = element('ol', '');
    for (const [key, text] of steps) {
      const step = element('li', '');
      if (key) step.append(element('kbd', '', key));
      step.append(element('span', '', text ?? ''));
      list.append(step);
    }
    section.append(element('b', '', '操作顺序'), list);
    return section;
  }

  private pick(row: ScenarioEntry) {
    this.selected = row;
    this.markPreset(row.id);
    markChoice(this.realms,row.realm);
    this.memory.set(row.realm, row.id);
    markChoice(this.scenes, row.id);
    this.dialog.dataset.realm = row.realm;
    this.details.dataset.status = row.status;
    const launch = resolveScenario(row.id);
    const meta = element('div', 'qy-lab-meta');
    const label = launch?.episode ? '可玩片段 · 非整集' : (launch?.profile||launch?.drill) ? '可演练' : statusText[row.status];
    meta.append(element('span', 'qy-lab-badge', label), element('span', '', row.place));
    const guide = launch ? this.mentalGuide(row.id) : null;
    this.dialog.toggleAttribute('data-practice-guide', !!guide);
    const contents: HTMLElement[] = [meta, element('h3', '', row.title)];
    if (guide) contents.push(guide);
    contents.push(element('p', '', row.reason));
    if (launch?.interlude) {
      contents.push(element('small','qy-lab-seed','F 或点屏幕动作键互动，F8 重开或返回。选段不改正式存档。'));
    } else if (launch?.episode) {
      contents.push(element('small', 'qy-lab-seed', '跟随地图标记，靠近目标后按 F 互动。'));
    } else if (launch && (launch.profile||launch.drill)) {
      const original=originalForTrial(row.id);
      if(original.length){
        const section=element('details','qy-lab-source');
        section.append(element('summary','','原著依据 · '+original.length+' 项'));
        const rows=element('ul','');
        for(const technique of original){
          const item=element('li','');
          const link=element('a','',technique.name+' · 第'+technique.chapter+'章');
          link.href=technique.source;link.target='_blank';link.rel='noopener noreferrer';
          item.append(link,element('small','',technique.evidence));
          rows.append(item);
        }
        section.append(rows,element('small','','按钮、距离、训练对象和数值为独立演练，不是小说情节。'));
        contents.push(section);
      }
    } else if (launch) {
      const state = launch.state;
      const inventory = state.drop ? '已见绿液' : state.vial ? '已拾到小瓶' : '';
      contents.push(element('small', 'qy-lab-seed', [canonStatus(state), inventory].filter(Boolean).join(' · ')));
    }
    this.details.replaceChildren(...contents);
    if (this.details.parentElement) this.details.parentElement.scrollTop = 0;
    this.action.disabled = !launch;
    const action = (row.profile||row.drill) ? '演练' : '试游';
    this.action.textContent = launch ? (this.trial?.id === row.id ? '重新' : '进入') + action : statusText[row.status];
  }

  private start() {
    if (!this.active || this.ledger.active || this.action.disabled) return;
    // Resolve again rather than trusting button attributes or the URL.
    const entry = resolveScenario(this.selected.id);
    if (!entry) return;
    this.close();
    this.options.onStart(entry);
  }
}
