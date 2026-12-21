import { LocalSceneScore, localScoreAccept, type LocalScoreStatus } from './LocalSceneScore';
import './LocalSceneScorePanel.css';

const labels: Record<LocalScoreStatus, string> = {
  fallback: '正在使用游戏内置配乐',
  loading: '正在读取音频，暂用游戏配乐',
  ready: '已就绪，随结婴演出播放',
  waiting: '等待设定的入乐时刻',
  playing: '与演出同步播放中',
  preview: '正在试听，约 6 秒',
  blocked: '浏览器阻止了自动播放，点「试听 / 启用」',
  failed: '无法读取该音频，已切回游戏配乐',
  finished: '音轨已播完或起点超出时长',
};

export function mountLocalSceneScore(
  parent: HTMLElement,
  duck: (active: boolean) => void,
) {
  const score = new LocalSceneScore(duck);
  const root = document.createElement('details');
  root.className = 'qy-local-score';
  const summary = document.createElement('summary');
  summary.textContent = '结婴配乐';
  const contents = document.createElement('div');
  contents.className = 'qy-local-score-body';
  const info = document.createElement('p');
  info.textContent = '可以选用你有权使用的音频文件。本页播放，不上传、不打包。';
  const filename = document.createElement('div');
  filename.className = 'qy-local-score-filename';
  filename.hidden = true;
  const status = document.createElement('div');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const controls = document.createElement('div');
  controls.className = 'qy-local-score-actions';
  const makeButton = (label: string) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = label;
    controls.append(node);
    return node;
  };
  const choose = makeButton('选择本地音频');
  const audition = makeButton('试听 / 启用');
  const clear = makeButton('恢复游戏配乐');
  const file = document.createElement('input');
  file.type = 'file';
  file.accept = localScoreAccept;
  file.hidden = true;

  const fields = document.createElement('div');
  fields.className = 'qy-local-score-fields';
  const seconds = (label: string, max: number) => {
    const group = document.createElement('label');
    group.textContent = label;
    const number = document.createElement('input');
    number.type = 'number';
    number.inputMode = 'decimal';
    number.min = '0';
    number.max = String(max);
    number.step = '.1';
    number.value = '0';
    group.append(number);
    fields.append(group);
    return number;
  };
  const scenePoint = seconds('演出第几秒入乐', 600);
  const audioPoint = seconds('从音轨第几秒播放', 86400);

  const lifecycle = new AbortController();
  const using = { signal: lifecycle.signal };
  let disposed = false;
  let interrupted = false;
  const showPanelState = score.subscribe(state => {
    status.textContent = labels[state.status];
    filename.hidden = !state.name;
    filename.textContent = state.name;
    filename.title = state.name;
    fields.hidden = !state.name;
    audition.disabled = !state.name || state.status === 'failed';
    audition.textContent = state.status === 'preview' ? '停止试听' : '试听 / 启用';
    clear.disabled = !state.name;
    audioPoint.max = state.duration === null ? '86400' : String(Math.floor(state.duration * 10) / 10);
  });
  const read = (control: HTMLInputElement) => {
    const amount = Number(control.value);
    return Number.isFinite(amount) ? Math.max(0, Math.min(Number(control.max), amount)) : 0;
  };
  const cuePoints = () => {
    const begin = read(scenePoint), start = read(audioPoint);
    scenePoint.value = String(begin);
    audioPoint.value = String(start);
    score.setCuePoints(begin, start);
  };
  choose.addEventListener('click', () => file.click(), using);
  file.addEventListener('change', () => {
    const selected = file.files?.[0];
    file.value = '';
    if (selected && !score.load(selected)) {
      status.textContent = '请选择 100 MB 以内的音频文件；原配乐设置未改动。';
    }
  }, using);
  for (const point of [scenePoint, audioPoint]) point.addEventListener('change', cuePoints, using);
  audition.addEventListener('click', () => { cuePoints(); score.audition(); }, using);
  clear.addEventListener('click', () => {
    score.clear();
    scenePoint.value = audioPoint.value = '0';
  }, using);

  // The game listens for key bindings at window level; native Space/Arrows
  // inside this panel should affect its own controls, never the in-world actor.
  root.addEventListener('keydown', event => {
    // Closing <details> often leaves its summary focused. That must not
    // swallow movement or interaction until the player also clicks the canvas.
    const ownsSummaryKey = event.key === 'Enter' || event.key === 'Tab' || event.code === 'Space' ||
      event.key === ' ' || event.key === 'Escape' && root.open;
    if (event.target === summary && !ownsSummaryKey) return;
    event.stopPropagation();
    if (event.key === 'Escape' && root.open) {
      event.preventDefault();
      root.open = false;
      summary.focus({ preventScroll: true });
    }
  }, using);
  for (const event of ['pointerdown', 'pointerup', 'pointercancel', 'pointermove']) {
    root.addEventListener(event, pointer => pointer.stopPropagation(), using);
  }

  const pause = () => score.suspend(true);
  const focus = () => score.suspend(interrupted || document.hidden || !document.hasFocus());
  const setVisibility = (hidden: boolean, playbackInterrupted: boolean) => {
    if (root.hidden !== hidden) root.hidden = hidden;
    if (interrupted !== playbackInterrupted) {
      interrupted = playbackInterrupted;
      focus();
    }
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    lifecycle.abort();
    showPanelState();
    score.dispose();
    root.remove();
  };
  document.addEventListener('visibilitychange', focus, using);
  window.addEventListener('focus', focus, using);
  window.addEventListener('blur', pause, using);
  window.addEventListener('pageshow', focus, using);
  window.addEventListener('pagehide', event => { if (event.persisted) pause(); else dispose(); }, using);
  // Native file pickers may blur and then focus the page in either order.
  focus();
  contents.append(info, filename, status, controls, fields);
  root.append(summary, contents, file);
  parent.append(root);
  return { root, score, setVisibility, dispose };
}
