import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/database.js';

const player = {
  tenantSlug: 'pondok-a',
  actorType: 'student',
  actorId: 'player-1',
  displayName: 'Mahmud',
};

let database;
let app;

beforeEach(() => {
  database = createDatabase(':memory:');
  app = createApp(database);
});

afterEach(() => {
  database.close();
});

describe('player and leaderboard API', () => {
  it('registers a player and records a score', async () => {
    const createResponse = await app.request('/api/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(player),
    });
    expect(createResponse.status).toBe(201);
    expect((await createResponse.json()).totalXp).toBe(0);

    const scoreResponse = await app.request('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...player,
        score: 125,
        ordersServed: 8,
        durationSeconds: 60,
        experienceDelta: 20,
      }),
    });
    expect(scoreResponse.status).toBe(201);
    expect((await scoreResponse.json()).totalXp).toBe(20);

    const secondScoreResponse = await app.request('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...player,
        score: 150,
        ordersServed: 9,
        durationSeconds: 60,
        experienceDelta: -5,
      }),
    });
    expect((await secondScoreResponse.json()).totalXp).toBe(15);

    const leaderboardResponse = await app.request(
      '/api/leaderboard?tenant=pondok-a',
    );
    const leaderboard = await leaderboardResponse.json();
    expect(leaderboard.entries).toEqual([
      {
        displayName: 'Mahmud',
        actorType: 'student',
        totalXp: 15,
        bestScore: 150,
      },
    ]);
  });

  it('rejects invalid profiles and scores without a registered player', async () => {
    const invalidPlayerResponse = await app.request('/api/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...player, tenantSlug: '../other' }),
    });
    expect(invalidPlayerResponse.status).toBe(400);

    const scoreResponse = await app.request('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...player,
        score: -1,
        ordersServed: 0,
        durationSeconds: 60,
        experienceDelta: 0,
      }),
    });
    expect(scoreResponse.status).toBe(400);
  });

  it('does not allow total XP to fall below zero', async () => {
    await app.request('/api/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(player),
    });
    const response = await app.request('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...player,
        score: 10,
        ordersServed: 1,
        durationSeconds: 60,
        experienceDelta: -5,
      }),
    });

    expect(response.status).toBe(201);
    expect((await response.json()).totalXp).toBe(0);
  });

  it('keeps leaderboard entries scoped to their tenant', async () => {
    await app.request('/api/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(player),
    });
    await app.request('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...player,
        score: 100,
        ordersServed: 5,
        durationSeconds: 60,
        experienceDelta: 0,
      }),
    });

    const response = await app.request('/api/leaderboard?tenant=pondok-b');
    const leaderboard = await response.json();
    expect(leaderboard.entries).toEqual([]);
  });
});
