import { alternateEditionTrial, coverageText, episodeEvidence, episodeSummary, findEpisodes, type EpisodeFilter } from '../data/episodeLedger';

export interface EpisodeLedgerOptions {
  /** Ask the surrounding scenario selector to focus a clip, not auto-launch it. */
  onSelect?: (trial: string) => void;
  onClose?: () => void;
}
const filters: EpisodeFilter[] = ['all', 'missing', 'excerpt', 'verified'];
const clock = (date: string) => date.slice(0, 16).replace('T', ' ');
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '') {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  return node;
}
function button(text: string, run: () => void) {
  const node = el('button', '', text);
  node.type = 'button';
  node.onclick = run;
  return node;
}

/** Local, read-only report. It never touches the URL, network, or any save. */
export class EpisodeLedger {
  private readonly dialog = el('dialog', 'qy-episodes');
  private readonly field = el('input', 'qy-ep-query');
  private readonly tabs = el('div', 'qy-ep-tabs');
  private readonly results = el('ol', 'qy-ep-list');
  private readonly count = el('span', 'qy-ep-count');
  private filter: EpisodeFilter = 'all';
  private previous: HTMLElement | null = null;

  constructor(private readonly options: EpisodeLedgerOptions = {}) {
    const s = episodeSummary;
    const style = el('style', '', stylesheet);
    const head = el('header', 'qy-ep-head');
    const back = button('返回选段', () => this.close());
    back.setAttribute('aria-keyshortcuts', 'Escape');
    head.append(el('h2', '', '动画覆盖记录'), back);
    const intro = el('div', 'qy-ep-intro');
    intro.append(el('strong', '', '已测 ' + s.excerpt + ' 个选段，整集通过 ' + s.verified + ' / ' + s.all + '。'),
      el('span', '', ' 选段不代表整集。未实装指暂无独立动画入口；原著线与战斗演练另计。'));
    this.tabs.setAttribute('role', 'group');
    this.tabs.setAttribute('aria-label', '按实现状态筛选');
    for (const filter of filters) {
      const tab = button(coverageText[filter] + ' ', () => {
        this.filter = filter;
        this.render();
      });
      tab.append(el('b', '', String(s[filter])));
      tab.dataset.filter = filter;
      this.tabs.append(tab);
    }
    const search = el('div', 'qy-ep-search');
    this.field.type = 'search';
    this.field.placeholder = '搜集号、篇名或境界';
    this.field.setAttribute('aria-label', this.field.placeholder);
    this.field.setAttribute('autocomplete', 'off');
    this.field.maxLength = 72;
    this.field.oninput = () => this.render();
    this.count.setAttribute('role', 'status');
    this.count.setAttribute('aria-live', 'polite');
    this.results.setAttribute('aria-label', '动画正片与对应试游状态');
    this.results.tabIndex = 0;
    search.append(this.field, this.count);

    const foot = el('footer', 'qy-ep-foot');
    const stamp = '北京时间 · 目录 ' + clock(s.asOf) + '　片段验收记录 ' + clock(episodeEvidence.recordedAt);
    const source = '哔哩哔哩 ss' + episodeEvidence.season +
      (s.preview ? ' · 第 ' + s.preview + ' 集仅预告，未计入' : '') + ' · 记录 ' + episodeEvidence.report.split('-')[0].toUpperCase();
    foot.append(el('div', '', stamp), el('div', '', source));
    const aside=el('div','qy-ep-alternate','另有 2020 原版第 1 话「入山试」选段；不计入上面的重制版目录。');
    if(this.options.onSelect){const pick=button('选原版片段',()=>{this.close();this.options.onSelect?.(alternateEditionTrial.trial);});aside.append(pick);}
    foot.append(aside);
    this.dialog.lang = 'zh-CN';
    this.dialog.setAttribute('aria-label', '动画覆盖记录');
    this.dialog.append(style, head, intro, this.tabs, search, this.results, foot);
    document.body.append(this.dialog);
    this.dialog.oncancel = event => { event.preventDefault(); this.close(); };
    this.dialog.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.isComposing) return;
      if (event.key === 'Escape' || event.key === 'F8') {
        event.preventDefault();
        if (!event.repeat) this.close();
        return;
      }
      if (event.key === 'Tab') {
        const nodes = this.dialog.querySelectorAll<HTMLElement>('button,input,[tabindex="0"]');
        const first = nodes[0], last = nodes[nodes.length - 1];
        if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    });
    for (const key of ['pointerdown', 'pointerup', 'pointercancel', 'wheel', 'keyup']) {
      this.dialog.addEventListener(key, event => event.stopPropagation());
    }
    this.dialog.onclick = event => {
      if (event.target !== this.dialog) return;
      const r = this.dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) this.close();
    };
  }
  get active() { return this.dialog.open; }
  open(filter: EpisodeFilter = 'all') {
    if (!this.dialog.isConnected || this.active) return;
    this.previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.field.value = '';
    this.filter = filter;
    this.render();
    this.dialog.showModal();
    this.tabs.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
  }
  close() {
    if (!this.active) return;
    this.dialog.close();
    if (this.previous?.isConnected) this.previous.focus({ preventScroll: true });
    this.previous = null;
    this.options.onClose?.();
  }
  destroy() { this.close(); this.dialog.remove(); }

  private render() {
    for (const tab of this.tabs.querySelectorAll('button')) {
      tab.setAttribute('aria-pressed', String(tab.dataset.filter === this.filter));
    }
    const matches = [...findEpisodes(this.field.value, this.filter)];
    if (this.filter === 'all') matches.sort((a,b) => Number(!!b.trial) - Number(!!a.trial));
    const first = this.filter === 'all' && matches.length > 1 && matches[0].trial ? ' · 片段优先' : '';
    this.count.textContent = matches.length + ' 项' + first;
    const frag = document.createDocumentFragment();
    for (const row of matches) {
      const item = el('li', 'qy-ep-item');
      item.dataset.status = row.status;
      item.dataset.episode = String(row.number);
      const title = el('div', 'qy-ep-title');
      title.append(el('b', '', row.name), el('small', '', row.segment ? row.segment + ' · 非整集' : '目录日期 ' + row.date));
      const state = el('span', 'qy-ep-state', coverageText[row.status]);
      item.append(el('span', 'qy-ep-id', '第 ' + row.number + ' 集'), title, state);
      const select = this.options.onSelect;
      const id = row.trial;
      if (id && select && row.status === 'excerpt') {
        const pick = button('选此片段', () => { this.close(); select(id); });
        pick.setAttribute('aria-label', '选择第 ' + row.number + ' 集片段：' + row.segment);
        item.append(pick);
      }
      frag.append(item);
    }
    if (!matches.length) {
      const empty = this.filter === 'verified' && !episodeSummary.verified ?
        '还没有整集通过全部剧情、路线、存档和前后衔接验证。' : '没有符合条件的正片，请改换筛选项或搜索词。';
      frag.append(el('li', 'qy-ep-empty', empty));
    }
    this.results.replaceChildren(frag);
    this.results.scrollTop = 0;
  }
}

