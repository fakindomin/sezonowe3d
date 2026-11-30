    // sezonowe3d: Ręczne zamówienie, edycja zamówienia, szpule i ustawienia.
    // Zwykły skrypt wczytywany z index.html po kolei (js/config.js … js/products.js); zmienne i funkcje są wspólne dla wszystkich plików.

    // ==========================================
    // RĘCZNE ZAMÓWIENIE
    // ==========================================
    function openManualOrderModal() {
      manualOrderItems = [];
      document.getElementById('manual-customer-name').value = '';
      document.getElementById('manual-order-notes').value = '';

      fillProductSelects('manual');

      renderManualItemsList();
      document.getElementById('manual-order-modal').classList.remove('hidden');
    }

    function fillProductSelects(prefix) {
      const titleSelect = document.getElementById(`${prefix}-add-title`);
      titleSelect.innerHTML = getOrderableTitles()
        .map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)} (${getUnitPrice(t)} zł)</option>`)
        .join('');
      updateProductColorSelect(prefix);
    }

    function updateProductColorSelect(prefix) {
      const title = document.getElementById(`${prefix}-add-title`).value;
      const colors = [...getModelColors(title)];
      if (modelAllowsMix(title) && colors.length > 1) colors.push(MIX_COLOR);
      document.getElementById(`${prefix}-add-color`).innerHTML = colors
        .map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
        .join('');
    }

    // Pozycja zamówienia dodawana ręcznie (z ceną z cennika i wariantem zestawu)
    function buildOrderItem(title, color) {
      const item = { title, color, qty: 1, unitPrice: getUnitPrice(title) };
      if (title.startsWith('Zestaw Jesienny')) {
        item.isBundle = true;
        item.variant = title.includes('wiewiórką') ? 'Z wiewiórką' : 'Z liskiem';
      }
      return item;
    }

    function isBundleItem(item) {
      return !!(item.title && item.title.startsWith('Zestaw Jesienny'));
    }

    // Trzy listy kolorów dyń dla zestawu (w edycji i w zamówieniu ręcznym)
    function bundlePumpkinSelectsHtml(listName, index, item) {
      if (!isBundleItem(item)) return '';
      const current = getBundlePumpkinColors(item);
      const options = getModelColors('Dynia');
      return `
        <div class="w-full mt-1">
          <span class="block text-[10px] text-stone-500 mb-0.5">Kolory dyń w zestawie:</span>
          <div class="grid grid-cols-3 gap-1">
            ${current.map((color, slot) => `
              <select aria-label="Kolor dyni ${slot + 1}" onchange="setBundlePumpkinColor(${jsArg(listName)}, ${index}, ${slot}, this.value)" class="w-full text-[11px] bg-white border border-stone-300 rounded-md px-1 py-0.5">
                ${options.map(c => `<option value="${escapeHtml(c)}" ${c === color ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
              </select>
            `).join('')}
          </div>
        </div>
      `;
    }

    function setBundlePumpkinColor(listName, index, slot, color) {
      const list = listName === 'edit' ? currentEditingItems : manualOrderItems;
      const item = list[index];
      if (!item) return;
      const colors = [...getBundlePumpkinColors(item)];
      colors[slot] = color;
      item.pumpkinColors = colors;
      if (listName === 'edit') renderEditItemsList();
      else renderManualItemsList();
    }

    function closeManualOrderModal() {
      document.getElementById('manual-order-modal').classList.add('hidden');
      manualOrderItems = [];
    }

    function renderManualItemsList() {
      const container = document.getElementById('manual-items-list');
      container.innerHTML = '';

      if (manualOrderItems.length === 0) {
        container.innerHTML = `<span class="text-stone-400">Brak wybranych figurek. Wybierz poniżej i kliknij +.</span>`;
        return;
      }

      manualOrderItems.forEach((item, index) => {
        const row = document.createElement('div');
        row.className = "flex flex-wrap items-center justify-between py-1 border-b border-stone-200 last:border-0";
        row.innerHTML = `
          <div>
            <span class="font-bold text-stone-800">${escapeHtml(item.title)}</span>
            <span class="text-stone-500 text-[11px]">(${escapeHtml(item.color)})</span>
          </div>
          <div class="flex items-center gap-2">
            <div class="flex items-center border border-stone-300 rounded-lg bg-white px-1">
              <button type="button" onclick="changeManualItemQty(${index}, -1)" class="w-5 h-5 flex items-center justify-center font-bold text-stone-700">-</button>
              <span class="w-5 text-center font-bold">${escapeHtml(item.qty)}</span>
              <button type="button" onclick="changeManualItemQty(${index}, 1)" class="w-5 h-5 flex items-center justify-center font-bold text-stone-700">+</button>
            </div>
            <button type="button" onclick="removeManualItem(${index})" class="text-rose-600 font-bold p-1">✕</button>
          </div>
          ${bundlePumpkinSelectsHtml('manual', index, item)}
        `;
        container.appendChild(row);
      });
    }

    function addPositionToManualOrder() {
      const title = document.getElementById('manual-add-title').value;
      const color = document.getElementById('manual-add-color').value;

      const existing = isBundleItem({ title }) ? null : manualOrderItems.find(i => i.title === title && i.color === color);
      if (existing) {
        existing.qty += 1;
      } else {
        manualOrderItems.push(buildOrderItem(title, color));
      }
      renderManualItemsList();
    }

    function changeManualItemQty(index, delta) {
      manualOrderItems[index].qty = Math.max(1, manualOrderItems[index].qty + delta);
      renderManualItemsList();
    }

    function removeManualItem(index) {
      manualOrderItems.splice(index, 1);
      renderManualItemsList();
    }

    async function submitManualOrder() {
      const customer = document.getElementById('manual-customer-name').value.trim();
      if (!customer) {
        alert("Podaj imię, nick lub kontakt klienta!");
        return;
      }
      if (manualOrderItems.length === 0) {
        alert("Dodaj przynajmniej jedną figurkę do zamówienia!");
        return;
      }

      const notes = document.getElementById('manual-order-notes').value.trim();

      try {
        const { data: orderId, error } = await supabaseClient.rpc('place_order', {
          p_customer: customer,
          p_contact: "Zamówienie warsztatowe",
          p_notes: notes ? `[Ręczne] ${notes}` : "[Ręczne]",
          p_items: manualOrderItems
        });

        if (error) throw error;

        closeManualOrderModal();
        await fetchOrdersFromCloud();
        alert(`Zamówienie #ZAM-${orderId} zostało dodane do kolejki!`);
      } catch (err) {
        alert("Błąd dodawania zamówienia: " + err.message);
      }
    }

    // ==========================================
    // EDYCJA ZAMÓWIENIA
    // ==========================================
    function openEditOrderModal(orderId) {
      const order = cloudOrders.find(o => o.id === orderId);
      if (!order) return;

      currentEditingOrderId = orderId;
      const rawItems = getOrderItems(order);
      currentEditingItems = JSON.parse(JSON.stringify(rawItems));

      document.getElementById('edit-order-id-label').textContent = orderId;
      document.getElementById('edit-order-notes').value = order.notes || "";
      document.getElementById('edit-order-urgent').checked = !!order.urgent;

      fillProductSelects('edit');

      renderEditItemsList();
      document.getElementById('edit-order-modal').classList.remove('hidden');
    }

    function closeEditModal() {
      document.getElementById('edit-order-modal').classList.add('hidden');
      currentEditingOrderId = null;
      currentEditingItems = [];
    }

    function renderEditItemsList() {
      const container = document.getElementById('edit-items-list');
      container.innerHTML = "";

      if (currentEditingItems.length === 0) {
        container.innerHTML = `<span class="text-stone-400">Brak pozycji w zamówieniu.</span>`;
        return;
      }

      currentEditingItems.forEach((item, index) => {
        const row = document.createElement('div');
        row.className = "flex flex-wrap items-center justify-between py-1 border-b border-stone-200 last:border-0";
        row.innerHTML = `
          <div>
            <span class="font-bold text-stone-800">${escapeHtml(item.title)}</span>
            <span class="text-stone-500 text-[11px]">(${escapeHtml(item.color)})</span>
          </div>
          <div class="flex items-center gap-2">
            <div class="flex items-center border border-stone-300 rounded-lg bg-white px-1">
              <button type="button" onclick="changeEditItemQty(${index}, -1)" class="w-5 h-5 flex items-center justify-center font-bold text-stone-700">-</button>
              <span class="w-5 text-center font-bold">${escapeHtml(item.qty)}</span>
              <button type="button" onclick="changeEditItemQty(${index}, 1)" class="w-5 h-5 flex items-center justify-center font-bold text-stone-700">+</button>
            </div>
            <button type="button" onclick="removeEditItem(${index})" class="text-rose-600 font-bold p-1">✕</button>
          </div>
          ${bundlePumpkinSelectsHtml('edit', index, item)}
        `;
        container.appendChild(row);
      });
    }

    function changeEditItemQty(index, delta) {
      currentEditingItems[index].qty = Math.max(1, currentEditingItems[index].qty + delta);
      renderEditItemsList();
    }

    function removeEditItem(index) {
      currentEditingItems.splice(index, 1);
      renderEditItemsList();
    }

    function addPositionToEditOrder() {
      const title = document.getElementById('edit-add-title').value;
      const color = document.getElementById('edit-add-color').value;

      const existing = isBundleItem({ title }) ? null : currentEditingItems.find(i => i.title === title && i.color === color);
      if (existing) {
        existing.qty += 1;
      } else {
        currentEditingItems.push(buildOrderItem(title, color));
      }
      renderEditItemsList();
    }

    async function saveOrderEdits() {
      if (!currentEditingOrderId) return;
      if (currentEditingItems.length === 0) {
        alert("Zamówienie musi mieć przynajmniej jedną pozycję!");
        return;
      }

      const notes = document.getElementById('edit-order-notes').value;
      const urgent = document.getElementById('edit-order-urgent').checked;
      const order = cloudOrders.find(o => o.id === currentEditingOrderId);

      try {
        const { error } = await supabaseClient
          .from('orders')
          .update({
            items: currentEditingItems,
            notes: notes,
            urgent: urgent
          })
          .eq('id', currentEditingOrderId);

        if (error) throw error;

        // Odhaczone sztuki zostają; wracają na półkę tylko te usunięte z zamówienia
        const itemsChanged = order && JSON.stringify(getOrderItems(order)) !== JSON.stringify(currentEditingItems);
        const returned = itemsChanged ? remapPackingAfterEdit(order, currentEditingItems) : 0;
        if (returned > 0) {
          alert(`${returned} spakowanych szt. usunięto z zamówienia i wróciło na półkę.`);
        }

        closeEditModal();
        await fetchOrdersFromCloud();
      } catch (err) {
        alert("Błąd zapisu edycji: " + err.message);
      }
    }

    // ==========================================
    // SZPULE & USTAWIENIA
    // ==========================================
    function renderSpoolsView() {
      const spools = getSpools();
      const container = document.getElementById('spools-list-container');
      container.innerHTML = '';

      Object.entries(spools).forEach(([color, grams]) => {
        const isLow = grams <= 150;
        const row = document.createElement('div');
        row.className = `p-2.5 rounded-xl border flex justify-between items-center ${isLow ? 'bg-red-50 border-red-200' : 'bg-stone-50 border-stone-200'}`;
        row.innerHTML = `
          <div>
            <div class="font-bold text-stone-900 text-xs flex items-center gap-1">
              ${escapeHtml(color)} ${isLow ? '<span class="text-[9px] bg-red-600 text-white font-bold px-1 rounded">ZAMÓW</span>' : ''}
            </div>
            <div class="text-[11px] text-stone-500">Waga: <strong>${escapeHtml(grams)} g</strong></div>
          </div>
          <button onclick="resetSpool(${jsArg(color)})" class="px-2.5 py-1 rounded-lg bg-white border border-stone-300 text-stone-700 text-xs font-semibold">
            + Nowa (1000g)
          </button>
        `;
        container.appendChild(row);
      });
    }

    function resetSpool(color) {
      if (confirm(`Założono nową szpulę ${color} (1000g)?`)) {
        const spools = getSpools();
        spools[color] = 1000;
        saveSpools(spools);
        renderSpoolsView();
        updateHubStats();
      }
    }
