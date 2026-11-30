    // sezonowe3d: Kolekcje, wspólny stan w chmurze, modele na wymiar, katalog produktów i koszyk.
    // Zwykły skrypt wczytywany z index.html po kolei (js/config.js … js/products.js); zmienne i funkcje są wspólne dla wszystkich plików.

    // ==========================================
    // BAZA KOLEKCJI ZE ZDJĘCIAMI I WYMIARAMI
    // ==========================================
    // Kolory kolekcji Zima
    const WINTER_COLORS = [
      { name: 'Biały', hex: '#f5f5f4' },
      { name: 'Zielony', hex: '#15803d' },
      { name: 'Czerwony', hex: '#dc2626' }
    ];

    function reindeerSvg(hex, sizeClass) {
      return `<svg viewBox="0 0 64 64" class="${sizeClass} transition-all duration-300 drop-shadow-sm"><path d="M22 20 L16 8 M19 14 L12 12 M42 20 L48 8 M45 14 L52 12" stroke="#78350f" stroke-width="3" stroke-linecap="round" fill="none"/><ellipse cx="32" cy="42" rx="13" ry="16" fill="${hex}" stroke="#a8a29e" stroke-width="0.8"/><circle cx="32" cy="26" r="10" fill="${hex}" stroke="#a8a29e" stroke-width="0.8"/><circle cx="28" cy="24" r="1.6" fill="#1c1917"/><circle cx="36" cy="24" r="1.6" fill="#1c1917"/><circle cx="32" cy="31" r="3" fill="#b91c1c"/></svg>`;
    }

    // Kolejność kolekcji w sklepie i ustawieniach (klucze bez zmian, żeby zachować zapisane ustawienia)
    const SEASON_ORDER = ['easter', 'summer', 'autumn', 'christmas', 'custom'];

    const CATALOG = {
      autumn: {
        name: 'Jesień',
        icon: '🍂',
        title: 'Kolekcja Jesienna 🍂',
        desc: 'Ciepłe dekoracje dyniowe i leśne figurki drukowane w precyzyjnej technologii FDM.',
        themeClass: 'from-orange-600 to-amber-700',
        btnClass: 'bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white shadow-sm',
        products: [
          {
            id: 'dynia',
            title: 'Dynia',
            stockName: 'Dynia',
            desc: '104 × 104 × 68 mm',
            price: 10,
            hasColors: true,
            defaultColor: 'Pomarańczowy',
            colors: [
              { name: 'Pomarańczowy', hex: '#c2410c', img: 'dynia_orange.webp' },
              { name: 'Zielony', hex: '#15803d', img: 'dynia_green.webp' },
              { name: 'Żółty', hex: '#facc15', img: 'dynia_yellow.webp' },
              { name: 'Biały', hex: '#f5f5f4', img: 'dynia_white.webp' }
            ],
            renderVisual: (sel) => {
              const src = sel.img || 'dynia_orange.webp';
              return `<img src="${src}" alt="Dynia" loading="lazy" decoding="async" width="800" height="800" class="w-full h-full object-contain drop-shadow-sm transition-all duration-300">`;
            }
          },
          {
            id: 'lisek',
            title: 'Lisek',
            stockName: 'Lisek',
            desc: '62 × 50 × 100 mm',
            price: 5,
            hasColors: false,
            defaultColor: 'Pomarańczowy',
            renderVisual: () => `<img src="lisek.webp" alt="Lisek" loading="lazy" decoding="async" width="800" height="800" class="w-full h-full object-contain drop-shadow-sm">`
          },
          {
            id: 'wiewiorka',
            title: 'Wiewiórka',
            desc: '86 × 49 × 100 mm',
            price: 5,
            hasColors: false,
            defaultColor: 'Pomarańczowy',
            renderVisual: () => `<img src="wiewiorka.webp" alt="Wiewiórka" loading="lazy" decoding="async" width="800" height="800" class="w-full h-full object-contain drop-shadow-sm">`
          },
          {
            id: 'zestaw_jesienny',
            title: 'Zestaw Jesienny',
            desc: '3× dynia (pom., ziel., żółta) + biała tacka + figurka',
            price: 40,
            isBundle: true,
            hasVariants: true,
            defaultVariant: 'Z liskiem',
            variants: [
              { name: 'Z liskiem', icon: '🦊', img: 'zestaw_lis.webp' },
              { name: 'Z wiewiórką', icon: '🐿️', img: 'zestaw_wiew.webp' }
            ],
            renderVisual: (sel) => {
              const src = (sel.variant === 'Z wiewiórką') ? 'zestaw_wiew.webp' : 'zestaw_lis.webp';
              return `<img src="${src}" alt="Zestaw Jesienny" loading="lazy" decoding="async" width="800" height="800" class="w-full h-full object-contain drop-shadow-sm transition-all duration-300">`;
            }
          }
        ]
      },
      christmas: {
        name: 'Zima',
        icon: '❄️',
        title: 'Kolekcja Zimowa ❄️',
        desc: 'Renifery, śnieżki i choinkowe miseczki w bieli, zieleni i czerwieni.',
        bannerImg: 'baner_zima.webp',
        themeClass: 'from-red-800 to-emerald-900',
        btnClass: 'bg-gradient-to-r from-red-700 to-rose-700 hover:from-red-800 hover:to-rose-800 text-white shadow-sm',
        products: [
          {
            id: 'renifer',
            title: 'Renifer',
            desc: 'Trzy rozmiary do wyboru',
            price: 10,
            sizes: [
              { name: 'Mały', price: 5, stockName: 'Renifer mały', scale: 'w-24 h-24' },
              { name: 'Średni', price: 10, stockName: 'Renifer średni', scale: 'w-32 h-32' },
              { name: 'Duży', price: 15, stockName: 'Renifer duży', scale: 'w-40 h-40' }
            ],
            defaultSize: 'Średni',
            hasColors: true,
            defaultColor: 'Czerwony',
            colors: WINTER_COLORS,
            renderVisual: (sel) => reindeerSvg(sel.hex, (sel.sizeScale || 'w-32 h-32'))
          },
          {
            id: 'sniezki',
            title: 'Śnieżki',
            desc: 'Komplet 5 szt.',
            price: 10,
            hasColors: true,
            defaultColor: 'Biały',
            colors: WINTER_COLORS,
            renderVisual: (sel) => `<svg viewBox="0 0 64 64" class="w-36 h-36 transition-colors duration-300 drop-shadow-sm">${[[32, 30, 1], [14, 16, 0.55], [50, 14, 0.5], [14, 48, 0.5], [50, 48, 0.55]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})" stroke="${sel.hex}" stroke-width="3.2" stroke-linecap="round" fill="none"><path d="M0 -14 V14 M-12 -7 L12 7 M-12 7 L12 -7 M-4 -11 L0 -7 L4 -11 M-4 11 L0 7 L4 11"/></g><g transform="translate(${x} ${y}) scale(${k})" stroke="#a8a29e" stroke-width="0.6" fill="none"><path d="M0 -14 V14 M-12 -7 L12 7 M-12 7 L12 -7"/></g>`).join('')}</svg>`
          },
          {
            id: 'choinki_miseczki',
            title: 'Choinki-miseczki',
            desc: 'Komplet 3 szt. · PETG',
            price: 20,
            note: 'Wydrukowane z PETG – przeznaczone tylko na suche przekąski (cukierki, orzechy, ciastka). Nie na mokre i tłuste jedzenie. Myć ręcznie w letniej wodzie.',
            hasColors: true,
            defaultColor: 'Zielony',
            colors: WINTER_COLORS,
            renderVisual: (sel) => `<svg viewBox="0 0 64 64" class="w-36 h-36 transition-colors duration-300 drop-shadow-sm">${[[18, 0.7], [46, 0.7], [32, 1]].map(([x, k]) => `<g transform="translate(${x} 34) scale(${k})"><polygon points="0,-24 -16,18 16,18" fill="${sel.hex}" stroke="#78716c" stroke-width="0.8"/><ellipse cx="0" cy="14" rx="11" ry="3.5" fill="#1c1917" fill-opacity="0.18"/><rect x="-3" y="18" width="6" height="5" fill="#92400e"/></g>`).join('')}</svg>`
          },
          {
            id: 'reniferki',
            title: 'Reniferki',
            desc: 'Komplet 3 szt.',
            price: 10,
            hasColors: true,
            defaultColor: 'Czerwony',
            colors: WINTER_COLORS,
            renderVisual: (sel) => `<div class="flex items-end justify-center -space-x-4">${reindeerSvg(sel.hex, 'w-16 h-16')}${reindeerSvg(sel.hex, 'w-20 h-20')}${reindeerSvg(sel.hex, 'w-16 h-16')}</div>`
          },
          {
            id: 'reniferek_kinderek',
            title: 'Reniferek-Kinderek',
            desc: '1 szt.',
            price: 5,
            hasColors: true,
            defaultColor: 'Czerwony',
            colors: WINTER_COLORS,
            renderVisual: (sel) => `<div class="relative">${reindeerSvg(sel.hex, 'w-28 h-28')}<div class="absolute -bottom-1 left-1/2 -translate-x-1/2 w-12 h-6 rounded-md bg-amber-900 border-2 border-white shadow-sm"></div></div>`
          }
        ]
      },
      summer: {
        name: 'Lato',
        icon: '☀️',
        title: 'Kolekcja Letnia ☀️',
        desc: 'Letnie dekoracje już wkrótce.',
        themeClass: 'from-sky-500 to-cyan-700',
        btnClass: 'bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 text-white shadow-sm',
        products: []
      },
      easter: {
        name: 'Wiosna',
        icon: '🌷',
        title: 'Kolekcja Wiosenna 🌷',
        desc: 'Pastelowe zające w trzech rozmiarach i niespodzianki na wielkanocny stół.',
        themeClass: 'from-emerald-600 to-teal-700',
        btnClass: 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-sm',
        products: [
          {
            id: 'zajaczek_maly',
            title: 'Zajączek mały',
            desc: 'Wysokość ok. 60 mm',
            price: 5,
            hasColors: true,
            defaultColor: 'Różowy',
            colors: [
              { name: 'Różowy', hex: '#f472b6' },
              { name: 'Żółty', hex: '#facc15' },
              { name: 'Miętowy', hex: '#2dd4bf' }
            ],
            renderVisual: (sel) => `<svg viewBox="0 0 64 64" class="w-32 h-32 transition-colors duration-300 drop-shadow-sm" style="color: ${sel.hex};"><ellipse cx="26" cy="18" rx="4" ry="12" fill="currentColor"/><ellipse cx="38" cy="18" rx="4" ry="12" fill="currentColor"/><ellipse cx="32" cy="42" rx="12" ry="14" fill="currentColor"/><circle cx="32" cy="30" r="8" fill="currentColor"/></svg>`
          },
          {
            id: 'zajaczek_sredni',
            title: 'Zajączek średni',
            desc: 'Wysokość ok. 100 mm',
            price: 10,
            hasColors: true,
            defaultColor: 'Żółty',
            colors: [
              { name: 'Różowy', hex: '#f472b6' },
              { name: 'Żółty', hex: '#facc15' },
              { name: 'Miętowy', hex: '#2dd4bf' }
            ],
            renderVisual: (sel) => `<svg viewBox="0 0 64 64" class="w-32 h-32 transition-colors duration-300 drop-shadow-sm" style="color: ${sel.hex};"><ellipse cx="26" cy="16" rx="5" ry="14" fill="currentColor"/><ellipse cx="38" cy="16" rx="5" ry="14" fill="currentColor"/><ellipse cx="32" cy="42" rx="14" ry="16" fill="currentColor"/><circle cx="32" cy="28" r="9" fill="currentColor"/></svg>`
          },
          {
            id: 'zajaczek_duzy',
            title: 'Zajączek duży',
            desc: 'Wysokość ok. 150 mm',
            price: 15,
            hasColors: true,
            defaultColor: 'Miętowy',
            colors: [
              { name: 'Różowy', hex: '#f472b6' },
              { name: 'Żółty', hex: '#facc15' },
              { name: 'Miętowy', hex: '#2dd4bf' }
            ],
            renderVisual: (sel) => `<svg viewBox="0 0 64 64" class="w-32 h-32 transition-colors duration-300 drop-shadow-sm" style="color: ${sel.hex};"><ellipse cx="25" cy="14" rx="6" ry="16" fill="currentColor"/><ellipse cx="39" cy="14" rx="6" ry="16" fill="currentColor"/><ellipse cx="32" cy="42" rx="16" ry="18" fill="currentColor"/><circle cx="32" cy="26" r="11" fill="currentColor"/></svg>`
          },
          {
            id: 'jajko',
            title: 'Jajko niespodzianka',
            desc: 'Wymiary w przygotowaniu',
            price: 10,
            hasColors: true,
            defaultColor: 'Różowy',
            colors: [
              { name: 'Różowy', hex: '#f472b6' },
              { name: 'Żółty', hex: '#facc15' },
              { name: 'Miętowy', hex: '#2dd4bf' }
            ],
            renderVisual: (sel) => `<svg viewBox="0 0 64 64" class="w-32 h-32 transition-colors duration-300 drop-shadow-sm" style="color: ${sel.hex};"><ellipse cx="32" cy="36" rx="18" ry="24" fill="currentColor"/><path d="M14 36 Q32 30 50 36 Q32 42 14 36" fill="white" fill-opacity="0.25"/></svg>`
          }
        ]
      }
    };

    const DEFAULT_SPECS = {
      'Dynia': { weight: 42, hours: 1.7, maxOnBed: 8 },
      'Lisek': { weight: 55, hours: 2.2, maxOnBed: 16 },
      'Wiewiórka': { weight: 50, hours: 2.0, maxOnBed: 14 },
      'Taca': { weight: 110, hours: 3.3, maxOnBed: 1 },
      'Ogonek dyni': { weight: 2, hours: 0.15, maxOnBed: 40 },
      'Renifer mały': { weight: 25, hours: 1.0, maxOnBed: 12 },
      'Renifer średni': { weight: 50, hours: 2.0, maxOnBed: 6 },
      'Renifer duży': { weight: 90, hours: 3.5, maxOnBed: 3 },
      'Śnieżka': { weight: 4, hours: 0.3, maxOnBed: 30 },
      'Choinka-miseczka': { weight: 35, hours: 1.5, maxOnBed: 6 },
      'Reniferek': { weight: 10, hours: 0.5, maxOnBed: 20 },
      'Reniferek-Kinderek': { weight: 12, hours: 0.6, maxOnBed: 16 },
      'Zajączek mały': { weight: 28, hours: 1.1, maxOnBed: 20 },
      'Zajączek średni': { weight: 48, hours: 1.8, maxOnBed: 10 },
      'Zajączek duży': { weight: 75, hours: 2.9, maxOnBed: 6 },
      'Jajko niespodzianka': { weight: 45, hours: 1.7, maxOnBed: 12 }
    };

    const ALL_PRICES = {
      'Dynia': 10, 'Lisek': 5, 'Wiewiórka': 5, 'Taca': 10, 'Zestaw Jesienny': 40,
      'Renifer mały': 5, 'Renifer średni': 10, 'Renifer duży': 15,
      'Śnieżki': 10, 'Choinki-miseczki': 20, 'Reniferki': 10, 'Reniferek-Kinderek': 5,
      'Zajączek mały': 5, 'Zajączek średni': 10, 'Zajączek duży': 15, 'Jajko niespodzianka': 10
    };

    // Komplety ze sklepu: ile i jakich sztuk zawierają (w kolorze kompletu)
    const SET_PIECES = {
      'Śnieżki': { piece: 'Śnieżka', count: 5 },
      'Choinki-miseczki': { piece: 'Choinka-miseczka', count: 3 },
      'Reniferki': { piece: 'Reniferek', count: 3 }
    };

    // Cena z cennika; zestawy mają w nazwie wariant, np. "Zestaw Jesienny (Z liskiem)"
    function getUnitPrice(title) {
      if (title && title.startsWith('Zestaw Jesienny')) return ALL_PRICES['Zestaw Jesienny'];
      return ALL_PRICES[title] ?? 10;
    }

    // Kwota zamówienia: cena z dnia zamówienia, a dla starszych zamówień z cennika
    // Kwota zamówienia: produkty + wysyłka (withShipping = false: same produkty, np. do przychodu)
    function getOrderTotal(order, withShipping = true) {
      const shipping = withShipping ? (Number(order.shipping_cost) || 0) : 0;
      return shipping + getOrderItems(order).reduce((sum, item) => {
        const price = typeof item.unitPrice === 'number' ? item.unitPrice : getUnitPrice(item.title);
        return sum + price * (Number(item.qty) || 0);
      }, 0);
    }

    // Kolejność realizacji: pilne na początku, dalej od najstarszych
    function compareByPriority(a, b) {
      if (!!a.urgent !== !!b.urgent) return a.urgent ? -1 : 1;
      return new Date(a.created_at) - new Date(b.created_at);
    }

    function formatPLN(amount) {
      return `${amount.toFixed(2).replace('.', ',')} zł`;
    }

    // Pozycje do wyboru w zamówieniach ręcznych i edycji
    function getOrderableTitles() {
      return Object.keys(ALL_PRICES).flatMap(t =>
        t === 'Zestaw Jesienny' ? ['Zestaw Jesienny (Z liskiem)', 'Zestaw Jesienny (Z wiewiórką)'] : [t]
      );
    }

    const DEFAULT_COSTS = { filamentKg: 80, energyKwh: 1.15 };

    const DEFAULT_SPOOLS = {
      'Pomarańczowy': 1000,
      'Zielony': 1000,
      'Żółty': 1000,
      'Biały': 1000,
      'Brązowy': 1000,
      'Czerwony': 1000,
      'Różowy': 1000,
      'Miętowy': 1000
    };

    // ==========================================
    // WSPÓLNY STAN W CHMURZE (tabela app_state)
    // ==========================================
    const APP_STATE_DEFAULTS = {
      seasons: { easter: false, summer: false, autumn: true, christmas: false, custom: true },
      specs: DEFAULT_SPECS,
      costs: DEFAULT_COSTS,
      spools: DEFAULT_SPOOLS,
      shelf: {},
      packing: {},
      printjob: {}
    };

    // Klucze, pod którymi stan był wcześniej zapisywany w przeglądarce
    const LEGACY_STORAGE_KEYS = {
      seasons: 'bambu_seasons_active_v5',
      specs: 'bambu_specs_v5',
      costs: 'bambu_costs_v5',
      spools: 'bambu_spools_v5',
      shelf: 'bambu_shelf_v5',
      packing: 'bambu_packing_progress_v1'
    };

    const appState = {};

    function readState(key) {
      return appState[key] ?? APP_STATE_DEFAULTS[key];
    }

    function writeState(key, value) {
      appState[key] = value;
      supabaseClient
        .from('app_state')
        .upsert({ key, value, updated_at: new Date().toISOString() })
        .then(({ error }) => {
          if (error) alert(`Błąd zapisu do chmury (${key}): ${error.message}`);
        });
    }

    async function loadAppState(keys) {
      const { data, error } = await supabaseClient.from('app_state').select('key, value').in('key', keys);
      if (error) {
        console.error("Błąd pobierania stanu:", error.message);
        return false;
      }
      data.forEach(row => { appState[row.key] = row.value; });
      return true;
    }

    // Jednorazowe przeniesienie danych zapisanych wcześniej tylko w tej przeglądarce
    async function migrateLocalState() {
      for (const [key, lsKey] of Object.entries(LEGACY_STORAGE_KEYS)) {
        let local = null;
        try { local = JSON.parse(localStorage.getItem(lsKey)); } catch (e) { local = null; }
        if (local === null) continue;

        if (appState[key] === undefined) {
          const { error } = await supabaseClient
            .from('app_state')
            .upsert({ key, value: local, updated_at: new Date().toISOString() });
          if (error) continue;
          appState[key] = local;
        }
        try { localStorage.removeItem(lsKey); } catch (e) { /* brak dostępu do localStorage */ }
      }
    }

    function getSpecs() {
      return { ...DEFAULT_SPECS, ...readState('specs') };
    }
    function saveSpecs(specs) {
      writeState('specs', specs);
    }

    function getCosts() {
      return { ...DEFAULT_COSTS, ...readState('costs') };
    }
    function saveCosts(costs) {
      writeState('costs', costs);
    }

    function getSpools() {
      // Każdy kolor z palety ma swoją szpulę (nowy kolor startuje z 1000 g)
      const fromPalette = Object.fromEntries(shopPalette.filter(c => c.name !== 'Multikolor').map(c => [c.name, 1000]));
      return { ...DEFAULT_SPOOLS, ...fromPalette, ...readState('spools') };
    }
    function saveSpools(spools) {
      writeState('spools', spools);
    }

    function getShelf() {
      return { ...readState('shelf') };
    }
    function saveShelf(shelf) {
      writeState('shelf', shelf);
    }

    function clearWholeShelf() {
      if (confirm("Czy na pewno chcesz całkowicie wyzerować stan półki buforowej?")) {
        saveShelf({});
        updateHubStats();
        renderShelfView();
        renderOrdersView();
      }
    }

    function getSeasonsState() {
      return { ...APP_STATE_DEFAULTS.seasons, ...readState('seasons') };
    }
    function saveSeasonsState(state) {
      writeState('seasons', state);
    }

    // Zamienia znaki specjalne HTML, żeby dane od klientów nie mogły wstrzyknąć kodu
    function escapeHtml(value) {
      return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    // Bezpieczny argument tekstowy do atrybutu onclick="fn(...)"
    function jsArg(value) {
      return escapeHtml(JSON.stringify(String(value ?? '')));
    }

    // ==========================================
    // NA WYMIAR: haczyki, uchwyty i doniczki w wymiarach klienta
    // Podgląd 3D, waga, czas i plik 3MF liczy moduł na-wymiar/model3d.js
    // (zbudowany z projektu modelowanie3d: npm run build:lite)
    // ==========================================
    // Cena za sztukę: gramy × stawka + godziny druku × stawka, zaokrąglona w górę do pełnych złotych
    const CUSTOM_PRICING = { perGram: 0.2, perHour: 1.5, min: 8 };

    const CUSTOM_COLORS = [
      { name: 'Biały', hex: '#f5f5f4' },
      { name: 'Pomarańczowy', hex: '#c2410c' },
      { name: 'Zielony', hex: '#15803d' },
      { name: 'Żółty', hex: '#facc15' },
      { name: 'Czerwony', hex: '#dc2626' },
      { name: 'Różowy', hex: '#f472b6' },
      { name: 'Miętowy', hex: '#2dd4bf' },
      { name: 'Brązowy', hex: '#78350f' },
      { name: 'Czarny', hex: '#1c1917' }
    ];

    // grams/hours: wartości dla domyślnych wymiarów (cena „od” na kafelku, zanim wczyta się podgląd)
    const CUSTOM_PRODUCTS = [
      { id: 'wallHook', title: 'Haczyk ścienny', desc: 'Na ręcznik, kurtkę albo torbę. Ustawiasz wysięg, szerokość i wysokość.', grams: 5.3, hours: 0.39, defaultColor: 'Biały' },
      { id: 'hookRail', title: 'Listwa z haczykami', desc: 'Na klucze, smycze albo ścierki. Ustawiasz liczbę haczyków i odstęp.', grams: 17.6, hours: 0.95, defaultColor: 'Biały' },
      { id: 'shelfHook', title: 'Haczyk pod półkę', desc: 'Wsuwany na półkę, bez wiercenia. Podajesz grubość półki.', grams: 7.6, hours: 0.5, defaultColor: 'Biały' },
      { id: 'toiletPaperHolder', title: 'Uchwyt na papier toaletowy', desc: 'Ramię z końcówką w górę, opcjonalnie z półeczką na telefon.', grams: 17.5, hours: 0.95, defaultColor: 'Biały' },
      { id: 'paperTowelHolder', title: 'Uchwyt na ręcznik papierowy', desc: 'Na ścianę, pod szafkę albo nasuwany na półkę. Podajesz szerokość rolki.', grams: 68.9, hours: 3.28, defaultColor: 'Biały' },
      { id: 'pot', title: 'Doniczka z podstawką', desc: 'Okrągła, z otworami odpływowymi. Ustawiasz średnicę u góry i na dole, wysokość i fakturę ścianki.', grams: 112.1, hours: 5.25, defaultColor: 'Biały' },
      { id: 'keyShelf', title: 'Wieszak na klucze z półką', desc: 'Haczyki na klucze i półeczka na portfel albo telefon.', grams: 49.1, hours: 2.38, defaultColor: 'Biały' },
      { id: 'plantLabel', title: 'Tabliczka do roślin', desc: 'Wbijana tabliczka z Twoim napisem, z ramką albo bez. Kolor tabliczki i napisu wybierasz osobno.', grams: 4, hours: 0.33, defaultColor: 'Biały', defaultAccent: 'Zielony' }
    ];

    function customPrice(grams, hours) {
      return Math.max(CUSTOM_PRICING.min, Math.ceil(grams * CUSTOM_PRICING.perGram + hours * CUSTOM_PRICING.perHour));
    }

    CATALOG.custom = {
      name: 'Dom',
      icon: '🏠',
      title: 'Dom – na wymiar 🏠',
      desc: 'Praktyczne rzeczy do domu w wymiarach, które sam ustawiasz: pojemniki, organizery, uchwyty i doniczki.',
      themeClass: 'from-stone-700 to-stone-900',
      btnClass: 'bg-stone-900 hover:bg-stone-800 text-white shadow-sm',
      isCustom: true,
      products: CUSTOM_PRODUCTS
    };

    // ==========================================
    // KATALOG PRODUKTÓW Z BAZY (Ustawienia → Produkty w sklepie)
    // ==========================================
    // Wbudowane rysunki dla produktów bez zdjęć (produkty dodane przed edytorem)
    const BUILTIN_VISUALS = {
      'reindeer': (hex, sel) => reindeerSvg(hex, sel.sizeScale || 'w-32 h-32'),
      'snowflakes': (hex) => `<svg viewBox="0 0 64 64" class="w-36 h-36 transition-colors duration-300 drop-shadow-sm">${[[32, 30, 1], [14, 16, 0.55], [50, 14, 0.5], [14, 48, 0.5], [50, 48, 0.55]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})" stroke="${hex}" stroke-width="3.2" stroke-linecap="round" fill="none"><path d="M0 -14 V14 M-12 -7 L12 7 M-12 7 L12 -7 M-4 -11 L0 -7 L4 -11 M-4 11 L0 7 L4 11"/></g><g transform="translate(${x} ${y}) scale(${k})" stroke="#a8a29e" stroke-width="0.6" fill="none"><path d="M0 -14 V14 M-12 -7 L12 7 M-12 7 L12 -7"/></g>`).join('')}</svg>`,
      'treebowls': (hex) => `<svg viewBox="0 0 64 64" class="w-36 h-36 transition-colors duration-300 drop-shadow-sm">${[[18, 0.7], [46, 0.7], [32, 1]].map(([x, k]) => `<g transform="translate(${x} 34) scale(${k})"><polygon points="0,-24 -16,18 16,18" fill="${hex}" stroke="#78716c" stroke-width="0.8"/><ellipse cx="0" cy="14" rx="11" ry="3.5" fill="#1c1917" fill-opacity="0.18"/><rect x="-3" y="18" width="6" height="5" fill="#92400e"/></g>`).join('')}</svg>`,
      'reindeers3': (hex) => `<div class="flex items-end justify-center -space-x-4">${reindeerSvg(hex, 'w-16 h-16')}${reindeerSvg(hex, 'w-20 h-20')}${reindeerSvg(hex, 'w-16 h-16')}</div>`,
      'kinderek': (hex) => `<div class="relative">${reindeerSvg(hex, 'w-28 h-28')}<div class="absolute -bottom-1 left-1/2 -translate-x-1/2 w-12 h-6 rounded-md bg-amber-900 border-2 border-white shadow-sm"></div></div>`,
      'bunny-s': (hex) => `<svg viewBox="0 0 64 64" class="w-32 h-32 transition-colors duration-300 drop-shadow-sm" style="color: ${hex};"><ellipse cx="26" cy="18" rx="4" ry="12" fill="currentColor"/><ellipse cx="38" cy="18" rx="4" ry="12" fill="currentColor"/><ellipse cx="32" cy="42" rx="12" ry="14" fill="currentColor"/><circle cx="32" cy="30" r="8" fill="currentColor"/></svg>`,
      'bunny-m': (hex) => `<svg viewBox="0 0 64 64" class="w-32 h-32 transition-colors duration-300 drop-shadow-sm" style="color: ${hex};"><ellipse cx="26" cy="16" rx="5" ry="14" fill="currentColor"/><ellipse cx="38" cy="16" rx="5" ry="14" fill="currentColor"/><ellipse cx="32" cy="42" rx="14" ry="16" fill="currentColor"/><circle cx="32" cy="28" r="9" fill="currentColor"/></svg>`,
      'bunny-l': (hex) => `<svg viewBox="0 0 64 64" class="w-32 h-32 transition-colors duration-300 drop-shadow-sm" style="color: ${hex};"><ellipse cx="25" cy="14" rx="6" ry="16" fill="currentColor"/><ellipse cx="39" cy="14" rx="6" ry="16" fill="currentColor"/><ellipse cx="32" cy="42" rx="16" ry="18" fill="currentColor"/><circle cx="32" cy="26" r="11" fill="currentColor"/></svg>`,
      'egg': (hex) => `<svg viewBox="0 0 64 64" class="w-32 h-32 transition-colors duration-300 drop-shadow-sm" style="color: ${hex};"><ellipse cx="32" cy="36" rx="18" ry="24" fill="currentColor"/><path d="M14 36 Q32 30 50 36 Q32 42 14 36" fill="white" fill-opacity="0.25"/></svg>`
    };
    const VARIANT_SCALES = ['w-24 h-24', 'w-32 h-32', 'w-40 h-40'];

    // Produkty z kodu: Zestaw Jesienny (logika wariantów) i katalog awaryjny, gdy baza nie odpowie
    const CODE_PRODUCTS = {};
    SEASON_ORDER.forEach(key => { CODE_PRODUCTS[key] = CATALOG[key].products.slice(); });
    const CUSTOM_PRODUCT_DEFS = CUSTOM_PRODUCTS.map(p => ({ ...p }));
    const BASE_SPECS = { ...DEFAULT_SPECS };

    let shopPalette = CUSTOM_COLORS.map(c => ({ ...c }));
    let catalogRows = [];

    // „Mix kolorów”: sztuki zamówienia w różnych kolorach produktu (rozdzielane w planerze)
    const MIX_COLOR = 'Mix kolorów';
    function mixGradient(hexes) {
      if (hexes.length < 2) return hexes[0] || '#a8a29e';
      const step = 360 / hexes.length;
      return `conic-gradient(${hexes.map((h, i) => `${h} ${Math.round(i * step)}deg ${Math.round((i + 1) * step)}deg`).join(', ')})`;
    }

    // Zdjęcia koloru zapisane jako jeden adres (stare wpisy) albo lista adresów
    function photoList(byColor, name) {
      const v = (byColor || {})[name];
      return (Array.isArray(v) ? v : [v]).filter(Boolean);
    }

    function paletteHex(name) {
      return (shopPalette.find(c => c.name === name) || {}).hex || '#a8a29e';
    }

    function productImageTag(src, alt) {
      return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" class="w-full h-full object-contain drop-shadow-sm transition-all duration-300">`;
    }

    function placeholderVisual() {
      return `<div class="flex flex-col items-center gap-2 text-stone-300"><svg viewBox="0 0 24 24" class="w-16 h-16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/></svg><span class="text-[11px] font-semibold">Zdjęcie wkrótce</span></div>`;
    }

    // Wiersz z bazy -> produkt w formacie sklepu
    function productFromRow(row) {
      const images = row.images || {};
      if (row.kind === 'bundle') {
        const base = CODE_PRODUCTS.autumn.find(p => p.isBundle);
        return {
          ...base, desc: row.description, note: row.note, price: Number(row.price),
          renderVisual: images.main ? () => productImageTag(images.main, base.title) : base.renderVisual
        };
      }
      // Zdjęcia koloru: lista (kilka ujęć), a gdy brak – zdjęcie główne
      const photosOf = name => { const list = photoList(images.byColor, name); return list.length ? list : (images.main ? [images.main] : []); };
      const withPhotos = c => { const imgs = photosOf(c.name); return { ...c, imgs, img: imgs[0] || null }; };
      const colors = (row.colors || []).map(name => withPhotos({ name, hex: paletteHex(name) }));
      if (row.allow_mix && colors.length > 1) {
        colors.push(withPhotos({ name: MIX_COLOR, hex: colors[0].hex, swatch: mixGradient(colors.map(c => c.hex)) }));
      }
      const variants = row.variants || [];
      const visual = BUILTIN_VISUALS[row.visual];
      return {
        id: row.id,
        title: row.title,
        stockName: row.stock_name || row.title,
        desc: row.description,
        note: row.note,
        price: Number(row.price),
        hasColors: colors.length > 1,
        colors,
        defaultColor: row.default_color || (colors[0] && colors[0].name),
        sizes: variants.length ? variants.map((v, i) => ({ name: v.name, price: Number(v.price), stockName: v.stockName, scale: VARIANT_SCALES[Math.min(i, 2)] })) : null,
        defaultSize: variants.length ? variants[0].name : null,
        renderVisual: (sel) => {
          const imgs = sel.imgs && sel.imgs.length ? sel.imgs : (sel.img ? [sel.img] : []);
          if (!imgs.length) return visual ? visual(sel.hex, sel) : placeholderVisual();
          return productImageTag(imgs[Math.min(sel.photo || 0, imgs.length - 1)], row.title);
        }
      };
    }

    // Nazwy modeli (do planera, półki i specyfikacji druku) dla wiersza produktu
    function rowModelNames(row) {
      if (row.kind !== 'simple') return [];
      const variants = row.variants || [];
      if (variants.length) return variants.map(v => v.stockName);
      if (row.set_count && row.set_piece) return [row.set_piece];
      return [row.stock_name || row.title];
    }

    function applyCatalog(rows, settings) {
      if (Array.isArray(settings.palette) && settings.palette.length) {
        shopPalette = settings.palette;
        CUSTOM_COLORS.splice(0, CUSTOM_COLORS.length, ...shopPalette.map(c => ({ ...c })));
      }
      if (settings.pricing) Object.assign(CUSTOM_PRICING, settings.pricing);
      if (!rows || rows.length === 0) return;   // brak katalogu w bazie: zostaje katalog z kodu

      catalogRows = [...rows].sort((a, b) => a.position - b.position);
      SEASON_ORDER.forEach(key => {
        const visible = catalogRows.filter(r => r.collection === key && r.visible);
        if (key === 'custom') {
          const list = visible.map(r => {
            const def = CUSTOM_PRODUCT_DEFS.find(d => d.id === r.id);
            return def ? { ...def, title: r.title, desc: r.description, image: (r.images || {}).main || null } : null;
          }).filter(Boolean);
          CUSTOM_PRODUCTS.splice(0, CUSTOM_PRODUCTS.length, ...list);
        } else {
          CATALOG[key].products = visible.map(productFromRow);
        }
      });
      rebuildCatalogDerived();
    }

    // Cennik, modele do planera i komplety wyliczane z katalogu
    function rebuildCatalogDerived() {
      const models = new Set(['Dynia', 'Lisek', 'Wiewiórka', 'Taca', 'Ogonek dyni']);
      const prices = { 'Taca': 10 };
      Object.keys(SET_PIECES).forEach(k => delete SET_PIECES[k]);

      catalogRows.forEach(r => {
        if (r.kind === 'custom') return;
        if (r.kind === 'bundle') { prices['Zestaw Jesienny'] = Number(r.price); return; }
        const variants = r.variants || [];
        if (variants.length) {
          variants.forEach(v => { prices[v.stockName] = Number(v.price); });
        } else {
          const name = r.stock_name || r.title;
          prices[name] = Number(r.price);
          if (r.set_count && r.set_piece) SET_PIECES[name] = { piece: r.set_piece, count: r.set_count };
        }
        rowModelNames(r).forEach(m => models.add(m));
      });

      Object.keys(ALL_PRICES).forEach(k => delete ALL_PRICES[k]);
      Object.assign(ALL_PRICES, prices);
      Object.keys(DEFAULT_SPECS).forEach(k => delete DEFAULT_SPECS[k]);
      models.forEach(m => { DEFAULT_SPECS[m] = BASE_SPECS[m] || { weight: 50, hours: 2, maxOnBed: 8 }; });
    }

    // Wysyłka do Paczkomatu (ustawienia z bazy: włączona, cena, numer BLIK)
    let shopShipping = { enabled: false, price: 15, blik_phone: null };

    async function loadCatalog() {
      const [products, settings, shipping] = await Promise.all([
        supabaseClient.from('products').select('*').order('position'),
        supabaseClient.from('shop_settings').select('key, value'),
        supabaseClient.from('shop_shipping').select('enabled, price, blik_phone').maybeSingle()
      ]);
      if (!shipping.error && shipping.data) shopShipping = { ...shipping.data, price: Number(shipping.data.price) };
      if (products.error || settings.error) {
        console.error('Błąd pobierania katalogu:', (products.error || settings.error).message);
        return false;
      }
      const map = {};
      (settings.data || []).forEach(r => { map[r.key] = r.value; });
      applyCatalog(products.data || [], map);
      return true;
    }

    // Waga i czas pozycji na wymiar (do planera i statystyk), klucz: tytuł pozycji
    const CUSTOM_SPECS = {};
    function rememberCustomSpec(item) {
      if (item && item.custom && typeof item.custom.grams === 'number') {
        CUSTOM_SPECS[item.title] = { weight: item.custom.grams, hours: item.custom.hours, maxOnBed: item.custom.maxOnBed || 1 };
      }
    }
    function specOf(specs, title) {
      return specs[title] || CUSTOM_SPECS[title];
    }

    let model3dPromise = null;
    function loadModel3D() {
      if (!model3dPromise) {
        model3dPromise = new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'na-wymiar/model3d.js';
          s.onload = () => window.Model3D.ready.then(() => resolve(window.Model3D), reject);
          s.onerror = () => { model3dPromise = null; reject(new Error('Nie udało się wczytać modułu 3D.')); };
          document.head.appendChild(s);
        });
      }
      return model3dPromise;
    }

    function renderCustomGrid(grid) {
      CUSTOM_PRODUCTS.forEach(p => {
        const card = document.createElement('div');
        card.className = "bg-white rounded-3xl p-5 border border-stone-200 shadow-xs hover:shadow-md transition flex flex-col justify-between";
        card.innerHTML = `
          <div>
            <button type="button" onclick="openCustomizer('${p.id}')" class="w-full aspect-square rounded-2xl bg-stone-50 border border-stone-100 flex items-center justify-center p-4 mb-4 overflow-hidden">
              <img src="${escapeHtml(p.image || `na-wymiar/${p.id}.webp`)}" alt="${escapeHtml(p.title)}" loading="lazy" decoding="async" width="600" height="600" class="w-full h-full object-contain drop-shadow-sm">
            </button>
            <div class="flex justify-between items-start gap-3">
              <div>
                <h3 class="font-heading font-bold text-base text-stone-900">${escapeHtml(p.title)}</h3>
                <p class="text-xs font-semibold text-stone-500 mt-0.5 tracking-tight">${escapeHtml(p.desc)}</p>
              </div>
              <span class="font-heading font-extrabold text-lg text-stone-900 whitespace-nowrap"><span class="text-xs font-semibold text-stone-500">od</span> ${customPrice(p.grams, p.hours).toFixed(2)} zł</span>
            </div>
          </div>
          <div class="mt-5 pt-4 border-t border-stone-100">
            <button onclick="openCustomizer('${p.id}')" class="w-full py-3 bg-stone-900 hover:bg-stone-800 text-white rounded-2xl text-xs font-bold transition-all duration-200 active:scale-95">
              📐 Dopasuj wymiary
            </button>
          </div>
        `;
        grid.appendChild(card);
      });
    }

    // Stan otwartego konfiguratora
    const customizer = { id: null, values: {}, color: null, qty: 1, est: null, viewer: null, timer: null };

    function customProduct(id) {
      return CUSTOM_PRODUCTS.find(p => p.id === id);
    }

    async function openCustomizer(id) {
      const p = customProduct(id);
      if (!p) return;
      customizer.id = id;
      customizer.qty = 1;
      customizer.est = null;
      customizer.color = customizer.color && CUSTOM_COLORS.some(c => c.name === customizer.color) ? customizer.color : p.defaultColor;
      customizer.accent = p.defaultAccent || null;
      if (customizer.accent === customizer.color) customizer.color = p.defaultColor;
      document.getElementById('custom-title').textContent = p.title;
      document.getElementById('custom-desc').textContent = p.desc;
      document.getElementById('custom-qty').textContent = 1;
      document.getElementById('custom-price').textContent = '–';
      document.getElementById('custom-est').textContent = '';
      document.getElementById('custom-dims').innerHTML = '';
      document.getElementById('custom-add').disabled = true;
      document.getElementById('custom-view-status').classList.remove('hidden');
      document.getElementById('custom-view-status').textContent = 'Wczytuję podgląd 3D…';
      renderCustomColors();
      document.getElementById('custom-modal').classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      try {
        const M3 = await loadModel3D();
        if (customizer.id !== id) return;
        if (!M3.model(id).accent) customizer.accent = null;
        renderCustomColors();
        customizer.values = M3.clean(id, {});
        if (!customizer.viewer) customizer.viewer = M3.viewer(document.getElementById('custom-view'));
        document.getElementById('custom-view-status').classList.add('hidden');
        renderCustomDims();
        refreshCustomizer();
      } catch (err) {
        document.getElementById('custom-view-status').textContent = err.message;
      }
    }

    function closeCustomizer() {
      document.getElementById('custom-modal').classList.add('hidden');
      document.body.style.overflow = '';
      customizer.id = null;
    }

    function renderCustomColors() {
      document.getElementById('custom-color-name').textContent = customizer.color;
      document.getElementById('custom-colors').innerHTML = CUSTOM_COLORS.map(c => `
        <button type="button" onclick="setCustomColor('${c.name}')"
          class="swatch-btn ${customizer.color === c.name ? 'active' : ''} w-7 h-7 rounded-full transition"
          style="background-color: ${c.hex}; ${c.name === 'Biały' ? 'border: 1px solid #d6d3d1;' : ''}" title="${c.name}"></button>
      `).join('');
      // Drugi kolor (napis na tabliczce): tylko gdy model go ma
      const M3 = window.Model3D;
      const accentLabel = customizer.accent && M3 && customizer.id ? M3.model(customizer.id).accent : null;
      document.getElementById('custom-accent-wrap').classList.toggle('hidden', !accentLabel);
      if (!accentLabel) return;
      document.getElementById('custom-accent-label').textContent = accentLabel;
      document.getElementById('custom-accent-name').textContent = customizer.accent;
      document.getElementById('custom-accents').innerHTML = CUSTOM_COLORS.map(c => `
        <button type="button" onclick="setCustomAccent('${c.name}')"
          class="swatch-btn ${customizer.accent === c.name ? 'active' : ''} w-7 h-7 rounded-full transition"
          style="background-color: ${c.hex}; ${c.name === 'Biały' ? 'border: 1px solid #d6d3d1;' : ''}" title="${c.name}"></button>
      `).join('');
    }

    function setCustomAccent(name) {
      customizer.accent = name;
      renderCustomColors();
      refreshCustomizer(true);
    }

    // Kolor w koszyku i zamówieniu: „Biały” albo „Biały, napis Zielony”
    function customColorText() {
      return customizer.accent ? `${customizer.color}, napis ${customizer.accent}` : customizer.color;
    }

    function setCustomColor(name) {
      customizer.color = name;
      renderCustomColors();
      refreshCustomizer(true);
    }

    function formatMm(x) {
      return String(Math.round(Number(x) * 10) / 10).replace('.', ',');
    }

    // Pola wymiarów z opisu modelu (suwak + pole liczby, przełączniki, wybór, napis)
    function renderCustomDims() {
      const M3 = window.Model3D;
      const v = customizer.values;
      const box = document.getElementById('custom-dims');
      box.innerHTML = M3.model(customizer.id).dims.filter(d => !d.show || d.show(v)).map(d => {
        const hint = d.hint ? `<p class="text-[10px] text-stone-400 mt-1">${escapeHtml(d.hint)}</p>` : '';
        if (d.type === 'number') {
          return `
            <div>
              <div class="flex items-center justify-between gap-2 mb-1">
                <label for="dim-${d.key}" class="text-xs font-semibold text-stone-700">${escapeHtml(d.label)}</label>
                <span class="flex items-center gap-1">
                  <input type="number" inputmode="decimal" id="dimn-${d.key}" value="${v[d.key]}" min="${d.min}" max="${d.max}" step="${d.step || 1}"
                    onchange="setCustomDim('${d.key}', this.value, true)" class="w-16 text-right text-xs font-bold bg-stone-50 border border-stone-300 rounded-lg px-2 py-1">
                  <span class="text-[11px] text-stone-500 w-7">${escapeHtml(d.unit || '')}</span>
                </span>
              </div>
              <input type="range" id="dim-${d.key}" value="${v[d.key]}" min="${d.min}" max="${d.max}" step="${d.step || 1}"
                oninput="setCustomDim('${d.key}', this.value, false)" class="w-full accent-stone-900">
              ${hint}
            </div>`;
        }
        if (d.type === 'select') {
          return `
            <div>
              <span class="text-xs font-semibold text-stone-700 block mb-1">${escapeHtml(d.label)}</span>
              <div class="grid ${d.options.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'} gap-2">
                ${d.options.map(o => `
                  <button type="button" onclick="setCustomDim('${d.key}', ${jsArg(o.value)}, true)"
                    class="py-2 px-2 rounded-xl border text-xs font-bold transition ${v[d.key] === o.value ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'}">${escapeHtml(o.label)}</button>
                `).join('')}
              </div>
              ${hint}
            </div>`;
        }
        if (d.type === 'bool') {
          return `
            <label class="flex items-center justify-between p-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs">
              <span class="font-semibold text-stone-700">${escapeHtml(d.label)}</span>
              <input type="checkbox" ${v[d.key] ? 'checked' : ''} onchange="setCustomDim('${d.key}', this.checked, true)" class="w-4 h-4 rounded text-stone-900">
            </label>`;
        }
        return `
          <div>
            <label for="dim-${d.key}" class="text-xs font-semibold text-stone-700 block mb-1">${escapeHtml(d.label)}</label>
            <input type="text" id="dim-${d.key}" value="${escapeHtml(v[d.key])}" maxlength="${d.max_len || 24}"
              oninput="setCustomDim('${d.key}', this.value, false)" class="w-full text-xs bg-stone-50 border border-stone-300 rounded-xl px-3 py-2.5">
            ${hint}
          </div>`;
      }).join('');
    }

    function setCustomDim(key, value, rerender) {
      const M3 = window.Model3D;
      const d = M3.model(customizer.id).dims.find(x => x.key === key);
      const raw = { ...customizer.values, [key]: d.type === 'number' ? Number(value) : value };
      if (d.type === 'text' && !String(value).trim()) raw[key] = '';
      customizer.values = M3.clean(customizer.id, raw);
      if (d.type === 'text') customizer.values[key] = String(value).slice(0, d.max_len || 24);
      if (d.type === 'number') {
        const n = document.getElementById(`dimn-${key}`), r = document.getElementById(`dim-${key}`);
        if (n && document.activeElement !== n) n.value = customizer.values[key];
        if (n && rerender) n.value = customizer.values[key];
        if (r) r.value = customizer.values[key];
      }
      if (rerender && d.type !== 'number') renderCustomDims();
      document.getElementById('custom-add').disabled = true;
      document.getElementById('custom-est').textContent = 'Przeliczam…';
      clearTimeout(customizer.timer);
      customizer.timer = setTimeout(() => refreshCustomizer(), 150);
    }

    // Dwa filamenty w jednej pozycji („Biały, napis Zielony”): napis to ok. 10% wagi tabliczki
    function filamentShares(color, grams) {
      const m = /^(.*), napis (.*)$/.exec(color || '');
      return m ? [[m[1], grams * 0.9], [m[2], grams * 0.1]] : [[color, grams]];
    }

    function customColorHex(name = customizer.color) {
      return (CUSTOM_COLORS.find(c => c.name === name) || CUSTOM_COLORS[0]).hex;
    }

    // Przebudowuje podgląd i liczy wagę, czas i cenę
    function refreshCustomizer(colorOnly) {
      const M3 = window.Model3D;
      if (!M3 || !customizer.id || !customizer.viewer) return;
      const id = customizer.id;
      const v = { ...customizer.values };
      if (id === 'plantLabel' && !String(v.text || '').trim()) {
        document.getElementById('custom-est').textContent = 'Wpisz napis na tabliczce.';
        document.getElementById('custom-add').disabled = true;
        return;
      }
      try {
        customizer.viewer.show(id, v, customColorHex(), customizer.accent ? { accent: customColorHex(customizer.accent) } : {});
        if (!colorOnly || !customizer.est) {
          const e = M3.estimate(id, v);
          const s = e.size;
          customizer.est = {
            grams: e.grams,
            hours: e.hours,
            pieces: e.pieces,
            maxOnBed: Math.max(1, Math.floor(240 / (s[0] + 5)) * Math.floor(240 / (s[1] + 5))),
            price: customPrice(e.grams, e.hours),
            fits: e.fits !== false,
            longest: e.longest,
            bed: e.bed || 240
          };
        }
        const est = customizer.est;
        if (!est.fits) {
          document.getElementById('custom-price').textContent = '–';
          document.getElementById('custom-est').textContent =
            `Za duży na drukarkę: ma ${est.longest} mm, a mieści się najwyżej ${est.bed} mm. Zmniejsz któryś wymiar.`;
          document.getElementById('custom-add').disabled = true;
          return;
        }
        document.getElementById('custom-price').textContent = `${est.price.toFixed(2)} zł`;
        document.getElementById('custom-est').textContent =
          // Gramy i czas druku zostają tylko w panelu (planer, statystyki), klient ich nie widzi
          est.pieces > 1 ? `Model składa się z ${est.pieces} części.` : '';
        document.getElementById('custom-add').disabled = false;
      } catch (err) {
        document.getElementById('custom-est').textContent = 'Nie udało się zbudować modelu w tych wymiarach. Zmień któryś wymiar.';
        document.getElementById('custom-add').disabled = true;
      }
    }

    function changeCustomQty(delta) {
      customizer.qty = Math.max(1, customizer.qty + delta);
      document.getElementById('custom-qty').textContent = customizer.qty;
    }

    function addCustomToCart() {
      const M3 = window.Model3D;
      const p = customProduct(customizer.id);
      const est = customizer.est;
      if (!M3 || !p || !est) return;
      const values = M3.clean(customizer.id, customizer.values);
      if (customizer.id === 'plantLabel') values.text = String(customizer.values.text || '').trim().slice(0, 16);
      const summary = M3.model(customizer.id).summary(values);
      const title = `${p.title} (${summary})`.slice(0, 100);
      const item = {
        title,
        color: customColorText(),
        unitPrice: est.price,
        qty: customizer.qty,
        isBundle: false,
        variant: null,
        custom: { model: customizer.id, values, summary, grams: est.grams, hours: est.hours, maxOnBed: est.maxOnBed, ...(customizer.accent ? { baseColor: customizer.color, accentColor: customizer.accent } : {}) }
      };
      rememberCustomSpec(item);
      const existing = cart.find(i => i.title === item.title && i.color === item.color);
      if (existing) existing.qty += item.qty;
      else cart.push(item);
      updateCartUI();

      const btn = document.getElementById('custom-add');
      btn.textContent = '✓ Dodano!';
      setTimeout(() => {
        btn.textContent = '+ Dodaj do koszyka';
        closeCustomizer();
      }, 600);
    }

    // Panel: plik 3MF pozycji na wymiar, dokładnie w wymiarach z zamówienia
    async function downloadCustomItem(orderId, index) {
      const order = cloudOrders.find(o => String(o.id) === String(orderId));
      const item = order && getOrderItems(order)[index];
      if (!item || !item.custom) return;
      try {
        const M3 = await loadModel3D();
        const c = item.custom;
        M3.download(c.model, c.values, `ZAM-${order.id} ${item.title} ${item.color || ''}`, '3mf',
          c.accentColor ? { base: c.baseColor, accent: c.accentColor } : undefined);
      } catch (err) {
        alert('Nie udało się przygotować pliku 3MF: ' + err.message);
      }
    }

    let activeSeasonKey = 'autumn';
    const productSelectedState = {};
    const quantities = {};
    let cart = [];

    function renderSeasonSelector() {
      const activeState = getSeasonsState();
      // Podgląd przed włączeniem: adres z ?na-wymiar pokazuje zakładkę „Na wymiar” tylko w tej przeglądarce
      if (new URLSearchParams(location.search).has('na-wymiar')) {
        activeState.custom = true;
        if (!renderSeasonSelector.previewed) { renderSeasonSelector.previewed = true; activeSeasonKey = 'custom'; }
      }
      const container = document.getElementById('season-selector-bar');
      container.innerHTML = '';

      if (!activeState[activeSeasonKey]) {
        const firstEnabled = SEASON_ORDER.find(k => CATALOG[k] && activeState[k]);
        activeSeasonKey = firstEnabled || 'autumn';
      }

      SEASON_ORDER.filter(key => CATALOG[key]).forEach(key => {
        const config = CATALOG[key];
        const isEnabled = activeState[key] === true;
        const isCurrent = key === activeSeasonKey;

        const btn = document.createElement('button');
        if (isEnabled) {
          btn.className = `px-4 py-2 rounded-full text-xs font-bold transition flex items-center gap-1.5 ${isCurrent ? 's-chip-active border shadow-sm' : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'}`;
          btn.innerHTML = `<span>${config.icon}</span> <span>${config.name}</span>`;
          btn.onclick = () => switchSeason(key);
        } else {
          btn.className = `px-3.5 py-1.5 rounded-full text-xs font-semibold bg-stone-100 border border-stone-200 text-stone-400 flex items-center gap-1.5 cursor-not-allowed`;
          btn.innerHTML = `<span>${config.icon}</span> <span>${config.name}</span> <span class="text-[10px]">🔒</span>`;
          btn.title = "Kolekcja obecnie niedostępna";
        }
        container.appendChild(btn);
      });

      const currentConfig = CATALOG[activeSeasonKey];
      document.body.dataset.season = activeSeasonKey;
      document.documentElement.dataset.season = activeSeasonKey;
      try { localStorage.setItem('sezonowe3d_season', activeSeasonKey); } catch (e) { /* brak pamięci */ }
      document.getElementById('banner-title').textContent = currentConfig.title;
      document.getElementById('banner-desc').textContent = currentConfig.desc;
      
      const banner = document.getElementById('season-banner');
      const photo = currentConfig.bannerImg;
      banner.className = `p-6 rounded-3xl s-gradient text-white shadow-md relative overflow-hidden transition-all duration-300${photo ? ' sm:p-10 min-h-[190px] sm:min-h-[300px] flex items-center' : ''}`;
      document.getElementById('banner-photo').classList.toggle('hidden', !photo);
      document.getElementById('banner-text').className = `relative z-10 ${photo ? 'max-w-[58%] sm:max-w-[42%]' : 'max-w-md'}`;
      if (photo) {
        const img = document.getElementById('banner-photo-img');
        if (img.getAttribute('src') !== photo) img.setAttribute('src', photo);
      }

      renderProductsGrid();
    }

    function switchSeason(key) {
      activeSeasonKey = key;
      renderSeasonSelector();
    }

    function renderProductsGrid() {
      const grid = document.getElementById('products-grid');
      grid.innerHTML = '';
      const currentConfig = CATALOG[activeSeasonKey];
      if (currentConfig.isCustom) return renderCustomGrid(grid);

      if (currentConfig.products.length === 0) {
        grid.innerHTML = `<div class="col-span-full p-8 text-center bg-white rounded-3xl border border-stone-200 text-sm text-stone-500">Ta kolekcja jest w przygotowaniu – zajrzyj wkrótce!</div>`;
        return;
      }

      currentConfig.products.forEach(p => grid.appendChild(createProductCard(p)));
    }

    // Karta produktu w sklepie (preview = podgląd w edytorze, bez klikania)
    function createProductCard(p, preview = false) {
        if (!productSelectedState[p.id]) {
          if (p.isBundle) {
            productSelectedState[p.id] = { variant: p.defaultVariant || 'Z liskiem' };
          } else {
            const defCol = (p.colors && (p.colors.find(c => c.name === p.defaultColor) || p.colors[0])) || { name: 'Pomarańczowy', hex: '#c2410c' };
            productSelectedState[p.id] = {
              color: defCol.name,
              hex: defCol.hex,
              img: defCol.img || null,
              imgs: defCol.imgs || null,
              photo: 0,
              size: p.sizes ? (p.defaultSize || p.sizes[0].name) : null
            };
          }
        }
        if (!quantities[p.id]) quantities[p.id] = 1;

        const currentSel = productSelectedState[p.id];
        const selectedSize = getSelectedSize(p, currentSel);
        if (selectedSize) currentSel.sizeScale = selectedSize.scale;
        const card = document.createElement('div');
        card.className = `bg-white rounded-3xl p-5 border border-stone-200 shadow-xs hover:shadow-md transition flex flex-col justify-between${preview ? ' pointer-events-none' : ''}`;

        let optionsHtml = '';
        if (p.isBundle) {
          optionsHtml = `
            <div class="mt-4">
              <span class="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-2">
                Wybierz zwierzaka w zestawie:
              </span>
              <div class="grid grid-cols-2 gap-2">
                ${p.variants.map(v => `
                  <button type="button" onclick="setBundleVariant(${jsArg(p.id)}, ${jsArg(v.name)})" 
                    class="py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${currentSel.variant === v.name ? 's-selected shadow-xs' : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'}">
                    <span>${v.icon}</span> <span>${escapeHtml(v.name)}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          `;
        } else if (p.hasColors) {
          const swatches = p.colors.map(c => `
            <button type="button" onclick="setProductColor(${jsArg(p.id)}, ${jsArg(c.name)})" 
              class="swatch-btn ${currentSel.color === c.name ? 'active' : ''} w-7 h-7 rounded-full transition" 
              style="background: ${escapeHtml(c.swatch || c.hex)}; border: 1px solid #d6d3d1;" 
              title="${escapeHtml(c.name)}" aria-label="${escapeHtml(c.name)}">
            </button>
          `).join('');

          const sizesHtml = p.sizes ? `
            <div class="mt-4">
              <span class="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-2">
                Wariant: <strong class="text-stone-800">${escapeHtml(selectedSize.name)}</strong>
              </span>
              <div class="grid grid-cols-3 gap-2">
                ${p.sizes.map(sz => `
                  <button type="button" onclick="setProductSize(${jsArg(p.id)}, ${jsArg(sz.name)})"
                    class="py-2 px-2 rounded-xl border text-xs font-bold transition ${selectedSize.name === sz.name ? 's-chip-active shadow-xs' : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'}">
                    ${escapeHtml(sz.name)}<span class="block text-[10px] font-semibold opacity-80">${sz.price} zł</span>
                  </button>
                `).join('')}
              </div>
            </div>
          ` : '';

          optionsHtml = `
            ${sizesHtml}
            <div class="mt-4">
              <span class="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-2">
                Kolor: <strong class="text-stone-800">${escapeHtml(currentSel.color)}</strong>
              </span>
              <div class="flex flex-wrap items-center gap-2">
                ${swatches}
              </div>
            </div>
          `;
        } else {
          const sizesHtml = p.sizes ? `
            <div class="mt-4">
              <span class="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-2">
                Wariant: <strong class="text-stone-800">${escapeHtml(selectedSize.name)}</strong>
              </span>
              <div class="grid grid-cols-3 gap-2">
                ${p.sizes.map(sz => `
                  <button type="button" onclick="setProductSize(${jsArg(p.id)}, ${jsArg(sz.name)})"
                    class="py-2 px-2 rounded-xl border text-xs font-bold transition ${selectedSize.name === sz.name ? 's-chip-active shadow-xs' : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'}">
                    ${escapeHtml(sz.name)}<span class="block text-[10px] font-semibold opacity-80">${sz.price} zł</span>
                  </button>
                `).join('')}
              </div>
            </div>
          ` : '';
          optionsHtml = `
            ${sizesHtml}
            <div class="mt-4">
              <span class="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-2">Kolor figurki</span>
              <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl s-soft border">
                <span class="w-3.5 h-3.5 rounded-full border border-stone-300" style="background-color: ${escapeHtml(currentSel.hex)}"></span>
                <span class="text-xs font-bold">${escapeHtml(currentSel.color)}</span>
              </div>
            </div>
          `;
        }

        const seasonBtnClass = 's-btn shadow-sm';
        const cardId = preview ? 'preview' : p.id;
        const photoCount = (!p.isBundle && currentSel.imgs) ? currentSel.imgs.length : 0;
        const photoIdx = Math.min(currentSel.photo || 0, Math.max(0, photoCount - 1));

        card.innerHTML = `
          <div>
            <div class="relative w-full aspect-square rounded-2xl bg-stone-50 border border-stone-100 flex items-center justify-center p-4 mb-4 overflow-hidden"
              ${photoCount > 1 ? `ontouchstart="photoTouchStart(event)" ontouchend="photoTouchEnd(event, ${jsArg(p.id)})"` : ''}>
              ${p.renderVisual(currentSel)}
              ${photoCount > 1 ? `
                <button type="button" onclick="setProductPhoto(${jsArg(p.id)}, ${photoIdx - 1})" class="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 border border-stone-200 shadow-sm font-bold text-stone-700" aria-label="Poprzednie zdjęcie">‹</button>
                <button type="button" onclick="setProductPhoto(${jsArg(p.id)}, ${photoIdx + 1})" class="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 border border-stone-200 shadow-sm font-bold text-stone-700" aria-label="Następne zdjęcie">›</button>
                <div class="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
                  ${currentSel.imgs.map((_, i) => `<button type="button" onclick="setProductPhoto(${jsArg(p.id)}, ${i})" class="w-2 h-2 rounded-full ${i === photoIdx ? 's-chip-active' : 'bg-stone-300'}" aria-label="Zdjęcie ${i + 1}"></button>`).join('')}
                </div>` : ''}
            </div>
            <div class="flex justify-between items-start gap-3">
              <div>
                <h3 class="font-heading font-bold text-base text-stone-900">${escapeHtml(p.title)}</h3>
                <p class="text-xs font-semibold text-stone-500 mt-0.5 tracking-tight">${escapeHtml(p.desc)}</p>
              </div>
              <span class="font-heading font-extrabold text-lg text-stone-900 whitespace-nowrap">${getProductPrice(p, currentSel).toFixed(2)} zł</span>
            </div>
            ${optionsHtml}
            ${p.note ? `<p class="mt-3 text-[11px] leading-relaxed text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-2.5">ℹ️ ${escapeHtml(p.note)}</p>` : ''}
          </div>

          <div class="mt-5 pt-4 border-t border-stone-100 flex items-center gap-2.5">
            <div class="flex items-center border border-stone-200 rounded-2xl bg-stone-50 p-1">
              <button onclick="changeQty(${jsArg(p.id)}, -1)" class="w-8 h-8 font-bold text-stone-700 hover:bg-stone-200 rounded-xl transition">-</button>
              <span id="qty-${cardId}" class="w-8 text-center text-xs font-bold text-stone-900">${quantities[p.id]}</span>
              <button onclick="changeQty(${jsArg(p.id)}, 1)" class="w-8 h-8 font-bold text-stone-700 hover:bg-stone-200 rounded-xl transition">+</button>
            </div>
            <button id="btn-add-${cardId}" onclick="addToCart(${jsArg(p.id)})" class="flex-1 py-3 ${seasonBtnClass} rounded-2xl text-xs font-bold transition-all duration-200 active:scale-95">
              + Dodaj do koszyka
            </button>
          </div>
        `;
        return card;
    }

    function setProductColor(productId, colorName) {
      const product = (CATALOG[activeSeasonKey].products || []).find(p => p.id === productId);
      const c = product && (product.colors || []).find(x => x.name === colorName);
      if (!c) return;
      productSelectedState[productId] = { ...productSelectedState[productId], color: c.name, hex: c.hex, img: c.img || null, imgs: c.imgs || null, photo: 0 };
      renderProductsGrid();
    }

    // Kilka zdjęć jednego koloru: strzałki, kropki i przesuwanie palcem
    function setProductPhoto(productId, index) {
      const st = productSelectedState[productId];
      if (!st || !st.imgs || st.imgs.length < 2) return;
      st.photo = (index + st.imgs.length) % st.imgs.length;
      renderProductsGrid();
    }
    let photoTouchX = null;
    function photoTouchStart(e) { photoTouchX = e.touches[0].clientX; }
    function photoTouchEnd(e, productId) {
      if (photoTouchX === null) return;
      const dx = e.changedTouches[0].clientX - photoTouchX;
      photoTouchX = null;
      if (Math.abs(dx) < 40) return;
      const st = productSelectedState[productId] || {};
      setProductPhoto(productId, (st.photo || 0) + (dx < 0 ? 1 : -1));
    }

    function setProductSize(productId, sizeName) {
      productSelectedState[productId] = { ...productSelectedState[productId], size: sizeName };
      renderProductsGrid();
    }

    function getSelectedSize(product, state) {
      if (!product.sizes) return null;
      return product.sizes.find(sz => sz.name === (state && state.size)) || product.sizes[0];
    }

    // Cena produktu z uwzględnieniem wybranego rozmiaru
    function getProductPrice(product, state) {
      const size = getSelectedSize(product, state);
      return size ? size.price : product.price;
    }

    function setBundleVariant(productId, variantName) {
      productSelectedState[productId] = { variant: variantName };
      renderProductsGrid();
    }

    function changeQty(productId, delta) {
      quantities[productId] = Math.max(1, (quantities[productId] || 1) + delta);
      const label = document.getElementById(`qty-${productId}`);
      if (label) label.textContent = quantities[productId];
    }

    function addToCart(productId) {
      const product = CATALOG[activeSeasonKey].products.find(p => p.id === productId);
      if (!product) return;
      const state = productSelectedState[productId] || {};
      const unitPrice = getProductPrice(product, state);
      const size = getSelectedSize(product, state);
      const count = quantities[productId] || 1;

      // Nazwa magazynowa (jak w planerze i na półce), a nie opisowa nazwa ze sklepu
      let itemTitle = size ? size.stockName : (product.stockName || product.title);
      let itemColor = 'Pomarańczowy';
      let isBundle = false;
      let variant = null;

      if (productId === 'zestaw_jesienny') {
        isBundle = true;
        variant = state.variant || 'Z liskiem';
        itemTitle = `Zestaw Jesienny (${variant})`;
        itemColor = 'Multikolor';
      } else {
        itemColor = state.color || 'Pomarańczowy';
      }

      const existingIndex = cart.findIndex(item => item.title === itemTitle && item.color === itemColor);
      if (existingIndex > -1) {
        cart[existingIndex].qty += count;
      } else {
        cart.push({
          title: itemTitle,
          color: itemColor,
          unitPrice: unitPrice,
          qty: count,
          isBundle: isBundle,
          variant: variant
        });
      }

      quantities[productId] = 1;
      const label = document.getElementById(`qty-${productId}`);
      if (label) label.textContent = 1;
      updateCartUI();

      // Efekt kliknięcia przycisku
      const btn = document.getElementById(`btn-add-${productId}`);
      if (btn) {
        const originalText = btn.innerHTML;
        const originalClasses = btn.className;

        btn.innerHTML = `✓ Dodano!`;
        btn.className = `flex-1 py-3 bg-emerald-600 text-white rounded-2xl text-xs font-extrabold shadow-md scale-105 transition-all duration-150`;

        setTimeout(() => {
          btn.innerHTML = originalText;
          btn.className = originalClasses;
        }, 700);
      }
    }

    function formatItemName(item) {
      return item.color && item.color !== 'Multikolor' ? `${item.title} (${item.color})` : item.title;
    }

    function changeCartItemQty(index, delta) {
      cart[index].qty += delta;
      if (cart[index].qty <= 0) cart.splice(index, 1);
      updateCartUI();
      renderCartDrawer();
      if (cart.length === 0) closeCheckout();
    }

    function removeFromCart(index) {
      cart.splice(index, 1);
      updateCartUI();
      renderCartDrawer();
      if (cart.length === 0) closeCheckout();
    }

    function updateCartUI() {
      const totalPieces = cart.reduce((sum, item) => sum + item.qty, 0);
      const totalPrice = cart.reduce((sum, item) => sum + (item.unitPrice * item.qty), 0);

      document.getElementById('cart-count').textContent = totalPieces;
      document.getElementById('cart-total').textContent = totalPrice.toFixed(2) + ' zł';
      const shipping = deliveryMethod === 'inpost' ? shopShipping.price : 0;
      document.getElementById('modal-shipping-row').classList.toggle('hidden', !shipping);
      document.getElementById('modal-shipping').textContent = shipping.toFixed(2) + ' zł';
      document.getElementById('modal-total').textContent = (totalPrice + shipping).toFixed(2) + ' zł';

      const bar = document.getElementById('sticky-bar');
      if (totalPieces > 0) bar.classList.remove('hidden');
      else bar.classList.add('hidden');
    }

    function openCheckout() {
      // Paczkomat do wyboru tylko, gdy wysyłka jest włączona w panelu
      document.getElementById('delivery-inpost-option').classList.toggle('hidden', !shopShipping.enabled);
      document.getElementById('delivery-inpost-price').textContent = `${formatPLN(shopShipping.price)}`;
      if (!shopShipping.enabled && deliveryMethod === 'inpost') setDelivery('pickup');
      updateCartUI();
      renderCartDrawer();
      document.getElementById('checkout-modal').classList.remove('hidden');
    }
    function closeCheckout() {
      document.getElementById('checkout-modal').classList.add('hidden');
    }

    function renderCartDrawer() {
      const container = document.getElementById('cart-items');
      container.innerHTML = '';
      cart.forEach((item, index) => {
        const row = document.createElement('div');
        row.className = 'py-3 flex justify-between items-center';
        row.innerHTML = `
          <div>
            <div class="font-bold text-stone-900">${escapeHtml(formatItemName(item))}</div>
            <div class="text-stone-500">${item.unitPrice.toFixed(2)} zł / szt.</div>
          </div>
          <div class="flex items-center gap-2">
            <div class="flex items-center border border-stone-200 rounded-lg bg-stone-50 px-1 py-0.5">
              <button onclick="changeCartItemQty(${index}, -1)" class="w-5 h-5 font-bold">-</button>
              <span class="w-5 text-center font-bold">${escapeHtml(item.qty)}</span>
              <button onclick="changeCartItemQty(${index}, 1)" class="w-5 h-5 font-bold">+</button>
            </div>
            <span class="font-bold text-stone-900 w-14 text-right">${(item.unitPrice * item.qty).toFixed(2)} zł</span>
            <button onclick="removeFromCart(${index})" class="text-rose-600 font-bold ml-1">✕</button>
          </div>
        `;
        container.appendChild(row);
      });
    }
