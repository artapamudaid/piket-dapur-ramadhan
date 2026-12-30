<script>
  import { onMount } from 'svelte';

  let { onFinished = () => {}, initialXp = 0 } = $props();

  const GAME_SECONDS = 60;
  let gameContainer;
  let remaining = $state(GAME_SECONDS);
  let score = $state(0);
  let totalXp = $state(0);
  let ordersServed = $state(0);
  let combo = $state(0);
  let patienceDrainRate = $state(1);
  let arenaReady = $state(false);
  let arenaFailed = $state(false);
  let message = $state('Menyiapkan arena permainan...');

  const timeProgress = $derived((remaining / GAME_SECONDS) * 100);
  const timeLabel = $derived.by(() => {
    const totalSeconds = Math.ceil(remaining);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  });

  onMount(() => {
    let cancelled = false;
    let game;
    totalXp = initialXp;

    import('./KitchenScene.js')
      .then(({ default: KitchenScene, Phaser }) => {
        if (cancelled) return;
        const scene = new KitchenScene({
          initialXp,
          onStateChange: (state) => {
            score = state.score;
            totalXp = state.totalXp;
            remaining = state.remaining;
            ordersServed = state.ordersServed;
            combo = state.combo;
            patienceDrainRate = state.patienceDrainRate;
          },
          onFeedback: (nextMessage, nextCombo) => {
            arenaReady = true;
            message = nextMessage;
            combo = nextCombo;
          },
          onFinished,
        });

        game = new Phaser.Game({
          type: Phaser.AUTO,
          parent: gameContainer,
          backgroundColor: '#e7eadb',
          scale: {
            mode: Phaser.Scale.RESIZE,
            width: 900,
            height: 540,
          },
          render: {
            antialias: true,
            pixelArt: false,
          },
          scene,
        });
      })
      .catch((error) => {
        console.error('Arena Phaser gagal dimuat.', error);
        arenaFailed = true;
        message = 'Arena gagal dimuat. Muat ulang halaman untuk mencoba lagi.';
      });

    return () => {
      cancelled = true;
      game?.destroy(true);
    };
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
        <strong>{totalXp}</strong>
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
    <div
      class="arena phaser-arena"
      bind:this={gameContainer}
      aria-label="Arena permainan Piket Dapur"
    ></div>
  </div>

  <div class="game-feedback" aria-live="polite">
    <span class="feedback-icon">✦</span>
    <p>{message}</p>
    {#if combo > 1}
      <strong class="combo-badge">COMBO ×{combo}</strong>
    {/if}
  </div>

  <div class="game-controls">
    <span>
      {arenaFailed
        ? 'Arena gagal dimuat.'
        : arenaReady
        ? 'Klik meja bahan untuk mengambil menu, lalu klik antrean yang sesuai.'
        : 'Arena sedang disiapkan...'}
    </span>
    <span>Klik tong sampah untuk membuang menu.</span>
    <span>{ordersServed} pesanan terlayani</span>
  </div>
</section>
