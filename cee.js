import {red,replay,sectorReplay} from './legacy-engine.js';
export const thresholds=[.04,.03,.02,.01];
export const pockets=mode=>['0',...(mode==='US'?['00']:[]),...Array.from({length:36},(_,i)=>String(i+1))];
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>String(a+i));
const wheelOrder={
US:['0','28','9','26','30','11','7','20','32','17','5','22','34','15','3','24','36','13','1','00','27','10','25','29','12','8','19','31','18','6','21','33','16','4','23','35','14','2'],
EU:['0','32','15','19','4','21','2','25','17','34','6','27','13','36','11','30','8','23','10','5','24','16','33','1','20','14','31','9','22','18','29','7','28','12','35','3','26']
};
const sectorWindow=(order,size=6)=>order.map((_,i)=>Array.from({length:size},(_,j)=>order[(i+j)%order.length]));
export function catalog(mode){if(!['US','EU'].includes(mode))throw Error('Rueda inválida');const out=[];const add=(family,id,nums)=>out.push({family,id,nums:nums.map(String),k:nums.length});
add('Color','Rojo',range(1,36).filter(n=>red.has(+n)));add('Color','Negro',range(1,36).filter(n=>!red.has(+n)));add('Par/impar','Par',range(1,36).filter(n=>+n%2===0));add('Par/impar','Impar',range(1,36).filter(n=>+n%2));add('Pasa/falta','Falta',range(1,18));add('Pasa/falta','Pasa',range(19,36));
for(let i=0;i<3;i++){add('Docenas','D'+(i+1),range(12*i+1,12*i+12));add('Columnas','C'+(i+1),range(1,36).filter(n=>(+n-1)%3===i));}
for(let r=0;r<12;r++){let a=3*r+1;add('Calles','T'+a,range(a,a+2));if(r<11){add('Seisenas','S'+a,range(a,a+5));for(let c=0;c<2;c++){let n=a+c;add('Cuadros','Q'+n,[n,n+1,n+3,n+4]);}for(let c=0;c<3;c++){let n=a+c;add('Caballos','V'+n,[n,n+3]);}}for(let c=0;c<2;c++){let n=a+c;add('Caballos','H'+n,[n,n+1]);}}
sectorWindow(wheelOrder[mode],6).forEach((nums,i)=>add('Sectores','R'+(i+1),nums));
for(let n of pockets(mode))add('Plenos','P'+n,[n]);return out;}
export const probability=(k,N,n)=>Math.pow(1-k/N,n);
export const limit=(k,N,p)=>Math.ceil(Math.log(p)/Math.log1p(-k/N));
const scales={Color:[1,2,4,8,16,32],'Par/impar':[1,2,4,8,16,32],'Pasa/falta':[1,2,4,8,16,32],Docenas:[1,1,2,3,4,6],Columnas:[1,1,2,3,4,6],Seisenas:[1,1,1,1,1,2],Cuadros:[1,1,1,1,1,1],Calles:[1,1,1,1,1,1],Caballos:[1,1,1,1,1,1],Plenos:[1,1,1,1,1,1],Sectores:[1,1,1,1,2,2,2,3,3,4,5,6,7,8,10,12,14,17,21,25,30,36,43,52]};
export {scales};
export function snapshot(groups,ages,N,p){const alerts=groups.flatMap((g,i)=>{const prob=probability(g.k,N,ages[i]);return prob<=p?[{...g,n:ages[i],prob}]:[]});const map=new Map();for(const g of alerts)for(const n of g.nums){if(!map.has(n))map.set(n,new Set());map.get(n).add(g.family)}const convergence=[...map].filter(([,f])=>f.size>=2).map(([number,f])=>({number,families:[...f]})).sort((a,b)=>b.families.length-a.families.length||+a.number- +b.number);return {alerts,convergence};}
const empty=()=>({net:0,volume:0,operations:0,hits:0,exhausted:0,peak:0,dd:0,maxExposure:0});
export function run(hist,mode,selected=.03,{audit=true}={}){const nums=pockets(mode),N=nums.length;if(!thresholds.includes(selected)||hist.some(n=>!nums.includes(n)))throw Error('Historial o umbral inválido');const groups=catalog(mode),ages=groups.map(()=>0),states=thresholds.map(()=>groups.map(()=>0)),ledgers=thresholds.map(()=>empty()),families=thresholds.map(()=>Object.fromEntries([...new Set(groups.map(g=>g.family))].map(f=>[f,empty()]))),rows=[],timeline=[];const legacy=replay(hist,mode);const sector=mode==='US'?sectorReplay(hist):null;let combined=empty();for(let t=0;t<hist.length;t++){let actual=hist[t];let combinedDelta=legacy.audit[t].delta,combinedExposure=legacy.audit[t].stake;for(let j=0;j<thresholds.length;j++){let p=thresholds[j],ledger=ledgers[j],exposure=0,delta=0;const snap=audit?snapshot(groups,ages,N,p):null;let ops=[],fexp={};for(let i=0;i<groups.length;i++){const g=groups[i],hit=g.nums.includes(actual),s=states[j][i],eligible=probability(g.k,N,ages[i])<=p;let step=s;if(!s&&eligible)step=1;const maxStep=scales[g.family].length;if(step>=1&&step<=maxStep){let unit=scales[g.family][step-1],stake=unit*(g.family==='Sectores'?g.k:1),change=stake*(hit?36/g.k-1:-1);let f=families[j][g.family];for(let l of [ledger,f]){l.net+=change;l.volume+=stake;l.operations++;l.hits+=+hit;l.exhausted+=+(!hit&&step===maxStep)}exposure+=stake;fexp[g.family]=(fexp[g.family]||0)+stake;delta+=change;if(audit)ops.push({group:g.id,family:g.family,nums:g.nums,step,unit,stake,hit,delta:change});states[j][i]=hit?0:step+1;}else if(hit)states[j][i]=0;}
ledger.peak=Math.max(ledger.peak,ledger.net);ledger.dd=Math.max(ledger.dd,ledger.peak-ledger.net);ledger.maxExposure=Math.max(ledger.maxExposure,exposure);for(let [family,f] of Object.entries(families[j])){f.peak=Math.max(f.peak,f.net);f.dd=Math.max(f.dd,f.peak-f.net);f.maxExposure=Math.max(f.maxExposure,fexp[family]||0);}if(p===selected){combinedDelta+=delta;combinedExposure+=exposure;}if(audit)rows.push({giro:t+1,observaciones:t,threshold:p,actual,...snap,operations:ops,delta,exposure,saldo:ledger.net});}combined.net+=combinedDelta;combined.volume+=combinedExposure;combined.peak=Math.max(combined.peak,combined.net);combined.dd=Math.max(combined.dd,combined.peak-combined.net);combined.maxExposure=Math.max(combined.maxExposure,combinedExposure);if(audit)timeline.push({giro:t+1,delta:combinedDelta,exposure:combinedExposure,saldo:combined.net});for(let i=0;i<groups.length;i++)ages[i]=groups[i].nums.includes(actual)?0:ages[i]+1;}
const alertEvents=[];if(audit){const open=new Map();for(let t=0;t<hist.length;t++){for(let j=0;j<thresholds.length;j++){const r=rows[t*thresholds.length+j];for(let g of r.alerts){const key=j+':'+g.id;if(!open.has(key)){const ev={threshold:r.threshold,group:g.id,family:g.family,nums:g.nums,observaciones:t,giroEmision:t+1,absence:g.n,prob:g.prob,resultadoSiguiente:hist[t],primeraAparicion:null,seguimiento:0,censurado:true};open.set(key,ev);alertEvents.push(ev)}}for(let [key,ev] of open){if(!key.startsWith(j+':'))continue;ev.seguimiento=t-ev.observaciones+1;if(ev.nums.includes(hist[t])){ev.primeraAparicion=ev.seguimiento;ev.censurado=false;open.delete(key)}}}}}const pending=thresholds.map((threshold,j)=>({threshold,operations:groups.flatMap((g,i)=>{let step=states[j][i];if(!step&&probability(g.k,N,ages[i])<=threshold)step=1;const maxStep=scales[g.family].length;return step>=1&&step<=maxStep?[{group:g.id,family:g.family,nums:g.nums,step,unit:scales[g.family][step-1],stake:scales[g.family][step-1]*(g.family==='Sectores'?g.k:1),motor:'CEE'}]:[]})}));return {groups,ages,pending,alertEvents,photographs:thresholds.map(p=>({threshold:p,...snapshot(groups,ages,N,p)})),ledgers,families,rows,timeline,combined,legacy,sector};}

