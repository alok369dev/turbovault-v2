const $ = s => document.querySelector(s), fmt = n => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 }), J = { 'Content-Type': 'application/json' };
let S = { gstRate: 0, shipping: { zones: [{ prefixes: ['*'], flat: 0, freeAbove: 0 }] } }, PRODUCTS = [], cats = [], cat = 'All', q = '', cart = {}, co = [], pin = '', disc = null, tt;
let saved = [];
try { cart = JSON.parse(localStorage.getItem('tv-cart')) || {}; saved = JSON.parse(localStorage.getItem('tv-saved')) || []; const v = localStorage.getItem('tv-pin') || ''; if (/^[1-9][0-9]{5}$/.test(v)) pin = v; } catch (e) {}
const save = () => { try { localStorage.setItem('tv-cart', JSON.stringify(cart)); } catch (e) {} };
const P = id => PRODUCTS.find(p => p.id == id);
const cartItems = () => Object.entries(cart).map(([id, qty]) => ({ id: +id, qty }));
const lines = items => items.map(i => ({ p: P(i.id), qty: i.qty })).filter(l => l.p && l.p.price);
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 1800); };

// Same rules as api/_pricing.js (the server re-checks everything at payment time)
const zoneFor = p => {
  let best = null, len = -1;
  for (const z of S.shipping.zones) for (const x of z.prefixes) {
    if (x === '*') { if (len < 0) { best = z; len = 0; } } else if (p.startsWith(x) && x.length > len) { best = z; len = x.length; }
  }
  return best || S.shipping.zones[S.shipping.zones.length - 1];
};
const discOf = sub => !disc || sub < (disc.minSubtotal || 0) ? 0 : Math.min(sub, disc.type === 'percent' ? Math.round(sub * disc.value) / 100 : disc.value);
const calc = items => {
  const subtotal = lines(items).reduce((s, l) => s + l.p.price * l.qty, 0), discount = discOf(subtotal), net = subtotal - discount;
  const z = pin ? zoneFor(pin) : null, shipping = !z ? null : (!net || net >= z.freeAbove ? 0 : z.flat), total = net + (shipping || 0);
  const gst = S.gstRate ? Math.round(total * S.gstRate / (100 + S.gstRate) * 100) / 100 : 0; // prices include GST
  return { subtotal, discount, shipping, total, gst, more: shipping ? z.freeAbove - net : 0 };
};
const totalsHtml = c => `<div><span>Subtotal</span><span>${fmt(c.subtotal)}</span></div>${c.discount ? `<div><span>Discount (${disc.code})</span><span>−${fmt(c.discount)}</span></div>` : ''}<div><span>Shipping</span><span>${c.shipping === null ? 'Enter PIN code' : c.shipping ? fmt(c.shipping) : 'FREE'}</span></div>${S.gstRate && c.total && c.shipping !== null ? `<div><span>Includes GST (${S.gstRate}%)</span><span>${fmt(c.gst)}</span></div>` : ''}<div class="t"><span>Total</span><span>${fmt(c.total)}</span></div>${c.more ? `<p class="note">Add ${fmt(c.more)} more for free shipping</p>` : ''}<button type="button" class="btn sm ghost addmore" data-more>+ Add more cars</button>`;

