    // sezonowe3d: Routing, logowanie, odczyt i zapis zamówień w Supabase.
    // Zwykły skrypt wczytywany z index.html po kolei (js/config.js … js/products.js); zmienne i funkcje są wspólne dla wszystkich plików.

    // ==========================================
    // ROUTING & AUTH
    // ==========================================
    async function route() {
      const hash = window.location.hash;
      let isAuth = false;
      if (hash === "#admin") {
        const { data } = await supabaseClient.auth.getSession();
        isAuth = !!data.session;
      }

      if (hash === "#admin") {
        document.getElementById("client-app").classList.add("hidden");
        // Panel admina zawsze w neutralnych kolorach, niezależnie od kolekcji
        delete document.body.dataset.season;
        delete document.documentElement.dataset.season;
        document.documentElement.classList.remove('shop-loading');
        if (isAuth) {
          document.getElementById("admin-login").classList.add("hidden");
          document.getElementById("admin-app").classList.remove("hidden");
          if (await loadAppState(Object.keys(APP_STATE_DEFAULTS))) {
            await migrateLocalState();
          }
          await loadCatalog();
          fetchOrdersFromCloud();
          setupRealtimeListener();
          switchAdminTab('hub');
        } else {
          document.getElementById("admin-app").classList.add("hidden");
          document.getElementById("admin-login").classList.remove("hidden");
        }
      } else {
        document.getElementById("admin-login").classList.add("hidden");
        document.getElementById("admin-app").classList.add("hidden");
        document.getElementById("client-app").classList.remove("hidden");
        // Gdyby baza długo nie odpowiadała, po 4 s pokaż sklep z katalogiem z kodu
        const showShop = () => {
          document.getElementById("client-app").classList.remove("is-loading");
          document.documentElement.classList.remove('shop-loading');
        };
        const safety = setTimeout(() => { renderSeasonSelector(); showShop(); }, 4000);
        await Promise.all([loadAppState(['seasons']), loadCatalog()]);
        clearTimeout(safety);
        renderSeasonSelector();
        showShop();
      }
    }

    window.addEventListener("hashchange", route);
    window.addEventListener("DOMContentLoaded", route);

    async function checkAdminPassword(e) {
      e.preventDefault();
      const email = document.getElementById("admin-email-input").value.trim();
      const passInput = document.getElementById("admin-pass-input");
      const btn = document.getElementById("admin-login-btn");
      btn.disabled = true;

      const { error } = await supabaseClient.auth.signInWithPassword({ email, password: passInput.value });
      btn.disabled = false;
      passInput.value = "";

      if (error) {
        document.getElementById("login-error").classList.remove("hidden");
        return;
      }
      document.getElementById("login-error").classList.add("hidden");
      route();
    }

    async function logoutAdmin() {
      await supabaseClient.auth.signOut();
      window.location.replace(window.location.pathname + window.location.search);
    }

    function switchAdminTab(tabName) {
      const tabs = ['hub', 'orders', 'batcher', 'shelf', 'spools', 'payments', 'filaments', 'settings', 'catalog'];
      tabs.forEach(t => {
        const el = document.getElementById(`admin-tab-${t}`);
        if (el) el.classList.add('hidden');
      });

      const target = document.getElementById(`admin-tab-${tabName}`);
      if (target) target.classList.remove('hidden');

      const backBtn = document.getElementById('btn-back-hub');
      const title = document.getElementById('current-view-title');

      if (tabName === 'hub') {
        backBtn.classList.add('hidden');
        title.textContent = "Menu główne";
        updateHubStats();
      } else {
        backBtn.classList.remove('hidden');
        if (tabName === 'orders') {
          title.textContent = "Zamówienia";
          renderOrdersView();
        } else if (tabName === 'batcher') {
          title.textContent = "Planer Stołu P1S";
          initBatchBuilderSelectors();
          renderBatcherView();
        } else if (tabName === 'shelf') {
          title.textContent = "Półka Buforowa";
          renderShelfView();
        } else if (tabName === 'spools') {
          title.textContent = "Szpule Filamentu";
          renderSpoolsView();
        } else if (tabName === 'filaments') {
          title.textContent = "Rozliczenie filamentów";
          resetFilamentPurchaseForm();
          resetFilamentPaymentForm();
          fetchFilamentLedger();
        } else if (tabName === 'payments') {
          title.textContent = "Płatności";
          renderPaymentsView();
        } else if (tabName === 'settings') {
          title.textContent = "Ustawienia Kolekcji i Stołu";
          renderSettingsView();
        } else if (tabName === 'catalog') {
          title.textContent = "Produkty w sklepie";
          renderCatalogEditor();
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ==========================================
    // SUPABASE CRUD & REALTIME POWIADOMIENIE
    // ==========================================
    let isRealtimeInitialized = false;

    function setupRealtimeListener() {
      if (isRealtimeInitialized) return;
      isRealtimeInitialized = true;

      supabaseClient
        .channel('public:orders_realtime')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'orders' },
          (payload) => {
            const newOrder = payload.new;
            document.getElementById('banner-new-order-id').textContent = `#ZAM-${newOrder.id}`;
            document.getElementById('new-order-banner').classList.remove('hidden');
            fetchOrdersFromCloud();
          }
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'orders' },
          () => fetchOrdersFromCloud()
        )
        .on(
          'postgres_changes',
          { event: 'DELETE', schema: 'public', table: 'orders' },
          () => fetchOrdersFromCloud()
        )
        .subscribe();

      // Katalog produktów zmieniony na drugim telefonie
      let catalogReloadTimer = null;
      const reloadCatalogSoon = () => {
        clearTimeout(catalogReloadTimer);
        catalogReloadTimer = setTimeout(async () => {
          await loadCatalog();
          if (!document.getElementById('admin-tab-catalog').classList.contains('hidden')) renderCatalogEditor();
        }, 400);
      };
      supabaseClient
        .channel('public:catalog_realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, reloadCatalogSoon)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'shop_settings' }, reloadCatalogSoon)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'shop_shipping' }, reloadCatalogSoon)
        .subscribe();

      // Rozliczenie filamentów zmienione na drugim telefonie
      supabaseClient
        .channel('public:filament_ledger_realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'filament_purchases' }, () => refreshFilamentLedgerIfVisible())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'filament_payments' }, () => refreshFilamentLedgerIfVisible())
        .subscribe();

      // Zmiany półki, szpul i ustawień z drugiego telefonu
      supabaseClient
        .channel('public:app_state_realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'app_state' },
          (payload) => {
            if (!payload.new || !payload.new.key) return;
            appState[payload.new.key] = payload.new.value;
            refreshVisibleAdminView();
          }
        )
        .subscribe();
    }

    function refreshVisibleAdminView() {
      const isVisible = (id) => !document.getElementById(id).classList.contains('hidden');
      updateHubStats();
      if (isVisible('admin-tab-orders')) renderOrdersView();
      if (isVisible('admin-tab-batcher')) renderBatcherView();
      if (isVisible('admin-tab-shelf')) renderShelfView();
      if (isVisible('admin-tab-spools')) renderSpoolsView();
      if (isVisible('packing-modal')) renderPackingChecklist();
      if (isVisible('admin-tab-filaments')) fetchFilamentLedger();
      // Ustawień nie odświeżamy, żeby nie nadpisać pól w trakcie edycji
    }

    // Kopiowanie danych do aplikacji InPost (kod Paczkomatu, telefon, e-mail)
    async function copyText(text, btn) {
      try {
        await navigator.clipboard.writeText(text);
      } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = text; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (err) { /* brak schowka */ }
        ta.remove();
      }
      if (btn) {
        const old = btn.textContent;
        btn.textContent = '✓ Skopiowano';
        setTimeout(() => { btn.textContent = old; }, 1200);
      }
    }

    function dismissNewOrderBanner() {
      document.getElementById('new-order-banner').classList.add('hidden');
    }

    async function fetchOrdersFromCloud() {
      try {
        const { data, error } = await supabaseClient
          .from('orders')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;
        cloudOrders = data || [];
        updateHubStats();

        if (!document.getElementById('admin-tab-orders').classList.contains('hidden')) {
          renderOrdersView();
        }
        if (!document.getElementById('admin-tab-batcher').classList.contains('hidden')) {
          renderBatcherView();
        }
        if (!document.getElementById('admin-tab-payments').classList.contains('hidden')) {
          renderPaymentsView();
        }
      } catch (err) {
        console.error("Błąd pobierania:", err.message);
      }
    }

    async function updateOrderStatus(orderId, newStatus) {
      try {
        const { error } = await supabaseClient
          .from('orders')
          .update({ status: newStatus })
          .eq('id', orderId);

        if (error) throw error;
        await fetchOrdersFromCloud();
        return true;
      } catch (err) {
        alert("Błąd aktualizacji: " + err.message);
        return false;
      }
    }

    async function deleteOrderPermanently(orderId) {
      if (confirm(`Trwale usunąć zamówienie #ZAM-${orderId} z bazy danych? Tej operacji nie można cofnąć.`)) {
        try {
          const { error } = await supabaseClient
            .from('orders')
            .delete()
            .eq('id', orderId);

          if (error) throw error;

          const progress = getPackingProgress();
          clearPackingProgress(orderId, progress);
          savePackingProgress(progress);

          await fetchOrdersFromCloud();
        } catch (err) {
          alert("Błąd usuwania: " + err.message);
        }
      }
    }
