/* Premium Acrylics 415 — order request page (no payment processing here).
 *
 * Submits to Formspree, a free form-to-email service — no backend code needed.
 * Setup: create a free form at https://formspree.io, then paste your form's
 * endpoint URL below in place of the placeholder. See README.md for full steps.
 */

const FORMSPREE_ENDPOINT = 'https://formspree.io/f/moeqplrl';

(async () => {
  const summaryEl = document.getElementById('orderSummary');
  const form = document.getElementById('orderForm');
  const submitBtn = document.getElementById('submitOrderBtn');
  const noteEl = document.getElementById('orderFormNote');

  const items = Cart.read();

  if (!items.length) {
    summaryEl.innerHTML = `<div class="empty-state">Your cart is empty. <a href="/shop.html" style="color:var(--accent);">Browse display cases →</a></div>`;
    form.style.display = 'none';
    return;
  }

  const products = await Products.all();
  // `let`: repriced when the customer picks "Local pick-up" (products with a "pickupPrice", see Products.cartTotals).
  let { lines: cartLines, subtotal } = Products.cartTotals(products, items);
  const lines = [];

  const rows = cartLines.map(l => {
    const p = l.product;
    const dealApplied = l.mixMatchApplied || l.lineTotal < p.price * l.qty;
    const dealText = l.mixMatchApplied
      ? `Mix &amp; match ${p.mixMatch.minQty}+ for ${Products.formatPrice(p.mixMatch.price)} each`
      : Products.dealLabel(p, l.qty);
    lines.push(`${l.qty} × ${p.name} (${Products.formatPrice(p.price)} each${dealApplied ? `, ${dealText} deal applied` : ''}) = ${Products.formatPrice(l.lineTotal)}`);
    return `
      <div class="cart-item" data-id="${p.id}">
        <img src="${p.image}" alt="${p.name}">
        <div>
          <p class="cart-item-name">${p.name}</p>
          <span class="cart-item-price">Qty ${l.qty} × ${Products.formatPrice(p.price)}${dealApplied ? ` &middot; ${dealText} deal applied` : ''}</span>
        </div>
        <div class="cart-item-total">${Products.formatPrice(l.lineTotal)}</div>
      </div>
    `;
  }).join('');

  summaryEl.innerHTML = `
    <h3 style="margin-top:0;">Your cart</h3>
    ${rows}
    <div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border);">
      <div class="cart-subtotal-row"><span>Items</span><span id="itemsSubtotalAmount">${Products.formatPrice(subtotal)}</span></div>
      <div class="cart-subtotal-row" id="discountRow" style="margin-top:6px;display:none;color:var(--accent);"><span id="discountRowLabel">Order discount</span><span id="discountRowAmount"></span></div>
      <div class="cart-subtotal-row" id="giftRow" style="margin-top:6px;display:none;color:var(--accent);"><span id="giftRowLabel">Free gift</span><span>$0.00</span></div>
      <div class="cart-subtotal-row" style="margin-top:6px;"><span id="shipRowLabel">Shipping</span><span id="shipRowAmount"></span></div>
      <div class="cart-subtotal-row" id="taxRow" style="margin-top:6px;display:none;"><span id="taxRowLabel">Sales tax</span><span id="taxRowAmount"></span></div>
      <div class="cart-subtotal-row" style="margin-top:10px;font-weight:700;"><span>Total</span><span id="orderTotalAmount"></span></div>
    </div>
    <p class="cart-note" id="shipRowNote" style="text-align:left;margin-top:10px;"></p>
    <p class="cart-note" id="labelHint" style="text-align:left;margin-top:6px;display:none;">Shipping too high? <a href="#deliveryLabel" id="labelHintLink" style="color:var(--accent);">Send your own shipping label instead</a> — Pirate Ship members save up to 60%.</p>
  `;
  // ---- Checkout add-on: up to 3 booster bundle cases at the add-on price (shipping not included) ----
  const addon = products.find(p => p.id === 'booster-bundle-addon');
  const addonBox = document.getElementById('addonOffer');
  if (addon && addonBox && !Products.isSoldOut(addon)) {
    const inCart = Cart.qtyOf(addon.id);
    const room = Math.min(addon.maxPerOrder || 3, inCart + Cart.remaining(addon.id));
    const regular = products.find(p => p.id === 'ascended-heros-booster-bundle');
    const pctOff = regular && regular.price > addon.price ? Math.round((1 - addon.price / regular.price) * 100) : 0;
    if (room > 0) {
      const opts = Array.from({ length: room + 1 }, (_, n) => `<option value="${n}"${n === inCart ? ' selected' : ''}>${n === 0 ? 'None' : `${n} &mdash; ${Products.formatPrice(addon.price * n)}`}</option>`).join('');
      addonBox.style.display = '';
      addonBox.innerHTML = `
        <h3 style="margin-top:0;">Add more display cases?</h3>
        <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;">
          <img src="${addon.image}" alt="" style="width:84px;height:84px;object-fit:cover;border-radius:8px;border:1px solid var(--border);">
          <div style="flex:1;min-width:200px;">
            <p style="margin:0;font-weight:600;">30th Anniversary Booster Bundle Display Case</p>
            <p class="cart-note" style="text-align:left;margin:4px 0 0;">Also fits Ascended Heroes. ${pctOff ? `<strong style="color:var(--accent);">Save ${pctOff}%</strong> vs. the regular ${Products.formatPrice(regular.price)} each. ` : ''}Add up to ${addon.maxPerOrder || 3} for ${Products.formatPrice(addon.price * (addon.maxPerOrder || 3))} (${Products.formatPrice(addon.price)} each). Shipping not included.</p>
          </div>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:0.85rem;">How many?
            <select id="addonQty" style="padding:8px;border-radius:8px;">${opts}</select>
          </label>
        </div>`;
      document.getElementById('addonQty').addEventListener('change', e => {
        Cart.setQty(addon.id, Number(e.target.value));
        if (Number(e.target.value) > 0 && !Cart.qtyOf(addon.id)) Cart.add(addon.id, Number(e.target.value));
        window.location.reload();
      });
    }
  }

  // ---- Case add-ons for TCG products: hidden products in data/products.json with "addOnForIds" ----
  // A case is offered only when one of the products it is for is in the cart, one case per product.
  // Anything left in the cart without its product is trimmed so the add-on price can't be used alone.
  const tcgBox = document.getElementById('tcgAddonOffer');
  const addOnProducts = products.filter(p => Array.isArray(p.addOnForIds));
  const countFor = ao => cartLines.filter(l => ao.addOnForIds.includes(l.product.id)).reduce((s, l) => s + l.qty, 0);
  let trimmedAddOns = false;
  for (const ao of addOnProducts) {
    const n = countFor(ao);
    if (Cart.qtyOf(ao.id) > n) { Cart.setQty(ao.id, n); trimmedAddOns = true; }
  }
  if (trimmedAddOns) { window.location.reload(); return; }
  if (tcgBox) {
    addOnProducts.forEach(ao => {
      const n = countFor(ao);
      if (n <= 0 || Products.isSoldOut(ao)) return;
      const have = Cart.qtyOf(ao.id);
      const room = Math.min(n, have + Cart.remaining(ao.id));
      if (room <= 0) return;
      const opts = Array.from({ length: room + 1 }, (_, i) => `<option value="${i}"${i === have ? ' selected' : ''}>${i === 0 ? 'None' : `${i} &mdash; ${Products.formatPrice(ao.price * i)}`}</option>`).join('');
      const card = document.createElement('div');
      card.className = 'contact-card';
      card.style.marginBottom = '24px';
      card.innerHTML = `
        <h3 style="margin-top:0;">${ao.offerTitle || 'Add an acrylic case?'}</h3>
        <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;">
          <img src="${ao.image}" alt="" style="width:84px;height:84px;object-fit:cover;border-radius:8px;border:1px solid var(--border);">
          <div style="flex:1;min-width:200px;">
            <p style="margin:0;font-weight:600;">${ao.offerName || ao.name}</p>
            <p class="cart-note" style="text-align:left;margin:4px 0 0;">Add a precision-fit, crystal-clear display case for ${Products.formatPrice(ao.price)} each, one per item in your order.</p>
          </div>
          <label style="display:flex;flex-direction:column;gap:4px;font-size:0.85rem;">How many?
            <select style="padding:8px;border-radius:8px;">${opts}</select>
          </label>
        </div>`;
      card.querySelector('select').addEventListener('change', e => {
        const v = Number(e.target.value);
        Cart.setQty(ao.id, v);
        if (v > 0 && !Cart.qtyOf(ao.id)) Cart.add(ao.id, v);
        window.location.reload();
      });
      tcgBox.appendChild(card);
    });
  }
  // ---- Delivery choice + shipping price (prices live in js/shipping.js) ----
  const pickupRadio = document.getElementById('deliveryPickup');
  const shipRadio = document.getElementById('deliveryShip');
  const labelRadio = document.getElementById('deliveryLabel');
  const shipQuote = Shipping.quote(cartLines, Products.flashShipOpts(cartLines));
  const shipWeightText = shipQuote.ok ? `about ${Products.formatWeight(shipQuote.weightOz)}` : '';

  if (shipQuote.ok) {
    document.getElementById('shipOptionText').innerHTML = shipQuote.fee === 0
      ? 'Ship to me &mdash; shipping included'
      : `Ship to me &mdash; ${Products.formatPrice(shipQuote.fee)} shipping (flat rate, ${shipWeightText})`;
  } else {
    // Too heavy (or a product has no weight): can't be priced online.
    document.getElementById('shipOptionText').innerHTML = `Ship to me &mdash; text us at ${Shipping.contactPhone} for a shipping quote`;
    shipRadio.disabled = true;
    shipRadio.closest('.delivery-option').style.opacity = '0.45';
    labelRadio.checked = true;
    labelRadio.dispatchEvent(new Event('change', { bubbles: true }));
  }

  const stateSelect = document.getElementById('shipState');
  Object.entries(Tax.states).forEach(([code, name]) => stateSelect.insertAdjacentHTML('beforeend', `<option value="${code}">${name}</option>`));

  const currentDelivery = () => pickupRadio.checked ? 'pickup' : labelRadio.checked ? 'ship-label' : 'ship';
  const currentState = () => stateSelect.value;
  // Alaska / Hawaii (Shipping.quoteStates): no online price, the buyer contacts us for it.
  const needsQuote = () => currentDelivery() === 'ship' && Shipping.needsQuote(currentState());
  const shippingFee = () => currentDelivery() === 'ship' && !needsQuote() && shipQuote.ok ? shipQuote.fee : 0;
  // Sales tax (rates + rules in js/tax.js): items only, rate follows the buyer's state (pick-up = home state).
  const taxPercent = () => Tax.rate(currentDelivery(), currentState());
  // Spend-more-save-more discount (tiers in js/products.js): off the items, before tax; shipping isn't discounted.
  let discount = Products.discountForLines(cartLines);

  // Grand-opening gift (settings in Products.promo): shown only while /api/promo-status says it is
  // still available. The real count is checked again by Square when the customer pays.
  const promo = Products.promo;
  const giftProduct = products.find(p => p.id === promo.giftProductId);
  let eligibleNow = Products.eligibleSubtotal(cartLines);
  let promoQualifies = promo.active && eligibleNow >= promo.minSpend;
  let promoAvailable = false;
  const taxAmount = () => Tax.cents(subtotal - discount.amount, currentDelivery(), currentState()) / 100;

  // Order-summary text for the emailed request (rebuilt on submit so it matches the delivery choice).
  const summaryLine = l => {
    const p = l.product;
    if (l.pickupPriceApplied) return `${l.qty} × ${p.name} (${Products.formatPrice(l.pickupUnit)} each, pick-up price) = ${Products.formatPrice(l.lineTotal)}`;
    const dealApplied = l.mixMatchApplied || l.lineTotal < p.price * l.qty;
    const dealText = l.mixMatchApplied
      ? `Mix & match ${p.mixMatch.minQty}+ for ${Products.formatPrice(p.mixMatch.price)} each`
      : Products.dealLabel(p, l.qty);
    return `${l.qty} × ${p.name} (${Products.formatPrice(p.price)} each${dealApplied ? `, ${dealText} deal applied` : ''}) = ${Products.formatPrice(l.lineTotal)}`;
  };

  // Some products cost a different amount at pick-up (data/products.json "pickupPrice"): reprice the cart
  // for the chosen delivery and refresh the line items, items subtotal, discount and gift eligibility.
  function repriceCart(d) {
    const t = Products.cartTotals(products, items, d);
    cartLines = t.lines;
    subtotal = t.subtotal;
    discount = Products.discountForLines(cartLines);
    eligibleNow = Products.eligibleSubtotal(cartLines);
    promoQualifies = promo.active && eligibleNow >= promo.minSpend;
    cartLines.forEach(l => {
      const row = summaryEl.querySelector(`.cart-item[data-id="${l.product.id}"]`);
      if (!row) return;
      row.querySelector('.cart-item-total').textContent = Products.formatPrice(l.lineTotal);
      const priceEl = row.querySelector('.cart-item-price');
      if (priceEl && !priceEl.dataset.orig) priceEl.dataset.orig = priceEl.innerHTML;
      if (priceEl) priceEl.innerHTML = l.pickupPriceApplied
        ? `Qty ${l.qty} × ${Products.formatPrice(l.pickupUnit)} &middot; Pick-up price`
        : priceEl.dataset.orig;
    });
    document.getElementById('itemsSubtotalAmount').textContent = Products.formatPrice(subtotal);
  }

  function updateTotals() {
    const d = currentDelivery();
    repriceCart(d);
    stateSelect.required = d !== 'pickup';
    document.getElementById('shipRowLabel').textContent = d === 'ship' ? 'Shipping' : d === 'ship-label' ? 'Shipping (your own label)' : 'Local pick-up';
    const quoteState = needsQuote();
    document.getElementById('shipRowAmount').textContent = quoteState ? 'Contact us' : d === 'ship' ? (shippingFee() === 0 ? 'Included' : Products.formatPrice(shippingFee())) : d === 'pickup' ? 'Free' : '$0.00';
    // No online payment for these states: hide the Square button and show how to reach us.
    document.getElementById('squareBlock').style.display = quoteState ? 'none' : '';
    document.getElementById('quoteNotice').style.display = quoteState ? '' : 'none';

    const pct = taxPercent();
    document.getElementById('taxRow').style.display = pct > 0 ? '' : 'none';
    if (pct > 0) {
      document.getElementById('taxRowLabel').textContent = `Sales tax (${pct}%)`;
      document.getElementById('taxRowAmount').textContent = Products.formatPrice(taxAmount());
    }
    document.getElementById('discountRow').style.display = discount.percent > 0 ? '' : 'none';
    if (discount.percent > 0) {
      document.getElementById('discountRowLabel').textContent = `Order discount (${discount.percent}% off)`;
      document.getElementById('discountRowAmount').textContent = '-' + Products.formatPrice(discount.amount);
    }
    document.getElementById('orderTotalAmount').textContent = Products.formatPrice(subtotal - discount.amount + shippingFee() + taxAmount()) + (quoteState ? ' + shipping' : '');

    const showGift = promoAvailable && promoQualifies && !!giftProduct;
    document.getElementById('giftRow').style.display = showGift ? '' : 'none';
    if (showGift) document.getElementById('giftRowLabel').textContent = `Free gift (${promo.title}): ${giftProduct.name}`;

    let note = (promoAvailable && !promoQualifies && giftProduct) ? `Spend ${Products.formatPrice(Math.round((promo.minSpend - eligibleNow) * 100) / 100)} more to get a free ${giftProduct.name} (${promo.title}, while available). ` : '';
    note += discount.next ? `Add ${Products.formatPrice(discount.next.toGo)} more to save ${discount.next.percent}% on your items. ` : '';
    note += quoteState
      ? `Contact us for the shipping cost to ${Tax.states[currentState()]}.`
      : d === 'ship'
      ? `Shipping is based on your order's weight (${shipWeightText}) and is paid with your order.`
      : d === 'ship-label' ? 'You buy the label yourself, so we charge nothing for shipping. See the box size and weight in that option.'
      : 'Pick-up is free.';
    if (Tax.enabled()) {
      note += d === 'pickup' ? (pct > 0 ? ' Sales tax applies to pick-up orders.' : '')
        : !currentState() ? ' Choose your state to see the sales tax for your order.'
        : pct > 0 ? ` Sales tax is based on your state (${Tax.states[currentState()]}).`
        : ` No sales tax is charged for ${Tax.states[currentState()]}.`;
    }
    document.getElementById('shipRowNote').textContent = note;
    document.getElementById('labelHint').style.display = (d === 'ship' && !quoteState && !labelRadio.disabled) ? '' : 'none';
  }
  [pickupRadio, shipRadio, labelRadio].forEach(r => r.addEventListener('change', updateTotals));
  stateSelect.addEventListener('change', updateTotals);
  document.getElementById('labelHintLink').addEventListener('click', e => {
    e.preventDefault();
    const box = labelRadio.closest('.delivery-option');
    box.click();
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  updateTotals();
  Products.promoStatus().then(s => { promoAvailable = !!s.available; updateTotals(); });
  // Box size + estimated weights to use when buying a label (the "send my own label" option).
  const labelDetails = document.getElementById('labelDetails');
  if (labelDetails) {
    const allKnown = cartLines.every(l => typeof l.product.weightOz === 'number');
    const rows = allKnown ? cartLines.map(l => `<li>${l.qty} &times; ${l.product.name} &mdash; about ${Products.formatWeight(l.product.weightOz)} each</li>`).join('') : '';
    const totalOz = allKnown ? cartLines.reduce((s, l) => s + l.product.weightOz * l.qty, 0) : 0;
    labelDetails.innerHTML = `
      <strong>Package size for your label:</strong> 16 &times; 12 &times; 12 in (our medium box &mdash; most orders ship in this).
      ${allKnown ? `
        <br><strong>Estimated weight:</strong> about ${Products.formatWeight(totalOz)} total for your order.
        <ul style="margin:6px 0 0 18px;padding:0;">${rows}</ul>
      ` : `<br><strong>Weight:</strong> text us at 650-248-2473 and we'll tell you what to enter.`}
      <br>Have a large order? Text us first and we'll confirm the box size.
    `;
  }

  // A pick-up-only product (data/products.json: "pickupOnly": true) can't be shipped, so
  // when one is in the cart the shipping options are turned off and pick-up is selected.
  const pickupOnlyNames = cartLines.filter(l => l.product.pickupOnly).map(l => l.product.name);
  const shipIncludedNames = cartLines.filter(l => l.product.shippingIncluded).map(l => l.product.name);
  if (pickupOnlyNames.length && !shipIncludedNames.length) {
    ['deliveryLabel', 'deliveryShip'].forEach(id => {
      const r = document.getElementById(id);
      r.disabled = true;
      r.closest('.delivery-option').style.opacity = '0.45';
    });
    const pickupRadio = document.getElementById('deliveryPickup');
    pickupRadio.checked = true;
    pickupRadio.dispatchEvent(new Event('change'));
    document.querySelector('.delivery-options').insertAdjacentHTML('beforebegin',
      `<p class="cart-note" style="text-align:left;margin-top:8px;color:var(--accent);">Local pick-up only: ${pickupOnlyNames.join(', ')} can't be shipped. Shipping options are off while it's in your cart.</p>`);
  }
  // Pre-orders ship later, so a cart that mixes one with in-stock items can't be paid for: say so and
  // turn the pay buttons off (the payment function refuses it too). Cart.mixConflict has the same rule.
  const preorderNames = cartLines.filter(l => l.product.preorder).map(l => l.product.name);
  const inStockNames = cartLines.filter(l => !l.product.preorder).map(l => l.product.name);
  if (preorderNames.length && inStockNames.length) {
    document.querySelector('.delivery-options').insertAdjacentHTML('beforebegin',
      `<p class="cart-note" style="text-align:left;margin-top:8px;color:#ff3b30;font-weight:700;">Pre-orders must be ordered on their own. Please remove ${preorderNames.join(', ')} or the other items from your cart, then check out again.</p>`);
    ['squarePayBtn', 'submitOrderBtn'].forEach(id => { const b = document.getElementById(id); if (b) b.disabled = true; });
  }
  // A shipping-included product (products.json: "shippingIncluded": true, e.g. the UPC 2-pack) has
  // its shipping built into the price, so it can only be SHIPPED: pick-up and own-label are turned
  // off while one is in the cart. If that can't work (pick-up-only item in the cart, or too heavy
  // to price), say so and block checkout instead of letting the customer pay for a bad order.
  if (shipIncludedNames.length) {
    const block = (msg) => {
      document.querySelector('.delivery-options').insertAdjacentHTML('beforebegin',
        `<p class="cart-note" style="text-align:left;margin-top:8px;color:var(--accent);">${msg}</p>`);
      ['squarePayBtn', 'submitOrderBtn'].forEach(id => { const b = document.getElementById(id); if (b) b.disabled = true; });
    };
    if (pickupOnlyNames.length) {
      block(`${pickupOnlyNames.join(', ')} is pick-up only, but ${shipIncludedNames.join(', ')} ships only. Please order them separately.`);
    } else if (!shipQuote.ok) {
      block(`This order is too heavy to price online. Text us at ${Shipping.contactPhone} for a shipping quote.`);
    } else {
      // Shipping-included items that also have a pick-up price (pickupPrice) can still be picked up.
      const pickupOk = cartLines.filter(l => l.product.shippingIncluded).every(l => typeof l.product.pickupPrice === 'number');
      labelRadio.disabled = true;
      labelRadio.closest('.delivery-option').style.opacity = '0.45';
      if (!pickupOk) {
        pickupRadio.disabled = true;
        pickupRadio.closest('.delivery-option').style.opacity = '0.45';
      }
      if (!pickupOk || labelRadio.checked) {
        shipRadio.checked = true;
        shipRadio.dispatchEvent(new Event('change', { bubbles: true }));
      }
      document.querySelector('.delivery-options').insertAdjacentHTML('beforebegin',
        `<p class="cart-note" style="text-align:left;margin-top:8px;color:var(--accent);">${shipIncludedNames.join(', ')} has shipping included, so it ships only${pickupOk ? ' or can be picked up locally' : ''}. ${pickupOk ? 'Your own shipping label isn\'t available for it.' : 'For pick-up or your own shipping label, choose the regular UPC case instead.'}</p>`);
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (FORMSPREE_ENDPOINT.includes('YOUR_FORM_ID')) {
      showToast?.('Order form isn\'t connected yet — see README.md to finish setup.');
      return;
    }

    const delivery = currentDelivery();
    const giftText = (promoAvailable && promoQualifies && giftProduct) ? `\nFREE GIFT (${promo.title}, while available): ${giftProduct.name}` : '';
    const discountText = discount.percent > 0 ? `\nOrder discount (${discount.percent}% off): -${Products.formatPrice(discount.amount)}` : '';
    const shippingText = needsQuote() ? `Shipping to ${Tax.states[currentState()]}: NOT PRICED - send the customer a shipping cost (${shipWeightText})`
      : delivery === 'ship' ? `Shipping (flat rate, ${shipWeightText}): ${Products.formatPrice(shippingFee())}`
      : delivery === 'ship-label' ? 'Shipping: customer will send their own label'
      : 'Local pick-up (no shipping)';
    repriceCart(delivery);
    const orderSummaryText = cartLines.map(summaryLine).join('\n');
    document.getElementById('orderSummaryField').value = `${orderSummaryText}${giftText}${discountText}\n${shippingText}`;
    document.getElementById('orderTotalField').value = Products.formatPrice(subtotal - discount.amount + shippingFee() + taxAmount());
    document.getElementById('taxField').value = taxPercent() > 0 ? `${taxPercent()}% = ${Products.formatPrice(taxAmount())}` : 'none';
    document.getElementById('shippingField').value = shippingText;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting…';

    try {
      const res = await fetch(FORMSPREE_ENDPOINT, {
        method: 'POST',
        headers: { 'Accept': 'application/json' },
        body: new FormData(form)
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.errors?.[0]?.message || 'Could not submit your order request.');
      }

      Cart.clear();
      window.location.href = '/checkout-success.html';
    } catch (err) {
      console.error(err);
      showToast?.(err.message || 'Something went wrong — please try again or text us at 650-248-2473.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Order Request';
    }
  });
})();
