<script>
  import { onMount } from 'svelte';
  import {
    CUSTOMER_TYPES,
    getArrivalInterval,
    getPatienceDrainRate,
    QUEUE_LANES,
    selectCustomerType,
    selectQueueForArrival,
  } from './queue.js';
  import {
    getAbandonedXp,
    getMistakeXp,
    getServiceXp,
  } from './experience.js';

  let { onFinished = () => {}, initialXp = 0 } = $props();

  const GAME_SECONDS = 60;
  const PLAYER_SPEED = 420;
  const INTERACTION_RANGE = 150;
  const TICK_INTERVAL_MS = 50;
  const startingExperience = $derived(initialXp);
  const items = [
    { id: 'kurma', name: 'Kurma', icon: '🌴' },
    { id: 'kolak', name: 'Kolak', icon: '🥣' },
    { id: 'gorengan', name: 'Gorengan', icon: '🥟' },
  ];
  const kitchenStations = items.map((item, index) => ({
    ...item,
    type: 'kitchen',
    x: [0.22, 0.5, 0.78][index],
    y: 0.72,
  }));
  const queueStations = QUEUE_LANES.map((lane, index) => ({
    ...lane,
    index,
    type: 'queue',
  }));
  const trashStation = { id: 'trash', type: 'trash', x: 0.075, y: 0.55 };
  const directions = {
    front: '/character/char1-front.png',
    back: '/character/char1-back.png',
    left: '/character/char1-left.png',
    right: '/character/char1-right.png',
  };

  let remaining = $state(GAME_SECONDS);
  let score = $state(0);
  let experience = $state(null);
  let ordersServed = $state(0);
  let combo = $state(0);
  let hand = $state(null);
  let message = $state(
    'Klik meja bahan untuk mengambil menu, lalu klik antrean yang sesuai.',
  );
  let direction = $state('front');
  let player = $state({ x: 0.5, y: 0.53 });
  let queues = $state(QUEUE_LANES.map(() => []));
  let destination = $state(null);
  let failedDirections = $state([]);
  let timerId;
  let arrivalCountdown = 0.8 + Math.random() * 1.2;
  let ended = false;

  const timeProgress = $derived((remaining / GAME_SECONDS) * 100);
  const displayedExperience = $derived(experience ?? initialXp);
  const characterImage = $derived(
    failedDirections.includes(direction)
      ? directions.front
      : directions[direction],
  );
  const elapsedSeconds = $derived(GAME_SECONDS - remaining);
  const patienceDrainRate = $derived(
    getPatienceDrainRate(elapsedSeconds),
  );
  const queueViews = $derived(
    queues.map((line, index) => ({
      station: queueStations[index],
      line,
      order: line[0],
      customer: CUSTOMER_TYPES.find(
        (customer) => customer.id === line[0]?.customerType,
      ),
    })),
  );
  const timeLabel = $derived.by(() => {
    const totalSeconds = Math.ceil(remaining);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  });

  function createOrder(index, customerType) {
    const item = items[Math.floor(Math.random() * items.length)];
    return {
      id: `${Date.now()}-${index}-${Math.random()}`,
      customerType,
      item,
      patience: 24,
      maxPatience: 24,
    };
  }

  function applyExperience(delta) {
    experience = Math.max(0, (experience ?? initialXp) + delta);
  }

  function stationDistance(station) {
    return Math.hypot(
      (station.x - player.x) * 900,
      (station.y - player.y) * 540,
    );
  }

  function stationLabel(station) {
    if (station.type === 'queue') return `antrean ${station.label}`;
    if (station.type === 'trash') return 'tong sampah';
    return `meja ${station.name}`;
  }

  function visitStation(station) {
    if (stationDistance(station) <= INTERACTION_RANGE) {
      destination = null;
      interactAtStation(station);
      return;
    }

    destination = station;
    message = `Karakter berjalan ke ${stationLabel(station)}.`;
  }

  function movePlayer(delta) {
    if (!destination) return;

    const target = destination;
    const dx = (target.x - player.x) * 900;
    const dy = (target.y - player.y) * 540;
    const distance = Math.hypot(dx, dy);
    direction =
      Math.abs(dx) > Math.abs(dy)
        ? dx < 0
          ? 'left'
          : 'right'
        : dy < 0
          ? 'back'
          : 'front';

    if (distance <= INTERACTION_RANGE) {
      destination = null;
      interactAtStation(target);
      return;
    }

    const travel = Math.min(
      PLAYER_SPEED * delta,
      distance - INTERACTION_RANGE,
    );
    player = {
      x: player.x + (dx / distance) * (travel / 900),
      y: player.y + (dy / distance) * (travel / 540),
    };

    if (distance - INTERACTION_RANGE <= travel) {
      destination = null;
      interactAtStation(target);
    }
  }

  function interactAtStation(station) {
    if (ended) return;

    if (station.type === 'kitchen') {
      if (hand) {
        message = `Tangan masih membawa ${hand.name}. Antarkan dulu ke antrean.`;
        return;
      }
      hand = station;
      message = `${station.name} siap diantarkan. Cari antrean yang memesan menu ini!`;
      return;
    }

    if (station.type === 'trash') {
      if (!hand) {
        message = 'Tong sampah digunakan untuk membuang menu yang tidak diperlukan.';
        return;
      }
      message = `${hand.name} dibuang. Silakan ambil menu yang benar.`;
      hand = null;
      combo = 0;
      return;
    }

    const order = queues[station.index][0];
    if (!order) {
      message = `Antrean ${station.label} sedang kosong. Coba lagi saat ada pelanggan datang.`;
      return;
    }
    if (!hand) {
      message = 'Ambil menu dari meja bahan sebelum melayani.';
      return;
    }
    if (hand.id !== order.item.id) {
      const xpPenalty = getMistakeXp(order.customerType);
      score = Math.max(0, score - 5);
      applyExperience(-xpPenalty);
      combo = 0;
      message = `Antrean ${station.label} minta ${order.item.name}; -${xpPenalty} XP dan -5 poin.`;
      return;
    }

    const quickTip = order.patience / order.maxPatience > 0.7 ? 5 : 0;
    const xpEarned = getServiceXp(order.customerType, quickTip > 0);
    combo += 1;
    const comboBonus = combo % 3 === 0 ? 5 : 0;
    score += 10 + quickTip + comboBonus;
    applyExperience(xpEarned);
    ordersServed += 1;
    message =
      comboBonus > 0
        ? `Antrean ${station.label} terlayani! +${xpEarned} XP · Combo ${combo}.`
        : `Antrean ${station.label} terlayani! +${xpEarned} XP.`;
    hand = null;
    queues = queues.map((line, index) =>
      index === station.index ? line.slice(1) : line,
    );
  }

  function spawnCustomer() {
    const laneIndex = selectQueueForArrival();
    const lane = QUEUE_LANES[laneIndex];
    const customerType = selectCustomerType();
    const customer = CUSTOMER_TYPES.find((type) => type.id === customerType);
    queues = queues.map((line, index) =>
      index === laneIndex
        ? [...line, createOrder(line.length, customerType)]
        : line,
    );
    message = `${customer.label} datang ke ${lane.label} dan menunggu pesanan.`;
    arrivalCountdown = getArrivalInterval();
  }

  function tick() {
    if (ended) return;
    const delta = TICK_INTERVAL_MS / 1000;
    movePlayer(delta);
    remaining = Math.max(0, remaining - delta);
    arrivalCountdown -= delta;

    let expiredCustomers = 0;
    let abandonedXp = 0;
    const patienceDelta = delta * patienceDrainRate;
    queues = queues.map((line) =>
      line.flatMap((customer) => {
        const patience = Math.max(0, customer.patience - patienceDelta);
        if (patience === 0) {
          expiredCustomers += 1;
          abandonedXp += getAbandonedXp(customer.customerType);
          return [];
        }
        return [{ ...customer, patience }];
      }),
    );

    if (expiredCustomers > 0) {
      score = Math.max(0, score - expiredCustomers * 5);
      applyExperience(-abandonedXp);
      combo = 0;
      message =
        expiredCustomers === 1
          ? `Seorang pelanggan kehabisan sabar. -${abandonedXp} XP dan -5 poin.`
          : `${expiredCustomers} pelanggan kehabisan sabar. -${abandonedXp} XP dan -${expiredCustomers * 5} poin.`;
    }

    if (arrivalCountdown <= 0) {
      spawnCustomer();
    }

    if (remaining <= 0) finishGame();
  }

  function finishGame() {
    if (ended) return;
    ended = true;
    clearInterval(timerId);
    onFinished({
      score,
      experienceDelta: (experience ?? initialXp) - startingExperience,
      ordersServed,
      durationSeconds: GAME_SECONDS,
    });
  }

  function handleCharacterImageError() {
    if (direction !== 'front' && !failedDirections.includes(direction)) {
      failedDirections = [...failedDirections, direction];
    }
  }

  onMount(() => {
    timerId = setInterval(tick, TICK_INTERVAL_MS);
    return () => clearInterval(timerId);
  });
