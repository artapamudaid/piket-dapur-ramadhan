<script>
  import { onMount } from 'svelte';
  import GameArena from './lib/GameArena.svelte';
  import Leaderboard from './lib/Leaderboard.svelte';
  import { registerPlayer, saveScore } from './lib/api.js';

  const PROFILE_STORAGE_KEY = 'piket-dapur-demo-profile';

  let profile = $state(null);
  let screen = $state('home');
  let loading = $state(false);
  let error = $state('');
  let displayName = $state('');
  let actorType = $state('student');
  let tenantSlug = $state('demo');
  let lastRun = $state(null);
  let leaderboardRefresh = $state(0);
  let gameKey = $state(0);

  onMount(() => {
    try {
      const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (saved) {
        profile = JSON.parse(saved);
        displayName = profile.displayName;
        actorType = profile.actorType;
        tenantSlug = profile.tenantSlug;
      }
    } catch {
      error = 'Profil demo tersimpan tidak dapat dibaca. Silakan buat profil baru.';
      localStorage.removeItem(PROFILE_STORAGE_KEY);
    }
  });

  function actorLabel(value) {
    return {
      student: 'Santri',
      employee: 'Pegawai',
      user: 'Pengelola',
    }[value] ?? value;
  }

  async function saveProfile(event) {
    event.preventDefault();
    error = '';
    loading = true;

    try {
      const storageKey = `piket-dapur-demo-id:${tenantSlug}:${actorType}`;
      let actorId = localStorage.getItem(storageKey);
      if (!actorId) {
        actorId = crypto.randomUUID();
        localStorage.setItem(storageKey, actorId);
      }

      profile = await registerPlayer({
        tenantSlug: tenantSlug.trim(),
        actorType,
        actorId,
        displayName: displayName.trim(),
      });
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
      screen = 'home';
    } catch (cause) {
      error = cause.message;
    } finally {
      loading = false;
    }
  }

  function startGame() {
    lastRun = null;
    gameKey += 1;
    screen = 'game';
  }

  async function finishRun(result) {
    screen = 'results';
    lastRun = { ...result, saving: true, saved: false, error: '' };

    try {
      const saved = await saveScore({ ...profile, ...result });
      profile = { ...profile, totalXp: saved.totalXp };
      let storageWarning = '';
      try {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
      } catch {
        storageWarning = 'XP tersimpan di server, tetapi profil browser gagal diperbarui.';
      }
      lastRun = {
        ...result,
        saving: false,
        saved: true,
        error: '',
        storageWarning,
      };
      leaderboardRefresh += 1;
    } catch (cause) {
      lastRun = {
        ...result,
        saving: false,
        saved: false,
        error: cause.message,
      };
    }
  }

  function changeProfile() {
    screen = 'home';
    profile = null;
    lastRun = null;
  }
</script>

<svelte:head>
  <title>Piket Dapur Ramadhan</title>
  <meta name="theme-color" content="#f6f3e8" />
</svelte:head>

