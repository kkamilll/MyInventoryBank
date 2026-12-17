/**
 * Magazynek na Półce — główna aplikacja
 * Obsługuje wizualny rysunek regału, kreator półek i przegródek,
 * szybkie +/- przy sprzedaży i dostawach, inwentaryzację na koniec miesiąca oraz eksport .xlsx.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'magazynek_ady_state_v1';

  const CATEGORY_META = {
    sluchawki: { label: 'Słuchawki', defaultIcon: '🎧' },
    myszki:    { label: 'Myszki i klawiatury', defaultIcon: '🖱️' },
    tusze:     { label: 'Tusze i tonery', defaultIcon: '🖨️' },
    kable:     { label: 'Kable i pamięci', defaultIcon: '🔌' },
    inne:      { label: 'Inne akcesoria', defaultIcon: '📦' }
  };

  const WIDTH_CYCLE = ['normal', 'wide', 'narrow'];
  const WIDTH_LABELS = {
    narrow: 'Wąska',
    normal: 'Normalna',
    wide: 'Szeroka'
  };
  const ALLOWED_ICONS = new Set(['🎧', '🖱️', '⌨️', '🖨️', '🖤', '🌈', '🔌', '💾', '🔋', '📦']);
  function safeIcon(value) {
    return ALLOWED_ICONS.has(value) ? value : '📦';
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function currentYearMonth() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleString('pl-PL', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit'
    });
  }

  function formatMoney(val) {
    if (val == null || val === '' || Number.isNaN(Number(val))) return '—';
    return Number(val).toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł';
  }

  function formatMonthHuman(ym) {
    if (!ym || !ym.includes('-')) return ym || '';
    const [y, m] = ym.split('-').map(Number);
    const months = [
      'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
      'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'
    ];
    return `${months[(m - 1) % 12] || ym} ${y}`;
  }

  // ==================== STARTOWY UKŁAD REGAŁU I PRZYKŁADOWE TOWARY ====================
  function createInitialState() {
    const rackId = 'rack_main';
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      defaultPerson: 'Ada',
      racks: [
        {
          id: rackId,
          name: 'Regał ze sprzętem na sprzedaż',
          shelves: [
            {
              id: 'shelf_1',
              name: 'Półka 1 (Górna) — Słuchawki',
              compartments: [
                { id: 'comp_1a', name: 'Lewa strona', width: 'normal' },
                { id: 'comp_1b', name: 'Prawa strona', width: 'normal' }
              ]
            },
            {
              id: 'shelf_2',
              name: 'Półka 2 (Środkowa) — Myszki i klawiatury',
              compartments: [
                { id: 'comp_2a', name: 'Lewa • Myszki', width: 'normal' },
                { id: 'comp_2b', name: 'Środek • Klawiatury', width: 'normal' },
                { id: 'comp_2c', name: 'Prawa • Zestawy', width: 'normal' }
              ]
            },
            {
              id: 'shelf_3',
              name: 'Półka 3 (Dolna) — Tusze, tonery i kable',
              compartments: [
                { id: 'comp_3a', name: 'Lewa • Tusze HP', width: 'wide' },
                { id: 'comp_3b', name: 'Środek • Brother / Canon', width: 'normal' },
                { id: 'comp_3c', name: 'Prawa • Kable i pendrive', width: 'normal' }
              ]
            }
          ]
        }
      ],
      products: [
        {
          id: 'p_1',
          name: 'Słuchawki z mikrofonem Logitech H390',
          sku: 'USB-A • Czarne',
          category: 'sluchawki',
          icon: '🎧',
          color: 'slate',
          rackId,
          shelfId: 'shelf_1',
          compartmentId: 'comp_1a',
          qty: 4,
          minQty: 2,
          price: 149.00,
          notes: 'Popularne do pracy zdalnej'
        },
        {
          id: 'p_2',
          name: 'Słuchawki douszne JBL C100SI',
          sku: 'Jack 3.5mm • Czarne',
          category: 'sluchawki',
          icon: '🎧',
          color: 'orange',
          rackId,
          shelfId: 'shelf_1',
          compartmentId: 'comp_1a',
          qty: 6,
          minQty: 2,
          price: 49.00,
          notes: ''
        },
        {
          id: 'p_3',
          name: 'Słuchawki Bluetooth JBL Tune 510BT',
          sku: 'Bezprzewodowe • Granatowe',
          category: 'sluchawki',
          icon: '🎧',
          color: 'cyan',
          rackId,
          shelfId: 'shelf_1',
          compartmentId: 'comp_1b',
          qty: 2,
          minQty: 2,
          price: 189.00,
          notes: 'Ostatnie 2 pudełka z prawej'
        },
        {
          id: 'p_4',
          name: 'Mysz bezprzewodowa Logitech M185',
          sku: 'Szara • Nano USB',
          category: 'myszki',
          icon: '🖱️',
          color: 'slate',
          rackId,
          shelfId: 'shelf_2',
          compartmentId: 'comp_2a',
          qty: 7,
          minQty: 3,
          price: 59.00,
          notes: 'Najczęściej sprzedawana myszka'
        },
        {
          id: 'p_5',
          name: 'Mysz przewodowa Dell MS116',
          sku: 'USB • Czarna',
          category: 'myszki',
          icon: '🖱️',
          color: 'black',
          rackId,
          shelfId: 'shelf_2',
          compartmentId: 'comp_2a',
          qty: 5,
          minQty: 2,
          price: 39.00,
          notes: ''
        },
        {
          id: 'p_6',
          name: 'Klawiatura przewodowa Logitech K120',
          sku: 'USB • Czarna',
          category: 'myszki',
          icon: '⌨️',
          color: 'black',
          rackId,
          shelfId: 'shelf_2',
          compartmentId: 'comp_2b',
          qty: 3,
          minQty: 2,
          price: 65.00,
          notes: ''
        },
        {
          id: 'p_7',
          name: 'Zestaw klawiatura + mysz Logitech MK270',
          sku: 'Bezprzewodowy',
          category: 'myszki',
          icon: '⌨️',
          color: 'green',
          rackId,
          shelfId: 'shelf_2',
          compartmentId: 'comp_2c',
          qty: 1,
          minQty: 2,
          price: 139.00,
          notes: 'Warto domówić przy kolejnej dostawie'
        },
        {
          id: 'p_8',
          name: 'Tusz HP 652 Czarny',
          sku: 'F6V25AE • Oryginał',
          category: 'tusze',
          icon: '🖤',
          color: 'black',
          rackId,
          shelfId: 'shelf_3',
          compartmentId: 'comp_3a',
          qty: 6,
          minQty: 3,
          price: 79.00,
          notes: 'DeskJet Ink Advantage 2135 / 3635 / 3835'
        },
        {
          id: 'p_9',
          name: 'Tusz HP 652 Kolor (Trójkolorowy)',
          sku: 'F6V24AE • CMY',
          category: 'tusze',
          icon: '🌈',
          color: 'magenta',
          rackId,
          shelfId: 'shelf_3',
          compartmentId: 'comp_3a',
          qty: 1,
          minQty: 2,
          price: 85.00,
          notes: 'Kończy się!'
        },
        {
          id: 'p_10',
          name: 'Tusz HP 305XL Czarny',
          sku: '3YM62AE • Powiększony',
          category: 'tusze',
          icon: '🖨️',
          color: 'green',
          rackId,
          shelfId: 'shelf_3',
          compartmentId: 'comp_3a',
          qty: 4,
          minQty: 2,
          price: 119.00,
          notes: ''
        },
        {
          id: 'p_11',
          name: 'Tusz Brother LC-123BK Czarny',
          sku: 'Zamiennik Premium',
          category: 'tusze',
          icon: '🖨️',
          color: 'cyan',
          rackId,
          shelfId: 'shelf_3',
          compartmentId: 'comp_3b',
          qty: 0,
          minQty: 2,
          price: 35.00,
          notes: 'Sprzedana ostatnia sztuka — do zamówienia'
        },
        {
          id: 'p_12',
          name: 'Pendrive Kingston DataTraveler 64GB',
          sku: 'USB 3.2',
          category: 'kable',
          icon: '💾',
          color: 'purple',
          rackId,
          shelfId: 'shelf_3',
          compartmentId: 'comp_3c',
          qty: 8,
          minQty: 3,
          price: 39.00,
          notes: ''
        },
        {
          id: 'p_13',
          name: 'Kabel HDMI 2.0 — 2 metry',
          sku: '4K • W oplocie',
          category: 'kable',
          icon: '🔌',
          color: 'slate',
          rackId,
          shelfId: 'shelf_3',
          compartmentId: 'comp_3c',
          qty: 5,
          minQty: 2,
          price: 29.00,
          notes: ''
        }
      ],
      movements: [
        {
          id: 'm_init_1',
          at: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
          productId: 'p_8',
          productName: 'Tusz HP 652 Czarny',
          locationText: 'Półka 3 (Dolna) — Tusze, tonery i kable • Lewa • Tusze HP',
          type: 'sale',
          delta: -1,
          qtyAfter: 6,
          note: 'Sprzedaż dla klienta z biura'
        }
      ],
      inventoryDraft: {
        month: currentYearMonth(),
        person: 'Ada',
        note: '',
        counts: {} // productId -> { countedQty: number, checked: boolean, comment: string }
      },
      closedMonths: []
    };
  }

  // ==================== STAN APLIKACJI W PAMIĘCI ====================
  let state = createInitialState();
  let serverConnected = false;
  let activeTab = 'shelves';
  let activeRackId = null;
  let layoutEditMode = false;
  let searchQuery = '';
  let categoryFilter = 'all';
  let selectedModalIcon = '🎧';
  let selectedModalColor = 'slate';
  let activeMoveType = 'sale';
  let previewSnapshotId = null;
  let draggedProductId = null;
  let saveTimer = null;

  // ==================== ZAPIS I ODCZYT DANYCH ====================
  function updateSaveIndicator(mode, text) {
    const badge = document.getElementById('saveStatusBadge');
    const label = document.getElementById('saveStatusText');
    badge.className = 'save-badge ' + mode;
    label.textContent = text;
  }

  async function loadState() {
    // 1. Spróbuj pobrać z lokalnego serwera dyskowego (server.js / server.ps1)
    try {
      const resp = await fetch('/api/data', { cache: 'no-store' });
      if (resp.ok) {
        const payload = await resp.json();
        serverConnected = true;
        if (payload.exists && payload.data && Array.isArray(payload.data.racks)) {
          state = migrateAndNormalize(payload.data);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          updateSaveIndicator('', 'Zapisano na dysku (dane/magazynek.json)');
          return;
        } else {
          // Pierwsze uruchomienie na serwerze: sprawdź czy było coś w localStorage, jeśli nie — zapisz stan początkowy
          const fromLocal = localStorage.getItem(STORAGE_KEY);
          if (fromLocal) {
            try { state = migrateAndNormalize(JSON.parse(fromLocal)); } catch (_) {}
          }
          await persistToServerNow();
          return;
        }
      }
    } catch (_) {
      serverConnected = false;
    }

    // 2. Tryb bez serwera (otwarty sam plik index.html)
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        state = migrateAndNormalize(JSON.parse(raw));
      } catch (_) {
        state = createInitialState();
      }
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    updateSaveIndicator('local', 'Zapis w przeglądarce (pamiętaj o kopii pliku)');
  }

  function migrateAndNormalize(data) {
    const base = createInitialState();
    const merged = {
      ...base,
      ...data,
      racks: Array.isArray(data.racks) && data.racks.length > 0 ? data.racks : base.racks,
      products: Array.isArray(data.products)
        ? data.products.map(product => ({
            ...product,
            icon: safeIcon(product.icon),
            qty: Number.isFinite(Number(product.qty)) ? Math.max(0, Math.floor(Number(product.qty))) : 0,
            minQty: Number.isFinite(Number(product.minQty)) ? Math.max(0, Math.floor(Number(product.minQty))) : 2
          }))
        : [],
      movements: Array.isArray(data.movements) ? data.movements : [],
      closedMonths: Array.isArray(data.closedMonths) ? data.closedMonths : [],
      inventoryDraft: {
        month: (data.inventoryDraft && data.inventoryDraft.month) || currentYearMonth(),
        person: (data.inventoryDraft && data.inventoryDraft.person) || data.defaultPerson || 'Ada',
        note: (data.inventoryDraft && data.inventoryDraft.note) || '',
        counts: (data.inventoryDraft && data.inventoryDraft.counts) || {}
      }
    };
    return merged;
  }

  async function persistToServerNow() {
    state.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (!serverConnected) {
      updateSaveIndicator('local', 'Zapisano w przeglądarce');
      return;
    }
    try {
      updateSaveIndicator('saving', 'Zapisywanie...');
      const resp = await fetch('/api/data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state)
      });
      if (resp.ok) {
        updateSaveIndicator('', 'Zapisano na dysku (dane/magazynek.json)');
      } else {
        updateSaveIndicator('local', 'Zapisano w przeglądarce (błąd dysku)');
      }
    } catch (_) {
      serverConnected = false;
      updateSaveIndicator('local', 'Zapisano w przeglądarce');
    }
  }

  function saveState() {
    state.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (serverConnected) {
      updateSaveIndicator('saving', 'Zapisywanie...');
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => { persistToServerNow(); }, 250);
    } else {
      updateSaveIndicator('local', 'Zapisano w przeglądarce');
    }
  }

  // ==================== POMOCNIKI LOKALIZACJI NA PÓŁCE ====================
  function getActiveRack() {
    let rack = state.racks.find(r => r.id === activeRackId);
    if (!rack) {
      rack = state.racks[0];
      activeRackId = rack ? rack.id : null;
    }
    return rack;
  }

  function getProductLocation(prod) {
    for (const rack of state.racks) {
      for (const shelf of rack.shelves) {
        if (shelf.id === prod.shelfId) {
          const comp = shelf.compartments.find(c => c.id === prod.compartmentId) || shelf.compartments[0];
          return {
            rack,
            shelf,
            compartment: comp,
            shelfLabel: state.racks.length > 1 ? `${rack.name} → ${shelf.name}` : shelf.name,
            compLabel: comp ? comp.name : '—',
            fullLabel: `${shelf.name} • ${comp ? comp.name : ''}`
          };
        }
      }
    }
    // Fallback: pierwsza półka pierwszego regału
    const fallbackRack = state.racks[0];
    const fallbackShelf = fallbackRack.shelves[0];
    const fallbackComp = fallbackShelf.compartments[0];
    return {
      rack: fallbackRack,
      shelf: fallbackShelf,
      compartment: fallbackComp,
      shelfLabel: fallbackShelf.name,
      compLabel: fallbackComp.name,
      fullLabel: `${fallbackShelf.name} • ${fallbackComp.name}`
    };
  }

  function matchesFilter(prod) {
    if (categoryFilter === 'low') {
      const min = prod.minQty != null ? Number(prod.minQty) : 2;
      if (prod.qty > min) return false;
    } else if (categoryFilter !== 'all') {
      if (prod.category !== categoryFilter) return false;
    }

    if (searchQuery.trim() !== '') {
      const q = searchQuery.trim().toLowerCase();
      const loc = getProductLocation(prod);
      const hay = `${prod.name} ${prod.sku || ''} ${prod.notes || ''} ${loc.shelfLabel} ${loc.compLabel}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }

  function hasActiveFilter() {
    return categoryFilter !== 'all' || searchQuery.trim() !== '';
  }

  // ==================== RENDEROWANIE CAŁOŚCI ====================
  function renderAll() {
    renderKpis();
    renderRackSelector();
    renderVisualRack();
    renderTable();
    renderInventoryView();
    renderHistoryView();
  }

  function renderKpis() {
    const totalItems = state.products.length;
    const totalUnits = state.products.reduce((sum, p) => sum + (Number(p.qty) || 0), 0);
    const lowCount = state.products.filter(p => p.qty <= (p.minQty != null ? p.minQty : 2)).length;

    document.getElementById('tabCountShelves').textContent = totalItems;
    document.getElementById('kpiTotalUnits').textContent = `${totalUnits} szt.`;
    document.getElementById('kpiTotalItems').textContent = totalItems;
    document.getElementById('kpiLowStock').textContent = lowCount;

    const lowBtn = document.getElementById('kpiLowStockBtn');
    lowBtn.classList.toggle('has-warn', lowCount > 0);
  }

  // ==================== WIDOK 1: RYSUNEK PÓŁEK (REGAŁ) ====================
  function renderRackSelector() {
    const container = document.getElementById('rackTabsContainer');
    const activeRack = getActiveRack();
    if (state.racks.length <= 1 && !layoutEditMode) {
      container.innerHTML = `<span class="shelf-rack-heading">🗄️ <strong>${escapeHtml(activeRack.name)}</strong></span>`;
      return;
    }

    container.innerHTML = state.racks.map(r => {
      const count = state.products.filter(p => p.rackId === r.id || r.shelves.some(s => s.id === p.shelfId)).length;
      const isAct = r.id === activeRack.id;
      return `<button class="rack-pill ${isAct ? 'active' : ''}" data-rack-id="${escapeHtml(r.id)}">
        🗄️ ${escapeHtml(r.name)} (${count})
      </button>`;
    }).join('');

    container.querySelectorAll('[data-rack-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeRackId = btn.dataset.rackId;
        renderRackSelector();
        renderVisualRack();
      });
    });
  }

  function renderVisualRack() {
    const wrapper = document.getElementById('rackVisualWrapper');
    const rack = getActiveRack();
    if (!rack) {
      wrapper.innerHTML = '';
      return;
    }

    const filtering = hasActiveFilter();
    const rackProducts = state.products.filter(p => rack.shelves.some(s => s.id === p.shelfId));
    const rackUnits = rackProducts.reduce((acc, p) => acc + p.qty, 0);

    const deleteRackBtnHtml = (layoutEditMode && state.racks.length > 1)
      ? `<button class="btn btn-sm btn-danger-ghost" data-action="delete-rack">🗑️ Usuń ten regał</button>`
      : '';

    const shelvesHtml = rack.shelves.map((shelf, sIdx) => {
      const editControlsHtml = layoutEditMode ? `
        <div class="shelf-edit-controls no-print">
          <button class="comp-mini-btn" data-action="add-comp" data-shelf="${escapeHtml(shelf.id)}" title="Dodaj przegródkę / część na tej półce">＋ Dodaj część półki</button>
          <button class="comp-mini-btn" data-action="rename-shelf" data-shelf="${escapeHtml(shelf.id)}" title="Zmień nazwę półki">✏️ Nazwa półki</button>
          <button class="comp-mini-btn" data-action="shelf-up" data-shelf="${escapeHtml(shelf.id)}" ${sIdx === 0 ? 'disabled' : ''} title="Przesuń półkę wyżej">↑</button>
          <button class="comp-mini-btn" data-action="shelf-down" data-shelf="${escapeHtml(shelf.id)}" ${sIdx === rack.shelves.length - 1 ? 'disabled' : ''} title="Przesuń półkę niżej">↓</button>
          <button class="comp-mini-btn" data-action="delete-shelf" data-shelf="${escapeHtml(shelf.id)}" ${rack.shelves.length <= 1 ? 'disabled' : ''} title="Usuń półkę">🗑️</button>
        </div>
      ` : '';

      const compartmentsHtml = shelf.compartments.map((comp, cIdx) => {
        const itemsInComp = state.products.filter(p => p.shelfId === shelf.id && p.compartmentId === comp.id);
        const anySearchHit = searchQuery.trim() !== '' && itemsInComp.some(p => matchesFilter(p));

        const compEditBar = layoutEditMode ? `
          <div class="comp-edit-bar no-print">
            <button class="comp-mini-btn" data-action="rename-comp" data-shelf="${escapeHtml(shelf.id)}" data-comp="${escapeHtml(comp.id)}" title="Zmień nazwę tej części półki">✏️ Nazwa</button>
            <button class="comp-mini-btn" data-action="width-comp" data-shelf="${escapeHtml(shelf.id)}" data-comp="${escapeHtml(comp.id)}" title="Zmień szerokość części półki">↔ ${WIDTH_LABELS[comp.width || 'normal']}</button>
            <button class="comp-mini-btn" data-action="comp-left" data-shelf="${escapeHtml(shelf.id)}" data-comp="${escapeHtml(comp.id)}" ${cIdx === 0 ? 'disabled' : ''}>←</button>
            <button class="comp-mini-btn" data-action="comp-right" data-shelf="${escapeHtml(shelf.id)}" data-comp="${escapeHtml(comp.id)}" ${cIdx === shelf.compartments.length - 1 ? 'disabled' : ''}>→</button>
            ${shelf.compartments.length > 1
              ? `<button class="comp-mini-btn" data-action="delete-comp" data-shelf="${escapeHtml(shelf.id)}" data-comp="${escapeHtml(comp.id)}" title="Usuń przegródkę">✕</button>`
              : ''}
          </div>
        ` : '';

        const cardsHtml = itemsInComp.length === 0
          ? `<div class="empty-compartment-placeholder">Puste miejsce na półce</div>`
          : itemsInComp.map(prod => renderShelfProductCard(prod, filtering)).join('');

        return `
          <div class="compartment ${anySearchHit ? 'search-hit' : ''}"
               data-width="${escapeHtml(comp.width || 'normal')}"
               data-drop-shelf="${escapeHtml(shelf.id)}"
               data-drop-comp="${escapeHtml(comp.id)}">
            <div class="compartment-top">
              <span class="compartment-title">📍 ${escapeHtml(comp.name)}</span>
              <button class="comp-add-btn no-print" data-action="add-here" data-shelf="${escapeHtml(shelf.id)}" data-comp="${escapeHtml(comp.id)}" title="Dodaj nowy towar dokładnie w tym miejscu półki">
                ＋ Towar
              </button>
            </div>
            ${compEditBar}
            <div class="compartment-items">
              ${cardsHtml}
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="shelf-level" data-shelf-id="${escapeHtml(shelf.id)}">
          <div class="shelf-header-strip">
            <span class="shelf-badge">${escapeHtml(shelf.name)}</span>
            ${editControlsHtml}
          </div>
          <div class="shelf-compartments">
            ${compartmentsHtml}
          </div>
          <div class="shelf-plank" aria-hidden="true"></div>
        </div>
      `;
    }).join('');

    wrapper.innerHTML = `
      <div class="bookcase">
        <div class="bookcase-crown">
          <span>🗄️ ${escapeHtml(rack.name)}</span>
          <div class="bookcase-crown-right">
            <span class="bookcase-crown-meta">${rack.shelves.length} półki • ${rackProducts.length} pozycji • ${rackUnits} szt. łącznie</span>
            ${deleteRackBtnHtml}
          </div>
        </div>
        ${shelvesHtml}
      </div>
      <div class="bookcase-feet" aria-hidden="true">
        <div class="rack-foot"></div>
        <div class="rack-foot"></div>
      </div>
    `;

    attachRackInteractions(wrapper, rack);
  }

  function renderShelfProductCard(prod, filtering) {
    const matched = matchesFilter(prod);
    const min = prod.minQty != null ? Number(prod.minQty) : 2;
    const isZero = prod.qty <= 0;
    const isLow = !isZero && prod.qty <= min;

    let stateClasses = '';
    if (isZero) stateClasses += ' out-of-stock';
    else if (isLow) stateClasses += ' low-stock';

    if (filtering && !matched) {
      stateClasses += ' dimmed';
    } else if (searchQuery.trim() !== '' && matched) {
      stateClasses += ' matched-pulse';
    }

    const qtyClass = isZero ? 'zero' : (isLow ? 'low' : '');
    const qtyText = isZero ? '0 szt. (BRAK)' : `${prod.qty} szt.`;
    const subline = [prod.sku, prod.price ? formatMoney(prod.price) : ''].filter(Boolean).join(' • ');

    return `
      <article class="shelf-item${stateClasses}"
               draggable="true"
               data-prod-id="${escapeHtml(prod.id)}"
               data-color="${escapeHtml(prod.color || 'slate')}"
               title="${escapeHtml(prod.name)}${prod.notes ? ' — ' + escapeHtml(prod.notes) : ''}">
        <div class="item-top-row">
          <div class="item-icon-box" data-action="edit-prod" data-id="${escapeHtml(prod.id)}">${safeIcon(prod.icon)}</div>
          <div class="item-title-wrap" data-action="edit-prod" data-id="${escapeHtml(prod.id)}">
            <div class="item-name">${escapeHtml(prod.name)}</div>
            ${subline ? `<div class="item-sku">${escapeHtml(subline)}</div>` : ''}
          </div>
        </div>
        <div class="item-bottom-row">
          <span class="qty-pill ${qtyClass}" data-action="open-move" data-id="${escapeHtml(prod.id)}" title="Kliknij, aby wpisać większą dostawę lub sprzedaż z notatką">
            ${qtyText}
          </span>
          <div class="quick-stepper no-print">
            <button class="step-btn minus" data-action="quick-minus" data-id="${escapeHtml(prod.id)}" title="Sprzedaż / Wydanie −1 szt.">−</button>
            <button class="step-btn plus" data-action="quick-plus" data-id="${escapeHtml(prod.id)}" title="Dostawa / Zwrot +1 szt.">＋</button>
            <button class="step-btn more" data-action="open-move" data-id="${escapeHtml(prod.id)}" title="Więcej sztuk / dodaj notatkę">±</button>
          </div>
        </div>
      </article>
    `;
  }

  function attachRackInteractions(wrapper, rack) {
    // Przyciski akcji na regale
    wrapper.querySelectorAll('[data-action]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = el.dataset.action;
        const prodId = el.dataset.id;
        const shelfId = el.dataset.shelf;
        const compId = el.dataset.comp;

        if (action === 'quick-minus') adjustStockQuick(prodId, -1, 'sale');
        else if (action === 'quick-plus') adjustStockQuick(prodId, +1, 'delivery');
        else if (action === 'open-move') openStockMoveModal(prodId);
        else if (action === 'edit-prod') openProductModal(prodId);
        else if (action === 'add-here') openProductModal(null, rack.id, shelfId, compId);
        else if (action === 'add-comp') handleAddCompartment(rack, shelfId);
        else if (action === 'rename-shelf') handleRenameShelf(rack, shelfId);
        else if (action === 'shelf-up') handleMoveShelf(rack, shelfId, -1);
        else if (action === 'shelf-down') handleMoveShelf(rack, shelfId, +1);
        else if (action === 'delete-shelf') handleDeleteShelf(rack, shelfId);
        else if (action === 'rename-comp') handleRenameCompartment(rack, shelfId, compId);
        else if (action === 'width-comp') handleCycleCompartmentWidth(rack, shelfId, compId);
        else if (action === 'comp-left') handleMoveCompartment(rack, shelfId, compId, -1);
        else if (action === 'comp-right') handleMoveCompartment(rack, shelfId, compId, +1);
        else if (action === 'delete-comp') handleDeleteCompartment(rack, shelfId, compId);
        else if (action === 'delete-rack') handleDeleteRack(rack);
      });
    });

    // Drag & Drop towarów między półkami / przegródkami
    wrapper.querySelectorAll('.shelf-item').forEach(card => {
      card.addEventListener('dragstart', (e) => {
        draggedProductId = card.dataset.prodId;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', draggedProductId);
        setTimeout(() => card.style.opacity = '0.45', 0);
      });
      card.addEventListener('dragend', () => {
        card.style.opacity = '';
        draggedProductId = null;
        wrapper.querySelectorAll('.compartment.drag-over').forEach(c => c.classList.remove('drag-over'));
      });
    });

    wrapper.querySelectorAll('.compartment').forEach(compEl => {
      compEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        compEl.classList.add('drag-over');
      });
      compEl.addEventListener('dragleave', () => {
        compEl.classList.remove('drag-over');
      });
      compEl.addEventListener('drop', (e) => {
        e.preventDefault();
        compEl.classList.remove('drag-over');
        const pid = draggedProductId || e.dataTransfer.getData('text/plain');
        const targetShelfId = compEl.dataset.dropShelf;
        const targetCompId = compEl.dataset.dropComp;
        if (!pid || !targetShelfId || !targetCompId) return;

        const prod = state.products.find(p => p.id === pid);
        if (!prod) return;
        if (prod.shelfId === targetShelfId && prod.compartmentId === targetCompId) return;

        prod.rackId = rack.id;
        prod.shelfId = targetShelfId;
        prod.compartmentId = targetCompId;
        const newLoc = getProductLocation(prod);
        saveState();
        renderAll();
        showToast(`Przełożono „${prod.name}” na: ${newLoc.fullLabel}`);
      });
    });
  }

  // ==================== KREATOR UKŁADU PÓŁEK ====================
  function handleAddShelf(position) {
    const rack = getActiveRack();
    const num = rack.shelves.length + 1;
    const name = prompt('Podaj nazwę nowej półki:', `Półka ${num}`);
    if (!name) return;

    const newShelf = {
      id: uid('shelf'),
      name: name.trim(),
      compartments: [
        { id: uid('comp'), name: 'Lewa strona', width: 'normal' },
        { id: uid('comp'), name: 'Prawa strona', width: 'normal' }
      ]
    };

    if (position === 'top') rack.shelves.unshift(newShelf);
    else rack.shelves.push(newShelf);

    saveState();
    renderAll();
    showToast(`Dodano półkę: ${newShelf.name}`);
  }

  function handleRenameShelf(rack, shelfId) {
    const shelf = rack.shelves.find(s => s.id === shelfId);
    if (!shelf) return;
    const next = prompt('Nowa nazwa półki:', shelf.name);
    if (!next || !next.trim()) return;
    shelf.name = next.trim();
    saveState();
    renderAll();
  }

  function handleMoveShelf(rack, shelfId, dir) {
    const idx = rack.shelves.findIndex(s => s.id === shelfId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= rack.shelves.length) return;
    const [moved] = rack.shelves.splice(idx, 1);
    rack.shelves.splice(target, 0, moved);
    saveState();
    renderAll();
  }

  function handleDeleteShelf(rack, shelfId) {
    if (rack.shelves.length <= 1) return;
    const shelf = rack.shelves.find(s => s.id === shelfId);
    if (!shelf) return;
    const items = state.products.filter(p => p.shelfId === shelfId);
    const fallbackShelf = rack.shelves.find(s => s.id !== shelfId);

    const msg = items.length > 0
      ? `Na półce „${shelf.name}” znajduje się ${items.length} towar(ów). Usunięcie półki przeniesie je na „${fallbackShelf.name}”. Kontynuować?`
      : `Czy na pewno usunąć pustą półkę „${shelf.name}”?`;

    if (!confirm(msg)) return;

    items.forEach(p => {
      p.shelfId = fallbackShelf.id;
      p.compartmentId = fallbackShelf.compartments[0].id;
    });
    rack.shelves = rack.shelves.filter(s => s.id !== shelfId);
    saveState();
    renderAll();
  }

  function handleAddCompartment(rack, shelfId) {
    const shelf = rack.shelves.find(s => s.id === shelfId);
    if (!shelf) return;
    const suggested = shelf.compartments.length === 1 ? 'Prawa strona'
      : (shelf.compartments.length === 2 ? 'Środek' : `Część ${shelf.compartments.length + 1}`);
    const name = prompt('Nazwa nowej części / przegródki na tej półce:', suggested);
    if (!name || !name.trim()) return;
    shelf.compartments.push({ id: uid('comp'), name: name.trim(), width: 'normal' });
    saveState();
    renderAll();
  }

  function handleRenameCompartment(rack, shelfId, compId) {
    const shelf = rack.shelves.find(s => s.id === shelfId);
    const comp = shelf && shelf.compartments.find(c => c.id === compId);
    if (!comp) return;
    const next = prompt('Nazwa tej części półki (np. Lewa, Środek, Tusze HP):', comp.name);
    if (!next || !next.trim()) return;
    comp.name = next.trim();
    saveState();
    renderAll();
  }

  function handleCycleCompartmentWidth(rack, shelfId, compId) {
    const shelf = rack.shelves.find(s => s.id === shelfId);
    const comp = shelf && shelf.compartments.find(c => c.id === compId);
    if (!comp) return;
    const idx = WIDTH_CYCLE.indexOf(comp.width || 'normal');
    comp.width = WIDTH_CYCLE[(idx + 1) % WIDTH_CYCLE.length];
    saveState();
    renderVisualRack();
  }

  function handleMoveCompartment(rack, shelfId, compId, dir) {
    const shelf = rack.shelves.find(s => s.id === shelfId);
    if (!shelf) return;
    const idx = shelf.compartments.findIndex(c => c.id === compId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= shelf.compartments.length) return;
    const [moved] = shelf.compartments.splice(idx, 1);
    shelf.compartments.splice(target, 0, moved);
    saveState();
    renderAll();
  }

  function handleDeleteCompartment(rack, shelfId, compId) {
    const shelf = rack.shelves.find(s => s.id === shelfId);
    if (!shelf || shelf.compartments.length <= 1) return;
    const comp = shelf.compartments.find(c => c.id === compId);
    const items = state.products.filter(p => p.shelfId === shelfId && p.compartmentId === compId);
    const fallbackComp = shelf.compartments.find(c => c.id !== compId);

    if (items.length > 0) {
      if (!confirm(`W części „${comp.name}” jest ${items.length} towar(ów). Zostaną przesunięte obok do „${fallbackComp.name}”. Kontynuować?`)) {
        return;
      }
      items.forEach(p => { p.compartmentId = fallbackComp.id; });
    }
    shelf.compartments = shelf.compartments.filter(c => c.id !== compId);
    saveState();
    renderAll();
  }

  function handleAddNewRack() {
    const name = prompt('Nazwa drugiego regału lub szafki (np. Szafka pod drukarką):', `Regał ${state.racks.length + 1}`);
    if (!name || !name.trim()) return;
    const newRack = {
      id: uid('rack'),
      name: name.trim(),
      shelves: [
        {
          id: uid('shelf'),
          name: 'Półka 1 (Górna)',
          compartments: [
            { id: uid('comp'), name: 'Lewa strona', width: 'normal' },
            { id: uid('comp'), name: 'Prawa strona', width: 'normal' }
          ]
        },
        {
          id: uid('shelf'),
          name: 'Półka 2 (Dolna)',
          compartments: [
            { id: uid('comp'), name: 'Cała półka', width: 'normal' }
          ]
        }
      ]
    };
    state.racks.push(newRack);
    activeRackId = newRack.id;
    saveState();
    renderAll();
  }

  function handleDeleteRack(rack) {
    if (state.racks.length <= 1) return;
    const items = state.products.filter(p => rack.shelves.some(s => s.id === p.shelfId));
    const otherRack = state.racks.find(r => r.id !== rack.id);
    const msg = items.length > 0
      ? `Usunąć regał „${rack.name}”? Jego towary (${items.length}) zostaną przeniesione na „${otherRack.name}”.`
      : `Czy na pewno usunąć pusty regał „${rack.name}”?`;
    if (!confirm(msg)) return;

    items.forEach(p => {
      p.rackId = otherRack.id;
      p.shelfId = otherRack.shelves[0].id;
      p.compartmentId = otherRack.shelves[0].compartments[0].id;
    });
    state.racks = state.racks.filter(r => r.id !== rack.id);
    activeRackId = otherRack.id;
    saveState();
    renderAll();
  }

  // ==================== SZYBKIE RUCHY MAGAZYNOWE (+/-) ====================
  function adjustStockQuick(prodId, delta, type, customNote) {
    const prod = state.products.find(p => p.id === prodId);
    if (!prod) return;
    if (delta < 0 && prod.qty <= 0) {
      showToast(`Stan „${prod.name}” wynosi już 0 szt.!`);
      return;
    }

    const prevQty = prod.qty;
    const nextQty = Math.max(0, prevQty + delta);
    const actualDelta = nextQty - prevQty;
    if (actualDelta === 0) return;

    prod.qty = nextQty;
    const loc = getProductLocation(prod);

    const mov = {
      id: uid('mov'),
      at: new Date().toISOString(),
      productId: prod.id,
      productName: prod.name,
      locationText: loc.fullLabel,
      type: type || (actualDelta < 0 ? 'sale' : 'delivery'),
      delta: actualDelta,
      qtyAfter: nextQty,
      note: customNote || (actualDelta < 0 ? 'Sprzedaż z półki' : 'Dostawa na półkę')
    };
    state.movements.unshift(mov);
    if (state.movements.length > 1000) state.movements.length = 1000;

    saveState();
    renderAll();

    const actionWord = actualDelta < 0 ? `Sprzedano ${Math.abs(actualDelta)} szt.` : `Dodano +${actualDelta} szt.`;
    showToast(`${actionWord}: ${prod.name} (teraz: ${nextQty} szt.)`, [
      {
        label: '✏️ Notatka',
        onClick: () => {
          const n = prompt('Dodaj notatkę do tej operacji (np. dla kogo / nr faktury):', mov.note);
          if (n !== null) {
            mov.note = n.trim();
            saveState();
            renderHistoryView();
          }
        }
      },
      {
        label: '↩ Cofnij',
        onClick: () => {
          prod.qty = prevQty;
          state.movements = state.movements.filter(m => m.id !== mov.id);
          saveState();
          renderAll();
          showToast(`Cofnięto zmianę dla: ${prod.name}`);
        }
      }
    ]);
  }

  // ==================== MODAL RUCHU WIELOSZTUKOWEGO ====================
  function openStockMoveModal(prodId) {
    const prod = state.products.find(p => p.id === prodId);
    if (!prod) return;
    const loc = getProductLocation(prod);

    document.getElementById('moveProdId').value = prod.id;
    document.getElementById('stockMoveTitle').textContent = `${safeIcon(prod.icon)} ${prod.name}`;
    document.getElementById('moveProdLocation').textContent = `📍 ${loc.fullLabel} • Aktualnie: ${prod.qty} szt.`;
    document.getElementById('moveQtyInput').value = 1;
    document.getElementById('moveNoteInput').value = '';

    activeMoveType = prod.qty > 0 ? 'sale' : 'delivery';
    syncMoveModalUI(prod);
    document.getElementById('stockMoveModal').classList.remove('hidden');
    document.getElementById('moveQtyInput').focus();
    document.getElementById('moveQtyInput').select();
  }

  function syncMoveModalUI(prod) {
    document.querySelectorAll('.move-type-btn').forEach(btn => {
      const t = btn.dataset.movetype;
      btn.classList.remove('active-sale', 'active-delivery');
      if (t === activeMoveType) {
        btn.classList.add(t === 'sale' ? 'active-sale' : 'active-delivery');
      }
    });
    const qtyVal = Math.max(1, parseInt(document.getElementById('moveQtyInput').value, 10) || 1);
    const next = activeMoveType === 'sale' ? Math.max(0, prod.qty - qtyVal) : prod.qty + qtyVal;
    document.getElementById('movePreviewBox').textContent = `${prod.qty} szt. → ${next} szt.`;
  }

  // ==================== MODAL DODAWANIA / EDYCJI TOWARU ====================
  function populateShelfSelects(selectedShelfId, selectedCompId) {
    const shelfSelect = document.getElementById('prodShelfSelect');
    const compSelect = document.getElementById('prodCompartmentSelect');

    const options = [];
    for (const rack of state.racks) {
      for (const shelf of rack.shelves) {
        const prefix = state.racks.length > 1 ? `${rack.name} → ` : '';
        options.push(`<option value="${escapeHtml(shelf.id)}">${escapeHtml(prefix + shelf.name)}</option>`);
      }
    }
    shelfSelect.innerHTML = options.join('');

    if (selectedShelfId && state.racks.some(r => r.shelves.some(s => s.id === selectedShelfId))) {
      shelfSelect.value = selectedShelfId;
    }

    const updateComps = (preferCompId) => {
      const chosenShelfId = shelfSelect.value;
      let foundShelf = null;
      for (const r of state.racks) {
        const s = r.shelves.find(sh => sh.id === chosenShelfId);
        if (s) { foundShelf = s; break; }
      }
      if (!foundShelf) return;
      compSelect.innerHTML = foundShelf.compartments.map(c =>
        `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`
      ).join('');
      if (preferCompId && foundShelf.compartments.some(c => c.id === preferCompId)) {
        compSelect.value = preferCompId;
      }
    };

    shelfSelect.onchange = () => updateComps(null);
    updateComps(selectedCompId);
  }

  function setModalIconAndColor(icon, color) {
    selectedModalIcon = icon || '🎧';
    selectedModalColor = color || 'slate';

    document.querySelectorAll('#iconPicker .icon-choice').forEach(btn => {
      btn.classList.toggle('selected', btn.dataset.icon === selectedModalIcon);
    });
    document.querySelectorAll('#colorPicker .color-choice').forEach(btn => {
      btn.classList.toggle('selected', btn.dataset.color === selectedModalColor);
    });
  }

  function openProductModal(prodId, presetRackId, presetShelfId, presetCompId) {
    const isEdit = Boolean(prodId);
    const prod = isEdit ? state.products.find(p => p.id === prodId) : null;

    document.getElementById('productModalTitle').textContent = isEdit ? 'Edytuj towar na półce' : 'Dodaj nowy towar na półkę';
    document.getElementById('prodId').value = prod ? prod.id : '';
    document.getElementById('prodName').value = prod ? prod.name : '';
    document.getElementById('prodSku').value = prod ? (prod.sku || '') : '';
    document.getElementById('prodCategory').value = prod ? (prod.category || 'inne') : 'sluchawki';
    document.getElementById('prodQty').value = prod ? prod.qty : 1;
    document.getElementById('prodMinQty').value = prod && prod.minQty != null ? prod.minQty : 2;
    document.getElementById('prodPrice').value = prod && prod.price != null ? prod.price : '';
    document.getElementById('prodNotes').value = prod ? (prod.notes || '') : '';

    setModalIconAndColor(
      prod ? prod.icon : '🎧',
      prod ? prod.color : 'slate'
    );

    const activeRack = getActiveRack();
    const defShelfId = prod ? prod.shelfId : (presetShelfId || activeRack.shelves[0].id);
    const defCompId = prod ? prod.compartmentId : (presetCompId || activeRack.shelves[0].compartments[0].id);
    populateShelfSelects(defShelfId, defCompId);

    document.getElementById('btnDeleteProduct').classList.toggle('hidden', !isEdit);
    document.getElementById('productModal').classList.remove('hidden');
    setTimeout(() => document.getElementById('prodName').focus(), 30);
  }

  // ==================== WIDOK 2: TABELA JAK W EXCELU ====================
  function renderTable() {
    const tbody = document.getElementById('stockTableBody');
    const tfoot = document.getElementById('stockTableFoot');

    // Sortuj wg kolejności regałów -> półek -> przegródek
    const ordered = getOrderedProducts().filter(matchesFilter);

    if (ordered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:28px;color:#64748b;">Brak towarów spełniających wybrane filtry.</td></tr>`;
      tfoot.innerHTML = '';
      return;
    }

    let sumQty = 0;
    let sumValue = 0;

    tbody.innerHTML = ordered.map(({ prod, loc }) => {
      const price = prod.price != null && prod.price !== '' ? Number(prod.price) : null;
      const rowVal = price != null ? price * prod.qty : null;
      sumQty += prod.qty;
      if (rowVal != null) sumValue += rowVal;

      const min = prod.minQty != null ? Number(prod.minQty) : 2;
      const badgeCls = prod.qty <= 0 ? 'zero' : (prod.qty <= min ? 'low' : '');

      return `
        <tr>
          <td><strong>${escapeHtml(loc.shelfLabel)}</strong></td>
          <td><span class="loc-chip">📍 ${escapeHtml(loc.compLabel)}</span></td>
          <td>${(CATEGORY_META[prod.category] && CATEGORY_META[prod.category].label) || 'Inne'}</td>
          <td>
            <strong>${safeIcon(prod.icon)} ${escapeHtml(prod.name)}</strong>
            ${prod.notes ? `<div class="muted" style="font-size:0.76rem">${escapeHtml(prod.notes)}</div>` : ''}
          </td>
          <td>${escapeHtml(prod.sku || '—')}</td>
          <td class="num-col"><span class="qty-pill ${badgeCls}">${prod.qty} szt.</span></td>
          <td class="num-col no-print">
            <div class="quick-stepper">
              <button class="step-btn minus" data-tbl-minus="${escapeHtml(prod.id)}" title="Sprzedaż -1">−</button>
              <button class="step-btn plus" data-tbl-plus="${escapeHtml(prod.id)}" title="Dostawa +1">＋</button>
              <button class="step-btn more" data-tbl-move="${escapeHtml(prod.id)}" title="Więcej / notatka">±</button>
            </div>
          </td>
          <td class="num-col">${price != null ? formatMoney(price) : '—'}</td>
          <td class="num-col"><strong>${rowVal != null ? formatMoney(rowVal) : '—'}</strong></td>
          <td class="no-print">
            <button class="btn btn-sm btn-ghost" data-tbl-edit="${escapeHtml(prod.id)}">Edytuj</button>
          </td>
        </tr>
      `;
    }).join('');

    tfoot.innerHTML = `
      <tr style="background:#f1f5f9;font-weight:700;">
        <td colspan="5">PODSUMOWANIE (${ordered.length} pozycji)</td>
        <td class="num-col">${sumQty} szt.</td>
        <td class="no-print"></td>
        <td class="num-col">Razem wartość:</td>
        <td class="num-col">${formatMoney(sumValue)}</td>
        <td class="no-print"></td>
      </tr>
    `;

    tbody.querySelectorAll('[data-tbl-minus]').forEach(b => b.onclick = () => adjustStockQuick(b.dataset.tblMinus, -1, 'sale'));
    tbody.querySelectorAll('[data-tbl-plus]').forEach(b => b.onclick = () => adjustStockQuick(b.dataset.tblPlus, +1, 'delivery'));
    tbody.querySelectorAll('[data-tbl-move]').forEach(b => b.onclick = () => openStockMoveModal(b.dataset.tblMove));
    tbody.querySelectorAll('[data-tbl-edit]').forEach(b => b.onclick = () => openProductModal(b.dataset.tblEdit));
  }

  function getOrderedProducts() {
    const list = [];
    const seen = new Set();
    for (const rack of state.racks) {
      for (const shelf of rack.shelves) {
        for (const comp of shelf.compartments) {
          for (const prod of state.products) {
            if (prod.shelfId === shelf.id && prod.compartmentId === comp.id) {
              list.push({ prod, loc: getProductLocation(prod) });
              seen.add(prod.id);
            }
          }
        }
      }
    }
    for (const prod of state.products) {
      if (!seen.has(prod.id)) {
        list.push({ prod, loc: getProductLocation(prod) });
      }
    }
    return list;
  }

  // ==================== WIDOK 3: INWENTARYZACJA NA KONIEC MIESIĄCA ====================
  function renderInventoryView() {
    const draft = state.inventoryDraft;
    const monthInput = document.getElementById('invMonthInput');
    const personInput = document.getElementById('invPersonInput');
    const noteInput = document.getElementById('invNoteInput');

    if (document.activeElement !== monthInput) monthInput.value = draft.month || currentYearMonth();
    if (document.activeElement !== personInput) personInput.value = draft.person || 'Ada';
    if (document.activeElement !== noteInput) noteInput.value = draft.note || '';

    const container = document.getElementById('invChecklistContainer');
    const total = state.products.length;
    let checkedCount = 0;
    let diffItemsCount = 0;

    let html = '';
    for (const rack of state.racks) {
      for (const shelf of rack.shelves) {
        const shelfProds = state.products.filter(p => p.shelfId === shelf.id);
        if (shelfProds.length === 0) continue;

        const headerTitle = state.racks.length > 1 ? `${rack.name} — ${shelf.name}` : shelf.name;
        let innerHtml = '';

        for (const comp of shelf.compartments) {
          const compProds = shelfProds.filter(p => p.compartmentId === comp.id);
          if (compProds.length === 0) continue;

          innerHtml += `<div class="inv-comp-subheader">📍 Część półki: ${escapeHtml(comp.name)}</div>`;

          for (const prod of compProds) {
            const entry = draft.counts[prod.id] || { countedQty: prod.qty, checked: false, comment: '' };
            const counted = entry.checked ? Number(entry.countedQty) : prod.qty;
            const diff = counted - prod.qty;

            if (entry.checked) {
              checkedCount++;
              if (diff !== 0) diffItemsCount++;
            }

            let rowCls = '';
            if (entry.checked) rowCls = diff === 0 ? 'checked-ok' : 'checked-diff';

            let diffBadgeHtml = '<span class="muted">Nie sprawdzono</span>';
            if (entry.checked) {
              if (diff === 0) diffBadgeHtml = '<span class="diff-badge ok">✓ Zgodny (0)</span>';
              else if (diff < 0) diffBadgeHtml = `<span class="diff-badge minus">Brak: ${diff} szt.</span>`;
              else diffBadgeHtml = `<span class="diff-badge plus">Nadwyżka: +${diff} szt.</span>`;
            }

            innerHtml += `
              <div class="inv-row ${rowCls}" data-inv-prod="${escapeHtml(prod.id)}">
                <div>
                  <strong>${safeIcon(prod.icon)} ${escapeHtml(prod.name)}</strong>
                  ${prod.sku ? `<div class="muted" style="font-size:0.76rem">${escapeHtml(prod.sku)}</div>` : ''}
                </div>
                <div>
                  <span class="muted" style="font-size:0.75rem;display:block">W programie:</span>
                  <strong>${prod.qty} szt.</strong>
                </div>
                <div class="inv-count-controls">
                  <input type="number" min="0" step="1" class="inv-count-input"
                         data-inv-input="${escapeHtml(prod.id)}"
                         value="${escapeHtml(counted)}"
                         title="Wpisz faktyczną liczbę sztuk policzoną na półce" />
                  <button type="button" class="btn btn-sm ${entry.checked ? 'btn-success' : 'btn-outline'}"
                          data-inv-check="${escapeHtml(prod.id)}"
                          title="Potwierdź policzony stan z półki">
                    ${entry.checked ? '✓' : 'Zatwierdź'}
                  </button>
                </div>
                <div>${diffBadgeHtml}</div>
                <div>
                  <input type="text" class="input-control" style="width:100%;padding:5px 8px;font-size:0.8rem;"
                         placeholder="Uwaga (opcjonalnie)..."
                         data-inv-comment="${escapeHtml(prod.id)}"
                         value="${escapeHtml(entry.comment || '')}" />
                </div>
              </div>
            `;
          }
        }

        html += `
          <div class="inv-shelf-group">
            <div class="inv-shelf-header">
              <span>🗄️ ${escapeHtml(headerTitle)}</span>
              <span>${shelfProds.length} poz.</span>
            </div>
            ${innerHtml}
          </div>
        `;
      }
    }

    container.innerHTML = html || '<p class="muted">Brak towarów na półkach.</p>';

    const pct = total > 0 ? Math.round((checkedCount / total) * 100) : 0;
    document.getElementById('invProgressLabel').textContent = `Sprawdzono z półki: ${checkedCount} z ${total} pozycji (${pct}%)`;
    document.getElementById('invProgressBar').style.width = `${pct}%`;

    const summaryEl = document.getElementById('invSummaryDiffs');
    if (diffItemsCount === 0) {
      summaryEl.innerHTML = `<span style="color:#047857;font-weight:600;">✓ Brak różnic inwentaryzacyjnych (${checkedCount}/${total} odhaczonych)</span>`;
    } else {
      summaryEl.innerHTML = `<span style="color:#b45309;font-weight:700;">⚠️ Wykryto różnice na ${diffItemsCount} pozycjach — zatwierdzenie zaktualizuje stan na półce</span>`;
    }

    // Zdarzenia formularza spisu
    container.querySelectorAll('[data-inv-input]').forEach(inp => {
      inp.addEventListener('input', () => {
        const pid = inp.dataset.invInput;
        const val = Math.max(0, parseInt(inp.value, 10) || 0);
        const prev = draft.counts[pid] || { comment: '' };
        draft.counts[pid] = { ...prev, countedQty: val, checked: true };
        saveState();
        renderInventoryView();
        // Przywróć fokus do pola
        const refocused = document.querySelector(`[data-inv-input="${CSS.escape(pid)}"]`);
        if (refocused) {
          refocused.focus();
          refocused.setSelectionRange(refocused.value.length, refocused.value.length);
        }
      });
    });

    container.querySelectorAll('[data-inv-check]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.invCheck;
        const prod = state.products.find(p => p.id === pid);
        const inp = container.querySelector(`[data-inv-input="${CSS.escape(pid)}"]`);
        const val = Math.max(0, parseInt(inp.value, 10) || 0);
        const prev = draft.counts[pid] || { comment: '' };
        const nextChecked = !prev.checked;
        draft.counts[pid] = {
          ...prev,
          countedQty: nextChecked ? val : (prod ? prod.qty : 0),
          checked: nextChecked
        };
        saveState();
        renderInventoryView();
      });
    });

    container.querySelectorAll('[data-inv-comment]').forEach(inp => {
      inp.addEventListener('change', () => {
        const pid = inp.dataset.invComment;
        const prod = state.products.find(p => p.id === pid);
        const prev = draft.counts[pid] || { countedQty: prod ? prod.qty : 0, checked: false };
        draft.counts[pid] = { ...prev, comment: inp.value };
        saveState();
      });
    });

    renderClosedMonthsArchive();
  }

  function renderClosedMonthsArchive() {
    const box = document.getElementById('closedMonthsList');
    if (!state.closedMonths || state.closedMonths.length === 0) {
      box.innerHTML = `<p class="muted">Jeszcze nie zamknięto żadnego miesiąca. Po zatwierdzeniu spisu pojawi się tutaj gotowy raport z możliwością pobrania Excela w każdej chwili.</p>`;
      return;
    }

    box.innerHTML = state.closedMonths.map(snap => `
      <div class="closed-month-item">
        <div class="closed-month-top">
          <span>📅 ${escapeHtml(formatMonthHuman(snap.month))}</span>
          <span class="tab-pill">${escapeHtml(snap.totalUnits)} szt.</span>
        </div>
        <div class="muted" style="font-size:0.78rem;">
          Spisał(a): <strong>${escapeHtml(snap.person || 'Ada')}</strong> • ${formatDateTime(snap.closedAt)}<br/>
          Pozycji: ${escapeHtml(snap.items.length)} • Wartość: <strong>${formatMoney(snap.totalValue)}</strong>
        </div>
        <div class="closed-month-actions">
          <button class="btn btn-sm btn-outline" data-snap-view="${escapeHtml(snap.id)}">👁️ Podgląd</button>
          <button class="btn btn-sm btn-excel" data-snap-xlsx="${escapeHtml(snap.id)}">📊 Excel (.xlsx)</button>
        </div>
      </div>
    `).join('');

    box.querySelectorAll('[data-snap-view]').forEach(b => b.onclick = () => openSnapshotPreviewModal(b.dataset.snapView));
    box.querySelectorAll('[data-snap-xlsx]').forEach(b => b.onclick = () => {
      const snap = state.closedMonths.find(s => s.id === b.dataset.snapXlsx);
      if (snap) exportClosedMonthToExcel(snap);
    });
  }

  async function finalizeAndCloseMonth() {
    if (state.products.length === 0) {
      alert('Brak produktów na półkach do zinwentaryzowania.');
      return;
    }

    const draft = state.inventoryDraft;
    const month = document.getElementById('invMonthInput').value || currentYearMonth();
    const person = document.getElementById('invPersonInput').value.trim() || 'Ada';
    const note = document.getElementById('invNoteInput').value.trim();

    const unchecked = state.products.filter(p => !(draft.counts[p.id] && draft.counts[p.id].checked));
    if (unchecked.length > 0) {
      if (!confirm(`Nie odhaczono jeszcze ${unchecked.length} pozycji (zostaną przyjęte w ilości zgodnej z obecnym stanem w programie). Czy zatwierdzić i zamknąć inwentaryzację za ${formatMonthHuman(month)}?`)) {
        return;
      }
    }

    const ordered = getOrderedProducts();
    const snapItems = [];
    let totalUnits = 0;
    let totalValue = 0;

    for (const { prod, loc } of ordered) {
      const entry = draft.counts[prod.id];
      const systemQty = prod.qty;
      const countedQty = entry && entry.checked ? Number(entry.countedQty) : systemQty;
      const diff = countedQty - systemQty;
      const price = prod.price != null && prod.price !== '' ? Number(prod.price) : 0;
      const lineValue = countedQty * price;

      totalUnits += countedQty;
      totalValue += lineValue;

      snapItems.push({
        productId: prod.id,
        name: prod.name,
        sku: prod.sku || '',
        category: (CATEGORY_META[prod.category] && CATEGORY_META[prod.category].label) || 'Inne',
        shelfName: loc.shelfLabel,
        compartmentName: loc.compLabel,
        systemQty,
        countedQty,
        diff,
        price,
        lineValue,
        comment: (entry && entry.comment) || ''
      });

      // Jeśli była różnica między półką a programem — wyrównaj stan na półce i zapisz ruch korekty
      if (diff !== 0) {
        prod.qty = countedQty;
        state.movements.unshift({
          id: uid('mov'),
          at: new Date().toISOString(),
          productId: prod.id,
          productName: prod.name,
          locationText: loc.fullLabel,
          type: 'inventory',
          delta: diff,
          qtyAfter: countedQty,
          note: `Korekta inwentaryzacyjna (${formatMonthHuman(month)})${entry && entry.comment ? ': ' + entry.comment : ''}`
        });
      }
    }

    const snapshot = {
      id: uid('inv'),
      month,
      closedAt: new Date().toISOString(),
      person,
      note,
      totalUnits,
      totalValue,
      items: snapItems
    };

    state.closedMonths.unshift(snapshot);
    state.defaultPerson = person;
    // Wyczyść roboczy arkusz po zamknięciu miesiąca
    state.inventoryDraft = {
      month: currentYearMonth(),
      person,
      note: '',
      counts: {}
    };

    saveState();
    if (serverConnected) {
      try {
        await fetch('/api/snapshot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ label: month, data: snapshot })
        });
      } catch (_) {}
    }

    renderAll();
    exportClosedMonthToExcel(snapshot);
    showToast(`Zamknięto inwentaryzację za ${formatMonthHuman(month)} i pobrano plik Excel!`);
  }

  function openSnapshotPreviewModal(snapId) {
    const snap = state.closedMonths.find(s => s.id === snapId);
    if (!snap) return;
    previewSnapshotId = snap.id;

    document.getElementById('snapshotModalTitle').textContent =
      `📅 Inwentaryzacja miesięczna: ${formatMonthHuman(snap.month)}`;

    const rowsHtml = snap.items.map(it => {
      const diffTxt = it.diff === 0 ? '0' : (it.diff > 0 ? `+${it.diff}` : `${it.diff}`);
      return `
        <tr>
          <td>${escapeHtml(it.shelfName)}</td>
          <td>${escapeHtml(it.compartmentName)}</td>
          <td><strong>${escapeHtml(it.name)}</strong> ${it.sku ? `<span class="muted">(${escapeHtml(it.sku)})</span>` : ''}</td>
          <td class="num-col">${escapeHtml(it.systemQty)}</td>
          <td class="num-col"><strong>${escapeHtml(it.countedQty)} szt.</strong></td>
          <td class="num-col">${escapeHtml(diffTxt)}</td>
          <td class="num-col">${it.price ? formatMoney(it.price) : '—'}</td>
          <td class="num-col">${it.price ? formatMoney(it.lineValue) : '—'}</td>
          <td>${escapeHtml(it.comment || '')}</td>
        </tr>
      `;
    }).join('');

    document.getElementById('snapshotModalBody').innerHTML = `
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;background:#f8fafc;padding:12px;border-radius:8px;border:1px solid #e2e8f0;">
        <div><strong>Osoba spisująca:</strong> ${escapeHtml(snap.person)}</div>
        <div><strong>Data zamknięcia:</strong> ${formatDateTime(snap.closedAt)}</div>
        <div><strong>Łącznie na półkach:</strong> ${escapeHtml(snap.totalUnits)} szt. (${formatMoney(snap.totalValue)})</div>
        ${snap.note ? `<div style="width:100%"><strong>Uwagi:</strong> ${escapeHtml(snap.note)}</div>` : ''}
      </div>
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>Półka</th>
              <th>Część półki</th>
              <th>Towar</th>
              <th class="num-col">W systemie</th>
              <th class="num-col">Na półce</th>
              <th class="num-col">Różnica</th>
              <th class="num-col">Cena</th>
              <th class="num-col">Wartość</th>
              <th>Uwagi</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;

    document.getElementById('snapshotModal').classList.remove('hidden');
  }

  // ==================== WIDOK 4: HISTORIA RUCHÓW ====================
  function renderHistoryView() {
    const filter = document.getElementById('historyTypeFilter').value;
    const tbody = document.getElementById('historyTableBody');

    const list = state.movements.filter(m => filter === 'all' || m.type === filter);
    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:24px;color:#64748b;">Brak zapisanych operacji dla wybranego filtra.</td></tr>`;
      return;
    }

    const typeLabels = {
      sale: '🛒 Sprzedaż / wydanie',
      delivery: '📦 Dostawa / przyjęcie',
      inventory: '📅 Korekta inwentaryzacji'
    };

    tbody.innerHTML = list.slice(0, 250).map(m => {
      const sign = m.delta > 0 ? `+${m.delta}` : `${m.delta}`;
      const cls = m.delta < 0 ? 'minus' : 'plus';
      return `
        <tr>
          <td>${formatDateTime(m.at)}</td>
          <td><strong>${escapeHtml(m.productName)}</strong></td>
          <td><span class="loc-chip">${escapeHtml(m.locationText || '—')}</span></td>
          <td>${escapeHtml(typeLabels[m.type] || m.type)}</td>
          <td class="num-col"><span class="diff-badge ${cls}">${escapeHtml(sign)} szt.</span></td>
          <td class="num-col"><strong>${escapeHtml(m.qtyAfter)} szt.</strong></td>
          <td>${escapeHtml(m.note || '')}</td>
        </tr>
      `;
    }).join('');
  }

  // ==================== EKSPORTY DO PLIKÓW EXCEL (.XLSX) ====================
  function exportCurrentStockToExcel() {
    const ordered = getOrderedProducts();
    const today = new Date().toISOString().slice(0, 10);

    const rows = [
      [{ v: `Stan magazynku biurowego na półkach — dzień ${today}`, s: 1 }],
      [{ v: `Wygenerowano: ${formatDateTime(new Date().toISOString())}`, s: 0 }],
      [],
      [
        { v: 'Lp.', s: 2 },
        { v: 'Półka', s: 2 },
        { v: 'Część półki', s: 2 },
        { v: 'Kategoria', s: 2 },
        { v: 'Nazwa towaru', s: 2 },
        { v: 'Kod / Model', s: 2 },
        { v: 'Stan (szt.)', s: 2 },
        { v: 'Cena brutto (zł)', s: 2 },
        { v: 'Wartość brutto (zł)', s: 2 },
        { v: 'Uwagi', s: 2 }
      ]
    ];

    let totalQty = 0;
    let totalVal = 0;

    ordered.forEach(({ prod, loc }, idx) => {
      const price = prod.price != null && prod.price !== '' ? Number(prod.price) : 0;
      const val = prod.qty * price;
      totalQty += prod.qty;
      totalVal += val;
      const qtyStyle = prod.qty <= (prod.minQty != null ? prod.minQty : 2) ? 9 : 4;

      rows.push([
        { v: idx + 1, s: 4 },
        { v: loc.shelfLabel, s: 3 },
        { v: loc.compLabel, s: 3 },
        { v: (CATEGORY_META[prod.category] && CATEGORY_META[prod.category].label) || 'Inne', s: 3 },
        { v: prod.name, s: 3 },
        { v: prod.sku || '', s: 3 },
        { v: prod.qty, s: qtyStyle },
        { v: price, s: 5 },
        { v: val, s: 5 },
        { v: prod.notes || '', s: 3 }
      ]);
    });

    rows.push([
      { v: '', s: 6 },
      { v: 'RAZEM NA PÓŁKACH', s: 6 },
      { v: '', s: 6 },
      { v: '', s: 6 },
      { v: `${ordered.length} pozycji`, s: 6 },
      { v: '', s: 6 },
      { v: totalQty, s: 7 },
      { v: '', s: 6 },
      { v: totalVal, s: 8 },
      { v: '', s: 6 }
    ]);

    // Drugi arkusz: Wizualna mapa półek (rozpisana półka po półce)
    const mapRows = [
      [{ v: 'Mapa rozmieszczenia towarów na półkach', s: 1 }],
      []
    ];
    for (const rack of state.racks) {
      mapRows.push([{ v: `REGAŁ: ${rack.name}`, s: 2 }, { v: 'Część półki', s: 2 }, { v: 'Towary w tej części półki', s: 2 }, { v: 'Łącznie szt.', s: 2 }]);
      for (const shelf of rack.shelves) {
        for (const comp of shelf.compartments) {
          const items = state.products.filter(p => p.shelfId === shelf.id && p.compartmentId === comp.id);
          const desc = items.length > 0
            ? items.map(i => `${i.name} (${i.qty} szt.)`).join(', ')
            : '(puste miejsce)';
          const sumComp = items.reduce((a, b) => a + b.qty, 0);
          mapRows.push([
            { v: shelf.name, s: 3 },
            { v: comp.name, s: 3 },
            { v: desc, s: 3 },
            { v: sumComp, s: 4 }
          ]);
        }
      }
      mapRows.push([]);
    }

    window.XlsxExporter.downloadXlsx(`Magazynek_Stan_${today}.xlsx`, [
      {
        name: 'Stan na półkach',
        widths: [6, 28, 22, 20, 34, 20, 13, 16, 18, 28],
        rows
      },
      {
        name: 'Mapa półek',
        widths: [30, 22, 65, 14],
        rows: mapRows
      }
    ]);
  }

  function exportClosedMonthToExcel(snap) {
    const rows = [
      [{ v: `INWENTARYZACJA MIESIĘCZNA — ${formatMonthHuman(snap.month).toUpperCase()}`, s: 1 }],
      [{ v: `Osoba spisująca: ${snap.person || 'Ada'}   |   Data zatwierdzenia: ${formatDateTime(snap.closedAt)}`, s: 0 }],
      snap.note ? [{ v: `Uwagi: ${snap.note}`, s: 0 }] : [],
      [
        { v: 'Lp.', s: 2 },
        { v: 'Półka', s: 2 },
        { v: 'Część półki', s: 2 },
        { v: 'Kategoria', s: 2 },
        { v: 'Nazwa towaru', s: 2 },
        { v: 'Kod / Model', s: 2 },
        { v: 'Stan przed spisem', s: 2 },
        { v: 'Stan na półce (spis)', s: 2 },
        { v: 'Różnica', s: 2 },
        { v: 'Cena brutto (zł)', s: 2 },
        { v: 'Wartość (zł)', s: 2 },
        { v: 'Uwagi', s: 2 }
      ]
    ];

    snap.items.forEach((it, idx) => {
      rows.push([
        { v: idx + 1, s: 4 },
        { v: it.shelfName, s: 3 },
        { v: it.compartmentName, s: 3 },
        { v: it.category, s: 3 },
        { v: it.name, s: 3 },
        { v: it.sku || '', s: 3 },
        { v: it.systemQty, s: 4 },
        { v: it.countedQty, s: 4 },
        { v: it.diff, s: it.diff !== 0 ? 9 : 4 },
        { v: it.price || 0, s: 5 },
        { v: it.lineValue || 0, s: 5 },
        { v: it.comment || '', s: 3 }
      ]);
    });

    rows.push([
      { v: '', s: 6 },
      { v: 'PODSUMOWANIE MIESIĄCA', s: 6 },
      { v: '', s: 6 },
      { v: '', s: 6 },
      { v: `${snap.items.length} pozycji`, s: 6 },
      { v: '', s: 6 },
      { v: '', s: 6 },
      { v: snap.totalUnits, s: 7 },
      { v: '', s: 6 },
      { v: '', s: 6 },
      { v: snap.totalValue || 0, s: 8 },
      { v: '', s: 6 }
    ]);

    window.XlsxExporter.downloadXlsx(`Inwentaryzacja_Magazynek_${snap.month}.xlsx`, [
      {
        name: `Inwentaryzacja ${snap.month}`,
        widths: [6, 26, 20, 18, 34, 18, 16, 18, 12, 16, 16, 26],
        rows
      }
    ]);
  }

  function exportHistoryToExcel() {
    const today = new Date().toISOString().slice(0, 10);
    const typeLabels = {
      sale: 'Sprzedaż / wydanie',
      delivery: 'Dostawa / przyjęcie',
      inventory: 'Korekta inwentaryzacji'
    };

    const rows = [
      [{ v: `Historia sprzedaży, dostaw i korekt — do dnia ${today}`, s: 1 }],
      [],
      [
        { v: 'Data i godzina', s: 2 },
        { v: 'Towar', s: 2 },
        { v: 'Lokalizacja na półce', s: 2 },
        { v: 'Rodzaj operacji', s: 2 },
        { v: 'Zmiana (szt.)', s: 2 },
        { v: 'Stan po zmianie', s: 2 },
        { v: 'Notatka', s: 2 }
      ]
    ];

    state.movements.forEach(m => {
      rows.push([
        { v: formatDateTime(m.at), s: 3 },
        { v: m.productName, s: 3 },
        { v: m.locationText || '', s: 3 },
        { v: typeLabels[m.type] || m.type, s: 3 },
        { v: m.delta, s: m.delta < 0 ? 9 : 4 },
        { v: m.qtyAfter, s: 4 },
        { v: m.note || '', s: 3 }
      ]);
    });

    window.XlsxExporter.downloadXlsx(`Magazynek_Historia_${today}.xlsx`, [
      {
        name: 'Historia ruchów',
        widths: [20, 34, 34, 22, 14, 15, 34],
        rows
      }
    ]);
  }

  // ==================== POWIADOMIENIA (TOAST) ====================
  function showToast(message, actions) {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';

    const span = document.createElement('span');
    span.textContent = message;
    el.appendChild(span);

    if (Array.isArray(actions)) {
      actions.forEach(act => {
        const btn = document.createElement('button');
        btn.textContent = act.label;
        btn.onclick = () => {
          act.onClick();
          el.remove();
        };
        el.appendChild(btn);
      });
    }

    container.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) el.remove();
    }, 5500);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ==================== PODPIĘCIE ZDARZEŃ UI ====================
  function switchTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-view').forEach(sec => {
      sec.classList.toggle('hidden', sec.id !== `view-${tabName}`);
      sec.classList.toggle('active', sec.id === `view-${tabName}`);
    });
    const showFilter = tabName === 'shelves' || tabName === 'table';
    document.getElementById('filterBar').classList.toggle('hidden', !showFilter);
  }

  function bindGlobalEvents() {
    // Zakładki nawigacji
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Wyszukiwarka
    const searchInput = document.getElementById('searchInput');
    const clearBtn = document.getElementById('btnClearSearch');
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      clearBtn.classList.toggle('hidden', searchQuery.length === 0);
      renderVisualRack();
      renderTable();
    });
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      searchQuery = '';
      clearBtn.classList.add('hidden');
      renderVisualRack();
      renderTable();
    });

    // Kategorie / Niski stan
    document.querySelectorAll('#categoryFilterPills .cat-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        categoryFilter = pill.dataset.cat;
        document.querySelectorAll('#categoryFilterPills .cat-pill').forEach(p => p.classList.toggle('active', p === pill));
        renderVisualRack();
        renderTable();
      });
    });

    document.getElementById('kpiLowStockBtn').addEventListener('click', () => {
      if (activeTab !== 'shelves' && activeTab !== 'table') switchTab('shelves');
      categoryFilter = categoryFilter === 'low' ? 'all' : 'low';
      document.querySelectorAll('#categoryFilterPills .cat-pill').forEach(p => {
        p.classList.toggle('active', p.dataset.cat === categoryFilter);
      });
      renderVisualRack();
      renderTable();
    });

    // Kreator układu półek
    const toggleLayout = (force) => {
      layoutEditMode = typeof force === 'boolean' ? force : !layoutEditMode;
      document.getElementById('btnToggleLayoutEdit').classList.toggle('active', layoutEditMode);
      document.getElementById('layoutEditorBanner').classList.toggle('hidden', !layoutEditMode);
      renderRackSelector();
      renderVisualRack();
    };
    document.getElementById('btnToggleLayoutEdit').addEventListener('click', () => toggleLayout());
    document.getElementById('btnDoneLayoutEdit').addEventListener('click', () => toggleLayout(false));
    document.getElementById('btnAddShelfTop').addEventListener('click', () => handleAddShelf('top'));
    document.getElementById('btnAddShelfBottom').addEventListener('click', () => handleAddShelf('bottom'));
    document.getElementById('btnAddNewRack').addEventListener('click', handleAddNewRack);
    document.getElementById('btnRenameRack').addEventListener('click', () => {
      const rack = getActiveRack();
      const next = prompt('Podaj nazwę regału:', rack.name);
      if (next && next.trim()) {
        rack.name = next.trim();
        saveState();
        renderAll();
      }
    });

    // Dodawanie produktu
    document.getElementById('btnAddProductTop').addEventListener('click', () => openProductModal(null));
    document.getElementById('btnAddProductTable').addEventListener('click', () => openProductModal(null));

    // Automatyczna podpowiedź ikonki przy zmianie kategorii
    document.getElementById('prodCategory').addEventListener('change', (e) => {
      const cat = e.target.value;
      if (CATEGORY_META[cat]) {
        setModalIconAndColor(CATEGORY_META[cat].defaultIcon, selectedModalColor);
      }
    });

    document.querySelectorAll('#iconPicker .icon-choice').forEach(btn => {
      btn.addEventListener('click', () => setModalIconAndColor(btn.dataset.icon, selectedModalColor));
    });
    document.querySelectorAll('#colorPicker .color-choice').forEach(btn => {
      btn.addEventListener('click', () => setModalIconAndColor(selectedModalIcon, btn.dataset.color));
    });

    // Zapis formularza produktu
    document.getElementById('productForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('prodId').value;
      const name = document.getElementById('prodName').value.trim();
      if (!name) return;

      const shelfId = document.getElementById('prodShelfSelect').value;
      const compartmentId = document.getElementById('prodCompartmentSelect').value;
      let ownerRackId = state.racks[0].id;
      for (const r of state.racks) {
        if (r.shelves.some(s => s.id === shelfId)) { ownerRackId = r.id; break; }
      }

      const qty = Math.max(0, parseInt(document.getElementById('prodQty').value, 10) || 0);
      const minQty = Math.max(0, parseInt(document.getElementById('prodMinQty').value, 10) || 0);
      const rawPrice = document.getElementById('prodPrice').value;
      const price = rawPrice !== '' ? Number(rawPrice) : null;

      if (id) {
        const existing = state.products.find(p => p.id === id);
        if (existing) {
          const prevQty = existing.qty;
          existing.name = name;
          existing.sku = document.getElementById('prodSku').value.trim();
          existing.category = document.getElementById('prodCategory').value;
          existing.icon = selectedModalIcon;
          existing.color = selectedModalColor;
          existing.rackId = ownerRackId;
          existing.shelfId = shelfId;
          existing.compartmentId = compartmentId;
          existing.qty = qty;
          existing.minQty = minQty;
          existing.price = price;
          existing.notes = document.getElementById('prodNotes').value.trim();

          if (qty !== prevQty) {
            const loc = getProductLocation(existing);
            state.movements.unshift({
              id: uid('mov'),
              at: new Date().toISOString(),
              productId: existing.id,
              productName: existing.name,
              locationText: loc.fullLabel,
              type: qty > prevQty ? 'delivery' : 'sale',
              delta: qty - prevQty,
              qtyAfter: qty,
              note: 'Zmiana ręczna w edycji karty towaru'
            });
          }
        }
      } else {
        const created = {
          id: uid('prod'),
          name,
          sku: document.getElementById('prodSku').value.trim(),
          category: document.getElementById('prodCategory').value,
          icon: selectedModalIcon,
          color: selectedModalColor,
          rackId: ownerRackId,
          shelfId,
          compartmentId,
          qty,
          minQty,
          price,
          notes: document.getElementById('prodNotes').value.trim()
        };
        state.products.push(created);
        const loc = getProductLocation(created);
        if (qty > 0) {
          state.movements.unshift({
            id: uid('mov'),
            at: new Date().toISOString(),
            productId: created.id,
            productName: created.name,
            locationText: loc.fullLabel,
            type: 'delivery',
            delta: qty,
            qtyAfter: qty,
            note: 'Dodanie nowego towaru na półkę'
          });
        }
      }

      document.getElementById('productModal').classList.add('hidden');
      saveState();
      renderAll();
      showToast(`Zapisano na półce: ${name}`);
    });

    // Usuwanie produktu
    document.getElementById('btnDeleteProduct').addEventListener('click', () => {
      const id = document.getElementById('prodId').value;
      const prod = state.products.find(p => p.id === id);
      if (!prod) return;
      if (!confirm(`Czy na pewno usunąć „${prod.name}” z półki?`)) return;
      state.products = state.products.filter(p => p.id !== id);
      delete state.inventoryDraft.counts[id];
      document.getElementById('productModal').classList.add('hidden');
      saveState();
      renderAll();
      showToast(`Usunięto towar: ${prod.name}`);
    });

    // Modal wielosztukowej dostawy / sprzedaży
    document.querySelectorAll('.move-type-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeMoveType = btn.dataset.movetype;
        const prod = state.products.find(p => p.id === document.getElementById('moveProdId').value);
        if (prod) syncMoveModalUI(prod);
      });
    });
    document.getElementById('moveQtyInput').addEventListener('input', () => {
      const prod = state.products.find(p => p.id === document.getElementById('moveProdId').value);
      if (prod) syncMoveModalUI(prod);
    });
    document.getElementById('stockMoveForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const pid = document.getElementById('moveProdId').value;
      const qty = Math.max(1, parseInt(document.getElementById('moveQtyInput').value, 10) || 1);
      const note = document.getElementById('moveNoteInput').value.trim();
      const signed = activeMoveType === 'sale' ? -qty : +qty;
      document.getElementById('stockMoveModal').classList.add('hidden');
      adjustStockQuick(pid, signed, activeMoveType, note);
    });

    // Zamykanie modali
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.closeModal).classList.add('hidden');
      });
    });
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach(m => m.classList.add('hidden'));
      document.getElementById('backupDropdownMenu').classList.add('hidden');
    });

    // Eksporty Excel
    document.getElementById('btnExportExcelTop').addEventListener('click', exportCurrentStockToExcel);
    document.getElementById('btnExportExcelTable').addEventListener('click', exportCurrentStockToExcel);
    document.getElementById('btnExportHistoryExcel').addEventListener('click', exportHistoryToExcel);

    // Inwentaryzacja miesięczna
    document.getElementById('invMonthInput').addEventListener('change', (e) => {
      state.inventoryDraft.month = e.target.value;
      saveState();
    });
    document.getElementById('invPersonInput').addEventListener('change', (e) => {
      state.inventoryDraft.person = e.target.value;
      saveState();
    });
    document.getElementById('invNoteInput').addEventListener('change', (e) => {
      state.inventoryDraft.note = e.target.value;
      saveState();
    });
    document.getElementById('btnInvConfirmAllMatch').addEventListener('click', () => {
      state.products.forEach(p => {
        const prev = state.inventoryDraft.counts[p.id];
        if (!prev || !prev.checked) {
          state.inventoryDraft.counts[p.id] = {
            countedQty: p.qty,
            checked: true,
            comment: (prev && prev.comment) || ''
          };
        }
      });
      saveState();
      renderInventoryView();
      showToast('Zaznaczono wszystkie pozycje jako zgodne ze stanem na półce');
    });
    document.getElementById('btnInvResetDraft').addEventListener('click', () => {
      if (!confirm('Wyczyścić odhaczenia w bieżącym formularzu spisu?')) return;
      state.inventoryDraft.counts = {};
      saveState();
      renderInventoryView();
    });
    document.getElementById('btnSaveCloseMonth').addEventListener('click', finalizeAndCloseMonth);

    // Modal archiwum zamkniętego miesiąca
    document.getElementById('btnExportSnapshotExcel').addEventListener('click', () => {
      const snap = state.closedMonths.find(s => s.id === previewSnapshotId);
      if (snap) exportClosedMonthToExcel(snap);
    });
    document.getElementById('btnDeleteSnapshot').addEventListener('click', () => {
      const snap = state.closedMonths.find(s => s.id === previewSnapshotId);
      if (!snap) return;
      if (!confirm(`Usunąć zapisany raport za ${formatMonthHuman(snap.month)} z archiwum?`)) return;
      state.closedMonths = state.closedMonths.filter(s => s.id !== previewSnapshotId);
      document.getElementById('snapshotModal').classList.add('hidden');
      saveState();
      renderClosedMonthsArchive();
    });

    // Historia filtr
    document.getElementById('historyTypeFilter').addEventListener('change', renderHistoryView);

    // Menu Kopia / Dane / Drukuj
    const menuBtn = document.getElementById('btnBackupMenu');
    const menuEl = document.getElementById('backupDropdownMenu');
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      menuEl.classList.toggle('hidden');
    });
    document.addEventListener('click', () => menuEl.classList.add('hidden'));

    document.getElementById('btnDownloadJson').addEventListener('click', () => {
      const today = new Date().toISOString().slice(0, 10);
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Magazynek_Kopia_${today}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 500);
    });

    document.getElementById('inputImportJson').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed || !Array.isArray(parsed.racks)) {
            alert('To nie wygląda na prawidłowy plik kopii Magazynku.');
            return;
          }
          if (!confirm('Wczytanie kopii zastąpi obecny układ półek i stany towarów. Kontynuować?')) return;
          state = migrateAndNormalize(parsed);
          activeRackId = state.racks[0].id;
          await persistToServerNow();
          renderAll();
          showToast('Wczytano dane z kopii zapasowej!');
        } catch (err) {
          alert('Błąd odczytu pliku JSON: ' + err.message);
        }
      };
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });

    document.getElementById('btnPrintShelfMap').addEventListener('click', () => {
      switchTab('shelves');
      document.getElementById('printSubtitle').textContent =
        `Stan na dzień: ${formatDateTime(new Date().toISOString())} • Łącznie sztuk: ${state.products.reduce((a, b) => a + b.qty, 0)}`;
      setTimeout(() => window.print(), 100);
    });

    document.getElementById('btnResetDemo').addEventListener('click', async () => {
      if (!confirm('Czy przywrócić początkowy, przykładowy układ półek i towarów? Obecne zmiany zostaną zastąpione.')) return;
      state = createInitialState();
      activeRackId = state.racks[0].id;
      await persistToServerNow();
      renderAll();
      showToast('Przywrócono przykładowe dane startowe');
    });
  }

  // ==================== START APLIKACJI ====================
  function applyDensity(compact) {
    document.body.classList.toggle('compact-density', compact);
    const button = document.getElementById('btnDensityToggle');
    if (button) {
      button.textContent = compact ? '⛶ Normalnie' : '⛶ Kompaktowo';
      button.title = compact ? 'Włącz normalny widok' : 'Włącz kompaktowy widok';
    }
  }

  async function init() {
    const savedDensity = localStorage.getItem('magazynek_density');
    const compact = savedDensity ? savedDensity === 'compact' : window.innerWidth >= 1060;
    applyDensity(compact);
    bindGlobalEvents();
    const densityButton = document.getElementById('btnDensityToggle');
    if (densityButton) {
      densityButton.addEventListener('click', () => {
        const nextCompact = !document.body.classList.contains('compact-density');
        applyDensity(nextCompact);
        localStorage.setItem('magazynek_density', nextCompact ? 'compact' : 'normal');
      });
    }
    await loadState();
    activeRackId = state.racks[0] ? state.racks[0].id : null;
    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