</script>

<section class="game-screen">
  <div class="game-topbar">
    <div>
      <p class="eyebrow">HARI PIKET · LEVEL 1</p>
      <h1>Dapur menjelang Maghrib</h1>
    </div>
    <div class="game-stats">
      <div class="stat-chip">
        <span>SKOR</span>
        <strong>{score}</strong>
      </div>
      <div class="stat-chip xp-chip">
        <span>TOTAL XP</span>
        <strong>{displayedExperience}</strong>
      </div>
      <div class={`stat-chip timer-chip ${remaining <= 10 ? 'urgent' : ''}`}>
        <span>SISA WAKTU</span>
        <strong>{timeLabel}</strong>
      </div>
      <div class="stat-chip patience-rate-chip">
        <span>LAJU TURUN SABAR</span>
        <strong>×{patienceDrainRate.toFixed(1)}</strong>
      </div>
    </div>
  </div>

  <div
    class="timer-track"
    role="progressbar"
    aria-label="Waktu permainan"
    aria-valuemin="0"
    aria-valuemax="60"
    aria-valuenow={Math.ceil(remaining)}
  >
    <span style={`width: ${timeProgress}%`}></span>
  </div>

  <div class="arena-frame">
    <div class="arena">
      <div class="arena-title">DAPUR UMUM PESANTREN</div>
      <div class="back-counter"></div>

      {#each queueViews as view (view.station.id)}
        <button
          type="button"
          aria-label={`${view.station.label}, ${view.line.length} menunggu`}
          class={`queue-counter ${view.order ? 'queue-waiting' : 'queue-empty'} ${destination?.id === view.station.id ? 'station-targeted' : ''}`}
          style={`left: ${view.station.x * 100}%; top: ${view.station.y * 100}%`}
          onclick={() => visitStation(view.station)}
        >
          <div class={`customer-face ${view.customer ? `customer-${view.customer.id}` : ''}`} aria-hidden="true">
            {view.customer?.icon ?? '·'}
          </div>
          <span class="customer-type">{view.customer?.label ?? view.station.label}</span>
          {#if view.order}
            <span class="order-label">Minta {view.order.item.name}</span>
            <span class="order-icon" aria-label={view.order.item.name}>
              {view.order.item.icon}
            </span>
            <span class="patience-track">
              <span
                class={view.order.patience < 8 ? 'patience-low' : ''}
                style={`width: ${(view.order.patience / view.order.maxPatience) * 100}%`}
              ></span>
            </span>
          {:else}
            <span class="order-label quiet-label">Belum ada antrean</span>
          {/if}
          <span class="counter-number">
            {view.line.length} MENUNGGU
          </span>
        </button>
      {/each}

      {#each kitchenStations as station, index (station.id)}
        <button
          type="button"
          aria-label={`Ambil ${station.name}`}
          class={`ingredient-station ${hand?.id === station.id ? 'station-active' : ''} ${destination?.id === station.id ? 'station-targeted' : ''}`}
          style={`left: ${station.x * 100}%; top: ${station.y * 100}%`}
          onclick={() => visitStation(station)}
        >
          <span class="station-icon" aria-hidden="true">{station.icon}</span>
          <strong>{station.name}</strong>
          <small>MEJA BAHAN 0{index + 1}</small>
        </button>
      {/each}

      <button
        type="button"
        aria-label="Tong sampah"
        class={`trash-station ${destination?.id === trashStation.id ? 'station-targeted' : ''}`}
        style={`left: ${trashStation.x * 100}%; top: ${trashStation.y * 100}%`}
        onclick={() => visitStation(trashStation)}
      >
        <span aria-hidden="true">🗑️</span>
        <small>TONG SAMPAH</small>
      </button>

      <div
        class="player-character"
        style={`left: ${player.x * 100}%; top: ${player.y * 100}%`}
      >
        {#if hand}
          <span class="carried-item" aria-label={`Membawa ${hand.name}`}>
            {hand.icon}
          </span>
        {/if}
        <img
          src={characterImage}
          alt="Karakter pemain"
          draggable="false"
          onerror={handleCharacterImageError}
        />
      </div>

      <div class="arena-hint">
        {#if destination}
          Menuju <strong>{stationLabel(destination)}</strong>
        {:else if hand}
          Membawa <strong>{hand.name}</strong>
        {:else}
          Klik meja bahan atau antrean
        {/if}
      </div>
    </div>
  </div>

  <div class="game-feedback" aria-live="polite">
    <span class="feedback-icon">✦</span>
    <p>{message}</p>
    {#if combo > 1}
      <strong class="combo-badge">COMBO ×{combo}</strong>
    {/if}
  </div>

  <div class="game-controls">
    <span>Klik meja bahan untuk mengambil menu, lalu klik antrean yang sesuai.</span>
    <span>Klik tong sampah untuk membuang menu.</span>
  </div>
</section>