// C2 counts independent family votes, using the same signals as the study.
export function c2Candidates(operations, predictions) {
  const votes = new Map();
  function vote(number, family) {
    if (!votes.has(number)) votes.set(number, new Set());
    votes.get(number).add(family);
  }
  for (const operation of operations) {
    for (const number of operation.nums) vote(number, 'CEE:' + operation.family);
  }
  predictions.forEach((group, index) => {
    if (!group || index < 2) return;
    for (let offset = 1; offset <= 6; offset++) {
      vote(String(6 * (group - 1) + offset), 'E007');
    }
  });
  return [...votes]
    .filter(([, families]) => families.size >= 2)
    .map(([number, families]) => ({number, families: [...families]}))
    .sort((a, b) => Number(a.number) - Number(b.number) || a.number.length - b.number.length);
}

export const plenoScale = Object.freeze([1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,3,3,3,3,3,3,3,3,3,3,3,3,4,4,4,4,4,4,4,4,4,5,5,5,5,5,5,5]);

const maxUnit = 59;
const maxVariableSteps = 100;

// Excel's strict comparison requires a net cycle result greater than 10.
export function proposalUnit(size, step, losses) {
  if (size === 1) return plenoScale[step - 1] ?? 0;
  if (size < 2 || size >= 36 || step > maxVariableSteps) return 0;
  const unit = Math.floor((losses + 10) / (36 - size)) + 1;
  return unit <= maxUnit ? unit : 0;
}

