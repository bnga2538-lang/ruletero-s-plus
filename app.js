import {color, pockets, replay, wheelOrder, MAX_SPINS} from './ausencias.mjs';

const $ = id => document.getElementById(id);
const key = 'ruletero-s-plus-v1.1.2-session';
let session = null;
let entry = '';

function node(tag, value, css) {
  const element = document.createElement(tag);
  element.textContent = value;
  if (css) element.className = css;
  return element;
}

function setSession(value) {
  if (value) localStorage.setItem(key, JSON.stringify(value));
  else localStorage.removeItem(key);
  session = value;
  entry = '';
  render();
}

function load(value) {
  const {machine, mode, hist} = value;
  if (typeof machine !== 'string' || !machine.trim() || !['US', 'EU'].includes(mode)
      || !Array.isArray(hist)) throw Error('Respaldo inválido');
  const numbers = hist.map(String);
  replay(numbers, mode);
  return {version: 'S+ V1.1.2', machine: machine.trim(), mode, hist: numbers};
}

function render() {
  $('setup').hidden = !!session;
  $('work').hidden = !session;
  for (const id of ['undo', 'save', 'reset']) $(id).disabled = !session;
  if (!session) return;
  const {hist, mode, machine} = session;
  const result = replay(hist, mode);
  const chips = new Map();
  for (const bet of result.bets) {
    for (const n of bet.nums) chips.set(n, (chips.get(n) ?? 0) + bet.unit);
  }
  const order = wheelOrder[mode];
  $('wheel').replaceChildren($('total'));
  for (const [i, n] of order.entries()) {
    const angle = 2 * Math.PI * i / order.length - Math.PI / 2;
    const cell = node('div', n, 'pocket ' + color(n));
    const amount = chips.get(n);
    const radius = i % 2 ? 39 : 46;
    cell.style.left = (50 + radius * Math.cos(angle)) + '%';
    cell.style.top = (50 + radius * Math.sin(angle)) + '%';
    if (amount) cell.append(node('b', amount));
    cell.setAttribute('aria-label', amount ? n + ', ' + amount + ' fichas' : n);
    $('wheel').append(cell);
  }
  const total = result.bets.reduce((sum, bet) => sum + bet.exposure, 0);
  $('total').textContent = total ? total + ' fichas · giro ' + (hist.length + 1) : 'Sin aviso activo';
  $('bets').replaceChildren(...result.bets.map(bet => node('li',
    bet.family + ' · ' + bet.id + ' · ' + bet.unit + ' por número · giro ' + bet.step + '/' + MAX_SPINS)));
  const outcomes = [...(result.rows.at(-1)?.closed ?? []), ...result.closed];
  $('summary').textContent = [machine + ' · Neto simulado ' + result.net,
    ...outcomes.map(item => item.id + ' ' + item.outcome.toLowerCase())].join(' · ');
  $('history').replaceChildren(...hist.slice(-80).reverse().map(n => node('span', n, color(n))));
  $('history').scrollLeft = 0;
  $('undo').disabled = hist.length === 0;
  const keys = ['1','2','3','4','5','6','7','8','9','0', ...(mode === 'US' ? ['00'] : []), '⌫', 'Enter'];
  $('keys').replaceChildren(...keys.map(value => {
    const button = node('button', value);
    button.onclick = () => tap(value);
    return button;
  }));
  $('entry').textContent = entry || 'Ingresa número';
}

function tap(value) {
  $('status').textContent = '';
  if (value === 'Enter') {
    if (!pockets(session.mode).includes(entry)) {
      $('status').textContent = 'Ingresa un número válido de esta rueda.';
      return;
    }
    perform(() => setSession({...session, hist: [...session.hist, entry]}));
    return;
  }
  entry = value === '⌫' ? entry.slice(0, -1) :
    value === '00' || entry.length === 2 ? value : entry + value;
  $('entry').textContent = entry || 'Ingresa número';
}

function perform(action) {
  try { action(); } catch (error) { $('status').textContent = error.message; }
}

$('start').onsubmit = event => {
  event.preventDefault();
  perform(() => setSession(load({mode: $('mode').value, machine: $('machine').value, hist: []})));
};
$('undo').onclick = () => perform(() => setSession({...session, hist: session.hist.slice(0, -1)}));
$('reset').onclick = () => {
  if (confirm('¿Cerrar esta sesión? Puedes guardar su respaldo antes.')) perform(() => setSession(null));
};
$('save').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(session, null, 2)], {type: 'application/json'}));
  const link = node('a', '');
  link.href = url;
  link.download = 'Ruletero_V112_respaldo.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('import').onclick = () => $('file').click();
$('file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const restored = load(JSON.parse(await file.text()));
    if (!session || confirm('¿Abrir este respaldo en lugar de la sesión actual?')) setSession(restored);
    $('status').textContent = '';
  } catch (error) {
    $('status').textContent = error.message;
  } finally {
    event.target.value = '';
  }
};
perform(() => {
  const saved = localStorage.getItem(key);
  if (saved) session = load(JSON.parse(saved));
});
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.error);