function chips() { $('#chips').innerHTML = cats.map(c => `<button class="chip ${c === cat ? 'on' : ''}" data-c="${c}">${c}</button>`).join(''); }
function show() {
  const L = PRODUCTS.filter(p => (cat === 'All' || p.category === cat) && p.name.toLowerCase().includes(q));
  $('#grid').innerHTML = L.length ? L.map(p => `<article class="card"><img src="${p.image}" alt="${p.name}" loading="lazy" data-id="${p.id}" style="background:${p.bg}"><div class="info"><div class="tag">${p.category}</div><h3>${p.name}</h3><div class="row"><span class="price">${p.price ? fmt(p.price) : 'Price on request'}</span></div>${p.price ? `<div class="btns"><button class="btn sm ghost" data-add="${p.id}">Add to cart</button><button class="btn sm" data-buy="${p.id}">Buy now</button></div>` : `<div class="btns"><button class="btn sm ghost" data-e="${p.id}">Enquire</button></div>`}</div></article>`).join('') : '<div class="empty">No cars match your search.</div>';
}
const lineHtml = ({ p, qty }) => `<div class="ln"><img src="${p.image}" alt="${p.name}" style="background:${p.bg}"><div class="lm"><b>${p.name}</b><span class="tag">${p.category}</span><div class="pill"><button data-dec="${p.id}" aria-label="${qty > 1 ? 'Decrease' : 'Remove'}">${qty > 1 ? '−' : '🗑'}</button><span>${qty}</span><button data-inc="${p.id}" aria-label="Increase" ${qty >= 10 ? 'disabled' : ''}>+</button></div><div class="links"><button data-rm="${p.id}">Delete</button><button data-save="${p.id}">Save for later</button></div></div><div class="lp"><b>${fmt(p.price * qty)}</b>${qty > 1 ? `<span>${fmt(p.price)} each</span>` : ''}</div></div>`;
function shipBar(sub) {
  if (!sub) return '';
  const z = pin ? zoneFor(pin) : null, goal = z ? z.freeAbove : Math.min(...S.shipping.zones.map(x => x.freeAbove)), ok = sub >= goal;
  const msg = ok ? (z ? '✓ Your order is eligible for <b>FREE shipping</b>' : '✓ Free shipping unlocked in some areas. Enter your PIN to confirm')
    : `Add <b>${fmt(goal - sub)}</b> more for <b>FREE shipping</b>${z ? '' : ' (from ' + fmt(goal) + ', depends on your PIN)'}`;
  return `<div class="sbar"><i style="width:${Math.min(100, Math.round(sub / goal * 100))}%"></i></div><p class="${ok ? 'ok' : ''}">${msg}</p>`;
}
function savedHtml() {
  const L = saved.map(P).filter(p => p && p.price);
  return L.length ? `<h4 class="sh">Saved for later (${L.length})</h4>` + L.map(p => `<div class="ln"><img src="${p.image}" alt="${p.name}" style="background:${p.bg}"><div class="lm"><b>${p.name}</b><span class="price">${fmt(p.price)}</span><div class="links"><button data-move="${p.id}">Move to cart</button><button data-del="${p.id}">Delete</button></div></div></div>`).join('') : '';
}
function recsHtml(L) {
  const cc = new Set(L.map(l => l.p.category));
  const R = PRODUCTS.filter(p => p.price && !cart[p.id] && !saved.includes(p.id)).sort((a, b) => (cc.has(b.category) - cc.has(a.category)) || a.id - b.id).slice(0, 4);
  return R.length ? `<div class="recs"><h4 class="sh">You might also like</h4><div class="rl">${R.map(p => `<div class="rc"><img src="${p.image}" alt="${p.name}" style="background:${p.bg}"><b>${p.name}</b><span class="price">${fmt(p.price)}</span><button class="btn sm" data-radd="${p.id}">Add to cart</button></div>`).join('')}</div></div>` : '';
}
function renderCart() {
  const L = lines(cartItems()), sub = L.reduce((s, l) => s + l.p.price * l.qty, 0), n = L.reduce((s, l) => s + l.qty, 0);
  $('#count').textContent = n;
  $('#ship').innerHTML = shipBar(sub);
  $('#lines').innerHTML = (L.length ? L.map(lineHtml).join('') : '<div class="empty">Your cart is empty.</div>') + savedHtml() + recsHtml(L);
  const c = calc(cartItems());
  $('#tot').innerHTML = `<div class="st"><span>Subtotal (${n} item${n === 1 ? '' : 's'})</span><b>${fmt(sub)}</b></div>${pin && sub ? `<div><span>Shipping (estimate)</span><span>${c.shipping ? fmt(c.shipping) : 'FREE'}</span></div>` : ''}<p class="note">${pin ? 'Prices include GST' : 'Enter your PIN above for shipping'} · discount codes at checkout</p>`;
  $('#toCheckout').disabled = !L.length;
}
const persist = () => { try { localStorage.setItem('tv-saved', JSON.stringify(saved)); } catch (e) {} };
function setPin(v) { pin = v; if (v) try { localStorage.setItem('tv-pin', v); } catch (e) {} }
const validPin = v => /^[1-9][0-9]{5}$/.test(v);
function setQty(id, n) { n = Math.min(10, n); if (n < 1) delete cart[id]; else cart[id] = n; save(); renderCart(); }
const panel = on => { $('#drawer').classList.toggle('on', on); $('#ov').classList.toggle('on', on); };
function refreshCheckout() {
  const c = calc(co);
  $('#sum').innerHTML = lines(co).map(l => `<div><span>${l.p.name} × ${l.qty}</span><span>${fmt(l.p.price * l.qty)}</span></div>`).join('') + totalsHtml(c);
  $('#payBtn').textContent = c.shipping === null ? 'Pay now' : 'Pay ' + fmt(c.total);
}
function openCheckout(items) {
  co = items; disc = null; panel(false);
  const pf = $('#form').elements.pincode; if (!pf.value && pin) pf.value = pin; const v = pf.value.trim(); pin = validPin(v) ? v : ''; if (pin) setPin(pin);
  $('#code').value = ''; $('#codeMsg').textContent = ''; refreshCheckout();
  $('#coMain').hidden = false; $('#done').hidden = true; $('#err').textContent = ''; $('#co').classList.add('on');
}
// Back to the shop from checkout. A "Buy now" item is moved into the cart first so it isn't lost.
function keepShopping() {
  const same = co.length === Object.keys(cart).length && co.every(i => cart[i.id] === i.qty);
  if (!same) co.forEach(i => { cart[i.id] = Math.min(10, (cart[i.id] || 0) + i.qty); });
  save(); renderCart(); closeAll();
  $('#shop').scrollIntoView({ behavior: 'smooth' });
  toast(same ? 'Pick more cars, then open your cart' : 'Added to cart — pick more cars');
}
function closeAll() { disc = null; panel(false); $('#co').classList.remove('on'); $('#lb').classList.remove('on'); }

