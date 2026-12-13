import { modelUrl } from './data.js';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const stored = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const state = {
  cart: stored('plancor-cart', []), favorites: stored('plancor-favorites', []), theme: localStorage.getItem('plancor-theme') || 'light',
  products: [], categories: ['All'], filters: { category: 'All', search: '', sort: 'featured' }, model: null, modelState: 'idle'
};
document.documentElement.dataset.theme = state.theme;

const icon = (name) => ({ leaf: '✦', cart: '⌑', arrow: '→', sun: '☼', moon: '☾', menu: '☰', close: '×', heart: '♡', heartFill: '♥', check: '✓', camera: '◉', spark: '✧', minus: '−', plus: '+', search: '⌕', upload: '↑', chevron: '⌄' }[name] || '');
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[character]));
const productCard = (p) => `
  <article class="product-card" data-product-id="${p.id}">
    <div class="product-image-wrap"><img src="${esc(p.images?.[0]?.url)}" alt="${esc(p.images?.[0]?.alt || p.name)}" loading="lazy"><span class="product-badge ${p.badge ? '' : 'is-empty'}">${esc(p.badge)}</span>
      <button class="favorite-btn ${state.favorites.includes(p.id) ? 'active' : ''}" data-favorite="${p.id}" aria-label="Save ${esc(p.name)}">${state.favorites.includes(p.id) ? icon('heartFill') : icon('heart')}</button></div>
    <div class="product-copy"><p class="eyebrow">${esc(p.materials?.join(' · '))}</p><h3>${esc(p.name)}</h3><p class="product-description">${esc(p.description)}</p>
      <div class="product-bottom"><strong>${money.format(p.price)}</strong><button class="text-btn" data-quick-add="${p.id}">Add <span>${icon('arrow')}</span></button></div>
    </div>
  </article>`;

