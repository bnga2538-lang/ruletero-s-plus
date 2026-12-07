import {runC2,pockets,thresholds} from './cee.js';import {cls} from './legacy-engine.js';
const $=id=>document.getElementById(id),KEY='ruletero-s-plus-v1.0-session';let session=null,result=null;const text=(id,v)=>$(id).textContent=v;const node=(tag,value,cl)=>{let e=document.createElement(tag);e.textContent=value;if(cl)e.className=cl;return e};const put=(id,items)=>$(id).replaceChildren(...items);function save(){try{localStorage.setItem(KEY,JSON.stringify(session));$('status').hidden=true}catch(e){$('status').hidden=false;text('status','Error de guardado: exporte respaldo.')}}
function validate(s){if(!s||!['US','EU'].includes(s.mode)||typeof s.machine!=='string'||!s.machine.trim()||!thresholds.includes(s.threshold)||!Array.isArray(s.hist)||s.hist.some(n=>!pockets(s.mode).includes(n)))throw Error('Respaldo inválido');return {mode:s.mode,machine:s.machine,threshold:s.threshold,hist:s.hist.slice()}}
function init(){ $('setup').hidden=!!session;$('work').hidden=!session;if(!session)return;$('view').value=String(session.threshold);let ns=pockets(session.mode),keys=[];let zeros=ns.filter(n=>n==='0'||n==='00');for(let n of [...zeros,...Array.from({length:12},(_,i)=>[String(i*3+1),String(i*3+2),String(i*3+3)]).flat()]){let b=node('button',n,cls(n));if(n==='0'&&session.mode==='EU')b.style.gridColumn='span 3';if(n==='0'&&session.mode==='US')b.style.gridColumn='span 1';if(n==='00')b.style.gridColumn='span 2';b.dataset.number=n;b.onclick=()=>{session.hist.push(n);render()};keys.push(b)}put('keys',keys);render()}
function render() {
  result = runC2(session.hist, session.mode, session.threshold);
  renderHistory();
  renderChips();
  $('undo').disabled = !session.hist.length;
  const {ledger, rows, next} = result;
  const total = next.reduce((sum, bet) => sum + bet.unit, 0);
  const bets = next.map(({number, step, unit}) => `${number} (${unit} f., paso ${step}/71)`);
  text('pendingList', bets.length
    ? `Próximo giro · ${bets.join(' · ')} · Total: ${total} fichas`
    : 'Próximo giro · Pasar');
  const metrics = [
    ['Saldo', ledger.net], ['Fichas apostadas', ledger.volume],
    ['Caída máx.', ledger.dd], ['Exposición máx.', ledger.maxExposure]
  ];
  put('ledger', metrics.map(([label, value]) => {
    const item = node('div', '');
    item.append(node('b', value), node('small', label));
    return item;
  }));
  text('engines', `${session.machine} · ${session.mode} · ${rows.length} giros · ${ledger.bets} giros apostados · ${ledger.hits} aciertos`);
  const last = rows.at(-1);
  text('ops', last
    ? `Giro ${last.giro} · salió ${last.actual} · ${last.exposure
      ? `${last.hit ? 'Acierto' : 'Fallo'} · Δ ${last.delta} fichas`
      : 'Pasó sin apuesta'}`
    : '');
  save();
}

function renderHistory() {
  const history = $('history');
  const chips = session.hist.slice().reverse().map((number, index) => {
    const chip = node('span', number, cls(number));
    if (index === 0) chip.classList.add('latest');
    return chip;
  });
  put('history', chips);
  history.scrollLeft = 0;
}

function renderChips() {
  if (!session || !result) return;
  const board = $('tableboard').getBoundingClientRect();
  if (!board.width) return;
  const keys = new Map([...$('keys').children].map(key => [key.dataset.number, key]));
  put('overlay', result.next.map(({number, families, step, unit}) => {
    const rect = keys.get(number).getBoundingClientRect();
    const chip = node('span', String(unit), 'simchip');
    chip.style.left = (rect.left + rect.width / 2 - board.left) + 'px';
    chip.style.top = (rect.top + rect.height / 2 - board.top) + 'px';
    chip.title = `Pleno ${number} · Paso ${step}/71 · Señales de entrada: ${families.join(' · ')}`;
    return chip;
  }));
}

window.addEventListener('resize', renderChips);
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(renderChips).observe($('tableboard'));
}
$('start').onclick=()=>{try{session=validate({mode:$('mode').value,machine:$('machine').value,threshold:+$('threshold').value,hist:[]});init()}catch(e){alert(e.message)}};$('view').onchange=()=>{session.threshold=+$('view').value;render()};$('undo').onclick=()=>{session.hist.pop();render()};$('reset').onclick=()=>{if(confirm('¿Nueva sesión? Exporte primero si desea conservar el registro.')){session=null;localStorage.removeItem(KEY);init()}};
function download(name,data,mime){let a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type:mime}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}const csv=rows=>rows.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\n');const name='RULETERO_S_PLUS_';$('csv').onclick=()=>download(name+'numeros.csv',csv([['giro','numero'],...session.hist.map((n,i)=>[i+1,n])]),'text/csv');$('json').onclick=()=>download(name+'respaldo.json',JSON.stringify({version:'S+ V1.0.7',...session,result},null,2),'application/json');$('tech').onclick = () => download(name + 'tecnico.csv', csv([
  ['giro', 'umbral', 'motor', 'resultado', 'plenos_previos', 'acierto', 'delta', 'exposicion', 'saldo'],
  ...result.rows.map(row => [
    row.giro, session.threshold, 'C2', row.actual, JSON.stringify(row.candidates),
    row.exposure ? Number(row.hit) : '', row.delta, row.exposure, row.saldo
  ]),
  [session.hist.length + 1, session.threshold, 'C2_PENDIENTE', '',
    JSON.stringify(result.next), '', '', result.next.reduce((sum, bet) => sum + bet.unit, 0), '']
]), 'text/csv');
$('import').onclick=()=>$('file').click();$('file').onchange=async()=>{try{const file=$('file').files[0];if(!file)return;let raw=await file.text();let next;if(file.name.toLowerCase().endsWith('.json'))next=validate(JSON.parse(raw));else{let lines=raw.trim().split(/\r?\n/);if(lines[0].replaceAll('"','')!=='giro,numero')throw Error('CSV no reconocido');let hist=lines.slice(1).map((l,i)=>{let [g,n]=l.replaceAll('"','').split(',');if(+g!==i+1)throw Error('Cronología inválida');return n});next=validate({...session,hist})}if(confirm('¿Reemplazar la sesión actual por el registro importado?')){session=next;init()}}catch(e){alert(e.message)}finally{$('file').value=''}};try{let raw=localStorage.getItem(KEY);if(raw)session=validate(JSON.parse(raw))}catch(e){console.warn(e)}init();if('serviceWorker'in navigator && (location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('./sw.js').catch(console.warn);