export function runC2(history, mode, threshold) {
  const reference = run(history, mode, threshold);
  const ledger = {net: 0, volume: 0, bets: 0, hits: 0, peak: 0, dd: 0, maxExposure: 0, won: 0, exhausted: 0};
  const rows = [];
  let proposals = [];
  let previousSignals = new Set();

  function activeBets(signals, giro) {
    const occupied = new Set(proposals.flatMap(p => p.members.map(m => m.number)));
    const members = signals.filter(m => !occupied.has(m.number) && !previousSignals.has(m.number));
    previousSignals = new Set(signals.map(m => m.number));
    if (proposalUnit(members.length, 1, 0)) {
      proposals.push({id: giro, members, step: 1, losses: 0});
    }
    return proposals.flatMap(({id, members, step, losses}) => {
      const unit = proposalUnit(members.length, step, losses);
      return members.map(m => ({...m, proposal: id, step, unit}));
    }).sort((a, b) => Number(a.number) - Number(b.number) || a.number.length - b.number.length);
  }

  for (const row of reference.rows) {
    if (row.threshold !== threshold) continue;
    const signals = c2Candidates(row.operations, reference.legacy.audit[row.giro - 1].p);
    const candidates = activeBets(signals, row.giro);
    const exposure = candidates.reduce((total, bet) => total + bet.unit, 0);
    const winner = candidates.find(({number}) => number === row.actual);
    const hit = Boolean(winner);
    const delta = 36 * (winner?.unit ?? 0) - exposure;
    const closed = [];
    proposals = proposals.filter(proposal => {
      const {id, members, step, losses} = proposal;
      const size = members.length;
      const unit = proposalUnit(size, step, losses);
      if (winner?.proposal === id) {
        closed.push({proposal: id, step, outcome: 'hit', net: (36 - size) * unit - losses});
        ledger.won++;
        return false;
      }
      proposal.losses += size * unit;
      proposal.step++;
      if (proposalUnit(size, proposal.step, proposal.losses)) return true;
      closed.push({proposal: id, step, outcome: 'exhausted', net: -proposal.losses});
      ledger.exhausted++;
      return false;
    });
    ledger.net += delta;
    ledger.volume += exposure;
    ledger.bets += Number(exposure > 0);
    ledger.hits += Number(hit);
    ledger.peak = Math.max(ledger.peak, ledger.net);
    ledger.dd = Math.max(ledger.dd, ledger.peak - ledger.net);
    ledger.maxExposure = Math.max(ledger.maxExposure, exposure);
    rows.push({giro: row.giro, actual: row.actual, candidates, exposure, hit, delta, closed, saldo: ledger.net});
  }
  const nextSignals = reference.pending.find(entry => entry.threshold === threshold);
  const next = activeBets(c2Candidates(nextSignals.operations, reference.legacy.next.p), history.length + 1);
  return {rows, ledger, next};
}