function shell() {
  document.querySelector('#app').innerHTML = `
    <header class="site-header"><a class="brand" href="#home" aria-label="Plancor home"><span class="brand-mark">${icon('leaf')}</span>plancor</a>
      <nav class="main-nav" aria-label="Primary"><a href="#home">Home</a><a href="#shop">Shop</a><a href="#match">Find your match</a><a href="#farmers">For farmers</a><a href="#impact">Impact</a></nav>
      <div class="header-actions"><button class="icon-btn theme-toggle" aria-label="Switch colour theme">${state.theme === 'dark' ? icon('sun') : icon('moon')}</button><button class="cart-button" data-open-cart aria-label="Open cart">${icon('cart')}<span data-cart-count>${cartCount()}</span></button><button class="mobile-menu icon-btn" aria-label="Open menu">${icon('menu')}</button></div></header>
    <main id="main">
      <section class="hero page-section" id="home"><div class="hero-copy"><p class="kicker">From the field, for your home</p><h1>Beautiful things<br><em>begin again.</em></h1><p class="hero-text">We rescue agricultural residue and turn it into considered objects for a slower, softer home.</p><div class="button-row"><a class="button button-primary" href="#shop">Explore the collection ${icon('arrow')}</a><a class="button button-quiet" href="#match">Find your colour match</a></div><div class="proof"><span><b id="hero-kg">—</b> kg of qualified residue</span><span><b id="hero-farmers">—</b> farmer partners</span></div></div>
        <div class="hero-art"><div class="hero-sun"></div><div class="hero-arch"></div><img src="https://images.unsplash.com/photo-1618220179428-22790b461013?auto=format&fit=crop&w=1200&q=90" alt="Earthy Plancor decor" /><div class="floating-note">Made with<br><b>rice husk</b> <span>↗</span></div></div></section>
      <section class="value-strip"><p>Designed for circular living</p><span>✦</span><p>Crafted with agricultural residue</p><span>✦</span><p>Made in small batches</p></section>
      <section class="story-section"><div class="section-intro"><p class="kicker">The Plancor cycle</p><h2>What was left behind<br>becomes <em>loved again.</em></h2></div><div class="cycle-grid"><article><span>01</span><h3>Collected</h3><p>We source husks, coir, straw and bagasse directly from farms that would otherwise burn or discard it.</p></article><article><span>02</span><h3>Reimagined</h3><p>Our material partners transform each residue into strong, beautiful base material with low-impact processes.</p></article><article><span>03</span><h3>Crafted</h3><p>Rural artisans bring it to life as functional objects with nuance, care and a story worth keeping.</p></article></div></section>
      <section id="shop" class="shop-section page-section"><div class="section-heading"><div><p class="kicker">The collection</p><h2>Objects with a past.<br><em>A place in your future.</em></h2></div><p>Every form carries the texture of the material it was made from. Explore by room, mood, or colour.</p></div>
        <div class="shop-toolbar"><div class="category-pills" id="category-pills"></div><label class="search-box">${icon('search')}<input id="product-search" type="search" placeholder="Search the collection"></label><select id="sort-products" aria-label="Sort products"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div>
        <div class="product-grid" id="product-grid"></div><p id="empty-products" class="empty-state" hidden>No objects found. Try a different search.</p></section>
      <section id="match" class="match-section page-section"><div class="match-art"><div class="match-orbit"></div><div class="match-image image-a"></div><div class="match-image image-b"></div><p>your space<br><i>speaks in colour</i></p></div><div class="match-copy"><p class="kicker">AI colour matching</p><h2>Let your room<br>choose the mood.</h2><p>Upload a photo of your space. Our colour model reads its palette and curates pieces that sit naturally within it.</p><div class="upload-card"><input id="room-upload" type="file" accept="image/png,image/jpeg,image/webp" hidden><button class="upload-trigger" id="upload-trigger">${icon('camera')} <span><b>Upload your room</b><small>JPG, PNG or WEBP · processed in your browser</small></span>${icon('arrow')}</button><p class="model-status" id="model-status">Preparing colour model…</p></div><p class="microcopy">No image is stored or sent to our servers.</p></div></section>
      <section id="recommendations" class="recommendations" hidden></section>
      <section id="farmers" class="farmers-section page-section"><div class="farmers-image"><img src="https://images.unsplash.com/photo-1536657464919-892534f60d6e?auto=format&fit=crop&w=1000&q=85" alt="Farmer walking through crops"><div class="image-stamp">Earn from<br>what remains <span>↗</span></div></div><div class="farmers-copy"><p class="kicker">For farmers</p><h2>Your crop residue<br>has <em>more to give.</em></h2><p>Share what is available on your farm. We connect viable material with our collection partners, creating an additional income stream without the burn.</p><ul><li>${icon('check')} Tell us what material you have</li><li>${icon('check')} Receive a transparent quote</li><li>${icon('check')} Arrange a convenient collection</li></ul><button class="button button-primary" data-open-farmer>Submit crop residue ${icon('arrow')}</button></div></section>
      <section id="impact" class="impact-section page-section"><div><p class="kicker">A lighter footprint</p><h2>Small objects.<br><em>Meaningful change.</em></h2></div><div class="impact-numbers"><article><strong id="impact-kg">—</strong><span>kg of qualified residue in our live network</span></article><article><strong id="impact-farmers">—</strong><span>farmer partners with qualified submissions</span></article><article><strong id="impact-materials">—</strong><span>materials represented in the live collection</span></article></div></section>
      <section id="contact" class="newsletter"><div><p class="kicker">A note from the field</p><h2>Good things are<br><em>growing.</em></h2></div><form id="newsletter-form"><label for="newsletter-email">Occasional updates, new drops and farm stories.</label><div><input id="newsletter-email" type="email" required placeholder="Your email address"><button class="button button-primary">Subscribe ${icon('arrow')}</button></div></form></section>
    </main>
    <footer><a class="brand" href="#home"><span class="brand-mark">${icon('leaf')}</span>plancor</a><p>Objects that honour where materials come from.</p><div><a href="#shop">Shop</a><a href="#farmers">For farmers</a><a href="#impact">Our impact</a><a href="#contact">Contact</a></div><small>© ${new Date().getFullYear()} Plancor. Made for a more circular home.</small></footer>
    <aside class="cart-drawer" aria-label="Shopping cart" aria-hidden="true"><div class="drawer-head"><div><p class="kicker">Your edit</p><h2>Cart <span data-cart-count></span></h2></div><button class="icon-btn" data-close-cart aria-label="Close cart">${icon('close')}</button></div><div id="cart-items"></div><div class="cart-footer"><div><span>Subtotal</span><b id="cart-total">${money.format(0)}</b></div><button class="button button-primary checkout-button">Continue to checkout ${icon('arrow')}</button><small>Taxes and delivery calculated at checkout.</small></div></aside><div class="drawer-overlay" data-close-cart></div>
    <dialog id="farmer-dialog"><form id="farmer-form"><button type="button" class="dialog-close icon-btn" value="cancel" aria-label="Close">${icon('close')}</button><p class="kicker">For farmers</p><h2>Tell us what<br><em>you have.</em></h2><p>We will review your submission and contact you within two working days.</p><div class="form-grid"><label>Name<input required name="name" autocomplete="name" placeholder="Your name"></label><label>Phone<input required name="phone" inputmode="tel" placeholder="Your number"></label><label>Village / District<input required name="location" placeholder="Where is the material?"></label><label>Material<input required name="material" placeholder="e.g. Rice husk"></label><label>Quantity (kg)<input required name="quantity" type="number" min="1" placeholder="Approximate quantity"></label><label>Expected price / kg<input name="expectedPricePerKg" type="number" min="0" placeholder="Optional"></label><label class="full">Anything we should know?<textarea name="notes" rows="3" placeholder="Quality, time available for collection, etc."></textarea></label></div><button class="button button-primary">Send submission ${icon('arrow')}</button><p class="form-message" id="farmer-message"></p></form></dialog>
    <dialog id="checkout-dialog"><form id="checkout-form"><button type="button" class="dialog-close icon-btn" aria-label="Close">${icon('close')}</button><p class="kicker">Checkout request</p><h2>Where should your<br><em>objects go?</em></h2><p>Submit your details and Plancor will confirm availability and delivery before payment.</p><div class="form-grid"><label>Name<input required name="name" autocomplete="name"></label><label>Email<input required name="email" type="email" autocomplete="email"></label><label>Phone<input required name="phone" autocomplete="tel"></label><label>City<input required name="city" autocomplete="address-level2"></label><label class="full">Address<input required name="address" autocomplete="street-address"></label><label>Postal code<input required name="postalCode" autocomplete="postal-code"></label></div><button class="button button-primary">Request order ${icon('arrow')}</button><p class="form-message" id="checkout-message"></p></form></dialog>
    <div class="toast" role="status" aria-live="polite"></div>`;
}

