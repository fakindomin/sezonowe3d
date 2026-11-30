    // sezonowe3d: Płatności, rozliczenie filamentów, statystyki.
    // Zwykły skrypt wczytywany z index.html po kolei (js/config.js … js/products.js); zmienne i funkcje są wspólne dla wszystkich plików.

    // ==========================================
    // PŁATNOŚCI
    // ==========================================
    let paymentsCategory = 'unpaid';

    function switchPaymentsCategory(cat) {
      paymentsCategory = cat;
      const activeClass = "flex-1 px-3 py-1.5 rounded-lg bg-white text-stone-900 shadow-xs whitespace-nowrap";
      const inactiveClass = "flex-1 px-3 py-1.5 rounded-lg text-stone-600 hover:text-stone-900 whitespace-nowrap";
      document.getElementById('pay-btn-unpaid').className = cat === 'unpaid' ? activeClass : inactiveClass;
      document.getElementById('pay-btn-paid').className = cat === 'paid' ? activeClass : inactiveClass;
      renderPaymentsView();
    }

    function renderPaymentsView() {
      const orders = cloudOrders.filter(o => o.status !== "Anulowane");
      // Najstarsze nieopłacone na górze; zapłacone od ostatnio odhaczonych
      const unpaid = orders.filter(o => !o.paid_at)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const paid = orders.filter(o => o.paid_at)
        .sort((a, b) => new Date(b.paid_at) - new Date(a.paid_at));

      document.getElementById('count-unpaid').textContent = unpaid.length;
      document.getElementById('count-paid').textContent = paid.length;

      const list = paymentsCategory === 'unpaid' ? unpaid : paid;
      const sum = list.reduce((acc, o) => acc + getOrderTotal(o), 0);
      document.getElementById('payments-sum-label').textContent = paymentsCategory === 'unpaid' ? 'Pozostało do zebrania' : 'Zapłacone razem';
      document.getElementById('payments-sum').textContent = formatPLN(sum);

      const container = document.getElementById('payments-list');
      if (list.length === 0) {
        container.innerHTML = `<div class="p-6 text-center text-xs text-stone-400">${paymentsCategory === 'unpaid' ? 'Wszystko zapłacone!' : 'Brak zapłaconych zamówień.'}</div>`;
        return;
      }

      container.innerHTML = list.map(o => `
        <label class="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-stone-50">
          <input type="checkbox" ${o.paid_at ? 'checked' : ''} onchange="togglePaid(${jsArg(o.id)}, this.checked)" class="w-5 h-5 rounded accent-emerald-600 shrink-0">
          <span class="flex-1 min-w-0">
            <span class="block text-sm font-semibold text-stone-900 truncate">${escapeHtml(o.customer)}</span>
            <span class="block text-[10px] text-stone-400">#ZAM-${escapeHtml(o.id)}${o.status === 'Zrealizowane' ? ' · wydane' : ''}</span>
          </span>
          <span class="text-sm font-bold ${o.paid_at ? 'text-emerald-700' : 'text-stone-900'}">${formatPLN(getOrderTotal(o))}</span>
        </label>
      `).join('');
    }

    async function togglePaid(orderId, isPaid) {
      const order = cloudOrders.find(o => o.id === orderId);
      if (!order) return;
      const previous = order.paid_at;
      order.paid_at = isPaid ? new Date().toISOString() : null;
      renderPaymentsView();
      updateHubStats();

      const { error } = await supabaseClient
        .from('orders')
        .update({ paid_at: order.paid_at })
        .eq('id', orderId);

      if (error) {
        order.paid_at = previous;
        renderPaymentsView();
        updateHubStats();
        alert("Błąd zapisu płatności: " + error.message);
      }
    }

    // ==========================================
    // ROZLICZENIE FILAMENTÓW (osobny notatnik admina)
    // ==========================================
    let filamentPurchases = [];
    let filamentPayments = [];
    let editingPurchaseId = null;
    let editingPaymentId = null;

    function todayLocalISO() {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function formatDatePL(iso) {
      const [y, m, d] = String(iso || '').split('-');
      return y && m && d ? `${d}.${m}.${y}` : '';
    }

    function refreshFilamentLedgerIfVisible() {
      if (!document.getElementById('admin-tab-filaments').classList.contains('hidden')) fetchFilamentLedger();
    }

    async function fetchFilamentLedger() {
      const [purchases, payments] = await Promise.all([
        supabaseClient.from('filament_purchases').select('*').order('bought_on', { ascending: true }).order('id', { ascending: true }),
        supabaseClient.from('filament_payments').select('*').order('paid_on', { ascending: true }).order('id', { ascending: true })
      ]);
      if (purchases.error || payments.error) {
        alert('Błąd pobierania rozliczenia: ' + (purchases.error || payments.error).message);
        return;
      }
      // Po „Zeruj” liczą się tylko wpisy dodane od tej chwili (starsze zostają w bazie)
      const since = getCosts().filamentSince ? new Date(getCosts().filamentSince) : null;
      const fresh = row => !since || new Date(row.created_at) >= since;
      filamentPurchases = (purchases.data || []).filter(fresh);
      filamentPayments = (payments.data || []).filter(fresh);
      document.getElementById('fil-since-label').textContent = since
        ? `Od ${since.toLocaleDateString('pl-PL')} (nowy okres)`
        : 'Od początku';
      document.getElementById('fil-undo-reset').classList.toggle('hidden', !since);
      renderFilamentsView();
    }

    function resetFilamentLedger() {
      const bought = filamentPurchases.reduce((sum, p) => sum + Number(p.spools) * Number(p.unit_price), 0);
      const paid = filamentPayments.reduce((sum, p) => sum + Number(p.amount), 0);
      const balance = Math.round((bought - paid) * 100) / 100;
      const note = balance > 0 ? `\n\nUwaga: zostało ${formatPLN(balance)} do spłaty – po wyzerowaniu ta kwota nie będzie liczona.`
        : balance < 0 ? `\n\nUwaga: jest ${formatPLN(-balance)} nadpłaty – po wyzerowaniu nie będzie liczona.` : '';
      if (!confirm(`Wyzerować rozliczenie filamentów?\n\nOd teraz liczą się tylko nowe zakupy i wpłaty. Dotychczasowe wpisy zostają zapisane, a zerowanie można cofnąć przyciskiem „Pokaż wszystko”.${note}`)) return;
      saveCosts({ ...getCosts(), filamentSince: new Date().toISOString() });
      fetchFilamentLedger();
    }

    function undoFilamentReset() {
      if (!confirm('Cofnąć zerowanie i znowu pokazać wszystkie zakupy i wpłaty?')) return;
      const costs = getCosts();
      delete costs.filamentSince;
      saveCosts(costs);
      fetchFilamentLedger();
    }

    function renderFilamentsView() {
      const purchaseValue = p => Number(p.spools) * Number(p.unit_price);
      const bought = filamentPurchases.reduce((sum, p) => sum + purchaseValue(p), 0);
      const spools = filamentPurchases.reduce((sum, p) => sum + Number(p.spools), 0);
      const paid = filamentPayments.reduce((sum, p) => sum + Number(p.amount), 0);
      const balance = Math.round((bought - paid) * 100) / 100;

      document.getElementById('fil-sum-bought').textContent = formatPLN(bought);
      document.getElementById('fil-sum-spools').textContent = `${spools} ${spools === 1 ? 'szpula' : 'szpul'}`;
      document.getElementById('fil-sum-paid').textContent = formatPLN(paid);
      document.getElementById('fil-count-payments').textContent = `${filamentPayments.length} ${filamentPayments.length === 1 ? 'wpłata' : 'wpłat'}`;

      const label = document.getElementById('fil-balance-label');
      const value = document.getElementById('fil-balance');
      const box = document.getElementById('fil-balance-box');
      if (balance > 0) {
        box.className = 'p-3 rounded-2xl bg-stone-900 text-white';
        label.className = 'text-[10px] font-bold text-amber-300 uppercase block';
        label.textContent = 'Do spłaty';
        value.className = 'text-base font-bold text-amber-200 mt-0.5';
        value.textContent = formatPLN(balance);
      } else if (balance === 0) {
        box.className = 'p-3 rounded-2xl bg-emerald-600 text-white';
        label.className = 'text-[10px] font-bold text-emerald-100 uppercase block';
        label.textContent = 'Do spłaty';
        value.className = 'text-base font-bold text-white mt-0.5';
        value.textContent = 'Spłacone ✓';
      } else {
        box.className = 'p-3 rounded-2xl bg-sky-600 text-white';
        label.className = 'text-[10px] font-bold text-sky-100 uppercase block';
        label.textContent = 'Nadpłata';
        value.className = 'text-base font-bold text-white mt-0.5';
        value.textContent = formatPLN(-balance);
      }

      document.getElementById('fil-purchases-body').innerHTML = filamentPurchases.length === 0
        ? `<tr><td colspan="5" class="py-3 text-center text-stone-400">Brak zakupów.</td></tr>`
        : filamentPurchases.map(p => `
          <tr class="${p.id === editingPurchaseId ? 'bg-amber-50' : ''}">
            <td class="py-1.5 pr-2 whitespace-nowrap text-stone-500">${escapeHtml(formatDatePL(p.bought_on))}</td>
            <td class="py-1.5 pr-2 font-semibold text-stone-900">${escapeHtml(p.name)}</td>
            <td class="py-1.5 pr-2 text-right whitespace-nowrap">${escapeHtml(p.spools)} × ${formatPLN(Number(p.unit_price))}</td>
            <td class="py-1.5 pr-2 text-right whitespace-nowrap font-bold">${formatPLN(purchaseValue(p))}</td>
            <td class="py-1.5 text-right whitespace-nowrap">
              <button onclick="startEditFilamentPurchase(${Number(p.id)})" aria-label="Edytuj" class="px-1">✏️</button>
              <button onclick="deleteFilamentPurchase(${Number(p.id)})" aria-label="Usuń" class="px-1 text-rose-600 font-bold">✕</button>
            </td>
          </tr>
        `).join('');
      document.getElementById('fil-purchases-spools').textContent = `${spools} szt.`;
      document.getElementById('fil-purchases-total').textContent = formatPLN(bought);

      document.getElementById('fil-payments-body').innerHTML = filamentPayments.length === 0
        ? `<tr><td colspan="4" class="py-3 text-center text-stone-400">Brak wpłat.</td></tr>`
        : filamentPayments.map(p => `
          <tr class="${p.id === editingPaymentId ? 'bg-amber-50' : ''}">
            <td class="py-1.5 pr-2 whitespace-nowrap text-stone-500">${escapeHtml(formatDatePL(p.paid_on))}</td>
            <td class="py-1.5 pr-2 text-right whitespace-nowrap font-bold text-emerald-700">${formatPLN(Number(p.amount))}</td>
            <td class="py-1.5 pr-2 text-stone-600">${escapeHtml(p.note || '')}</td>
            <td class="py-1.5 text-right whitespace-nowrap">
              <button onclick="startEditFilamentPayment(${Number(p.id)})" aria-label="Edytuj" class="px-1">✏️</button>
              <button onclick="deleteFilamentPayment(${Number(p.id)})" aria-label="Usuń" class="px-1 text-rose-600 font-bold">✕</button>
            </td>
          </tr>
        `).join('');
      document.getElementById('fil-payments-total').textContent = formatPLN(paid);
    }

    function parseAmount(value) {
      return parseFloat(String(value).replace(',', '.'));
    }

    function resetFilamentPurchaseForm() {
      editingPurchaseId = null;
      document.getElementById('fil-purchase-date').value = todayLocalISO();
      document.getElementById('fil-purchase-name').value = '';
      document.getElementById('fil-purchase-spools').value = 1;
      document.getElementById('fil-purchase-price').value = '';
      document.getElementById('fil-purchase-form-title').textContent = '+ Dodaj zakup';
      document.getElementById('fil-purchase-save').textContent = '+ Dodaj';
      document.getElementById('fil-purchase-cancel').classList.add('hidden');
      renderFilamentsView();
    }

    function startEditFilamentPurchase(id) {
      const p = filamentPurchases.find(x => x.id === id);
      if (!p) return;
      editingPurchaseId = id;
      document.getElementById('fil-purchase-date').value = p.bought_on;
      document.getElementById('fil-purchase-name').value = p.name;
      document.getElementById('fil-purchase-spools').value = p.spools;
      document.getElementById('fil-purchase-price').value = Number(p.unit_price);
      document.getElementById('fil-purchase-form-title').textContent = '✏️ Edycja zakupu';
      document.getElementById('fil-purchase-save').textContent = 'Zapisz zmiany';
      document.getElementById('fil-purchase-cancel').classList.remove('hidden');
      renderFilamentsView();
      document.getElementById('fil-purchase-name').focus();
    }

    async function saveFilamentPurchase() {
      const row = {
        bought_on: document.getElementById('fil-purchase-date').value || todayLocalISO(),
        name: document.getElementById('fil-purchase-name').value.trim(),
        spools: parseInt(document.getElementById('fil-purchase-spools').value),
        unit_price: parseAmount(document.getElementById('fil-purchase-price').value)
      };
      if (!row.name) return alert('Wpisz nazwę filamentu.');
      if (!(row.spools >= 1)) return alert('Liczba szpul musi być co najmniej 1.');
      if (!(row.unit_price >= 0)) return alert('Wpisz cenę za szpulę.');

      const query = editingPurchaseId
        ? supabaseClient.from('filament_purchases').update(row).eq('id', editingPurchaseId)
        : supabaseClient.from('filament_purchases').insert([row]);
      const { error } = await query;
      if (error) return alert('Błąd zapisu zakupu: ' + error.message);
      resetFilamentPurchaseForm();
      fetchFilamentLedger();
    }

    async function deleteFilamentPurchase(id) {
      const p = filamentPurchases.find(x => x.id === id);
      if (!p || !confirm(`Usunąć zakup „${p.name}” (${formatPLN(Number(p.spools) * Number(p.unit_price))})?`)) return;
      const { error } = await supabaseClient.from('filament_purchases').delete().eq('id', id);
      if (error) return alert('Błąd usuwania: ' + error.message);
      if (editingPurchaseId === id) resetFilamentPurchaseForm();
      fetchFilamentLedger();
    }

    function resetFilamentPaymentForm() {
      editingPaymentId = null;
      document.getElementById('fil-payment-date').value = todayLocalISO();
      document.getElementById('fil-payment-amount').value = '';
      document.getElementById('fil-payment-note').value = '';
      document.getElementById('fil-payment-form-title').textContent = 'Oddałem:';
      document.getElementById('fil-payment-save').textContent = 'Zapisz wpłatę';
      document.getElementById('fil-payment-cancel').classList.add('hidden');
      renderFilamentsView();
    }

    function startEditFilamentPayment(id) {
      const p = filamentPayments.find(x => x.id === id);
      if (!p) return;
      editingPaymentId = id;
      document.getElementById('fil-payment-date').value = p.paid_on;
      document.getElementById('fil-payment-amount').value = Number(p.amount);
      document.getElementById('fil-payment-note').value = p.note || '';
      document.getElementById('fil-payment-form-title').textContent = '✏️ Edycja wpłaty';
      document.getElementById('fil-payment-save').textContent = 'Zapisz zmiany';
      document.getElementById('fil-payment-cancel').classList.remove('hidden');
      renderFilamentsView();
      document.getElementById('fil-payment-amount').focus();
    }

    async function saveFilamentPayment() {
      const row = {
        paid_on: document.getElementById('fil-payment-date').value || todayLocalISO(),
        amount: parseAmount(document.getElementById('fil-payment-amount').value),
        note: document.getElementById('fil-payment-note').value.trim() || null
      };
      if (!(row.amount > 0)) return alert('Wpisz kwotę wpłaty.');

      const query = editingPaymentId
        ? supabaseClient.from('filament_payments').update(row).eq('id', editingPaymentId)
        : supabaseClient.from('filament_payments').insert([row]);
      const { error } = await query;
      if (error) return alert('Błąd zapisu wpłaty: ' + error.message);
      resetFilamentPaymentForm();
      fetchFilamentLedger();
    }

    async function deleteFilamentPayment(id) {
      const p = filamentPayments.find(x => x.id === id);
      if (!p || !confirm(`Usunąć wpłatę ${formatPLN(Number(p.amount))} z ${formatDatePL(p.paid_on)}?`)) return;
      const { error } = await supabaseClient.from('filament_payments').delete().eq('id', id);
      if (error) return alert('Błąd usuwania: ' + error.message);
      if (editingPaymentId === id) resetFilamentPaymentForm();
      fetchFilamentLedger();
    }

    // ==========================================
    // STATYSTYKI & FINANSE
    // ==========================================
    // Zerowanie przychodu, kosztów i zysku: zamówienia i płatności zostają, liczymy od dziś
    function resetStats() {
      if (!confirm('Wyzerować przychód, koszty i zysk?\n\nOd teraz liczą się tylko płatności odhaczone od dziś. Zamówienia i historia płatności zostają, a zerowanie można cofnąć przyciskiem „Pokaż wszystko”.')) return;
      saveCosts({ ...getCosts(), statsSince: new Date().toISOString() });
      updateHubStats();
    }

    function undoStatsReset() {
      if (!confirm('Cofnąć zerowanie i znowu liczyć wszystko od początku?')) return;
      const costs = getCosts();
      delete costs.statsSince;
      saveCosts(costs);
      updateHubStats();
    }

    function updateHubStats() {
      const activeOrders = cloudOrders.filter(o => o.status !== "Zrealizowane" && o.status !== "Anulowane");
      document.getElementById('badge-active-orders').textContent = activeOrders.length;
      document.getElementById('badge-unpaid').textContent = cloudOrders.filter(o => o.status !== "Anulowane" && !o.paid_at).length;

      const progress = getPackingProgress();
      let missingPieces = 0;

      activeOrders.forEach(o => {
        const expanded = getExpandedOrderItems(o);
        expanded.forEach((item, idx) => {
          const checked = progress[`${o.id}:::${idx}`] || 0;
          missingPieces += Math.max(0, item.qty - checked);
        });
      });
      document.getElementById('badge-missing-parts').textContent = missingPieces;

      const shelf = getShelf();
      const totalShelfItems = Object.values(shelf).reduce((acc, qty) => acc + Math.max(0, qty || 0), 0);
      document.getElementById('badge-shelf-count').textContent = totalShelfItems;

      const specs = getSpecs();
      const costs = getCosts();

      let totalRevenue = 0;
      let totalPiecesCompleted = 0;
      let totalGramsPrinted = 0;
      let totalHoursPrinted = 0;

      // Po „Zeruj (nowy sezon)” liczą się tylko płatności od tego dnia
      const statsSince = costs.statsSince ? new Date(costs.statsSince) : null;
      document.getElementById('stat-since-label').textContent = statsSince
        ? `Od ${statsSince.toLocaleDateString('pl-PL')} (nowy sezon)`
        : 'Od początku';
      document.getElementById('stat-undo-reset').classList.toggle('hidden', !statsSince);

      cloudOrders.forEach(o => {
        // Liczą się tylko zamówienia odhaczone w Płatnościach jako zapłacone
        if (o.paid_at && o.status !== "Anulowane" && (!statsSince || new Date(o.paid_at) >= statsSince)) {
          const expanded = getExpandedOrderItems(o);

          totalRevenue += getOrderTotal(o, false);   // wysyłka to nie zarobek (opłata dla InPost)

          expanded.forEach(item => {
            const spec = specOf(specs, item.title) || { weight: 45, hours: 1.5 };
            totalPiecesCompleted += item.qty;
            totalGramsPrinted += spec.weight * item.qty;
            totalHoursPrinted += (spec.hours || 1.5) * item.qty;

            if (item.title === 'Dynia') {
              const stemSpec = specs['Ogonek dyni'] || { weight: 2, hours: 0.15 };
              totalGramsPrinted += stemSpec.weight * item.qty;
              totalHoursPrinted += stemSpec.hours * item.qty;
            }
          });
        }
      });

      const costFilament = totalGramsPrinted * (costs.filamentKg / 1000);
      const costEnergy = totalHoursPrinted * 0.11 * costs.energyKwh;
      const totalCosts = costFilament + costEnergy;
      const netProfit = totalRevenue - totalCosts;

      document.getElementById('stat-revenue').textContent = `${totalRevenue.toFixed(0)} zł`;
      document.getElementById('stat-completed-pieces').textContent = `${totalPiecesCompleted} szt.`;
      document.getElementById('stat-costs').textContent = `${totalCosts.toFixed(0)} zł`;
      document.getElementById('stat-cost-breakdown').textContent = `Plastik: ${costFilament.toFixed(0)}zł | Prąd: ${costEnergy.toFixed(0)}zł`;
      document.getElementById('stat-profit').textContent = `${netProfit.toFixed(0)} zł`;

      const spools = getSpools();
      const alertContainer = document.getElementById('spool-alert-container');
      alertContainer.innerHTML = '';
      let hasLowSpool = false;

      Object.entries(spools).forEach(([color, grams]) => {
        if (grams <= 150) {
          hasLowSpool = true;
          const alert = document.createElement('div');
          alert.className = 'p-2.5 bg-red-100 border border-red-300 text-red-900 rounded-xl text-xs flex items-center justify-between';
          alert.innerHTML = `
            <span>⚠️ <strong>Kończy się filament: ${escapeHtml(color)}!</strong> (${escapeHtml(grams)}g).</span>
            <button onclick="switchAdminTab('spools')" class="font-bold underline ml-2">Sprawdź</button>
          `;
          alertContainer.appendChild(alert);
        }
      });

      const badgeSpool = document.getElementById('badge-spool-alert');
      if (hasLowSpool) badgeSpool.classList.remove('hidden');
      else badgeSpool.classList.add('hidden');
    }
