    // sezonowe3d: Planer stołu i półka buforowa.
    // Zwykły skrypt wczytywany z index.html po kolei (js/config.js … js/products.js); zmienne i funkcje są wspólne dla wszystkich plików.

    // ==========================================
    // PLANER STOŁU
    // ==========================================
    const STEM_SHELF_KEY = 'Ogonek dyni:::Brązowy';

    // Bieżący druk na drukarce (wspólny dla telefonów); pusty obiekt = drukarka wolna.
    // Stół może mieć kilka pozycji: { items: [{ title, color, qty, unitWeight, hours }], startedAt }
    function getPrintJob() {
      const job = readState('printjob');
      if (!job) return null;
      if (Array.isArray(job.items) && job.items.length > 0) return job;
      if (job.title) {
        // Starszy zapis: jeden model na stole
        const { title, color, qty, unitWeight, hours, startedAt } = job;
        return { items: [{ title, color, qty, unitWeight, hours }], startedAt };
      }
      return null;
    }

    function jobQty(job, title) {
      return job ? job.items.filter(i => i.title === title).reduce((sum, i) => sum + i.qty, 0) : 0;
    }
    function savePrintJob(job) {
      writeState('printjob', job || {});
    }

    // Półka na potrzeby planowania: to, co leży, plus sztuki właśnie drukowane
    function getPlanningShelf() {
      const shelf = getShelf();
      const job = getPrintJob();
      if (job) {
        job.items.filter(i => i.title !== 'Ogonek dyni').forEach(i => {
          const key = `${i.title}:::${i.color}`;
          shelf[key] = (shelf[key] || 0) + i.qty;
        });
      }
      return shelf;
    }

    // Data złożenia zamówienia, np. „9.11.2026, 21:15 · wczoraj”
    function formatOrderDate(iso) {
      if (!iso) return 'brak daty';
      const d = new Date(iso);
      if (isNaN(d)) return 'brak daty';
      const text = `${d.toLocaleDateString('pl-PL')}, ${d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}`;
      const days = Math.round((new Date(new Date().toDateString()) - new Date(d.toDateString())) / 86400000);
      const ago = days === 0 ? 'dziś' : days === 1 ? 'wczoraj' : days > 1 ? `${days} dni temu` : '';
      return ago ? `${text} · ${ago}` : text;
    }

    function formatJobTime(date) {
      const now = new Date();
      const time = date.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
      const dayDiff = Math.round((new Date(date.toDateString()) - new Date(now.toDateString())) / 86400000);
      if (dayDiff === 0) return time;
      if (dayDiff === 1) return `jutro ${time}`;
      return `${date.toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit' })} ${time}`;
    }

    function renderPrintJobBox() {
      const box = document.getElementById('batch-job-box');
      const job = getPrintJob();
      if (!job) {
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
      }
      const start = new Date(job.startedAt);
      const totalHours = job.items.reduce((sum, i) => sum + (i.hours || 0) * i.qty, 0);
      const totalGrams = job.items.reduce((sum, i) => sum + (i.unitWeight || 0) * i.qty, 0);
      const end = new Date(start.getTime() + totalHours * 3600000);
      box.classList.remove('hidden');
      box.innerHTML = `
        <span class="text-[10px] font-bold uppercase tracking-wider text-sky-700">🖨️ Na drukarce</span>
        <div>
          ${job.items.map(i => `
            <div class="text-base font-extrabold text-stone-900">${i.qty}× ${escapeHtml(i.title)} <span class="text-stone-500 font-bold">(${escapeHtml(i.color)})</span></div>
          `).join('')}
          <div class="text-[11px] text-stone-600 mt-0.5">start ${escapeHtml(formatJobTime(start))} · koniec ok. ${escapeHtml(formatJobTime(end))} · ~${totalGrams}g filamentu</div>
        </div>
        <div class="flex gap-2">
          <button onclick="openPrintResultModal()" class="flex-1 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold text-xs">Zakończono – wpisz wynik</button>
          <button onclick="cancelPrintJob()" class="py-2.5 px-3 bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-semibold text-xs">Anuluj druk</button>
        </div>
      `;
    }

    // Pozycje układanego stołu (tylko na tym telefonie, do chwili startu druku)
    let bedDraft = [];

    function getBedFill(items) {
      return items.reduce((sum, i) => sum + i.qty / getMaxOnBed(i.title), 0);
    }

    function addToBedDraft() {
      const title = document.getElementById('batch-select-model').value;
      const color = document.getElementById('batch-select-color').value;
      const qty = Math.min(getMaxOnBed(title), Math.max(1, parseInt(document.getElementById('batch-select-qty').value) || 1));
      const existing = bedDraft.find(i => i.title === title && i.color === color);
      if (existing) existing.qty += qty;
      else bedDraft.push({ title, color, qty });
      updateBatchBuilder();
    }

    function removeFromBedDraft(index) {
      bedDraft.splice(index, 1);
      updateBatchBuilder();
    }

    function renderBedDraft() {
      const specs = getSpecs();
      const list = document.getElementById('bed-draft-list');
      list.innerHTML = bedDraft.length === 0
        ? `<div class="text-stone-500">Stół jest pusty – wybierz model, kolor i liczbę, potem „+ Dodaj do stołu”.</div>`
        : bedDraft.map((i, idx) => `
          <div class="flex items-center justify-between gap-2">
            <span class="text-white font-bold">${i.qty}× ${escapeHtml(i.title)} <span class="text-stone-400 font-semibold">(${escapeHtml(i.color)})</span></span>
            <span class="flex items-center gap-2 shrink-0">
              <span class="text-[10px] text-stone-400">${Math.round(i.qty / getMaxOnBed(i.title) * 100)}% stołu</span>
              <button onclick="removeFromBedDraft(${idx})" aria-label="Usuń z stołu" class="text-rose-400 hover:text-rose-300 font-bold px-1">✕</button>
            </span>
          </div>
        `).join('');

      const fill = getBedFill(bedDraft);
      const pct = Math.round(fill * 100);
      const label = document.getElementById('bed-fill-label');
      const bar = document.getElementById('bed-fill-bar');
      label.textContent = pct > 100 ? `Zapełnienie: ${pct}% – za dużo na jeden stół!` : `Zapełnienie: ${pct}%`;
      label.className = `text-[11px] font-bold ${pct > 100 ? 'text-rose-400' : 'text-stone-300'}`;
      bar.style.width = `${Math.min(100, pct)}%`;
      bar.className = `h-full ${pct > 100 ? 'bg-rose-500' : 'bg-emerald-500'}`;

      const hours = bedDraft.reduce((sum, i) => sum + (specOf(specs, i.title)?.hours || 1.5) * i.qty, 0);
      const gramsByColor = {};
      bedDraft.forEach(i => {
        filamentShares(i.color, (specOf(specs, i.title)?.weight || 45) * i.qty).forEach(([c, g]) => {
          gramsByColor[c] = (gramsByColor[c] || 0) + g;
        });
      });
      document.getElementById('batch-calc-time').textContent = bedDraft.length ? `${hours.toFixed(1).replace('.', ',')} godz.` : '-';
      document.getElementById('batch-calc-grams').textContent = bedDraft.length
        ? Object.entries(gramsByColor).map(([c, g]) => `~${g}g ${c}`).join(', ')
        : '-';
    }

    function startPrintJob() {
      if (getPrintJob()) {
        alert('Najpierw zakończ bieżący druk.');
        return;
      }
      if (bedDraft.length === 0) {
        alert('Stół jest pusty – dodaj pozycje przyciskiem „+ Dodaj do stołu”.');
        return;
      }
      const specs = getSpecs();
      const items = bedDraft.map(i => {
        const spec = specOf(specs, i.title) || { weight: 45, hours: 1.5 };
        return { title: i.title, color: i.color, qty: i.qty, unitWeight: spec.weight, hours: spec.hours || 1.5 };
      });
      savePrintJob({ items, startedAt: new Date().toISOString() });
      bedDraft = [];
      renderBatcherView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Ręcznie wybrana ilość ogonków (null = domyślna); przetrwa odświeżenie widoku
    let stemQtyChoice = null;

    function clampStemQty(qty, max) {
      return Math.max(1, Math.min(max, parseInt(qty) || 1));
    }

    function getStemSpec() {
      return getSpecs()['Ogonek dyni'] || { weight: 2, hours: 0.15, maxOnBed: 40 };
    }

    function readStemQty() {
      const spec = getStemSpec();
      return clampStemQty(document.getElementById('stem-qty-input').value, Math.max(1, parseInt(spec.maxOnBed) || 40));
    }

    function updateStemCalc() {
      const spec = getStemSpec();
      const qty = readStemQty();
      document.getElementById('stem-calc-time').textContent = `${(qty * spec.hours).toFixed(1).replace('.', ',')} godz.`;
      document.getElementById('stem-calc-grams').textContent = `~${qty * spec.weight}g`;
      document.getElementById('stem-start-btn').textContent = `Rozpocznij druk ogonków (${qty} szt.) →`;
    }

    function onStemQtyInput() {
      const input = document.getElementById('stem-qty-input');
      if (input.value === '') return;
      stemQtyChoice = readStemQty();
      updateStemCalc();
    }

    function changeStemQty(delta) {
      const input = document.getElementById('stem-qty-input');
      input.value = clampStemQty((parseInt(input.value) || 0) + delta, parseInt(input.max) || 40);
      stemQtyChoice = parseInt(input.value);
      updateStemCalc();
    }

    function startStemPrintJob(qty) {
      if (getPrintJob()) {
        alert('Najpierw zakończ bieżący druk.');
        return;
      }
      const spec = getStemSpec();
      stemQtyChoice = null;
      savePrintJob({ items: [{ title: 'Ogonek dyni', color: 'Brązowy', qty, unitWeight: spec.weight, hours: spec.hours || 0.15 }], startedAt: new Date().toISOString() });
      renderBatcherView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function cancelPrintJob() {
      if (!confirm('Anulować bieżący druk?\nNic nie zostanie zapisane na półce ani w szpulach.\n\nJeśli druk był przerwany w trakcie, wybierz raczej „Zakończono” i wpisz 0 udanych – wtedy odliczy się zużyty filament.')) return;
      savePrintJob(null);
      renderBatcherView();
    }

    function closePrintResultModal() {
      document.getElementById('print-result-modal').classList.add('hidden');
      activeBatchPayload = null;
    }

    // Kolory, w których dany model jest w ofercie
    function modelAllowsMix(title) {
      const row = catalogRows.find(r => r.kind === 'simple' &&
        ((r.stock_name || r.title) === title || (r.variants || []).some(v => v.stockName === title)));
      return !!(row && row.allow_mix);
    }

    function getModelColors(model) {
      if (model.startsWith('Zestaw Jesienny')) return ['Multikolor'];
      if (model === 'Taca') return ['Biały'];
      if (model === 'Ogonek dyni') return ['Brązowy'];
      const row = catalogRows.find(r => r.kind === 'simple' &&
        ((r.stock_name || r.title) === model || r.set_piece === model || (r.variants || []).some(v => v.stockName === model)));
      if (row && row.colors.length) return row.colors;

      for (const season of Object.values(CATALOG)) {
        const product = season.products.find(p => (p.stockName || p.title) === model ||
          (SET_PIECES[p.stockName || p.title] || {}).piece === model);
        if (!product) continue;
        if (product.hasColors) return product.colors.map(c => c.name);
        return [product.defaultColor || 'Pomarańczowy'];
      }
      return Object.keys(DEFAULT_SPOOLS).filter(c => c !== 'Brązowy');
    }

    function getMaxOnBed(model) {
      const spec = specOf(getSpecs(), model) || {};
      return Math.max(1, parseInt(spec.maxOnBed) || 8);
    }

    // Brakujące sztuki z aktywnych zamówień (bez spakowanych), klucz "tytuł:::kolor"
    function getMissingFromOrders() {
      const progress = getPackingProgress();
      const missing = {};
      cloudOrders
        .filter(o => o.status !== "Zrealizowane" && o.status !== "Anulowane")
        .forEach(order => {
          getExpandedOrderItems(order).forEach((item, idx) => {
            const needed = Math.max(0, item.qty - (progress[`${order.id}:::${idx}`] || 0));
            if (needed > 0) {
              const key = `${item.title}:::${item.color}`;
              missing[key] = (missing[key] || 0) + needed;
            }
          });
        });
      return missing;
    }

    // Braki do druku: półka jest przydzielana najpierw najstarszym zamówieniom,
    // a każda brakująca sztuka pamięta zamówienie, które na nią czeka
    function getPrintQueue() {
      const progress = getPackingProgress();
      const pool = getPlanningShelf();
      const missing = {};       // "tytuł:::kolor" -> [{ orderId, createdAt }] od najstarszych
      const orderMissing = {};  // orderId -> { "tytuł:::kolor": liczba brakujących }

      cloudOrders
        .filter(o => o.status !== "Zrealizowane" && o.status !== "Anulowane")
        .sort(compareByPriority)
        .forEach(order => {
          getExpandedOrderItems(order).forEach((item, idx) => {
            const needed = Math.max(0, item.qty - (progress[`${order.id}:::${idx}`] || 0));
            const key = `${item.title}:::${item.color}`;
            for (let i = 0; i < needed; i++) {
              if ((pool[key] || 0) > 0) {
                pool[key]--;
                continue;
              }
              (missing[key] = missing[key] || []).push({ orderId: order.id, createdAt: order.created_at, urgent: !!order.urgent });
              orderMissing[order.id] = orderMissing[order.id] || {};
              orderMissing[order.id][key] = (orderMissing[order.id][key] || 0) + 1;
            }
          });
        });
      return { missing, orderMissing };
    }

    // Propozycje stołów: liczy się zapełnienie stołu (0–1) plus czas czekania najstarszego
    // zamówienia; tydzień czekania jest wart tyle co pełny stół, więc nic nie utknie
    function getBedSuggestions() {
      const { missing, orderMissing } = getPrintQueue();
      const now = Date.now();

      return Object.entries(missing).map(([key, pieces]) => {
        const [title, color] = key.split(':::');
        const maxOnBed = getMaxOnBed(title);
        const count = Math.min(maxOnBed, pieces.length);
        const oldestTime = Math.min(...pieces.map(p => new Date(p.createdAt).getTime()));
        const oldestDays = Math.max(0, (now - oldestTime) / 86400000);
        const fill = count / maxOnBed;
        const urgentPieces = pieces.filter(p => p.urgent).length;

        // Zamówienia, którym ten stół dostarczy wszystkie brakujące sztuki
        const coveredByOrder = {};
        pieces.slice(0, count).forEach(p => { coveredByOrder[p.orderId] = (coveredByOrder[p.orderId] || 0) + 1; });
        const completes = Object.entries(coveredByOrder).filter(([orderId, n]) => {
          const orderKeys = orderMissing[orderId];
          return Object.keys(orderKeys).length === 1 && orderKeys[key] === n;
        }).length;

        return {
          title, color, count, maxOnBed, fill, oldestDays, completes, urgentPieces,
          totalMissing: pieces.length,
          // Pilne zamówienie zawsze wygrywa z resztą
          score: (urgentPieces > 0 ? 1000 : 0) + fill + oldestDays / 7
        };
      }).sort((a, b) => b.score - a.score);
    }

    function formatWaitingDays(days) {
      const d = Math.floor(days);
      if (d < 1) return 'od dziś';
      return d === 1 ? '1 dzień' : `${d} dni`;
    }

    function renderBedSuggestions() {
      const box = document.getElementById('batch-suggest-box');
      const suggestions = getBedSuggestions();

      if (suggestions.length === 0) {
        box.innerHTML = `
          <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Proponowany następny stół</span>
          <div class="text-xs text-stone-500">${getPrintJob() ? 'Po bieżącym druku nic więcej nie trzeba drukować.' : 'Wszystkie zamówienia mają już wydrukowane sztuki. Nic nie trzeba drukować.'}</div>
        `;
        return;
      }

      const describe = (sug) => [
        sug.urgentPieces > 0 ? `🚩 pilne: ${sug.urgentPieces} szt.` : '',
        `stół ${sug.count}/${sug.maxOnBed} (${Math.round(sug.fill * 100)}%)`,
        `najstarsze czeka ${formatWaitingDays(sug.oldestDays)}`,
        sug.completes > 0 ? `dokończy ${sug.completes} zam.` : '',
        sug.totalMissing > sug.count ? `zostanie ${sug.totalMissing - sug.count} szt. na kolejny stół` : ''
      ].filter(Boolean).join(' · ');

      const top = suggestions[0];
      const others = suggestions.slice(1, 4);

      box.innerHTML = `
        <div class="flex justify-between items-center">
          <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Proponowany następny stół</span>
          <span class="text-[10px] text-stone-400">najstarsze zamówienia + pełny stół</span>
        </div>
        <div>
          <div class="text-lg font-extrabold text-stone-900">${top.count}× ${escapeHtml(top.title)} <span class="text-stone-500 font-bold">(${escapeHtml(top.color)})</span></div>
          <div class="text-[11px] text-stone-500 mt-0.5">${escapeHtml(describe(top))}</div>
        </div>
        <div class="flex gap-2">
          <button onclick="setupBed(${jsArg(top.title)}, ${jsArg(top.color)}, ${top.count})" class="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs">
            Ustaw ten stół (${top.count} szt.)
          </button>
          ${top.count < top.maxOnBed ? `
            <button onclick="setupBed(${jsArg(top.title)}, ${jsArg(top.color)}, ${top.maxOnBed})" class="flex-1 py-2.5 bg-white border border-emerald-500 text-emerald-800 hover:bg-emerald-50 rounded-xl font-bold text-xs">
              Pełny stół: ${top.maxOnBed} szt. (+${top.maxOnBed - top.count} na zapas)
            </button>` : ''}
        </div>
        ${others.length > 0 ? `
          <div class="pt-2 border-t border-stone-100 space-y-1.5">
            <div class="text-[10px] font-bold uppercase tracking-wider text-stone-400">Potem</div>
            ${others.map(sug => `
              <div class="flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-xs font-bold text-stone-800">${sug.count}× ${escapeHtml(sug.title)} <span class="text-stone-500 font-semibold">(${escapeHtml(sug.color)})</span></div>
                  <div class="text-[10px] text-stone-400 leading-snug">${escapeHtml(describe(sug))}</div>
                </div>
                <button onclick="setupBed(${jsArg(sug.title)}, ${jsArg(sug.color)}, ${sug.count}, false)" class="shrink-0 px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 border border-stone-300 rounded-lg text-[11px] font-semibold">+ Dodaj do stołu</button>
              </div>
            `).join('')}
          </div>` : ''}
      `;
    }

    // Wypełnia panel operatora wybraną pozycją: replace = nowy stół, inaczej dokłada do układanego
    function setupBed(title, color, qty, replace = true) {
      if (replace) bedDraft = [];
      const existing = bedDraft.find(i => i.title === title && i.color === color);
      if (existing) existing.qty += qty;
      else bedDraft.push({ title, color, qty });

      const modelSel = document.getElementById('batch-select-model');
      if (![...modelSel.options].some(o => o.value === title)) {
        modelSel.add(new Option(title, title));
      }
      modelSel.value = title;
      onBatchModelChange();

      const colorSel = document.getElementById('batch-select-color');
      if (![...colorSel.options].some(o => o.value === color)) {
        colorSel.add(new Option(color, color));
      }
      colorSel.value = color;
      document.getElementById('batch-select-qty').value = Math.min(qty, getMaxOnBed(title));
      updateBatchBuilder();
      document.getElementById('batch-builder').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function initBatchBuilderSelectors() {
      const modelSel = document.getElementById('batch-select-model');
      if (modelSel && modelSel.options.length === 0) {
        modelSel.innerHTML = Object.keys(DEFAULT_SPECS).filter(t => t !== 'Ogonek dyni').map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
        onBatchModelChange();
      } else {
        updateBatchBuilder();
      }
    }

    function onBatchModelChange() {
      const model = document.getElementById('batch-select-model').value || 'Dynia';
      const colorSel = document.getElementById('batch-select-color');
      const previousColor = colorSel.value;
      const colors = getModelColors(model);
      colorSel.innerHTML = colors.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
      if (colors.includes(previousColor)) colorSel.value = previousColor;

      // Domyślnie pełny stół
      document.getElementById('batch-select-qty').value = getMaxOnBed(model);
      updateBatchBuilder();
    }

    function updateBatchBuilder() {
      const model = document.getElementById('batch-select-model').value || 'Dynia';
      const color = document.getElementById('batch-select-color').value;
      const qtyInput = document.getElementById('batch-select-qty');
      const maxOnBed = getMaxOnBed(model);
      qtyInput.max = maxOnBed;

      let qty = parseInt(qtyInput.value) || 1;
      if (qty > maxOnBed) {
        qty = maxOnBed;
        qtyInput.value = maxOnBed;
      }

      renderBedDraft();

      const startBtn = document.getElementById('batch-start-btn');
      const draftPieces = bedDraft.reduce((sum, i) => sum + i.qty, 0);
      if (getPrintJob()) {
        startBtn.disabled = true;
        startBtn.textContent = 'Najpierw zakończ bieżący druk';
        startBtn.className = 'w-full py-3 bg-stone-700 text-stone-400 font-bold rounded-xl text-xs cursor-not-allowed';
      } else if (draftPieces === 0) {
        startBtn.disabled = true;
        startBtn.textContent = 'Dodaj pozycje do stołu';
        startBtn.className = 'w-full py-3 bg-stone-700 text-stone-400 font-bold rounded-xl text-xs cursor-not-allowed';
      } else {
        startBtn.disabled = false;
        startBtn.textContent = `Rozpocznij druk stołu (${draftPieces} szt.) →`;
        startBtn.className = 'w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition shadow-md';
      }

      // Podpowiedź: ile brakuje do zamówień po uwzględnieniu półki
      const key = `${model}:::${color}`;
      const toPrint = Math.max(0, (getMissingFromOrders()[key] || 0) - (getPlanningShelf()[key] || 0));
      const hint = document.getElementById('batch-calc-hint');
      if (toPrint > 0) {
        const fullBeds = Math.floor(toPrint / maxOnBed);
        const rest = toPrint % maxOnBed;
        const beds = [...Array(fullBeds).fill(maxOnBed), ...(rest ? [rest] : [])];
        hint.textContent = `Do zamówień brakuje ${toPrint} szt. (${model}, ${color}) → ${beds.length} ${beds.length === 1 ? 'stół' : 'stoły'}: ${beds.join(' + ')} (maks. ${maxOnBed} na stół).`;
      } else {
        hint.textContent = `Zamówienia nie potrzebują więcej: ${model} (${color}). Maks. ${maxOnBed} na stół.`;
      }
    }

    function openPrintResultModal() {
      const job = getPrintJob();
      if (!job) return;

      activeBatchPayload = {
        items: job.items.map(i => ({ ...i, actualQty: i.qty })),
        startedAt: job.startedAt
      };

      const container = document.getElementById('print-result-items');
      container.innerHTML = activeBatchPayload.items.map((i, idx) => `
        <div class="flex justify-between items-center p-3 bg-stone-100 rounded-xl">
          <div>
            <div class="font-bold text-stone-900">${escapeHtml(i.title)} (${escapeHtml(i.color)})</div>
            <div class="text-[11px] text-stone-500">Planowano: ${i.qty} szt.</div>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold text-stone-700">Udane:</span>
            <div class="flex items-center border border-stone-300 rounded-lg bg-white px-1">
              <button onclick="changeCustomResultQty(${idx}, -1)" class="w-6 h-6 font-bold text-stone-700">-</button>
              <span id="custom-result-qty-label-${idx}" class="w-6 text-center font-bold">${i.qty}</span>
              <button onclick="changeCustomResultQty(${idx}, 1)" class="w-6 h-6 font-bold text-stone-700">+</button>
            </div>
          </div>
        </div>
      `).join('');

      document.getElementById('print-result-modal').classList.remove('hidden');
    }

    function changeCustomResultQty(idx, delta) {
      const item = activeBatchPayload && activeBatchPayload.items[idx];
      if (!item) return;
      item.actualQty = Math.max(0, Math.min(item.qty, item.actualQty + delta));
      document.getElementById(`custom-result-qty-label-${idx}`).textContent = item.actualQty;
    }

    function confirmPrintResultToShelf() {
      if (!activeBatchPayload) return;
      const { items, startedAt } = activeBatchPayload;

      // Ten sam druk mógł już zostać zakończony na drugim telefonie
      const job = getPrintJob();
      if (!job || job.startedAt !== startedAt) {
        closePrintResultModal();
        alert('Ten druk został już zakończony lub anulowany (np. na drugim telefonie).');
        renderBatcherView();
        return;
      }
      savePrintJob(null);
      activeBatchPayload = null;

      const shelf = getShelf();
      const spools = getSpools();
      const lines = [];

      items.forEach(item => {
        // Filament schodzi za cały zaplanowany wydruk, także za nieudane sztuki
        const grams = item.qty * item.unitWeight;
        filamentShares(item.color, grams).forEach(([c, g]) => {
          spools[c] = Math.max(0, (spools[c] || 1000) - g);
        });
        const done = item.actualQty;

        if (item.title === 'Ogonek dyni') {
          // Ogonki najpierw trafiają do dyń czekających na ogonek (ujemny stan), reszta na półkę
          const stemsBefore = shelf[STEM_SHELF_KEY] || 0;
          const gluedToWaiting = Math.max(0, Math.min(done, -stemsBefore));
          shelf[STEM_SHELF_KEY] = stemsBefore + done;
          if (shelf[STEM_SHELF_KEY] === 0) delete shelf[STEM_SHELF_KEY];
          lines.push(`${done}/${item.qty} szt. ogonków (-${grams}g)` +
            (gluedToWaiting > 0 ? ` · do przyklejenia do czekających dyń: ${gluedToWaiting}` : '') +
            (done - gluedToWaiting > 0 ? ` · na półkę: ${done - gluedToWaiting}` : ''));
          return;
        }

        let stemInfo = '';
        if (done > 0) {
          const key = `${item.title}:::${item.color}`;
          shelf[key] = (shelf[key] || 0) + done;

          // Dynie od razu dostają ogonki z półki; ujemny stan = dynie czekające na ogonek
          if (item.title === 'Dynia') {
            const stemsBefore = shelf[STEM_SHELF_KEY] || 0;
            const glued = Math.max(0, Math.min(done, stemsBefore));
            shelf[STEM_SHELF_KEY] = stemsBefore - done;
            if (shelf[STEM_SHELF_KEY] === 0) delete shelf[STEM_SHELF_KEY];
            stemInfo = ` · przyklejono ${glued} ogonków` + (glued < done ? `, ${done - glued} dyń czeka na ogonki` : '');
          }
        }
        lines.push(`${done}/${item.qty} szt. ${item.title} (${item.color}) na półkę (-${grams}g)${stemInfo}`);
      });

      saveSpools(spools);
      saveShelf(shelf);

      document.getElementById('print-result-modal').classList.add('hidden');
      alert(`Wydrukowano stół!\n${lines.map(l => `• ${l}`).join('\n')}`);

      updateHubStats();
      renderShelfView();
      renderOrdersView();
      renderBatcherView();
    }

    function renderBatcherView() {
      renderPrintJobBox();
      renderBedSuggestions();

      const specs = getSpecs();
      const shelf = getShelf();
      const planningShelf = getPlanningShelf();
      const job = getPrintJob();
      const missingByProduct = getMissingFromOrders();

      const missing = {};
      let totalPieces = 0;
      let dynieToPrint = 0;

      Object.entries(missingByProduct).forEach(([productKey, needed]) => {
        const [title, color] = productKey.split(':::');
        missing[`${color}:::${title}`] = needed;
        totalPieces += needed;
        if (title === 'Dynia') {
          dynieToPrint += Math.max(0, needed - (planningShelf[productKey] || 0));
        }
      });

      document.getElementById('tab-missing-count').textContent = `${totalPieces} szt.`;

      // Ogonki przykleja się od razu do wydrukowanych dyń: potrzebne są do dyń jeszcze
      // niewydrukowanych oraz tych, które czekają na ogonek (ujemny stan na półce)
      const stemStock = shelf[STEM_SHELF_KEY] || 0;
      // Drukowane właśnie dynie też będą potrzebować ogonków; drukowane ogonki już się liczą
      const dynieInPrint = jobQty(job, 'Dynia');
      const stemsInPrint = jobQty(job, 'Ogonek dyni');
      const totalStemDemand = Math.max(0, dynieToPrint + dynieInPrint - stemStock - stemsInPrint);
      const stemStatus = stemStock > 0
        ? `Na półce: <strong>${stemStock} szt.</strong> (gotowe do przyklejenia)`
        : stemStock < 0
          ? `<span class="text-amber-300">Dyń czekających na ogonek: <strong>${-stemStock}</strong></span>`
          : 'Na półce: 0 szt.';

      const stemBox = document.getElementById('batch-stem-box');
      const stemSpec = specs['Ogonek dyni'] || { weight: 2, hours: 0.15, maxOnBed: 40 };
      // Ilość na ten druk: wybrana ręcznie albo domyślnie tyle, ile potrzeba (w granicach stołu)
      const stemMaxOnBed = Math.max(1, parseInt(stemSpec.maxOnBed) || 40);
      const stemQty = clampStemQty(stemQtyChoice ?? Math.min(totalStemDemand, stemMaxOnBed), stemMaxOnBed);
      const stemHours = (stemQty * stemSpec.hours).toFixed(1).replace(".", ",");
      const stemWeight = stemQty * stemSpec.weight;
      const stemBeds = Math.ceil(totalStemDemand / Math.max(1, stemSpec.maxOnBed || 40));

      stemBox.innerHTML = `
        <div class="flex justify-between items-start">
          <div>
            <span class="text-[10px] font-bold uppercase tracking-wider text-amber-400">Dedykowany stół (Brązowy)</span>
            <h4 class="text-sm font-bold text-white mt-0.5">Ogonki do dyń (zawsze osobny stół)</h4>
            <p class="text-xs text-stone-300 mt-1">
              Do wydrukowania: <strong>${totalStemDemand} szt.</strong>${stemBeds > 1 ? ` (${stemBeds} stoły)` : ''}
            </p>
            <p class="text-[11px] text-stone-400 mt-0.5">${stemStatus}${stemsInPrint > 0 ? ` · w druku: ${stemsInPrint} szt.` : ''}</p>
          </div>
          <span class="text-xs font-bold px-2 py-1 rounded bg-stone-700 text-amber-300">
            ${totalStemDemand} szt.
          </span>
        </div>
        ${totalStemDemand > 0 ? `
          ${job ? `
            <div class="pt-2">
              <button disabled class="w-full py-2 bg-stone-600 text-stone-300 rounded-xl font-bold text-xs cursor-not-allowed">
                Najpierw zakończ bieżący druk
              </button>
            </div>
          ` : `
            <div class="flex items-center justify-between gap-3 pt-2">
              <label for="stem-qty-input" class="text-xs text-stone-300">Ile drukujemy teraz:</label>
              <div class="flex items-center bg-stone-700 rounded-xl p-0.5">
                <button type="button" aria-label="Mniej" onclick="changeStemQty(-1)" class="w-9 h-9 font-bold text-white rounded-lg hover:bg-stone-600">−</button>
                <input id="stem-qty-input" type="number" min="1" max="${stemMaxOnBed}" value="${stemQty}" oninput="onStemQtyInput()" class="w-14 bg-transparent text-center text-white font-bold text-sm">
                <button type="button" aria-label="Więcej" onclick="changeStemQty(1)" class="w-9 h-9 font-bold text-white rounded-lg hover:bg-stone-600">+</button>
              </div>
            </div>
            <div class="text-xs text-stone-300 flex gap-4">
              <span>⏱️ Czas: <strong id="stem-calc-time">${stemHours} godz.</strong></span>
              <span>⚖️ Filament: <strong id="stem-calc-grams">~${stemWeight}g</strong> (Brązowy)</span>
            </div>
            <div class="text-[10px] text-stone-400">Potrzeba łącznie ${totalStemDemand} szt. · maks. ${stemMaxOnBed} na stół</div>
            <div>
              <button id="stem-start-btn" onclick="startStemPrintJob(readStemQty())" class="w-full py-2 bg-amber-500 hover:bg-amber-400 text-stone-900 rounded-xl font-bold text-xs">
                Rozpocznij druk ogonków (${stemQty} szt.) →
              </button>
            </div>
          `}
        ` : `
          <div class="text-xs text-emerald-400 font-semibold pt-1">
            Brak zapotrzebowania na ogonki.
          </div>
        `}
      `;

      const colorGroups = {};
      Object.keys(missing).forEach(k => {
        const [color, title] = k.split(":::");
        if (!colorGroups[color]) colorGroups[color] = [];
        colorGroups[color].push({ title, qty: missing[k] });
      });

      const grid = document.getElementById('tab-missing-grid');
      grid.innerHTML = "";
      if (Object.keys(colorGroups).length === 0) {
        grid.innerHTML = `<div class="col-span-full py-2 text-stone-400 text-center">Brak figurek w kolejce zamówień!</div>`;
      } else {
        for (const [col, list] of Object.entries(colorGroups)) {
          const card = document.createElement("div");
          card.className = "p-2 rounded-xl border border-stone-200 bg-stone-50";
          let itemsHtml = list.map(i => `<div class="font-bold text-stone-800 text-[11px]">${escapeHtml(i.qty)}x ${escapeHtml(i.title)}</div>`).join("");
          card.innerHTML = `
            <span class="text-[9px] font-bold uppercase text-stone-500 block mb-0.5">${escapeHtml(col)}</span>
            ${itemsHtml}
          `;
          grid.appendChild(card);
        }
      }

      // Do druku łącznie: po modelu, niezależnie od koloru (półka odjęta dla każdego koloru osobno)
      const printTotals = {};
      Object.entries(missingByProduct).forEach(([productKey, needed]) => {
        const title = productKey.split(':::')[0];
        const onShelf = Math.min(needed, Math.max(0, shelf[productKey] || 0));
        const inPrint = Math.min(needed - onShelf, Math.max(0, (planningShelf[productKey] || 0) - (shelf[productKey] || 0)));
        if (!printTotals[title]) printTotals[title] = { toPrint: 0, needed: 0, onShelf: 0, inPrint: 0 };
        printTotals[title].needed += needed;
        printTotals[title].onShelf += onShelf;
        printTotals[title].inPrint += inPrint;
        printTotals[title].toPrint += needed - onShelf - inPrint;
      });
      const printRows = Object.entries(printTotals).sort((a, b) => b[1].toPrint - a[1].toPrint);
      document.getElementById('tab-print-total').textContent =
        `${printRows.reduce((sum, [, t]) => sum + t.toPrint, 0)} szt.`;
      document.getElementById('tab-print-totals').innerHTML = printRows.length === 0
        ? `<div class="py-2 text-stone-400 text-center">Nic do drukowania!</div>`
        : printRows.map(([title, t]) => `
          <div class="flex justify-between items-center py-2">
            <span class="font-bold text-stone-800">${escapeHtml(title)}</span>
            <span class="text-right">
              ${t.onShelf > 0 || t.inPrint > 0 ? `<span class="text-[10px] text-stone-400 mr-1.5">(potrzeba ${t.needed}${t.onShelf > 0 ? `, na półce ${t.onShelf}` : ''}${t.inPrint > 0 ? `, w druku ${t.inPrint}` : ''})</span>` : ''}
              <span class="font-extrabold ${t.toPrint > 0 ? 'text-stone-900' : 'text-emerald-700'}">${t.toPrint > 0 ? `${t.toPrint} szt.` : 'gotowe ✓'}</span>
            </span>
          </div>
        `).join('');

      if (document.getElementById('batch-select-model').options.length > 0) updateBatchBuilder();
    }

    // ==========================================
    // PÓŁKA BUFOROWA (BEZ SUWAKA / SCROLLA)
    // ==========================================
    function renderShelfView() {
      const shelf = getShelf();
      const container = document.getElementById('shelf-items-list');
      container.innerHTML = '';

      // Dodawanie: najpierw sezon (jak w sklepie), potem jego modele w kolejności ze sklepu, potem kolory modelu
      const groups = shelfModelGroups();
      if (!groups.some(g => g.key === shelfAddSeason)) shelfAddSeason = groups.length ? groups[0].key : null;
      document.getElementById('shelf-add-seasons').innerHTML = groups.map(g => `
        <button type="button" onclick="setShelfAddSeason(${jsArg(g.key)})"
          class="px-2.5 py-1 rounded-full border font-bold whitespace-nowrap ${g.key === shelfAddSeason ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-600 border-stone-300'}">${escapeHtml(g.label)}</button>`).join('');
      fillShelfModelSelect(groups);

      // Lista na półce: kolekcjami, w kolejności jak w sklepie, kolory według palety
      const order = new Map();
      groups.forEach((g, gi) => g.models.forEach((m, mi) => order.set(m, gi * 1000 + mi)));
      const colorOrder = shopPalette.map(c => c.name);
      const colorRank = c => { const i = colorOrder.indexOf(c); return i < 0 ? 999 : i; };
      const activeKeys = Object.keys(shelf).filter(k => (shelf[k] || 0) > 0).sort((a, b) => {
        const [ta, ca] = a.split(':::'); const [tb, cb] = b.split(':::');
        const oa = order.has(ta) ? order.get(ta) : 999999, ob = order.has(tb) ? order.get(tb) : 999999;
        return oa - ob || ta.localeCompare(tb, 'pl') || colorRank(ca) - colorRank(cb) || ca.localeCompare(cb, 'pl');
      });

      if (activeKeys.length === 0) {
        container.innerHTML = `
          <div class="py-8 text-center text-stone-400 bg-stone-50 rounded-xl border border-dashed border-stone-200">
            Półka jest obecnie pusta. Wszystko co wydrukujesz w Planerze trafi tutaj.
          </div>
        `;
        return;
      }

      let lastGroup = null;
      activeKeys.forEach(key => {
        const [title, color] = key.split(':::');
        const count = shelf[key] || 0;
        const group = (groups.find(g => g.models.includes(title)) || { label: 'Inne' }).label;
        if (group !== lastGroup) {
          lastGroup = group;
          const head = document.createElement('div');
          head.className = 'pt-2 text-[10px] font-bold uppercase tracking-wider text-stone-400';
          head.textContent = group;
          container.appendChild(head);
        }

        const set = setOfPiece(title);
        const row = document.createElement('div');
        row.className = "p-3 rounded-xl border border-amber-200 bg-amber-50/50 flex justify-between items-center gap-2";
        if (set) {
          // Komplet: licznik pokazuje liczbę kompletów, +/− dodaje lub zabiera cały komplet
          row.innerHTML = `
            <div>
              <span class="font-bold text-xs text-stone-900">${escapeHtml(set.name)} (kpl)</span>
              <span class="text-[11px] text-stone-500 ml-1">(${escapeHtml(color)})</span>
            </div>
            <div class="flex items-center gap-2">
              <div class="flex items-center border border-stone-300 rounded-lg bg-white px-1">
                <button onclick="changeShelfQty(${jsArg(key)}, -${set.count})" class="w-6 h-6 flex items-center justify-center font-bold text-stone-700" title="Zabierz komplet">-</button>
                <span class="w-8 text-center text-xs font-bold text-stone-900" title="Komplety">${Math.floor(count / set.count)}</span>
                <button onclick="changeShelfQty(${jsArg(key)}, ${set.count})" class="w-6 h-6 flex items-center justify-center font-bold text-stone-700" title="Dodaj komplet">+</button>
              </div>
              <button onclick="removeShelfItem(${jsArg(key)})" class="text-rose-600 hover:text-rose-800 font-bold p-1">✕</button>
            </div>
          `;
          container.appendChild(row);
          return;
        }
        row.innerHTML = `
          <div>
            <span class="font-bold text-xs text-stone-900">${escapeHtml(title)}</span>
            <span class="text-[11px] text-stone-500 ml-1">(${escapeHtml(color)})</span>
          </div>
          <div class="flex items-center gap-2">
            <div class="flex items-center border border-stone-300 rounded-lg bg-white px-1">
              <button onclick="changeShelfQty(${jsArg(key)}, -1)" class="w-6 h-6 flex items-center justify-center font-bold text-stone-700">-</button>
              <span class="w-8 text-center text-xs font-bold text-stone-900">${escapeHtml(count)}</span>
              <button onclick="changeShelfQty(${jsArg(key)}, 1)" class="w-6 h-6 flex items-center justify-center font-bold text-stone-700">+</button>
            </div>
            <button onclick="removeShelfItem(${jsArg(key)})" class="text-rose-600 hover:text-rose-800 font-bold p-1">✕</button>
          </div>
        `;
        container.appendChild(row);
      });
    }

    let shelfAddSeason = null;

    // Komplet, do którego należy sztuka (np. „Śnieżka” → Śnieżki po 5 szt.); półka liczy sztuki
    // Na półce w sztukach (nie w kompletach)
    const SHELF_AS_PIECES = ['Choinka-miseczka'];

    function setOfPiece(piece) {
      if (SHELF_AS_PIECES.includes(piece)) return null;
      const name = Object.keys(SET_PIECES).find(k => SET_PIECES[k].piece === piece);
      return name ? { name, count: SET_PIECES[name].count } : null;
    }

    function setShelfAddSeason(key) {
      shelfAddSeason = key;
      renderShelfView();
    }

    function fillShelfModelSelect(groups) {
      const titleSelect = document.getElementById('shelf-add-title');
      const group = groups.find(g => g.key === shelfAddSeason) || { models: [] };
      const prev = titleSelect.value;
      titleSelect.innerHTML = group.models.map(t => {
        const set = setOfPiece(t);
        return `<option value="${escapeHtml(t)}">${escapeHtml(set ? `${set.name} (komplet ${set.count} szt.)` : t)}</option>`;
      }).join('');
      if (prev && group.models.includes(prev)) titleSelect.value = prev;
      updateShelfColorSelect();
    }

    // Modele do półki pogrupowane kolekcjami (bez produktów na wymiar – robione pod zamówienie)
    function shelfModelGroups() {
      const groups = [];
      const used = new Set();
      SEASON_ORDER.filter(k => k !== 'custom' && CATALOG[k]).forEach(key => {
        const models = [];
        catalogRows.filter(r => r.collection === key && r.kind === 'simple')
          .forEach(r => rowModelNames(r).forEach(m => { if (!used.has(m)) { used.add(m); models.push(m); } }));
        if (key === 'autumn') ['Taca', 'Ogonek dyni'].forEach(m => { if (!used.has(m)) { used.add(m); models.push(m); } });
        if (models.length) groups.push({ key, label: `${CATALOG[key].icon} ${CATALOG[key].name}`, models });
      });
      const rest = Object.keys(DEFAULT_SPECS).filter(m => !used.has(m)).sort((a, b) => a.localeCompare(b, 'pl'));
      if (rest.length) groups.push({ key: 'other', label: 'Inne', models: rest });
      return groups;
    }

    // Kolory tylko te, w których dany model jest w sklepie
    function updateShelfColorSelect() {
      const title = document.getElementById('shelf-add-title').value;
      const select = document.getElementById('shelf-add-color');
      const prev = select.value;
      const colors = getModelColors(title).filter(c => c !== MIX_COLOR);
      select.innerHTML = colors.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
      if (colors.includes(prev)) select.value = prev;
    }

    function addItemDirectlyToShelf() {
      const title = document.getElementById('shelf-add-title').value;
      const color = document.getElementById('shelf-add-color').value;
      const key = `${title}:::${color}`;

      const set = setOfPiece(title);
      const shelf = getShelf();
      shelf[key] = (shelf[key] || 0) + (set ? set.count : 1);   // komplet = wszystkie jego sztuki
      saveShelf(shelf);

      updateHubStats();
      renderShelfView();
      renderOrdersView();
    }

    function changeShelfQty(key, delta) {
      const shelf = getShelf();
      const current = shelf[key] || 0;
      shelf[key] = Math.max(0, current + delta);
      if (shelf[key] === 0) delete shelf[key];

      saveShelf(shelf);
      updateHubStats();
      renderShelfView();
      renderOrdersView();
    }

    function removeShelfItem(key) {
      const shelf = getShelf();
      delete shelf[key];
      saveShelf(shelf);
      updateHubStats();
      renderShelfView();
      renderOrdersView();
    }