async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error || 'Something went wrong. Please try again.');
  if (!payload) throw new Error('The service returned an invalid response. Please try again.');
  return payload;
}
function cartCount() { return state.cart.reduce((sum, item) => sum + item.quantity, 0); }
function saveState() { localStorage.setItem('plancor-cart', JSON.stringify(state.cart)); localStorage.setItem('plancor-favorites', JSON.stringify(state.favorites)); }
function filteredProducts() {
  const q = state.filters.search.trim().toLowerCase();
  let result = state.products.filter(p => (state.filters.category === 'All' || p.category === state.filters.category) && (!q || `${p.name} ${p.materials.join(' ')} ${p.category}`.toLowerCase().includes(q)));
  if (state.filters.sort === 'low') result.sort((a,b) => a.price - b.price);
  if (state.filters.sort === 'high') result.sort((a,b) => b.price - a.price);
  return result;
}
function renderCategories() { document.querySelector('#category-pills').innerHTML = state.categories.map(category => `<button class="pill ${category === state.filters.category ? 'active' : ''}" data-category="${esc(category)}">${esc(category)}</button>`).join(''); }
function renderProducts() { const result = filteredProducts(); document.querySelector('#product-grid').innerHTML = result.map(productCard).join(''); document.querySelector('#empty-products').hidden = result.length > 0; }
function renderCart() {
  const root = document.querySelector('#cart-items');
  if (!state.cart.length) root.innerHTML = `<div class="cart-empty"><span>${icon('leaf')}</span><h3>Your edit is waiting.</h3><p>Add a piece to begin your collection.</p><a href="#shop" data-close-cart>Explore objects ${icon('arrow')}</a></div>`;
  else root.innerHTML = state.cart.map(item => { const p = state.products.find(x => x.id === item.id); if (!p) return ''; return `<article class="cart-line"><img src="${esc(p.images?.[0]?.url)}" alt=""><div><p>${esc(p.materials.join(' · '))}</p><h3>${esc(p.name)}</h3><b>${money.format(p.price)}</b><div class="quantity"><button data-quantity="${p.id}" data-change="-1" aria-label="Decrease quantity">${icon('minus')}</button><span>${item.quantity}</span><button data-quantity="${p.id}" data-change="1" aria-label="Increase quantity">${icon('plus')}</button></div></div><button class="remove-line" data-remove="${p.id}" aria-label="Remove ${esc(p.name)}">${icon('close')}</button></article>`; }).join('');
  document.querySelector('#cart-total').textContent = money.format(state.cart.reduce((sum, item) => sum + (state.products.find(p => p.id === item.id)?.price || 0) * item.quantity, 0));
  document.querySelectorAll('[data-cart-count]').forEach(el => el.textContent = cartCount()); saveState();
}
function toast(message) { const el = document.querySelector('.toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 2600); }
function addToCart(id) { const existing = state.cart.find(item => item.id === id); if (existing) existing.quantity += 1; else state.cart.push({ id, quantity: 1 }); renderCart(); toast('Added to your edit.'); }
function toggleFavorite(id) { state.favorites = state.favorites.includes(id) ? state.favorites.filter(x => x !== id) : [...state.favorites, id]; saveState(); renderProducts(); toast(state.favorites.includes(id) ? 'Saved for later.' : 'Removed from saved.'); }
function openCart(open = true) { document.body.classList.toggle('drawer-open', open); document.querySelector('.cart-drawer').setAttribute('aria-hidden', String(!open)); }

async function loadModel() {
  const status = document.querySelector('#model-status');
  try {
    if (!window.tmImage) throw new Error('The Teachable Machine library did not load');
    state.model = await window.tmImage.load(`${modelUrl}model.json`, `${modelUrl}metadata.json`);
    state.modelState = 'ready'; status.innerHTML = `${icon('check')} Colour model ready`;
  } catch (error) { state.modelState = 'fallback'; status.textContent = 'Colour model unavailable — smart palette matching is still ready.'; console.warn('Teachable Machine failed to load:', error); }
}
function canvasFromFile(file) { return new Promise((resolve, reject) => { const img = new Image(); const url = URL.createObjectURL(file); img.onload = () => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = 224; const ctx = canvas.getContext('2d', { willReadFrequently: true }); const ratio = Math.max(224 / img.width, 224 / img.height); const w = img.width * ratio, h = img.height * ratio; ctx.drawImage(img, (224-w)/2, (224-h)/2, w, h); URL.revokeObjectURL(url); resolve(canvas); }; img.onerror = reject; img.src = url; }); }
function paletteFallback(canvas) { const data = canvas.getContext('2d').getImageData(0, 0, 224, 224).data; let r=0,g=0,b=0,n=0; for(let i=0;i<data.length;i+=32){r+=data[i];g+=data[i+1];b+=data[i+2];n++;} r/=n;g/=n;b/=n; const warm = Math.max(0, (r-b)/255), cool = Math.max(0, (b-r)/255), light=(r+g+b)/765; return [{ className: r > g*1.2 && r > b*1.2 ? 'red' : warm>.08 ? 'beige' : light>.67 ? 'white' : cool>.08 ? 'blue' : g>r ? 'green' : 'brown', probability: .72 }, {className: light>.6 ? 'white' : 'beige', probability:.18}, {className: warm>.1 ? 'terracotta' : 'neutral', probability:.1}]; }
function normalizeLabel(label) { const value = String(label).toLowerCase().trim(); if (value.includes('red')) return 'red'; if (value.includes('blue')) return 'blue'; if (value.includes('white')) return 'white'; return value; }
async function recommend(file) {
  const results = document.querySelector('#recommendations'); results.hidden = false; results.innerHTML = `<div class="recommendation-loading"><span class="loader"></span><p>Reading the mood of your room…</p></div>`; results.scrollIntoView({behavior:'smooth', block:'start'});
  try { const canvas = await canvasFromFile(file); let predictions = state.model ? await state.model.predict(canvas) : paletteFallback(canvas); predictions = predictions.map(x => ({...x, className: normalizeLabel(x.className)})).sort((a,b)=>b.probability-a.probability).slice(0,3); const unique = predictions.filter((p,i,a)=>a.findIndex(x=>x.className===p.className)===i); const recommended = []; unique.forEach(pred => state.products.filter(p => p.colors.includes(pred.className)).forEach(p => { if(!recommended.some(x=>x.id===p.id)) recommended.push(p); })); const preview = URL.createObjectURL(file); const catalogue = recommended.length ? `<div class="recommendation-grid">${recommended.slice(0,6).map(productCard).join('')}</div>` : `<div class="empty-state"><h3>No exact colour match is published yet.</h3><p>Our studio is adding new pieces regularly. Browse the live collection for other objects you may love.</p><a class="button button-quiet" href="#shop">Browse the collection ${icon('arrow')}</a></div>`; results.innerHTML = `<div class="recommendation-head"><div><p class="kicker">Your room, interpreted</p><h2>A palette that feels<br><em>like you.</em></h2><p>We found ${unique.map(p=>`<b>${esc(p.className)}</b>`).join(', ')} tones in your space and selected objects to complement them.</p><div class="prediction-tags">${unique.map(p=>`<span class="tone tone-${esc(p.className)}">${esc(p.className)} <b>${Math.round(p.probability*100)}%</b></span>`).join('')}</div></div><img src="${preview}" alt="Your uploaded room"></div>${catalogue}<button class="button button-quiet" data-new-match>Try another room ${icon('arrow')}</button>`; } catch(error) { console.error(error); results.innerHTML = `<div class="empty-state"><h3>We couldn't read that image.</h3><p>Please try a JPG, PNG, or WEBP photo of your room.</p></div>`; }
}

function bindEvents() {
  document.addEventListener('click', event => {
    const target = event.target.closest('button, a'); if (!target) return;
    if (target.dataset.quickAdd) addToCart(target.dataset.quickAdd);
    if (target.dataset.favorite) toggleFavorite(target.dataset.favorite);
    if (target.matches('[data-open-cart]')) openCart();
    if (target.matches('[data-close-cart]')) openCart(false);
    if (target.dataset.remove) { state.cart = state.cart.filter(i => i.id !== target.dataset.remove); renderCart(); }
    if (target.dataset.quantity) { const item=state.cart.find(i=>i.id===target.dataset.quantity); item.quantity += Number(target.dataset.change); if(item.quantity<1) state.cart=state.cart.filter(i=>i!==item); renderCart(); }
    if (target.classList.contains('theme-toggle')) { state.theme = state.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme=state.theme; localStorage.setItem('plancor-theme',state.theme); target.textContent=state.theme==='dark'?icon('sun'):icon('moon'); }
    if (target.dataset.category) { state.filters.category=target.dataset.category; document.querySelectorAll('[data-category]').forEach(b=>b.classList.toggle('active',b.dataset.category===state.filters.category)); renderProducts(); }
    if (target.id === 'upload-trigger' || target.dataset.newMatch !== undefined) document.querySelector('#room-upload').click();
    if (target.dataset.openFarmer !== undefined) document.querySelector('#farmer-dialog').showModal();
    if (target.classList.contains('checkout-button')) { if (!state.cart.length) return toast('Your cart is empty.'); document.querySelector('#checkout-dialog').showModal(); }
    if (target.classList.contains('dialog-close')) target.closest('dialog').close();
    if (target.classList.contains('mobile-menu')) document.body.classList.toggle('menu-open');
  });
  document.querySelector('#product-search').addEventListener('input', e=>{state.filters.search=e.target.value;renderProducts();});
  document.querySelector('#sort-products').addEventListener('change',e=>{state.filters.sort=e.target.value;renderProducts();});
  document.querySelector('#room-upload').addEventListener('change',e=>{if(e.target.files[0]) recommend(e.target.files[0]);});
  document.querySelector('#newsletter-form').addEventListener('submit', async e=>{ e.preventDefault(); try { await api('/subscribers', { method:'POST', body:JSON.stringify({ email: new FormData(e.target).get('email') || document.querySelector('#newsletter-email').value }) }); e.target.reset(); toast('You’re on the list — welcome to the field notes.'); } catch (error) { toast(error.message); } });
  document.querySelector('#farmer-form').addEventListener('submit', async e=>{ e.preventDefault(); const message = document.querySelector('#farmer-message'); const form=e.target; message.textContent='Sending…'; try { await api('/farmer-submissions', { method:'POST', body:JSON.stringify(Object.fromEntries(new FormData(form))) }); message.textContent='Thank you — your submission was received.'; form.reset(); } catch(error) { message.textContent=error.message; } });
  document.querySelector('#checkout-form').addEventListener('submit', async e=>{ e.preventDefault(); const message = document.querySelector('#checkout-message'); message.textContent='Submitting your request…'; try { const customer=Object.fromEntries(new FormData(e.target)); const response=await api('/orders',{method:'POST',body:JSON.stringify({ customer, items:state.cart.map(item=>({productId:item.id,quantity:item.quantity})) })}); state.cart=[]; renderCart(); e.target.reset(); message.textContent=`Request ${response.orderNumber} received.`; toast('Order request received.'); setTimeout(()=>document.querySelector('#checkout-dialog').close(),1800); } catch(error) { message.textContent=error.message; } });
}

async function loadStore() {
  const grid = document.querySelector('#product-grid'); grid.innerHTML = `<div class="empty-state"><span class="loader"></span><p>Loading the live collection…</p></div>`;
  try {
    const [catalogue, categories, impact] = await Promise.all([api('/products?limit=60'), api('/categories'), api('/impact')]);
    state.products = catalogue.items;
    state.cart = state.cart.filter(item => state.products.some(product => product.id === item.id));
    state.categories = ['All', ...categories.items];
    renderCategories(); renderProducts(); renderCart();
    document.querySelector('#impact-kg').textContent = impact.kilogramsDiverted.toLocaleString('en-IN');
    document.querySelector('#impact-farmers').textContent = impact.farmerPartners.toLocaleString('en-IN');
    document.querySelector('#impact-materials').textContent = impact.materialsInUse.toLocaleString('en-IN');
    document.querySelector('#hero-kg').textContent = impact.kilogramsDiverted.toLocaleString('en-IN');
    document.querySelector('#hero-farmers').textContent = impact.farmerPartners.toLocaleString('en-IN');
  } catch (error) { grid.innerHTML = `<div class="empty-state"><h3>We could not load the collection.</h3><p>${esc(error.message)}</p></div>`; }
}

shell(); renderCart(); bindEvents(); loadStore(); loadModel();
