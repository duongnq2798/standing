// Standing (merged page), from concept A: the two live mocks (the subscribe window in the hero, the open subscription
// in the app frame). Every word they show is in the HTML; this script only changes figures and states
// on the visitor's own input (a press on the steps, a hold on the button, a click on Cancel).
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PRICE = 5;
const money = n => n.toFixed(2);

// number-flow (number-flow.barvian.me) animates a figure that changes; plain text until it loads,
// and plain text for good under reduced motion or when the module cannot be fetched
const flows = new Map();
let NF = null;
const fmt = { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false };
function setNum(el, value) {
  const f = flows.get(el);
  if (f && typeof f.update === 'function') { f.update(value); return; }
  el.textContent = money(value);
}
async function upgrade(els) {
  return; // no third-party script on the page: the figures stay plain text
  try {
    if (!NF) { await import('https://esm.sh/number-flow@0.5.8'); NF = customElements.get('number-flow'); }
    if (!NF) return;
    for (const el of els) {
      const v = parseFloat(el.textContent);
      const f = document.createElement('number-flow');
      f.format = fmt;
      f.locales = 'en-US';
      if (typeof f.update !== 'function') return;
      el.textContent = '';
      el.append(f);
      f.update(v);
      flows.set(el, f);
    }
  } catch { /* offline or blocked: the figures stay plain text */ }
}

// ---------------------------------------------------------------- 1. the subscribe window
const sub = document.getElementById('sub');
if (sub) {
  const out = sub.querySelector('[data-n]');
  const n2 = sub.querySelector('[data-n2]');
  const cap = sub.querySelector('[data-cap]');
  const meter = sub.querySelector('[data-meter]');
  const hold = sub.querySelector('[data-hold]');
  const fill = hold.querySelector('.hold__fill');
  const label = hold.querySelector('[data-hold-label]');
  const note = sub.querySelector('[data-note]');
  const again = sub.querySelector('[data-again]');
  const steps = [...sub.querySelectorAll('[data-step]')];
  const noteText = note.innerHTML;
  let n = 12, done = false;

  const drawMeter = () => {
    const segs = Math.min(n, 24);
    meter.classList.toggle('is-long', n > 24);
    meter.innerHTML = '';
    for (let i = 0; i < segs; i++) {
      const s = document.createElement('i');
      if (done && i === 0) s.className = 'is-paid';
      if (n > 24 && i === 0 && done) s.style.flex = `0 0 ${100 / n}%`;
      meter.append(s);
    }
  };
  const render = () => {
    out.textContent = String(n);
    n2.textContent = String(n);
    setNum(cap, n * PRICE);
    steps[0].disabled = done || n <= 1;
    steps[1].disabled = done || n >= 120;
    drawMeter();
  };
  steps.forEach(b => b.addEventListener('click', () => {
    n = Math.max(1, Math.min(120, n + Number(b.dataset.step)));
    render();
  }));

  // hold to subscribe: 1.1 s of pressing signs; letting go early springs back
  const HOLD = 1100;
  let t0 = 0, raf = 0, holding = false;
  const frame = now => {
    const p = Math.min(1, (now - t0) / HOLD);
    fill.style.transform = `scaleX(${p})`;
    if (p >= 1) { finish(); return; }
    raf = requestAnimationFrame(frame);
  };
  const start = e => {
    if (done || holding) return;
    if (e && e.type === 'pointerdown' && e.button !== 0) return;
    holding = true;
    hold.classList.remove('is-back');
    label.textContent = 'Keep holding to sign';
    t0 = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    if (!holding || done) return;
    holding = false;
    cancelAnimationFrame(raf);
    hold.classList.add('is-back');
    fill.style.transform = 'scaleX(0)';
    label.textContent = 'Hold to sign and subscribe';
  };
  const finish = () => {
    holding = false; done = true;
    hold.classList.add('is-done');
    hold.setAttribute('aria-disabled', 'true');
    label.textContent = 'Signed in this preview';
    note.innerHTML = `Preview only, nothing was sent. In the app your wallet signs once: <b>period 1 paid, 5.00 USDC</b>, and ${money((n - 1) * PRICE)} of ${money(n * PRICE)} USDC left to charge.`;
    again.hidden = false;
    render();
  };
  hold.addEventListener('pointerdown', e => { hold.setPointerCapture?.(e.pointerId); start(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => hold.addEventListener(t, stop));
  hold.addEventListener('contextmenu', e => e.preventDefault());
  hold.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } });
  hold.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') stop(); });
  hold.addEventListener('click', e => e.preventDefault());
  again.addEventListener('click', () => {
    done = false;
    hold.classList.remove('is-done', 'is-back');
    hold.removeAttribute('aria-disabled');
    fill.style.transform = 'scaleX(0)';
    label.textContent = 'Hold to sign and subscribe';
    note.innerHTML = noteText;
    again.hidden = true;
    render();
    hold.focus();
  });
  render();
}