async function pay(items, c) {
  const r = await fetch('/api/create-order', { method: 'POST', headers: J, body: JSON.stringify({ items, customer: c, code: disc ? disc.code : undefined }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Could not start payment');
  return new Promise((res, rej) => {
    new Razorpay({ key: d.key, amount: d.amount, currency: d.currency, order_id: d.orderId, name: 'TurboVault', description: 'Order payment',
      prefill: { name: c.name, email: c.email, contact: c.phone }, theme: { color: '#e0b84a' },
      handler: async resp => {
        const v = await fetch('/api/verify-payment', { method: 'POST', headers: J, body: JSON.stringify(resp) });
        const vj = await v.json().catch(() => ({}));
        v.ok ? res({ ...resp, emailed: vj.emailed }) : rej(new Error('Payment could not be verified. Contact us with ID ' + resp.razorpay_payment_id));
      },
      modal: { ondismiss: () => rej(new Error('Payment cancelled')) } }).open();
  });
}
$('#form').onsubmit = async e => {
  e.preventDefault(); const f = e.target; f.classList.add('t');
  if (!f.checkValidity()) { $('#err').textContent = 'Please fill all fields correctly.'; return; }
  const btn = $('#payBtn'), c = Object.fromEntries(new FormData(f)); btn.disabled = true; btn.textContent = 'Please wait…'; $('#err').textContent = '';
  try {
    const resp = await pay(co.map(i => ({ id: i.id, qty: i.qty })), c);
    if (co.length === Object.keys(cart).length && co.every(i => cart[i.id] === i.qty)) { cart = {}; save(); renderCart(); }
    $('#pid').textContent = 'Payment ID: ' + resp.razorpay_payment_id + (resp.emailed ? ' · Confirmation sent to ' + c.email : '');
    $('#coMain').hidden = true; $('#done').hidden = false; f.reset(); f.classList.remove('t'); disc = null;
  } catch (err) { $('#err').textContent = err.message; }
  btn.disabled = false; refreshCheckout();
};
$('#form').elements.pincode.addEventListener('input', e => { const v = e.target.value.trim(); pin = validPin(v) ? v : ''; if (pin) { setPin(pin); $('#cartPin').value = pin; renderCart(); } refreshCheckout(); });
$('#cartPin').addEventListener('input', e => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); e.target.value = v; pin = validPin(v) ? v : ''; if (pin) setPin(pin); renderCart(); });
$('#applyCode').onclick = async () => {
  const code = $('#code').value.trim(), m = $('#codeMsg'); if (!code) return;
  m.textContent = 'Checking…';
  try {
    const r = await fetch('/api/apply-code', { method: 'POST', headers: J, body: JSON.stringify({ code, items: co.map(i => ({ id: i.id, qty: i.qty })) }) });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Invalid code');
    disc = d; m.textContent = '✓ ' + d.code + ' applied';
  } catch (err) { disc = null; m.textContent = err.message; }
  refreshCheckout();
};
$('#code').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#applyCode').click(); } };

$('#chips').onclick = e => { if (e.target.dataset.c) { cat = e.target.dataset.c; chips(); show(); } };
$('#q').oninput = e => { q = e.target.value.toLowerCase().trim(); show(); };
$('#grid').onclick = e => {
  const d = e.target.dataset;
  if (d.add) { setQty(d.add, (cart[d.add] || 0) + 1); toast('Added to cart'); }
  else if (d.buy) openCheckout([{ id: +d.buy, qty: 1 }]);
  else if (d.e) location.href = 'mailto:?subject=' + encodeURIComponent('Enquiry: ' + P(d.e).name);
  else if (d.id) { const p = P(d.id); $('#lb img').src = p.image; $('#lb p').textContent = p.name; $('#lb').classList.add('on'); }
};
$('#lines').onclick = e => {
  const d = e.target.dataset, id = +(d.inc || d.dec || d.rm || d.save || d.move || d.del || d.radd || 0);
  if (d.inc) setQty(id, cart[id] + 1); else if (d.dec) setQty(id, cart[id] - 1); else if (d.rm) setQty(id, 0);
  else if (d.save) { delete cart[id]; if (!saved.includes(id)) saved.push(id); save(); persist(); renderCart(); toast('Saved for later'); }
  else if (d.move) { saved = saved.filter(x => x !== id); persist(); setQty(id, (cart[id] || 0) + 1); }
  else if (d.del) { saved = saved.filter(x => x !== id); persist(); renderCart(); }
  else if (d.radd) { setQty(id, 1); toast('Added to cart'); }
};
$('#openCart').onclick = () => panel(true);
$('#toCheckout').onclick = () => openCheckout(cartItems());
$('#ov').onclick = closeAll; $('#lb').onclick = closeAll;
document.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeAll(); else if (e.target.closest('[data-more]')) keepShopping(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });

Promise.all([fetch('products.json').then(r => r.json()), fetch('settings.json').then(r => r.json())]).then(([d, s]) => {
  S = s; PRODUCTS = d; saved = saved.filter(id => P(id) && P(id).price); $('#cartPin').value = pin; cats = ['All', ...new Set(d.map(p => p.category))];
  Object.keys(cart).forEach(id => { if (!P(id) || !P(id).price) delete cart[id]; });
  chips(); show(); renderCart();
}).catch(() => { $('#grid').innerHTML = '<div class="empty">Could not load products. Serve the site over http (see README).</div>'; });
