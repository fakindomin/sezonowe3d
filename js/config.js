    // sezonowe3d: Konfiguracja Supabase i stan wspólny zamówień.
    // Zwykły skrypt wczytywany z index.html po kolei (js/config.js … js/products.js); zmienne i funkcje są wspólne dla wszystkich plików.

    // ==========================================
    // SUPABASE KONFIGURACJA
    // (powiadomienie e-mail o zamówieniu wysyła baza: funkcja order-notify)
    // ==========================================
    const SUPABASE_URL = "https://ohtlirhvjhvzefkcxqfu.supabase.co";
    const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9odGxpcmh2amh2emVma2N4cWZ1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA0NTUxMjUsImV4cCI6MjEwNjAzMTEyNX0.3Scttq4Xrvkt_Yv_wBOMjVf8i-mHMGc2fKO1Gj2K8kE";
    const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

    let cloudOrders = [];
    let currentEditingOrderId = null;
    let currentEditingItems = [];
    let manualOrderItems = [];
    let activeBatchPayload = null;

    let ordersActiveCategory = 'pending';
    let currentPackingOrder = null;

    function getPackingProgress() {
      return { ...readState('packing') };
    }
    function savePackingProgress(prog) {
      writeState('packing', prog);
    }
