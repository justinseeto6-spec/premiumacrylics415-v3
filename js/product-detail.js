/* Premium Acrylics 415 — product detail page */

(async () => {
  // Canonical product pages live at /products/<id>/ (see
  // scripts/generate-product-pages.js), each pre-built with its own title/
  // meta/canonical/OG tags. The old /product.html?id=... path still works
  // for any bookmarked or previously-shared links.
  const params = new URLSearchParams(window.location.search);
  let id = params.get('id');
  if (!id) {
    const pathMatch = window.location.pathname.match(/\/products\/([^/]+)\/?$/);
    if (pathMatch) id = decodeURIComponent(pathMatch[1]);
  }
  const root = document.getElementById('pdpRoot');

  const products = await Products.all();
  const product = products.find(p => p.id === id);

  if (!product) {
    root.innerHTML = `<div class="empty-state">Product not found. <a href="/shop.html" style="color:var(--accent);">Back to shop</a></div>`;
    return;
  }
  // A pack that was folded into its single case's page ("mergedInto") sends visitors there.
  if (product.mergedInto) {
    window.location.replace(`/products/${encodeURIComponent(product.mergedInto)}/`);
    return;
  }

  document.title = `${product.name} | Premium Acrylics 415`;
  const titleEl = document.getElementById('pageTitle');
  if (titleEl) titleEl.textContent = document.title;

  // Point crawlers at the canonical clean URL no matter which path loaded
  // this page — the generated /products/<id>/ pages already carry this tag
  // server-side, so this mainly covers the legacy ?id= path.
  let canonicalEl = document.querySelector('link[rel="canonical"]');
  if (!canonicalEl) {
    canonicalEl = document.createElement('link');
    canonicalEl.rel = 'canonical';
    document.head.appendChild(canonicalEl);
  }
  canonicalEl.href = new URL(Products.url(product), window.location.origin).href;

  const onSale = product.compareAtPrice && product.compareAtPrice > product.price;
  const images = (product.images && product.images.length) ? product.images : [product.image];
  const isSpecialOrder = product.status === 'special-order';
  // Optional "stock" in data/products.json = units available. The cart can't hold more than that.
  const stock = Products.stockOf(product);
  const soldOut = Products.isSoldOut(product);
  // A sold-out product can carry an optional "restock" note, e.g. "mid to late October".
  const comingSoon = Products.notYet(product);
  const soldOutLabel = comingSoon ? Products.launchLabel(product) : product.restock ? (/^tbd$/i.test(product.restock) ? 'Sold out &mdash; restock date to be announced' : `Sold out &mdash; restock estimated ${product.restock}`) : 'Sold out';
  const preorder = Products.isPreorder(product);
  const addLabel = preorder ? 'Pre-order Now' : 'Add to Cart';
  const stockLabel = product.inquiry
    ? 'Potential new case &mdash; send an inquiry if you\'re interested'
    : isSpecialOrder
    ? 'Special Order Only &mdash; contact us to order'
    : (soldOut ? soldOutLabel : (preorder ? `Pre-order &mdash; ships in ${product.preorder.ships}` : (Products.isLowStock(product) ? 'Low stock' : (product.limitedStock ? 'Limited stock &mdash; order soon, next shipment late November' : 'In stock, ready to ship'))));

  // "packId": this page also sells the pack (e.g. 5 cases, shipping included) through a quantity picker.
  const packProduct = product.packId && products.find(p => p.id === product.packId);
  const pack = packProduct && !soldOut && !Products.isSoldOut(packProduct) ? packProduct : null;
  if (pack && !window.Shipping) {
    await new Promise(done => {
      const s = document.createElement('script');
      s.src = '/js/shipping.js';
      s.onload = s.onerror = done;
      document.head.appendChild(s);
    });
  }

  root.innerHTML = `
    <div class="pdp">
      <div class="pdp-gallery">
        <div class="pdp-gallery-main">
          <img id="pdpMainImage" src="${images[0]}" alt="${product.name}" width="800" height="800">
        </div>
        ${images.length > 1 ? `
          <div class="pdp-thumbs" id="pdpThumbs">
            ${images.map((img, i) => `
              <button class="pdp-thumb${i === 0 ? ' active' : ''}" data-index="${i}" aria-label="View photo ${i + 1}">
                <img src="${img}" alt="${product.name} photo ${i + 1}" width="72" height="72">
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>
      <div class="pdp-info">
        <div class="breadcrumbs">
          <a href="/shop.html">Shop</a> &rsaquo;
          <a href="/shop.html?category=${product.category}">${Products.categoryLabel(product.category)}</a> &rsaquo;
          ${product.name}
        </div>
        ${product.new ? '<span style="display:inline-block;margin-bottom:8px;padding:3px 12px;border-radius:999px;background:#34d399;color:#06281c;font-size:0.75rem;font-weight:800;letter-spacing:0.05em;">NEW</span>' : ''}
        <h1>${product.name}</h1>
        <div class="stock-pill"><span class="dot"></span> <span id="stockText">${stockLabel}</span></div>
        <div class="pdp-price-row">
          <span class="pdp-price">${product.priceTBD ? 'Price TBD' : product.inquiry ? 'Price on request' : (pack ? 'From ' : '') + Products.formatPrice(product.price)}</span>
          ${onSale ? `<span class="price-compare">${Products.formatPrice(product.compareAtPrice)}</span>` : ''}
        </div>
        ${preorder ? `
          <div class="pdp-deal" style="margin:6px 0 0;">
            <p style="margin:2px 0;color:var(--accent);font-weight:700;">Pre-order: ships in ${product.preorder.ships}. Pay now and we ship it as soon as stock arrives. Pre-orders must be placed on their own (not with in-stock items).</p>
            ${product.preorder.cancelBy ? `<p style="margin:6px 0 2px;color:#ff3b30;font-weight:700;">Cancellations accepted up until ${product.preorder.cancelBy}. After ${product.preorder.cancelBy}, refunds will NOT be provided.</p>` : ''}
          </div>
        ` : ''}
        ${!pack && (Products.dealLabels(product).length || Products.flashLabel(product)) ? `
          <div class="pdp-deal" style="margin:6px 0 0;">
            ${Products.flashLabel(product) ? `<p style="margin:2px 0;color:var(--accent);font-weight:700;">${Products.flashLabel(product)}</p>` : ''}
            ${Products.dealLabels(product).map(l => `<p style="margin:2px 0;color:var(--accent);font-weight:600;">Bulk pricing: ${l}</p>`).join('')}
          </div>
        ` : ''}
        ${product.mixMatch ? (() => {
          const siblings = products.filter(o => o.id !== product.id && o.mixMatch && o.mixMatch.group === product.mixMatch.group);
          if (!siblings.length) return '';
          const save = (product.price - product.mixMatch.price) * product.mixMatch.minQty;
          const links = siblings.map(s => `<a href="${Products.url(s)}" style="color:var(--accent);">${s.name}</a>`).join(', ');
          return `
            <div class="pdp-deal" style="margin:6px 0 0;">
              <p style="margin:2px 0;color:var(--accent);font-weight:600;">Mix &amp; match: buy ${product.mixMatch.minQty}+ combined with ${links} for ${Products.formatPrice(product.mixMatch.price)} each (save ${Products.formatPrice(save)} at ${product.mixMatch.minQty})</p>
            </div>
          `;
        })() : ''}
        ${pack ? '<div id="packBox"></div>' : ''}
        <p class="pdp-desc">${product.description}</p>
        <ul class="spec-list">
          ${(product.specs || []).concat(typeof product.weightOz === 'number' && !product.pickupOnly ? [`Est. shipping weight: ${Products.formatWeight(product.weightOz)}`] : []).concat(product.pickupOnly ? ['Local pick-up only &mdash; this item can\'t be shipped'] : ['<span>Alaska &amp; Hawaii: <a href="/contact.html" style="color:var(--accent);">contact us</a> for shipping cost</span>'])
          .concat(typeof product.pickupPrice === 'number' ? [`Local pick-up price: ${Products.formatPrice(product.pickupPrice)} each${product.pickupBulk ? `, or ${Products.formatPrice(product.pickupBulk.price)} each for ${product.pickupBulk.minQty} or more` : ''} (no shipping charge)`] : []).concat(product.noDiscount ? ['Product excluded from order discounts'] : []).map(s => `<li>${s}</li>`).join('')}
        </ul>
        ${pack || isSpecialOrder ? '' : `
        <div class="qty-row">
          <span>Quantity</span>
          <div class="qty-control">
            <button id="qtyDec">&minus;</button>
            <input id="qtyInput" type="text" value="1" inputmode="numeric">
            <button id="qtyInc">+</button>
          </div>
        </div>
        `}
        <div class="pdp-actions">
          ${isSpecialOrder ? `
            <a class="btn btn-primary" href="/contact.html" style="text-decoration:none;">${product.inquiry ? 'Send an Inquiry' : 'Contact Us to Order'}</a>
            <a class="btn btn-secondary" href="sms:6502482473" style="text-decoration:none;">Text 650-248-2473</a>
          ` : `
            <button class="btn btn-primary" id="addToCartBtn" ${soldOut ? 'disabled' : ''}>
              ${comingSoon ? 'Coming Soon' : soldOut ? 'Sold Out' : addLabel}
            </button>
            <button class="btn btn-secondary" id="pdpCheckoutBtn" ${soldOut ? 'disabled' : ''}>${preorder ? 'Pre-order &amp; Checkout' : 'Order Now'}</button>
          `}
        </div>
        ${soldOut && (!comingSoon || !product.launchesAt) && !isSpecialOrder ? `
          <form id="notifyForm" class="notify-form" style="margin-top:16px;padding:14px;border:1px solid var(--border);border-radius:12px;">
            <p style="margin:0 0 4px;font-weight:600;">${comingSoon ? "Get notified when it's available" : "Get notified when it's back"}</p>
            <p class="cart-note" style="text-align:left;margin:0 0 10px;">Leave your email and we'll send you one message when this is ${comingSoon ? 'available' : 'back in stock'}. No spam.</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <input type="email" id="notifyEmail" name="email" required placeholder="you@example.com" autocomplete="email" aria-label="Your email" style="flex:1;min-width:180px;padding:10px 12px;border-radius:8px;border:1px solid var(--border);background:transparent;color:inherit;">
              <input type="text" name="_gotcha" tabindex="-1" autocomplete="off" style="display:none;">
              <button type="submit" class="btn btn-primary" id="notifyBtn">Notify Me</button>
            </div>
            <p class="cart-note" id="notifyMsg" style="text-align:left;margin:8px 0 0;"></p>
          </form>
        ` : ''}
        ${product.paymentLink && !soldOut ? `
          <div class="pdp-actions" style="margin-top:10px;">
            <a class="btn btn-primary" href="${product.paymentLink}" target="_blank" rel="noopener" style="text-decoration:none;">Pay Now with Square</a>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  const thumbButtons = document.querySelectorAll('.pdp-thumb');
  const mainImage = document.getElementById('pdpMainImage');
  thumbButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const i = parseInt(btn.dataset.index, 10);
      mainImage.src = images[i];
      thumbButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // ---- Pack picker: 1 case (any quantity), one pack, or two packs ----
  let choice = 'pack1';
  const size = pack ? pack.groupUnits : 0;
  const money = n => Products.formatPrice(Math.round(n * 100) / 100);
  // Price of `n` cases the way the cart will hold them (full packs + leftover singles).
  const priceOf = (n, delivery) => {
    const items = [{ id: pack.id, qty: Math.floor(n / size) }, { id: product.id, qty: n % size }].filter(i => i.qty);
    const t = Products.cartTotals(products, items, delivery);
    if (delivery === 'pickup') return { items: t.subtotal };
    const q = window.Shipping ? Shipping.quote(t.lines) : { ok: false };
    return { items: t.subtotal, ok: q.ok, ship: q.fee, total: t.subtotal + (q.fee || 0) };
  };
  if (pack) {
    const option = (key, title, sub, price, badge) => `
      <label class="pack-opt" data-key="${key}">
        ${badge ? `<span class="pack-badge">${badge}</span>` : ''}
        <input type="radio" name="packChoice" value="${key}"${key === choice ? ' checked' : ''}>
        <span class="pack-text"><strong>${title}</strong><small id="sub-${key}">${sub}</small></span>
        <span class="pack-price" id="price-${key}">${price}</span>
      </label>`;
    document.getElementById('packBox').innerHTML = `
      <p class="pack-head">Choose your quantity</p>
      ${option('one', '1 Case or more', '', '')}
      <div class="qty-row" id="oneQtyRow">
        <span>Quantity</span>
        <div class="qty-control">
          <button type="button" id="qtyDec">&minus;</button>
          <input id="qtyInput" type="text" value="1" inputmode="numeric">
          <button type="button" id="qtyInc">+</button>
        </div>
      </div>
      <div class="pack-nudge" id="packNudge" hidden></div>
      ${option('pack1', `${size} Cases`, `Shipping included &bull; ${money(pack.price / size)} each`, money(pack.price), 'BEST VALUE')}
      ${option('pack2', `${size * 2} Cases`, `Shipping included &bull; ${money(pack.price / size)} each`, money(pack.price * 2))}
      <div id="packActions"></div>
      <div class="pack-pickup">
        <p class="pack-head">Local pick-up (South San Francisco)</p>
        ${[1, size, size * 2].map(n => `<p><span>${n} case${n > 1 ? 's' : ''}</span><strong>${money(priceOf(n, 'pickup').items)}</strong></p>`).join('')}
      </div>`;
    // The buy buttons sit right under the picker, above the description.
    document.getElementById('packActions').appendChild(root.querySelector('.pdp-actions'));
  }

  const qtyInput = document.getElementById('qtyInput');
  const addBtn = document.getElementById('addToCartBtn');
  const checkoutBtn = document.getElementById('pdpCheckoutBtn');
  const stockText = document.getElementById('stockText');

  // Quantity picked on the page, never more than what's still available.
  const wantedQty = () => Math.min(Math.max(1, parseInt(qtyInput.value || '1', 10) || 1), Math.max(1, Cart.remaining(product.id)));

  // Re-syncs the stock label, buttons and quantity box with what's already in the cart.
  // Once every available unit is in the cart, this visitor sees the item as sold out.
  function refreshStock() {
    if (isSpecialOrder || !addBtn) return;
    const left = Cart.remaining(product.id);
    const out = soldOut || left <= 0;
    addBtn.disabled = out;
    checkoutBtn.disabled = out;
    addBtn.textContent = comingSoon ? 'Coming Soon' : out ? 'Sold Out' : addLabel;
    // Customers never see exact stock numbers: "Low stock" under 10, otherwise "In stock".
    stockText.innerHTML = soldOut ? soldOutLabel
      : out ? 'Sold out &mdash; every available unit is in your cart'
      : stockLabel;
    qtyInput.value = out ? 1 : wantedQty();
    if (pack) refreshPack();
  }

  // Redraws the picker: selected option, price of the typed quantity, and the "get a pack" nudge.
  function refreshPack() {
    const left = Cart.remaining(product.id);
    if ((choice === 'pack1' && left < size) || (choice === 'pack2' && left < size * 2)) choice = 'one';
    document.querySelectorAll('.pack-opt').forEach(el => {
      const key = el.dataset.key;
      const unavailable = (key === 'pack1' && left < size) || (key === 'pack2' && left < size * 2);
      el.classList.toggle('selected', key === choice);
      el.classList.toggle('unavailable', unavailable);
      el.querySelector('input').disabled = unavailable;
      el.querySelector('input').checked = key === choice;
    });
    document.getElementById('oneQtyRow').hidden = choice !== 'one';
    const n = wantedQty();
    const now = priceOf(n, 'ship');
    document.getElementById('price-one').textContent = money(choice === 'one' ? now.items : product.price);
    document.getElementById('sub-one').innerHTML = choice !== 'one' ? 'Shipping added at checkout'
      : !now.ok ? 'Too heavy to price shipping online. Text 650-248-2473, or pick up locally.'
      : now.ship ? `+ ${money(now.ship)} shipping = <b>${money(now.total)}</b> delivered`
      : 'Shipping included';
    const nudge = document.getElementById('packNudge');
    nudge.hidden = true;
    const next = Math.ceil(n / size) * size;
    if (choice !== 'one' || n === next || next > left || !now.ok) return;
    const bigger = priceOf(next, 'ship');
    if (!bigger.ok) return;
    const extra = Math.round((bigger.total - now.total) * 100) / 100;
    if (extra > 0 && n % size < size - 2) return;
    nudge.hidden = false;
    nudge.innerHTML = `<span>${extra <= 0 ? `${next} cases is cheaper: <b>${money(bigger.total)}</b>, shipping included.` : `Get ${next} cases for just <b>${money(extra)}</b> more, shipping included.`}</span>
      <button type="button" class="btn btn-secondary" data-next="${next}">Switch to ${next}</button>`;
  }

  if (pack) {
    document.getElementById('packBox').addEventListener('click', (e) => {
      const to = e.target.closest('[data-next]');
      if (to) {
        const next = Number(to.dataset.next);
        if (next === size) choice = 'pack1';
        else if (next === size * 2) choice = 'pack2';
        else qtyInput.value = next;
      }
      if (to || e.target.closest('#qtyInc, #qtyDec')) refreshStock();
    });
    document.getElementById('packBox').addEventListener('change', (e) => {
      if (e.target.name === 'packChoice') choice = e.target.value;
      refreshStock();
    });
  }

  // Puts the current selection in the cart; returns how many CASES were added.
  const addSelection = () => {
    if (!pack || choice === 'one') return Cart.add(product.id, wantedQty());
    return Cart.add(pack.id, choice === 'pack2' ? 2 : 1) * size;
  };

  document.getElementById('qtyInc')?.addEventListener('click', () => {
    qtyInput.value = Math.min(Math.max(1, parseInt(qtyInput.value || '1', 10) + 1), Math.max(1, Cart.remaining(product.id)));
  });
  document.getElementById('qtyDec')?.addEventListener('click', () => {
    qtyInput.value = Math.max(1, parseInt(qtyInput.value || '1', 10) - 1);
  });
  qtyInput?.addEventListener('change', () => { qtyInput.value = wantedQty(); });

  addBtn?.addEventListener('click', () => {
    const conflict = Cart.mixConflict(product.id);
    if (conflict) { showToast(conflict); return; }
    const added = addSelection();
    if (added) showToast(`Added ${added} × ${product.name} to cart`);
    refreshStock();
  });

  checkoutBtn?.addEventListener('click', () => {
    const conflict = Cart.mixConflict(product.id);
    if (conflict) { showToast(conflict); return; }
    addSelection();
    goToCheckout();
  });

  Cart.onChange(refreshStock);
  refreshStock();

  // "Notify me when it's back": emails you (through the same Formspree form as the order requests)
  // the customer's email and the product, so you can message them when it's restocked.
  const notifyForm = document.getElementById('notifyForm');
  notifyForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('notifyBtn');
    const msg = document.getElementById('notifyMsg');
    btn.disabled = true;
    btn.textContent = 'Sending…';
    try {
      const res = await fetch('https://formspree.io/f/moeqplrl', {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          _subject: `Notify me: ${product.name}`,
          'Request type': comingSoon ? 'Launch notification' : 'Back-in-stock notification',
          Product: product.name,
          'Product page': location.href,
          email: document.getElementById('notifyEmail').value,
          _gotcha: notifyForm.elements._gotcha.value
        })
      });
      if (!res.ok) throw new Error('failed');
      notifyForm.innerHTML = `<p style="margin:0;font-weight:600;">You're on the list.</p><p class="cart-note" style="text-align:left;margin:4px 0 0;">We'll email you when ${product.name} is ${comingSoon ? 'available' : 'back in stock'}.</p>`;
    } catch (err) {
      msg.textContent = 'Something went wrong. Please try again or text us at 650-248-2473.';
      msg.style.color = 'var(--accent)';
      btn.disabled = false;
      btn.textContent = 'Notify Me';
    }
  });

  // Related products
  const related = products.filter(p => !p.hidden && p.category === product.category && p.id !== product.id).slice(0, 4);
  if (related.length) {
    document.getElementById('relatedSection').style.display = 'block';
    Products.renderGrid(document.getElementById('relatedGrid'), related);
  }
})();