<div class={screen === 'game' ? 'app-shell game-active' : 'app-shell'}>
  <header class="site-header">
    <a class="brand" href="/" aria-label="Piket Dapur Ramadhan">
      <span class="brand-mark">☾</span>
      <span>
        <strong>Piket Dapur</strong>
        <small>RAMADHAN · PESANTREN</small>
      </span>
    </a>
    <div class="header-right">
      <span class="prototype-badge"><i></i> MINI MVP</span>
      {#if profile}
        <span class="profile-chip">
          <span class="profile-avatar">🍲</span>
          <span>
            <strong>{profile.displayName}</strong>
            <small>{actorLabel(profile.actorType)} · {profile.totalXp ?? 0} XP</small>
          </span>
        </span>
        <button class="text-button" type="button" onclick={changeProfile}>
          Ganti profil
        </button>
      {/if}
    </div>
  </header>

  <main>
    {#if screen === 'game' && profile}
      {#key gameKey}
        <GameArena
          initialXp={profile.totalXp ?? 0}
          onFinished={finishRun}
        />
      {/key}
    {:else if screen === 'results' && lastRun}
      <section class="results-layout">
        <div class="result-card">
          <div class="result-confetti" aria-hidden="true">✦</div>
          <p class="eyebrow">PIKET SELESAI</p>
          <h1>Alhamdulillah,<br />dapur aman!</h1>
          <p class="result-subtitle">Kerja bagus, {profile.displayName}.</p>
          <div class="result-score">
            <span>SKOR AKHIR</span>
            <strong>{lastRun.score}<small> pts</small></strong>
          </div>
          <div class="result-xp">
            <span>PERUBAHAN XP RONDE INI</span>
            <strong class={lastRun.experienceDelta < 0 ? 'xp-negative' : 'xp-positive'}>
              {lastRun.experienceDelta > 0 ? '+' : ''}{lastRun.experienceDelta} XP
            </strong>
            <small>Total tersimpan: {profile.totalXp ?? 0} XP</small>
          </div>
          <div class="result-details">
            <span><strong>{lastRun.ordersServed}</strong> pesanan terlayani</span>
            <span><strong>60</strong> detik piket</span>
          </div>
          {#if lastRun.saving}
            <p class="save-status">Menyimpan skor ke klasemen...</p>
          {:else if lastRun.error}
            <p class="save-status error-text" role="alert">{lastRun.error}</p>
            <button class="button button-secondary save-retry" onclick={() => finishRun(lastRun)}>
              Coba simpan skor lagi
            </button>
          {:else if lastRun.saved}
            <p class="save-status success-text">Skor berhasil masuk klasemen.</p>
            {#if lastRun.storageWarning}
              <p class="save-status error-text" role="status">
                {lastRun.storageWarning}
              </p>
            {/if}
          {/if}
          <button class="button button-primary play-again" onclick={startGame}>
            Main lagi <span aria-hidden="true">↗</span>
          </button>
        </div>
        <Leaderboard
          tenantSlug={profile.tenantSlug}
          refreshKey={leaderboardRefresh}
        />
      </section>
    {:else}
      <section class="welcome-layout">
        <div class="welcome-copy">
          <p class="eyebrow"><span class="eyebrow-star">✦</span> MISI MENJELANG BERBUKA</p>
          <h1>Siap-siap,<br />azan sebentar lagi.</h1>
          <p class="welcome-description">
            Layani antrean takjil sebelum Maghrib. Ambil pesanan yang tepat,
            bergerak cepat, dan jadilah tim piket terbaik!
          </p>
          <div class="welcome-art">
            <div class="art-sun"></div>
            <div class="art-mosque">☾</div>
            <div class="art-stars">✦ &nbsp; · &nbsp; ✧</div>
            <div class="art-counter">
              <span>🌴</span><span>🥣</span><span>🥟</span>
            </div>
            <img src="/character/char1-front.png" alt="" />
            <span class="art-caption">Bismillah, mulai piket!</span>
          </div>
          <div class="feature-row">
            <span><i>⌁</i> 60 detik penuh aksi</span>
            <span><i>♧</i> Kumpulkan skor tertinggi</span>
          </div>
        </div>

        <div class="setup-card">
          {#if profile}
            <div class="setup-ready">
              <div class="setup-icon">🍽️</div>
              <p class="eyebrow">PETUGAS PIKET</p>
              <h2>Assalamu'alaikum,<br />{profile.displayName}!</h2>
              <p class="setup-description">
                Antrean takjil sudah mulai. Siap bantu dapur hari ini?
              </p>
              <div class="session-detail">
                <span>Peran</span><strong>{actorLabel(profile.actorType)}</strong>
                <span>Tenant</span><strong>{profile.tenantSlug}</strong>
              </div>
              <button class="button button-primary start-button" onclick={startGame}>
                Mulai piket <span aria-hidden="true">↗</span>
              </button>
              <p class="demo-note">Profil ini hanya tersimpan di browser demo ini.</p>
            </div>
          {:else}
            <div class="setup-card-heading">
              <p class="eyebrow">SEBELUM MULAI</p>
              <h2>Kenalan dulu, yuk.</h2>
              <p>Isi profil demo untuk mulai bermain dan masuk klasemen.</p>
            </div>
            <form class="profile-form" onsubmit={saveProfile}>
              <label>
                Nama tampilan
                <input
                  bind:value={displayName}
                  minlength="2"
                  maxlength="32"
                  placeholder="Contoh: Mahmud"
                  autocomplete="nickname"
                  required
                />
              </label>
              <label>
                Jenis akun demo
                <select bind:value={actorType}>
                  <option value="student">Santri</option>
                  <option value="employee">Pegawai</option>
                  <option value="user">Pengelola</option>
                </select>
              </label>
              <label>
                Tenant
                <input
                  bind:value={tenantSlug}
                  maxlength="64"
                  pattern="[A-Za-z0-9_\x2d]+"
                  placeholder="demo"
                  required
                />
                <small>Leaderboard dipisahkan per tenant.</small>
              </label>
              {#if error}
                <p class="form-error" role="alert">{error}</p>
              {/if}
              <button class="button button-primary start-button" disabled={loading}>
                {loading ? 'Menyimpan profil...' : 'Lanjut ke dapur'}
                {#if !loading}<span aria-hidden="true">↗</span>{/if}
              </button>
            </form>
            <p class="demo-note">
              <span>ⓘ</span> Login ePesantren belum terhubung di MVP ini.
            </p>
          {/if}
        </div>
      </section>

      <section class="how-to-play">
        <div>
          <p class="eyebrow">CARA BERMAIN</p>
          <h2>Tiga langkah, satu misi.</h2>
        </div>
        <div class="instruction-cards">
          <article>
            <span class="instruction-number">01</span>
            <div class="instruction-icon">🧺</div>
            <strong>Ambil takjil</strong>
            <p>Datangi meja kurma, kolak, atau gorengan.</p>
          </article>
          <article>
            <span class="instruction-number">02</span>
            <div class="instruction-icon">🧭</div>
            <strong>Cari pesanan cocok</strong>
            <p>Lihat menu yang diminta setiap loket.</p>
          </article>
          <article>
            <span class="instruction-number">03</span>
            <div class="instruction-icon">⚡</div>
            <strong>Layani dengan cepat</strong>
            <p>Raih tip, combo, dan skor tertinggi!</p>
          </article>
        </div>
      </section>

      <Leaderboard
        tenantSlug={profile?.tenantSlug ?? tenantSlug}
        refreshKey={leaderboardRefresh}
      />
    {/if}
  </main>

  <footer class="site-footer">
    <span>© Piket Dapur Ramadhan · Mini MVP</span>
    <span>Dibuat dengan <b>♥</b> untuk tim dapur pesantren</span>
  </footer>
</div>
