    // sezonowe3d: Lista zamówień: rozbijanie pozycji, kategorie, pakowanie.
    // Zwykły skrypt wczytywany z index.html po kolei (js/config.js … js/products.js); zmienne i funkcje są wspólne dla wszystkich plików.

    // ==========================================
    // FUNKCJA ROZBIJAJĄCA POZYCJE (W TYM ZESTAW NA ELEMENTY)
    // ==========================================
    // Starsze zamówienia ze sklepu zapisywały opisowe nazwy produktów
    const LEGACY_TITLES = {
      'Dynia dekoracyjna': 'Dynia',
      'Lisek geometryczny': 'Lisek'
    };

    function getOrderItems(order) {
      const rawItems = Array.isArray(order.items) ? order.items : JSON.parse(order.items || '[]');
      rawItems.forEach(rememberCustomSpec);
      return rawItems.map(item => LEGACY_TITLES[item.title] ? { ...item, title: LEGACY_TITLES[item.title] } : item);
    }

    // Domyślne kolory dyń w zestawie; zamówienie może mieć własne (pumpkinColors)
    const BUNDLE_PUMPKIN_COLORS = ['Pomarańczowy', 'Zielony', 'Żółty'];

    function getBundlePumpkinColors(item) {
      const colors = item.pumpkinColors;
      if (Array.isArray(colors) && colors.length === 3 && colors.every(c => typeof c === 'string' && c)) {
        return colors;
      }
      return BUNDLE_PUMPKIN_COLORS;
    }

    // Kolor n-tej sztuki: przy „Mix kolorów” kolejno kolory produktu (start zależny od numeru zamówienia)
    function mixColorPicker(order, item, model) {
      if (item.color !== MIX_COLOR) return () => item.color;
      const colors = getModelColors(model).filter(c => c !== MIX_COLOR);
      if (!colors.length) return () => item.color;
      const start = (parseInt(order && order.id) || 0) % colors.length;
      return n => colors[(start + n) % colors.length];
    }

    function getExpandedOrderItems(order) {
      const rawItems = getOrderItems(order);
      const expanded = [];

      rawItems.forEach((item, rawIdx) => {
        if (item.title && item.title.startsWith('Zestaw Jesienny')) {
          const isFox = item.title.includes('lis') || (item.variant && item.variant.includes('lis'));
          const animalName = isFox ? 'Lisek' : 'Wiewiórka';

          const pumpkinColors = getBundlePumpkinColors(item);

          for (let q = 0; q < item.qty; q++) {
            pumpkinColors.forEach(color => {
              expanded.push({ title: 'Dynia', color, qty: 1, fromBundle: true });
            });
            expanded.push({ title: 'Taca', color: 'Biały', qty: 1, fromBundle: true });
            expanded.push({ title: animalName, color: 'Pomarańczowy', qty: 1, fromBundle: true });
          }
        } else if (SET_PIECES[item.title]) {
          // Komplet: każda sztuka kompletu osobno (do druku i pakowania)
          const set = SET_PIECES[item.title];
          const sets = Math.max(0, parseInt(item.qty) || 0);
          const colorOf = mixColorPicker(order, item, set.piece);
          for (let q = 0; q < sets * set.count; q++) {
            expanded.push({ title: set.piece, color: colorOf(q), qty: 1, fromBundle: true, setName: item.title, setRef: `${rawIdx}:${Math.floor(q / set.count)}` });
          }
        } else {
          // Każda sztuka to osobna pozycja na checkliście pakowania
          const pieces = Math.max(0, parseInt(item.qty) || 0);
          const colorOf = mixColorPicker(order, item, item.title);
          for (let q = 0; q < pieces; q++) {
            expanded.push({ ...item, color: colorOf(q), qty: 1 });
          }
        }
      });

      return expanded;
    }

    // ==========================================
    // TRZY KATEGORIE & KAFELKI
    // ==========================================
    function switchOrdersCategory(cat) {
      ordersActiveCategory = cat;
      const btnPending = document.getElementById('tab-btn-pending');
      const btnCompleted = document.getElementById('tab-btn-completed');
      const btnCanceled = document.getElementById('tab-btn-canceled');

      const activeClass = "flex-1 sm:flex-initial px-3 py-1.5 rounded-lg bg-white text-stone-900 shadow-xs whitespace-nowrap";
      const inactiveClass = "flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-stone-600 hover:text-stone-900 whitespace-nowrap";

      btnPending.className = cat === 'pending' ? activeClass : inactiveClass;
      btnCompleted.className = cat === 'completed' ? activeClass : inactiveClass;
      btnCanceled.className = cat === 'canceled' ? activeClass : inactiveClass;

      renderOrdersView();
    }

    function renderOrdersView() {
      const container = document.getElementById('orders-list-view');
      container.innerHTML = "";

      const shelf = getShelf();
      const progress = getPackingProgress();
      const now = new Date().getTime();

      // Do zrealizowania: pilne i najstarsze na górze (kolejność realizacji); pozostałe od najnowszych
      const pendingOrders = cloudOrders
        .filter(o => o.status !== "Zrealizowane" && o.status !== "Anulowane")
        .sort(compareByPriority);
      const completedOrders = cloudOrders.filter(o => o.status === "Zrealizowane");
      const canceledOrders = cloudOrders.filter(o => o.status === "Anulowane");

      document.getElementById('count-pending-orders').textContent = pendingOrders.length;
      document.getElementById('count-completed-orders').textContent = completedOrders.length;
      document.getElementById('count-canceled-orders').textContent = canceledOrders.length;

      let currentList = [];
      if (ordersActiveCategory === 'pending') currentList = pendingOrders;
      else if (ordersActiveCategory === 'completed') currentList = completedOrders;
      else currentList = canceledOrders;

      if (currentList.length === 0) {
        container.innerHTML = `<div class="p-8 text-center text-stone-400 bg-white rounded-2xl border border-stone-200">Brak zamówień w tej kategorii.</div>`;
        return;
      }

      currentList.forEach(order => {
        const expandedItems = getExpandedOrderItems(order);

        // Liczymy w jednostkach sprzedaży: komplet = 1 (gotowy, gdy gotowe są wszystkie jego sztuki), reszta = sztuki
        const avail = {};
        const units = new Map();
        expandedItems.forEach((item, idx) => {
          const packed = (progress[`${order.id}:::${idx}`] || 0) >= item.qty;
          const shelfKey = `${item.title}:::${item.color}`;
          if (avail[shelfKey] === undefined) avail[shelfKey] = shelf[shelfKey] || 0;
          let ready = packed;
          if (!ready && avail[shelfKey] >= item.qty) { avail[shelfKey] -= item.qty; ready = true; }
          const unitKey = item.setRef ? `set:${item.setRef}` : `piece:${idx}`;
          const u = units.get(unitKey) || { packed: true, ready: true };
          u.packed = u.packed && packed;
          u.ready = u.ready && ready;
          units.set(unitKey, u);
        });
        const totalPieces = units.size;
        const packedCount = [...units.values()].filter(u => u.packed).length;
        const readyOnShelfCount = [...units.values()].filter(u => u.ready).length;

        const isFullyPacked = packedCount >= totalPieces && totalPieces > 0;
        const canBeFullyPackedFromShelf = readyOnShelfCount >= totalPieces && totalPieces > 0;
        const hasSomeOnShelf = readyOnShelfCount > 0;

        const orderTime = order.created_at ? new Date(order.created_at).getTime() : 0;
        const isRecent = (now - orderTime) < (2 * 60 * 60 * 1000) && ordersActiveCategory === 'pending';

        let badgeHtml = '';
        let cardBorderClass = 'border-stone-200 bg-white';

        if (ordersActiveCategory === 'pending') {
          if (isFullyPacked) {
            badgeHtml = `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">✓ Spakowane w całości (${totalPieces}/${totalPieces})</span>`;
            cardBorderClass = 'border-emerald-300 bg-emerald-50/20';
          } else if (canBeFullyPackedFromShelf) {
            badgeHtml = `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-900 border border-emerald-300">🟢 Możliwe do skompletowania (${totalPieces}/${totalPieces})</span>`;
            cardBorderClass = 'border-emerald-200 bg-white';
          } else if (hasSomeOnShelf || packedCount > 0) {
            badgeHtml = `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">🟡 Częściowo na półce: ${readyOnShelfCount} z ${totalPieces}</span>`;
            cardBorderClass = 'border-amber-200 bg-white';
          } else {
            badgeHtml = `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-stone-100 text-stone-600 border border-stone-200">⚪ Brak na stanie (0/${totalPieces})</span>`;
          }
        } else if (ordersActiveCategory === 'completed') {
          badgeHtml = `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-stone-100 text-stone-500">Zrealizowane ✓</span>`;
          cardBorderClass = 'border-stone-200 bg-stone-50 opacity-80';
        } else {
          badgeHtml = `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200">Anulowane ✕</span>`;
          cardBorderClass = 'border-rose-200 bg-rose-50/30 opacity-85';
        }

        const rawItems = getOrderItems(order);
        const itemsSummary = rawItems.map((item, idx) => `
          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-stone-100 text-stone-700 border border-stone-200">
            • <strong>${escapeHtml(item.qty)}x</strong> ${escapeHtml(item.title)}${item.color && item.color !== 'Multikolor' ? ` <span class="text-stone-500">(${escapeHtml(item.color)})</span>` : ''}${isBundleItem(item) ? ` <span class="text-stone-500">· dynie: ${escapeHtml(getBundlePumpkinColors(item).join(', '))}</span>` : ''}${item.custom ? ` <button onclick="downloadCustomItem(${jsArg(order.id)}, ${idx})" title="Plik do Bambu Studio w wymiarach z zamówienia" class="ml-1 px-1.5 py-0.5 rounded-md bg-stone-900 text-white text-[10px] font-bold hover:bg-stone-700">⬇ 3MF</button>` : ''}
          </span>
        `).join(" ");
        const totalPill = order.paid_at
          ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white">Zapłacono: ${formatPLN(getOrderTotal(order))} ✓</span>`
          : `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-stone-900 text-white">Do zapłaty: ${formatPLN(getOrderTotal(order))}</span>`;

        let footerActions = '';
        if (ordersActiveCategory === 'pending') {
          footerActions = `
            <button onclick="openPackingModal(${jsArg(order.id)})" class="flex-1 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs">
              <span>📦 Spakuj / Rozbij zestaw</span>
            </button>
            <button onclick="openEditOrderModal(${jsArg(order.id)})" class="py-2.5 px-3 bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-700 rounded-xl text-xs font-semibold">
              ✏️
            </button>
          `;
        } else if (ordersActiveCategory === 'completed') {
          footerActions = `
            <span class="text-xs text-stone-400 font-medium">Zlecenie zakończone</span>
            <button onclick="deleteOrderPermanently(${jsArg(order.id)})" class="py-2 px-3 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-1 transition">
              <span>🗑️</span> <span>Usuń z bazy</span>
            </button>
          `;
        } else {
          footerActions = `
            <button onclick="restoreOrder(${jsArg(order.id)})" class="flex-1 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-xs">
              Przywróć zamówienie ↺
            </button>
            <button onclick="deleteOrderPermanently(${jsArg(order.id)})" class="py-2.5 px-3 bg-white hover:bg-rose-50 border border-rose-200 text-rose-600 rounded-xl text-xs font-semibold">
              Usuń trwale
            </button>
          `;
        }

        const card = document.createElement("div");
        if (order.urgent && ordersActiveCategory === 'pending') {
          cardBorderClass = cardBorderClass.replace(/border-\S+/, 'border-rose-500') + ' border-2';
        }
        card.className = `p-4 rounded-2xl border ${cardBorderClass} shadow-2xs hover:shadow-xs transition flex flex-col justify-between`;
        card.innerHTML = `
          <div>
            <div class="flex justify-between items-start">
              <div>
                <div class="flex items-center gap-1.5">
                  <span class="font-bold text-stone-900 text-sm">#ZAM-${escapeHtml(order.id)}</span>
                  ${order.urgent && ordersActiveCategory === 'pending' ? '<span class="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold uppercase">🚩 Pilne</span>' : ''}
                  ${isRecent ? '<span class="px-1.5 py-0.5 rounded bg-amber-500 text-stone-950 text-[10px] font-extrabold uppercase">Nowe</span>' : ''}
                </div>
                <span class="text-[11px] text-stone-500 block">📅 ${escapeHtml(formatOrderDate(order.created_at))}</span>
                <span class="font-semibold text-stone-800 text-xs">${escapeHtml(order.customer)}</span>
                <span class="text-xs text-stone-500 block">${escapeHtml(order.contact)}${order.email ? ` · <a href="mailto:${escapeHtml(order.email)}" class="underline">${escapeHtml(order.email)}</a>` : ''}</span>
              </div>
              ${badgeHtml}
            </div>

            ${order.notes ? `<div class="mt-2 text-xs bg-amber-50 border border-amber-200 rounded-xl p-2 text-amber-900">💬 ${escapeHtml(order.notes)}</div>` : ''}
            ${order.delivery === 'inpost' ? `
              <div class="mt-2 text-xs bg-sky-50 border border-sky-200 rounded-xl p-2 text-sky-950 space-y-1.5">
                <div>📦 <strong>Paczkomat ${escapeHtml(order.locker_code)}</strong>${order.locker_address ? ` · ${escapeHtml(order.locker_address)}` : ''}
                  <span class="block text-[10px] text-sky-800">Wysyłka ${formatPLN(Number(order.shipping_cost) || 0)} w kwocie · płatność BLIK z góry</span></div>
                <div class="flex flex-wrap gap-1">
                  <button onclick="copyText(${jsArg(order.locker_code)}, this)" class="px-2 py-1 rounded-lg bg-white border border-sky-300 font-semibold">📋 Kod</button>
                  <button onclick="copyText(${jsArg(order.contact)}, this)" class="px-2 py-1 rounded-lg bg-white border border-sky-300 font-semibold">📋 Telefon</button>
                  ${order.email ? `<button onclick="copyText(${jsArg(order.email)}, this)" class="px-2 py-1 rounded-lg bg-white border border-sky-300 font-semibold">📋 E-mail</button>` : ''}
                  <button onclick="copyText(${jsArg(order.customer)}, this)" class="px-2 py-1 rounded-lg bg-white border border-sky-300 font-semibold">📋 Imię i nazwisko</button>
                </div>
              </div>` : ''}

            <div class="mt-3 flex flex-wrap items-center gap-1">
              ${itemsSummary}
              ${totalPill}
            </div>
          </div>

          <div class="mt-4 pt-3 border-t border-stone-200/80 flex items-center justify-between gap-2">
            ${footerActions}
          </div>
        `;
        container.appendChild(card);
      });
    }

    // ==========================================
    // TRYB PAKOWANIA
    // ==========================================
    function openPackingModal(orderId) {
      currentPackingOrder = cloudOrders.find(o => o.id === orderId);
      if (!currentPackingOrder) return;

      document.getElementById('pack-modal-title').textContent = `#ZAM-${currentPackingOrder.id}`;
      document.getElementById('pack-modal-client').textContent = `${currentPackingOrder.customer} • ${currentPackingOrder.contact}`;

      const notesBox = document.getElementById('pack-modal-notes');
      if (currentPackingOrder.notes && currentPackingOrder.notes.trim() !== '') {
        notesBox.textContent = `Uwagi: ${currentPackingOrder.notes}`;
        notesBox.classList.remove('hidden');
      } else {
        notesBox.classList.add('hidden');
      }

      renderPackingChecklist();
      document.getElementById('packing-modal').classList.remove('hidden');
    }

    function closePackingModal() {
      document.getElementById('packing-modal').classList.add('hidden');
      currentPackingOrder = null;
      renderOrdersView();
      updateHubStats();
    }

    function renderPackingChecklist() {
      if (!currentPackingOrder) return;

      const container = document.getElementById('pack-modal-checklist');
      container.innerHTML = '';

      const shelf = getShelf();
      const progress = getPackingProgress();
      const expandedItems = getExpandedOrderItems(currentPackingOrder);

      let totalPieces = 0;
      let totalChecked = 0;

      const doneSets = new Set();
      expandedItems.forEach((item, itemIdx) => {
        // Komplety pakowane jako całość: jeden wiersz na komplet
        if (PACK_AS_SETS.includes(item.setName)) {
          totalPieces += item.qty;
          totalChecked += Math.min(item.qty, progress[`${currentPackingOrder.id}:::${itemIdx}`] || 0);
          if (doneSets.has(item.setRef)) return;
          doneSets.add(item.setRef);
          const idxs = expandedItems.map((it, i) => it.setRef === item.setRef ? i : -1).filter(i => i >= 0);
          const allDone = idxs.every(i => (progress[`${currentPackingOrder.id}:::${i}`] || 0) >= 1);
          const colors = [...new Set(idxs.map(i => expandedItems[i].color))];
          const onShelfSets = Math.min(...colors.map(c => Math.floor((shelf[`${item.title}:::${c}`] || 0) / idxs.filter(i => expandedItems[i].color === c).length)));
          const row = document.createElement('div');
          row.className = `p-3 rounded-2xl border transition ${allDone ? 'bg-emerald-50 border-emerald-300' : 'bg-stone-50 border-stone-200'}`;
          row.innerHTML = `
            <div class="flex justify-between items-center">
              <div>
                <span class="font-bold text-xs ${allDone ? 'text-emerald-950' : 'text-stone-900'}">${escapeHtml(item.setName)} (kpl)</span>
                <span class="text-[11px] text-stone-500 ml-1">(${escapeHtml(colors.join(', '))})</span>
                <span class="text-[10px] ml-2 px-1.5 py-0.5 rounded ${onShelfSets > 0 ? 'bg-emerald-100 text-emerald-800 font-bold' : 'bg-stone-200 text-stone-600'}">Półka: ${onShelfSets} kpl</span>
              </div>
              <button type="button" onclick="togglePackingSet(${jsArg(idxs.join(','))})"
                class="w-8 h-8 rounded-xl font-bold text-xs flex items-center justify-center transition ${allDone ? 'bg-emerald-600 text-white shadow-xs' : (onShelfSets > 0 ? 'bg-white border-2 border-emerald-400 text-emerald-800 hover:bg-emerald-50 cursor-pointer' : 'bg-stone-200 border border-stone-300 text-stone-400 opacity-60')}">
                ${allDone ? '✓' : 1}
              </button>
            </div>`;
          container.appendChild(row);
          return;
        }
        totalPieces += item.qty;
        const key = `${currentPackingOrder.id}:::${itemIdx}`;
        const currentChecked = progress[key] || 0;
        totalChecked += currentChecked;

        const shelfKey = `${item.title}:::${item.color}`;
        const onShelf = shelf[shelfKey] || 0;

        const isFullyDone = currentChecked >= item.qty;

        const row = document.createElement('div');
        row.className = `p-3 rounded-2xl border transition ${isFullyDone ? 'bg-emerald-50 border-emerald-300' : 'bg-stone-50 border-stone-200'}`;

        const isPieceChecked = currentChecked >= 1;
        const isAvailableToTake = (currentChecked === 0 && onShelf > 0);
        const isEnabled = isPieceChecked || isAvailableToTake;

        const buttonHtml = `
          <button type="button" 
            onclick="${isEnabled ? `togglePackingPiece(${itemIdx}, 1)` : `alertMissingOnShelf(${itemIdx})`}" 
            class="w-8 h-8 rounded-xl font-bold text-xs flex items-center justify-center transition ${isPieceChecked ? 'bg-emerald-600 text-white shadow-xs' : (isAvailableToTake ? 'bg-white border-2 border-emerald-400 text-emerald-800 hover:bg-emerald-50 cursor-pointer' : 'bg-stone-200 border border-stone-300 text-stone-400 opacity-60 cursor-not-allowed')}">
            ${isPieceChecked ? '✓' : 1}
          </button>
        `;

        row.innerHTML = `
          <div class="flex justify-between items-center">
            <div>
              <span class="font-bold text-xs ${isFullyDone ? 'text-emerald-950' : 'text-stone-900'}">${escapeHtml(item.title)}</span>
              <span class="text-[11px] text-stone-500 ml-1">(${escapeHtml(item.color)})</span>
              ${item.fromBundle && item.title !== 'Choinka-miseczka' ? '<span class="text-[9px] bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded ml-1 font-semibold">Zestaw</span>' : ''}
              <span class="text-[10px] ml-2 px-1.5 py-0.5 rounded ${onShelf > 0 ? 'bg-emerald-100 text-emerald-800 font-bold' : 'bg-stone-200 text-stone-600'}">Półka: ${onShelf} szt.</span>
            </div>
            ${buttonHtml}
          </div>
        `;
        container.appendChild(row);
      });

      document.getElementById('pack-modal-progress').textContent = `${totalChecked} / ${totalPieces} szt.`;

      const fulfillBtn = document.getElementById('pack-fulfill-btn');
      if (totalChecked >= totalPieces && totalPieces > 0) {
        fulfillBtn.disabled = false;
        fulfillBtn.className = "w-full py-3.5 rounded-2xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white shadow-md active:scale-[0.99] cursor-pointer";
        fulfillBtn.textContent = "Wydaj zamówienie ✓ (Wszystko spakowane)";
      } else {
        fulfillBtn.disabled = true;
        fulfillBtn.className = "w-full py-3.5 rounded-2xl font-bold text-xs bg-stone-200 text-stone-400 cursor-not-allowed";
        fulfillBtn.textContent = `Wydaj zamówienie (Spakowano: ${totalChecked}/${totalPieces})`;
      }
    }

    // Komplety, które w pakowaniu są jednym wierszem (na półce leżą jako sztuki)
    const PACK_AS_SETS = ['Reniferki'];

    // Pakowanie całego kompletu: zaznacza wszystkie jego sztuki (zdejmuje z półki) albo odznacza (odkłada)
    function togglePackingSet(idxCsv) {
      if (!currentPackingOrder) return;
      const idxs = String(idxCsv).split(',').map(Number);
      const progress = getPackingProgress();
      const shelf = getShelf();
      const items = getExpandedOrderItems(currentPackingOrder);
      const pkey = i => `${currentPackingOrder.id}:::${i}`;
      const allDone = idxs.every(i => (progress[pkey(i)] || 0) >= 1);
      if (allDone) {
        idxs.forEach(i => {
          progress[pkey(i)] = 0;
          const sk = `${items[i].title}:::${items[i].color}`;
          shelf[sk] = (shelf[sk] || 0) + 1;
        });
      } else {
        const need = {};
        idxs.filter(i => !(progress[pkey(i)] >= 1)).forEach(i => {
          const sk = `${items[i].title}:::${items[i].color}`;
          need[sk] = (need[sk] || 0) + 1;
        });
        const missing = Object.keys(need).find(sk => (shelf[sk] || 0) < need[sk]);
        if (missing) {
          alert(`Brak całego kompletu na półce: ${missing.replace(':::', ' (')})!`);
          return;
        }
        idxs.filter(i => !(progress[pkey(i)] >= 1)).forEach(i => {
          progress[pkey(i)] = 1;
          const sk = `${items[i].title}:::${items[i].color}`;
          shelf[sk] -= 1;
          if (shelf[sk] <= 0) delete shelf[sk];
        });
      }
      saveShelf(shelf);
      savePackingProgress(progress);
      renderPackingChecklist();
      updateHubStats();
    }

    function alertMissingOnShelf(itemIdx) {
      if (!currentPackingOrder) return;
      const item = getExpandedOrderItems(currentPackingOrder)[itemIdx];
      if (item) alert(`Brak na półce: najpierw wydrukuj ${item.title} (${item.color})!`);
    }

    function togglePackingPiece(itemIdx, pieceNumber) {
      if (!currentPackingOrder) return;
      const progress = getPackingProgress();
      const shelf = getShelf();
      const key = `${currentPackingOrder.id}:::${itemIdx}`;
      const current = progress[key] || 0;

      const expandedItems = getExpandedOrderItems(currentPackingOrder);
      const item = expandedItems[itemIdx];
      const shelfKey = `${item.title}:::${item.color}`;

      if (current >= pieceNumber) {
        progress[key] = pieceNumber - 1;
        shelf[shelfKey] = (shelf[shelfKey] || 0) + 1;
      } else {
        if ((shelf[shelfKey] || 0) <= 0) {
          alert(`Brak sztuk "${item.title} (${item.color})" na półce buforowej!`);
          return;
        }
        progress[key] = pieceNumber;
        shelf[shelfKey] = Math.max(0, (shelf[shelfKey] || 0) - 1);
        if (shelf[shelfKey] === 0) delete shelf[shelfKey];
      }

      saveShelf(shelf);
      savePackingProgress(progress);
      renderPackingChecklist();
      updateHubStats();
    }

    // Odkłada spakowane sztuki zamówienia z powrotem na półkę i zeruje jego postęp pakowania
    function releasePackedItems(order) {
      const progress = getPackingProgress();
      const shelf = getShelf();
      let returned = 0;

      getExpandedOrderItems(order).forEach((item, idx) => {
        const key = `${order.id}:::${idx}`;
        const packed = progress[key] || 0;
        if (packed > 0) {
          const shelfKey = `${item.title}:::${item.color}`;
          shelf[shelfKey] = (shelf[shelfKey] || 0) + packed;
          returned += packed;
        }
      });
      clearPackingProgress(order.id, progress);

      if (returned > 0) saveShelf(shelf);
      savePackingProgress(progress);
      return returned;
    }

    // Po edycji zamówienia przenosi odhaczone sztuki na nowe pozycje o tym samym tytule i kolorze.
    // Sztuki, które wypadły z zamówienia, wracają na półkę. Zwraca liczbę oddanych sztuk.
    function remapPackingAfterEdit(oldOrder, newItems) {
      const progress = getPackingProgress();
      const packedByProduct = {};

      getExpandedOrderItems(oldOrder).forEach((item, idx) => {
        const packed = progress[`${oldOrder.id}:::${idx}`] || 0;
        if (packed > 0) {
          const productKey = `${item.title}:::${item.color}`;
          packedByProduct[productKey] = (packedByProduct[productKey] || 0) + packed;
        }
      });
      clearPackingProgress(oldOrder.id, progress);

      getExpandedOrderItems({ items: newItems }).forEach((item, idx) => {
        const productKey = `${item.title}:::${item.color}`;
        if ((packedByProduct[productKey] || 0) > 0) {
          progress[`${oldOrder.id}:::${idx}`] = 1;
          packedByProduct[productKey]--;
        }
      });

      const shelf = getShelf();
      let returned = 0;
      Object.entries(packedByProduct).forEach(([productKey, left]) => {
        if (left > 0) {
          shelf[productKey] = (shelf[productKey] || 0) + left;
          returned += left;
        }
      });

      if (returned > 0) saveShelf(shelf);
      savePackingProgress(progress);
      return returned;
    }

    // Usuwa wpisy postępu pakowania danego zamówienia (po wydaniu, usunięciu lub edycji)
    function clearPackingProgress(orderId, progress) {
      Object.keys(progress).forEach(k => {
        if (k.startsWith(`${orderId}:::`)) delete progress[k];
      });
    }

    async function fulfillCurrentOrder() {
      if (!currentPackingOrder) return;

      const orderId = currentPackingOrder.id;
      const ok = await updateOrderStatus(orderId, 'Zrealizowane');
      if (!ok) return;

      const progress = getPackingProgress();
      clearPackingProgress(orderId, progress);
      savePackingProgress(progress);

      closePackingModal();
      switchOrdersCategory('completed');
      alert(`Zamówienie #ZAM-${orderId} zostało pomyślnie wydane i przeniesione do zrealizowanych!`);
    }

    async function cancelCurrentOrderFromModal() {
      if (!currentPackingOrder) return;

      const orderId = currentPackingOrder.id;
      if (!confirm(`Czy na pewno chcesz anulować zamówienie #ZAM-${orderId}?\nZlecenie zostanie przeniesione do kategorii Anulowane.`)) {
        return;
      }

      releasePackedItems(currentPackingOrder);

      closePackingModal();
      await updateOrderStatus(orderId, 'Anulowane');
      switchOrdersCategory('canceled');
    }

    async function restoreOrder(orderId) {
      if (confirm(`Czy przywrócić zamówienie #ZAM-${orderId} do kolejki do zrealizowania?`)) {
        await updateOrderStatus(orderId, 'W kolejce');
        switchOrdersCategory('pending');
      }
    }
