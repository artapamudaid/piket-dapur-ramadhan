<script>
  import { getLeaderboard } from './api.js';

  let { tenantSlug = 'demo', refreshKey = 0 } = $props();

  let actorType = $state('all');
  let entries = $state([]);
  let loading = $state(false);
  let error = $state('');
  let requestId = 0;

  async function load(currentTenant, currentActorType) {
    const id = ++requestId;
    loading = true;
    error = '';

    try {
      const result = await getLeaderboard(currentTenant, currentActorType);
      if (id === requestId) entries = result.entries;
    } catch (cause) {
      if (id === requestId) error = cause.message;
    } finally {
      if (id === requestId) loading = false;
    }
  }

  $effect(() => {
    if (tenantSlug) {
      refreshKey;
      void load(tenantSlug, actorType);
    }
  });

  function roleLabel(value) {
    return {
      student: 'Santri',
      employee: 'Pegawai',
      user: 'Pengelola',
    }[value] ?? value;
  }
</script>

<section class="leaderboard-card">
  <div class="section-heading leaderboard-heading">
    <div>
      <p class="eyebrow">KOMPETISI DAPUR</p>
      <h2>Klasemen terbaik</h2>
    </div>
    <label class="filter-label">
      <span class="sr-only">Filter jenis akun</span>
      <select bind:value={actorType} aria-label="Filter jenis akun">
        <option value="all">Semua pemain</option>
        <option value="student">Santri</option>
        <option value="employee">Pegawai</option>
        <option value="user">Pengelola</option>
      </select>
    </label>
  </div>

  {#if loading}
    <p class="leaderboard-message">Memuat klasemen...</p>
  {:else if error}
    <p class="leaderboard-message error-text" role="alert">{error}</p>
  {:else if entries.length === 0}
    <p class="leaderboard-message">Belum ada skor. Jadilah yang pertama!</p>
  {:else}
    <ol class="leaderboard-list">
      {#each entries as entry, index (entry.actorType + entry.displayName + index)}
        <li class={index === 0 ? 'top-rank' : ''}>
          <span class="rank-number">{String(index + 1).padStart(2, '0')}</span>
          <span class="rank-avatar" aria-hidden="true">
            {index === 0 ? '🏆' : '🍽️'}
          </span>
          <span class="rank-player">
            <strong>{entry.displayName}</strong>
            <small>{roleLabel(entry.actorType)} · {entry.totalXp} XP</small>
          </span>
          <strong class="rank-score">{entry.bestScore}<small> pts</small></strong>
        </li>
      {/each}
    </ol>
  {/if}
  <p class="leaderboard-footnote">Peringkat hanya untuk tenant ini.</p>
</section>