// ---------------------------------------------------------------- 2. the open subscription: Cancel
const subd = document.querySelector('[data-subd]');
if (subd) {
  const btn = subd.querySelector('[data-cancel]');
  const reset = subd.querySelector('[data-reset]');
  const chip = subd.querySelector('[data-chip]');
  const next = subd.querySelector('[data-next]');
  const allow = subd.querySelector('[data-allow]');
  const allow2 = subd.querySelector('[data-allow2]');
  const bar = subd.querySelector('[data-bar]');
  const plabel = subd.querySelector('[data-plabel]');
  const cells = [...subd.querySelectorAll('[data-periods] i')];
  const acts = subd.querySelector('[data-acts]');
  const listSt = document.querySelector('[data-sel-st]');
  const listNext = document.querySelector('[data-sel-next]');
  const keep = { next: next.textContent, plabel: plabel.textContent, acts: acts.innerHTML };
  const row = html => { const li = document.createElement('li'); li.className = 'is-new'; li.innerHTML = html; return li; };
  let timer = 0;

  btn.addEventListener('click', () => {
    subd.classList.add('is-cancelled');
    btn.disabled = true;
    btn.textContent = 'Cancelled';
    chip.textContent = 'Cancelled';
    chip.classList.add('is-off');
    next.textContent = 'None';
    plabel.textContent = 'No more periods can be charged';
    setNum(allow, 0); setNum(allow2, 0);
    bar.style.setProperty('--k', '0');
    cells.forEach((c, i) => { if (i >= 2) { c.className = 'is-void'; } });
    if (listSt) { listSt.textContent = 'Cancelled'; listSt.className = 'ui-win__st is-done'; }
    if (listNext) listNext.textContent = 'None';
    acts.prepend(row('<time>Today</time><span>Cancel: allowance set to 0.00</span><span class="who">You</span><span class="amt">0.00 USDC</span>'));
    timer = setTimeout(() => acts.prepend(row('<time>Today</time><span>Charge refused: cancelled</span><span class="err">#4</span><span class="amt">0.00</span>')), reduced ? 0 : 900);
    reset.focus();
  });
  reset.addEventListener('click', () => {
    clearTimeout(timer);
    subd.classList.remove('is-cancelled');
    btn.disabled = false;
    btn.textContent = 'Cancel subscription';
    chip.textContent = 'Active';
    chip.classList.remove('is-off');
    next.textContent = keep.next;
    plabel.textContent = keep.plabel;
    setNum(allow, 50); setNum(allow2, 50);
    bar.style.setProperty('--k', '.8333');
    cells.forEach((c, i) => { c.className = i < 2 ? 'is-paid' : (i === 2 ? 'is-next' : ''); });
    if (listSt) { listSt.textContent = 'Active'; listSt.className = 'ui-win__st is-active'; }
    if (listNext) listNext.textContent = '16 Feb';
    acts.innerHTML = keep.acts;
    btn.focus();
  });
}

// the animated figures, once the page has settled
const upgradeLater = () => upgrade([...document.querySelectorAll('[data-cap], [data-allow], [data-allow2]')]);
if (document.readyState === 'complete') setTimeout(upgradeLater, 300);
else addEventListener('load', () => setTimeout(upgradeLater, 300), { once: true });

// The demo video: the file is fetched only when the dialog opens, and stops when it closes.
{
  const dlg = document.getElementById('demo');
  const video = dlg?.querySelector('video');
  let opener = null;
  document.querySelectorAll('[data-demo-open]').forEach(b => b.addEventListener('click', () => {
    opener = b;
    if (!video.src) video.src = video.dataset.src;
    dlg.showModal();
    video.play().catch(() => {}); // a browser that blocks autoplay leaves the controls for the visitor
  }));
  dlg?.querySelector('[data-demo-close]').addEventListener('click', () => dlg.close());
  dlg?.addEventListener('click', e => { if (e.target === dlg) dlg.close(); }); // a press on the backdrop
  dlg?.addEventListener('close', () => { video.pause(); opener?.focus(); });
}
