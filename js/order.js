    // sezonowe3d: Składanie zamówienia (dostawa, paczkomaty, regulamin).
    // Zwykły skrypt wczytywany z index.html po kolei (js/config.js … js/products.js); zmienne i funkcje są wspólne dla wszystkich plików.

    // ==========================================
    // SKŁADANIE ZAMÓWIENIA
    // ==========================================
    // ==========================================
    // DOSTAWA: ODBIÓR OSOBISTY ALBO PACZKOMAT INPOST
    // ==========================================
    let deliveryMethod = 'pickup';
    let selectedLocker = null;   // { code, address }
    const LOCKER_API = 'https://api-pl-points.easypack24.net/v1/points';
    const TERMS_HINT = {
      pickup: 'Odbiór osobisty w Kruszewni, płatność przy odbiorze.',
      inpost: 'Wysyłka do Paczkomatu po wpłacie BLIK (w ciągu 3 dni), nadanie do 5 dni roboczych od wpłaty.'
    };

    function setDelivery(method) {
      deliveryMethod = method;
      document.querySelectorAll('input[name="delivery"]').forEach(r => { r.checked = r.value === method; });
      const inpost = method === 'inpost';
      document.getElementById('locker-box').classList.toggle('hidden', !inpost);
      document.getElementById('form-name-label').textContent = inpost ? 'Imię i nazwisko (prawdziwe – do Paczkomatu) *' : 'Imię i Nazwisko / Nick *';
      document.getElementById('form-contact').placeholder = inpost ? 'np. 600 700 800 (komórkowy – przyjdzie na niego kod)' : 'np. 600 700 800';
      document.getElementById('form-notes').placeholder = inpost ? 'np. uwagi do zamówienia' : 'np. odbiór w piątek po południu';
      document.getElementById('terms-hint').textContent = `${TERMS_HINT[method]} Produkty na wymiar nie podlegają zwrotowi. Odcień koloru może się minimalnie różnić między partiami filamentu.`;
      updateCartUI();
    }

    function lockerAddress(p) {
      const a = p.address_details || {};
      const street = [a.street, a.building_number].filter(Boolean).join(' ');
      return [street, [a.post_code, a.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    }

    function renderSelectedLocker() {
      const box = document.getElementById('locker-selected');
      const search = document.getElementById('locker-search');
      if (!selectedLocker) {
        box.classList.add('hidden');
        search.classList.remove('hidden');
        return;
      }
      box.innerHTML = `
        <div class="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs">
          <div><span class="block text-[10px] font-bold text-emerald-800 uppercase">Wybrany Paczkomat</span>
            <strong class="text-stone-900">${escapeHtml(selectedLocker.code)}</strong>
            ${selectedLocker.address ? `<span class="block text-stone-600">${escapeHtml(selectedLocker.address)}</span>` : ''}</div>
          <button type="button" onclick="clearLocker()" class="px-2.5 py-1 rounded-lg border border-stone-300 bg-white font-semibold shrink-0">Zmień</button>
        </div>`;
      box.classList.remove('hidden');
      search.classList.add('hidden');
    }

    function chooseLocker(code, address) {
      selectedLocker = { code, address };
      renderSelectedLocker();
    }

    function clearLocker() {
      selectedLocker = null;
      renderSelectedLocker();
      document.getElementById('locker-query').focus();
    }

    let lockerTimer = null;
    let lockerRequest = 0;

    // Spis miejscowości i kodów Paczkomatów do podpowiedzi (budowany co tydzień z bazy InPost, plik w Supabase Storage)
    const LOCKER_INDEX_URL = `${SUPABASE_URL}/storage/v1/object/public/public-data/inpost/index.json`;
    let lockerIndex = null;          // { cities: [[nazwa, liczba, klucz]], codes: [[kod, miejscowość]] }
    let lockerIndexPromise = null;
    let suggestItems = [];
    let suggestActive = -1;

    function plain(text) {
      return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
    }

    function loadLockerIndex() {
      if (!lockerIndexPromise) {
        lockerIndexPromise = fetch(LOCKER_INDEX_URL)
          .then(r => r.ok ? r.json() : Promise.reject(new Error('brak spisu')))
          .then(data => {
            const cities = data.cities.map(([name, count]) => [name, count, plain(name)]);
            lockerIndex = { cities, codes: data.lockers.map(([code, idx]) => [code, cities[idx] ? cities[idx][0] : '']) };
            const q = document.getElementById('locker-query');
            if (document.activeElement === q) renderSuggestions();
          })
          .catch(() => { lockerIndex = null; });
      }
      return lockerIndexPromise;
    }

    function onLockerQuery() {
      clearTimeout(lockerTimer);
      if (lockerIndex) {
        renderSuggestions();
      } else {
        loadLockerIndex();
        lockerTimer = setTimeout(searchLockers, 450);   // bez spisu: wyszukiwanie jak dotąd
      }
    }

    // Podpowiedzi od pierwszych liter: miejscowości (najwięcej Paczkomatów na górze) i kody Paczkomatów
    function renderSuggestions() {
      const box = document.getElementById('locker-suggest');
      const raw = document.getElementById('locker-query').value.trim();
      const q = plain(raw);
      suggestItems = [];
      suggestActive = -1;
      if (q.length >= 2 && lockerIndex) {
        const starts = lockerIndex.cities.filter(c => c[2].startsWith(q));
        const inside = q.length >= 3 ? lockerIndex.cities.filter(c => !c[2].startsWith(q) && c[2].includes(' ' + q)) : [];
        const cities = [...starts, ...inside].sort((a, b) => (b[2].startsWith(q) - a[2].startsWith(q)) || b[1] - a[1]).slice(0, 6);
        const upper = raw.toUpperCase().replace(/\s+/g, '');
        const codes = /^[A-Z]{2,3}\d*[A-Z]*$/.test(upper) && upper.length >= 3
          ? lockerIndex.codes.filter(([code]) => code.startsWith(upper)).slice(0, cities.length ? 4 : 8)
          : [];
        suggestItems = [
          ...cities.map(([name, count]) => ({ type: 'city', value: name, label: name, sub: `${count} ${count === 1 ? 'Paczkomat' : count < 5 ? 'Paczkomaty' : 'Paczkomatów'}` })),
          ...codes.map(([code, city]) => ({ type: 'code', value: code, label: code, sub: city }))
        ];
      }
      if (!suggestItems.length) {
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
      }
      box.innerHTML = suggestItems.map((it, i) => `
        <button type="button" onmousedown="event.preventDefault()" onclick="pickSuggestion(${i})" data-i="${i}"
          class="w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-stone-50 border-b border-stone-100 last:border-0">
          <span>${it.type === 'city' ? '📍' : '📦'} <strong class="text-stone-900">${escapeHtml(it.label)}</strong></span>
          <span class="text-[10px] text-stone-500 shrink-0">${escapeHtml(it.sub)}</span>
        </button>`).join('');
      box.classList.remove('hidden');
    }

    function hideSuggestions() {
      const box = document.getElementById('locker-suggest');
      box.classList.add('hidden');
      suggestItems = [];
    }

    function pickSuggestion(i) {
      const it = suggestItems[i];
      if (!it) return;
      document.getElementById('locker-query').value = it.value;
      hideSuggestions();
      searchLockers();
    }

    function onLockerKey(e) {
      const box = document.getElementById('locker-suggest');
      const open = !box.classList.contains('hidden') && suggestItems.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!open) return;
        e.preventDefault();
        suggestActive = (suggestActive + (e.key === 'ArrowDown' ? 1 : -1) + suggestItems.length) % suggestItems.length;
        box.querySelectorAll('button').forEach((b, i) => b.classList.toggle('bg-stone-100', i === suggestActive));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (open && suggestActive >= 0) pickSuggestion(suggestActive);
        else { hideSuggestions(); searchLockers(); }
      } else if (e.key === 'Escape') {
        hideSuggestions();
      }
    }

    function lockerStatus(text) {
      document.getElementById('locker-status').innerHTML = text;
    }

    async function fetchLockers(params) {
      const url = `${LOCKER_API}?${new URLSearchParams({ type: 'parcel_locker', per_page: '40', fields: 'name,address_details,location_description,status,distance', ...params })}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`InPost ${res.status}`);
      const data = await res.json();
      return (data.items || []).filter(p => !p.status || p.status === 'Operating');
    }

    function titleCase(text) {
      return text.toLowerCase().replace(/(^|[\s-])(\S)/g, (m, sep, ch) => sep + ch.toUpperCase());
    }

    // Szukanie: kod Paczkomatu (np. POZ08M), kod pocztowy (62-020) albo miejscowość + opcjonalnie ulica
    async function searchLockers() {
      const query = document.getElementById('locker-query').value.trim();
      const list = document.getElementById('locker-results');
      if (query.length < 3) { list.innerHTML = ''; return; }
      const req = ++lockerRequest;
      lockerStatus('Szukam…');
      try {
        let items = [];
        if (/^[a-z]{3}\d{1,3}[a-z]{0,3}$/i.test(query)) {
          items = await fetchLockers({ name: query.toUpperCase() });
        } else if (/^\d{2}-?\d{3}$/.test(query)) {
          items = await fetchLockers({ post_code: query.replace(/^(\d{2})-?(\d{3})$/, '$1-$2') });
        } else {
          // miejscowość wybrana z podpowiedzi: dokładna nazwa ze spisu (np. „Nowe Miasto nad Pilicą”)
          const exact = lockerIndex && lockerIndex.cities.find(c => c[0] === query);
          if (exact) items = await fetchLockers({ city: exact[0] });
          // dalej: cała fraza jako miejscowość, potem pierwsze słowa jako miejscowość, a reszta jako ulica
          const words = query.split(/\s+/);
          for (let n = words.length; n >= 1 && !items.length; n--) {
            const city = titleCase(words.slice(0, n).join(' '));
            const street = words.slice(n).join(' ').toLowerCase();
            const found = await fetchLockers({ city });
            items = street ? found.filter(p => lockerAddress(p).toLowerCase().includes(street) || (p.location_description || '').toLowerCase().includes(street)) : found;
          }
        }
        if (req !== lockerRequest) return;
        renderLockerResults(items, 'Nie znaleziono Paczkomatów. Sprawdź pisownię miejscowości albo wpisz kod Paczkomatu.');
      } catch (err) {
        if (req !== lockerRequest) return;
        lockerSearchFailed(query);
      }
    }

    function findNearbyLockers() {
      if (!navigator.geolocation) return lockerStatus('Ta przeglądarka nie udostępnia lokalizacji – wpisz miejscowość.');
      lockerStatus('Ustalam lokalizację…');
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const req = ++lockerRequest;
        try {
          const items = await fetchLockers({ relative_point: `${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`, max_distance: '5000' });
          if (req !== lockerRequest) return;
          items.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
          renderLockerResults(items.slice(0, 20), 'Brak Paczkomatów w promieniu 5 km – wpisz miejscowość.');
        } catch (err) {
          if (req === lockerRequest) lockerSearchFailed('');
        }
      }, () => lockerStatus('Brak dostępu do lokalizacji – wpisz miejscowość albo kod Paczkomatu.'), { timeout: 10000 });
    }

    function renderLockerResults(items, emptyText) {
      const list = document.getElementById('locker-results');
      if (!items.length) {
        list.innerHTML = '';
        lockerStatus(emptyText);
        return;
      }
      lockerStatus(`Znaleziono: ${items.length}. Kliknij Paczkomat, żeby go wybrać.`);
      list.innerHTML = items.map(p => {
        const address = lockerAddress(p);
        const dist = typeof p.distance === 'number' ? ` · ${p.distance < 1000 ? `${Math.round(p.distance)} m` : `${(p.distance / 1000).toFixed(1).replace('.', ',')} km`}` : '';
        return `<button type="button" onclick="chooseLocker(${jsArg(p.name)}, ${jsArg(address)})" class="w-full text-left py-2 px-1 hover:bg-stone-50 text-xs">
          <strong class="text-stone-900">${escapeHtml(p.name)}</strong><span class="text-stone-500">${escapeHtml(dist)}</span>
          <span class="block text-stone-700">${escapeHtml(address)}</span>
          ${p.location_description ? `<span class="block text-[10px] text-stone-500">${escapeHtml(p.location_description)}</span>` : ''}
        </button>`;
      }).join('');
    }

    // Gdy wyszukiwarka InPost nie odpowiada: można wpisać kod Paczkomatu ręcznie
    function lockerSearchFailed(query) {
      document.getElementById('locker-results').innerHTML = '';
      const code = /^[a-z]{3}\d{1,3}[a-z]{0,3}$/i.test(query) ? query.toUpperCase() : '';
      lockerStatus(`Wyszukiwarka InPost chwilowo nie działa. ${code
        ? `<button type="button" onclick="chooseLocker(${jsArg(code)}, '')" class="underline font-semibold">Użyj kodu ${escapeHtml(code)}</button>`
        : 'Wpisz kod Paczkomatu (np. POZ08M) – znajdziesz go w aplikacji InPost lub na inpost.pl.'}`);
    }

    async function submitOrder(e) {
      e.preventDefault();
      const btn = document.getElementById('submit-btn');
      btn.disabled = true;
      btn.textContent = "Wysyłanie zamówienia...";

      const customerName = document.getElementById("form-name").value.trim();
      const customerContact = document.getElementById("form-contact").value.trim();
      const customerEmail = document.getElementById("form-email").value.trim();
      const customerNotes = document.getElementById("form-notes").value.trim();
      const inpost = deliveryMethod === 'inpost';
      const fail = (msg) => {
        alert(msg);
        btn.disabled = false;
        btn.textContent = "Zamawiam z obowiązkiem zapłaty";
      };
      if (inpost && !selectedLocker) return fail('Wybierz Paczkomat, do którego mamy wysłać paczkę.');
      if (inpost && !/^(48)?\d{9}$/.test(customerContact.replace(/\D/g, ''))) return fail('Do wysyłki potrzebny jest numer telefonu komórkowego (9 cyfr) – InPost wyśle na niego kod odbioru.');
      const productsTotal = cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);

      const itemsPayload = cart.map(i => ({
        title: i.title,
        color: i.color,
        qty: i.qty,
        unitPrice: i.unitPrice,
        isBundle: i.isBundle || false,
        variant: i.variant || null,
        ...(i.custom ? { custom: i.custom } : {})
      }));

      try {
        // Numer zamówienia nadaje baza (funkcja place_order)
        const { data: orderId, error: dbError } = await supabaseClient.rpc('place_order', {
          p_customer: customerName,
          p_contact: customerContact,
          p_email: customerEmail || null,
          p_notes: customerNotes,
          p_items: itemsPayload,
          p_delivery: deliveryMethod,
          p_locker_code: inpost ? selectedLocker.code : null,
          p_locker_address: inpost ? selectedLocker.address : null
        });

        if (dbError) throw dbError;

        document.getElementById('success-pickup').classList.toggle('hidden', inpost);
        document.getElementById('success-inpost').classList.toggle('hidden', !inpost);
        if (inpost) {
          document.getElementById('success-amount').textContent = formatPLN(productsTotal + shopShipping.price);
          document.getElementById('success-blik').textContent = shopShipping.blik_phone || '665 532 647';
          document.getElementById('success-title').textContent = orderId;
          document.getElementById('success-locker').textContent = selectedLocker.code;
        }

        closeCheckout();
        document.getElementById('catalog-view').classList.add('hidden');
        document.getElementById('sticky-bar').classList.add('hidden');
        document.getElementById('order-id').textContent = orderId;
        document.getElementById('success-view').classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        alert("Błąd składania zamówienia: " + err.message);
        btn.disabled = false;
        btn.textContent = "Zamawiam z obowiązkiem zapłaty";
      }
    }