const stylesheet = `
.qy-episodes {
  box-sizing:border-box; width:min(744px,calc(100vw - 20px)); height:min(610px,calc(100dvh - 24px));
  max-width:none; max-height:none; overflow:hidden; margin:auto; padding:0;
  color:#f4ead7; font:15px/1.6 "Songti SC","Noto Serif CJK SC",SimSun,serif;
  background:linear-gradient(160deg,#1d383b,#10242c 60%); border:1px solid #c6b58c;
  box-shadow:0 24px 90px #001014be; --pad:clamp(12px,2vw,23px); --line:#d6c19842;
}
.qy-episodes[open]{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto auto minmax(0,1fr) auto}
.qy-episodes > *{min-width:0}
.qy-ep-alternate{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.qy-ep-alternate button{padding:3px 8px;font-size:12px}
.qy-episodes::backdrop{background:#05192399;backdrop-filter:blur(6px)}
.qy-episodes *{box-sizing:border-box}
.qy-episodes :is(input,button){font:inherit;color:inherit;padding:6px 12px;border:1px solid #ccb88c85;background:#0c2026}
.qy-episodes button{cursor:pointer;white-space:nowrap}
.qy-episodes :focus-visible{outline:2px solid #ffeabe;outline-offset:-2px}
.qy-ep-head,.qy-ep-search,.qy-ep-tabs{display:flex;align-items:center;gap:10px;padding:10px var(--pad)}
.qy-ep-head{justify-content:space-between;color:#f3d598}
.qy-ep-head h2{font-size:22px;letter-spacing:.09em;margin:0}
.qy-ep-intro{font:14px/1.7 system-ui,"Microsoft YaHei",sans-serif;padding:0 var(--pad) 7px;color:#c8d5cf}
.qy-ep-intro strong{color:#b6efd5}
.qy-ep-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;padding:0 var(--pad)}
.qy-ep-tabs button{padding:8px 0;border:0;border-bottom:1px solid var(--line);background:none}
.qy-ep-tabs b{font:600 14px system-ui,sans-serif}
.qy-ep-tabs button[aria-pressed=true]{border-color:#a2e8c7;background:linear-gradient(transparent,#29564e);color:#b5ffdc}
.qy-ep-search{font:13px/1.5 system-ui,"Microsoft YaHei",sans-serif;color:#cbd9d5}
.qy-ep-search .qy-ep-query{flex:1;width:0;min-width:0;max-width:100%;color:#ffffec;line-height:1.6}
.qy-ep-query::placeholder{color:#adafa8}
.qy-ep-count{white-space:nowrap}
.qy-ep-list{list-style:none;min-height:0;overflow:auto;overscroll-behavior:contain;margin:0;padding:0;background:#0a1c22b8;scrollbar-width:thin;scrollbar-color:#648979 #112327}
.qy-ep-item{display:grid;grid-template-columns:76px 1fr 86px 95px;align-items:center;gap:9px;padding:9px var(--pad);border-top:1px solid var(--line)}
.qy-ep-item[data-status=excerpt]{background:#1a3c3a77}
.qy-ep-id{color:#eccb92;white-space:nowrap}
.qy-ep-title small,.qy-ep-state,.qy-ep-foot{font:12px/1.6 system-ui,"Microsoft YaHei",sans-serif;color:#b5c9c3}
.qy-ep-title small{display:block}
.qy-ep-item[data-status=excerpt] .qy-ep-state{color:#b4eeca}
.qy-ep-item button{font-size:13px;color:#b4eeca;border-color:#98d9b296}
.qy-ep-foot{padding:9px var(--pad);border-top:1px solid var(--line);overflow-wrap:anywhere}
.qy-ep-empty{margin:14px var(--pad);color:#c6d7d0}
@media(hover:hover){.qy-episodes button:hover{background-color:#32645866}}
@media(max-width:580px){
 .qy-episodes{font-size:13px;--pad:10px}
 .qy-ep-head h2{font-size:18px}
 .qy-ep-head,.qy-ep-search{padding-block:7px}
 .qy-ep-intro{font-size:12px;line-height:1.6}
 .qy-ep-tabs b{display:block;font-size:12px}
 .qy-ep-tabs button{padding-block:5px;font-size:12px}
 .qy-ep-item{grid-template-columns:58px minmax(0,1fr) 72px;gap:4px 7px}
 .qy-ep-item .qy-ep-title{grid-row:span 2}
 .qy-ep-item .qy-ep-state{grid-column:1;grid-row:2}
 .qy-ep-item button{grid-column:3;grid-row:1 / span 2;padding:7px 4px}
 .qy-ep-title small,.qy-ep-state,.qy-ep-foot{font-size:11px}
 .qy-ep-search,.qy-ep-item button{font-size:12px}
}
@media(max-height:480px){
 .qy-episodes{height:calc(100dvh - 12px);font-size:13px}
 .qy-ep-head,.qy-ep-search,.qy-ep-foot{padding-block:4px}
 .qy-ep-intro{font-size:12px;line-height:1.4;padding-bottom:3px}
 .qy-ep-head h2{font-size:16px}
 .qy-ep-tabs button,.qy-ep-search .qy-ep-query{padding-block:4px}
 .qy-ep-foot{font-size:11px;line-height:1.4}
}
@media(max-width:480px) and (max-height:390px){
 .qy-ep-intro span,.qy-ep-foot div:last-child{display:none}
}
`;
