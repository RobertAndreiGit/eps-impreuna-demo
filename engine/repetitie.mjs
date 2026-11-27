const PERIOD = 600, TTL = 120, PSP = 60;
export const presets = {
  normal: { rate: 50, capacity: 15000, outage: 0 },
  failure: { rate: 50, capacity: 15000, outage: 300 }
};

export function simulate({rate, capacity, outage}) {
  for (const [x, min, max] of [[rate,1,1000],[capacity,1,100000],[outage,0,570]]) {
    if (!Number.isInteger(x) || x < min || x > max) throw Error('Verifică limitele câmpurilor.');
  }
  let arrivals = 0, filtered = 0, queue = 0, paid = 0, held = 0, expired = 0, soldOut = 0;
  let head = 0, peakQueue = 0, peakRate = 0, peakSecond = 0;
  const batches = [], minutes = [];
  for (let t = 0; t < PERIOD; t++) {
    // Cumulative floors preserve the exact 40k / 60k phase totals and 5% filter.
    const next = t < 60 ? Math.floor(40000*(t+1)/60) : 40000 + Math.floor(60000*(t-59)/540);
    peakRate = Math.max(peakRate, next-arrivals);
    queue += next-arrivals-(Math.floor(next/20)-filtered);
    arrivals = next; filtered = Math.floor(next/20);
    while (head < batches.length && batches[head].until <= t) {
      const n = batches[head++].n;
      expired += n; held -= n;
    }
    const admitted = Math.min(rate, queue, capacity-paid-held);
    if (admitted) {
      queue -= admitted; held += admitted;
      batches.push({n: admitted, until:t+TTL});
    }
    let slots = t >= 30 && t < 30 + outage ? 0 : PSP;
    while (slots && head < batches.length) {
      const b = batches[head], n = Math.min(b.n, slots);
      b.n -= n; slots -= n; paid += n; held -= n;
      if (!b.n) head++;
    }
    if (paid === capacity) { soldOut += queue; queue = 0; }
    if (queue > peakQueue) { peakQueue = queue; peakSecond = t+1; }
    if ((t+1)%60 === 0) minutes.push({minute:(t+1)/60, queue, held, paid, expired, arrivals, filtered, soldOut});
  }
  return {...minutes.at(-1), available:capacity-paid-held, peakQueue, peakRate, peakSecond, minutes};
}

if (typeof document !== 'undefined') {
  const el = id => document.getElementById(id), f = el('params'), fmt = n => n.toLocaleString('ro-RO');
  function render() {
    if (!f.reportValidity()) return;
    const p = Object.fromEntries(Object.keys(presets.normal).map(k => [k, el(k).valueAsNumber]));
    const r = simulate(p);
    for (const k of ['paid','held','expired','peakQueue','queue','soldOut','available','peakSecond']) {
      el(`v-${k}`).textContent = fmt(r[k]);
    }
    const table = el('series');
    table.replaceChildren(...r.minutes.map(m => {
      const row = document.createElement('tr');
      for (const k of ['minute','queue','paid','held','expired']) {
        const cell = document.createElement(k === 'minute' ? 'th' : 'td');
        if (k === 'minute') cell.scope='row';
        cell.textContent = fmt(m[k]);
        if (k === 'queue') cell.style.setProperty('--pct', `${100*m.queue/(r.peakQueue || 1)}%`);
        row.append(cell);
      }
      return row;
    }));
    el('announcement').textContent = `Rezultat actualizat: ${fmt(r.paid)} bilete emise, ${fmt(r.expired)} rezervări expirate.`;
  }
  f.onsubmit = e => { e.preventDefault(); render(); };
  for (const btn of document.querySelectorAll('[data-preset]')) btn.onclick = () => {
    for (const [k,v] of Object.entries(presets[btn.dataset.preset])) el(k).value=v;
    render();
  };
  render();
}
