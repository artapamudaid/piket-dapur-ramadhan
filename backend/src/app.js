import { cors } from 'hono/cors';
import { Hono } from 'hono';
import {
  isValidActorType,
  isValidTenantSlug,
  validatePlayer,
} from './validation.js';

async function readJson(context) {
  try {
    return await context.req.json();
  } catch {
    return null;
  }
}

export function createApp(database) {
  const app = new Hono();
  const frontendOrigin =
    process.env.FRONTEND_ORIGIN ?? 'http://localhost:5174';

  app.use(
    '/api/*',
    cors({
      origin: frontendOrigin,
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['Content-Type'],
    }),
  );

  app.get('/api/health', (context) =>
    context.json({ status: 'ok', service: 'piket-dapur-api' }),
  );

  app.post('/api/players', async (context) => {
    const payload = await readJson(context);
    const validationError = validatePlayer(payload);

    if (validationError) {
      return context.json({ error: validationError }, 400);
    }

    const player = {
      tenantSlug: payload.tenantSlug,
      actorType: payload.actorType,
      actorId: payload.actorId,
      displayName: payload.displayName.trim(),
    };

    database
      .query(`
        INSERT INTO players (tenant_slug, actor_type, actor_id, display_name)
        VALUES ($tenantSlug, $actorType, $actorId, $displayName)
        ON CONFLICT (tenant_slug, actor_type, actor_id)
        DO UPDATE SET
          display_name = excluded.display_name,
          updated_at = CURRENT_TIMESTAMP
      `)
      .run(player);

    const savedPlayer = database
      .query(`
        SELECT total_xp AS totalXp
        FROM players
        WHERE tenant_slug = $tenantSlug
          AND actor_type = $actorType
          AND actor_id = $actorId
      `)
      .get(player);

    return context.json({ ...player, totalXp: savedPlayer.totalXp }, 201);
  });

  app.post('/api/scores', async (context) => {
    const payload = await readJson(context);
    const validationError = validatePlayer(payload);

    if (validationError) {
      return context.json({ error: validationError }, 400);
    }
    if (
      !Number.isInteger(payload.score) ||
      payload.score < 0 ||
      payload.score > 100_000
    ) {
      return context.json({ error: 'Skor tidak valid.' }, 400);
    }
    if (
      !Number.isInteger(payload.ordersServed) ||
      payload.ordersServed < 0 ||
      payload.ordersServed > 100
    ) {
      return context.json({ error: 'Jumlah pesanan tidak valid.' }, 400);
    }
    if (
      !Number.isInteger(payload.durationSeconds) ||
      payload.durationSeconds < 0 ||
      payload.durationSeconds > 60
    ) {
      return context.json({ error: 'Durasi permainan tidak valid.' }, 400);
    }
    if (
      !Number.isInteger(payload.experienceDelta) ||
      payload.experienceDelta < -100_000 ||
      payload.experienceDelta > 100_000
    ) {
      return context.json({ error: 'Perubahan XP tidak valid.' }, 400);
    }

    const playerExists = database
      .query(`
        SELECT 1
        FROM players
        WHERE tenant_slug = $tenantSlug
          AND actor_type = $actorType
          AND actor_id = $actorId
      `)
      .get(payload);

    if (!playerExists) {
      return context.json(
        { error: 'Profil pemain belum terdaftar.' },
        404,
      );
    }

    const saveRun = database.transaction((run) => {
      const result = database
        .query(`
          INSERT INTO game_runs (
            tenant_slug,
            actor_type,
            actor_id,
            score,
            orders_served,
            duration_seconds,
            experience_delta
          )
          VALUES (
            $tenantSlug,
            $actorType,
            $actorId,
            $score,
            $ordersServed,
            $durationSeconds,
            $experienceDelta
          )
        `)
        .run(run);

      database
        .query(`
          UPDATE players
          SET total_xp = MAX(0, total_xp + $experienceDelta),
              updated_at = CURRENT_TIMESTAMP
          WHERE tenant_slug = $tenantSlug
            AND actor_type = $actorType
            AND actor_id = $actorId
        `)
        .run(run);

      return Number(result.lastInsertRowid);
    });

    const runId = saveRun({
      tenantSlug: payload.tenantSlug,
      actorType: payload.actorType,
      actorId: payload.actorId,
      score: payload.score,
      ordersServed: payload.ordersServed,
      durationSeconds: payload.durationSeconds,
      experienceDelta: payload.experienceDelta,
    });

    const savedPlayer = database
      .query(`
        SELECT total_xp AS totalXp
        FROM players
        WHERE tenant_slug = $tenantSlug
          AND actor_type = $actorType
          AND actor_id = $actorId
      `)
      .get(payload);

    return context.json({ id: runId, totalXp: savedPlayer.totalXp }, 201);
  });

  app.get('/api/leaderboard', (context) => {
    const tenantSlug = context.req.query('tenant');
    const actorType = context.req.query('actorType') ?? 'all';
    const rawLimit = context.req.query('limit') ?? '10';
    const limit = Number(rawLimit);

    if (!isValidTenantSlug(tenantSlug)) {
      return context.json({ error: 'Tenant tidak valid.' }, 400);
    }
    if (actorType !== 'all' && !isValidActorType(actorType)) {
      return context.json({ error: 'Jenis akun tidak valid.' }, 400);
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return context.json({ error: 'Limit harus antara 1 dan 50.' }, 400);
    }

    const rows = database
      .query(`
        WITH best_runs AS (
          SELECT
            tenant_slug,
            actor_type,
            actor_id,
            MAX(score) AS best_score
          FROM game_runs
          WHERE tenant_slug = $tenantSlug
            AND ($actorType = 'all' OR actor_type = $actorType)
          GROUP BY tenant_slug, actor_type, actor_id
        )
        SELECT
          players.display_name AS displayName,
          players.actor_type AS actorType,
          players.total_xp AS totalXp,
          best_runs.best_score AS bestScore
        FROM best_runs
        JOIN players
          ON players.tenant_slug = best_runs.tenant_slug
          AND players.actor_type = best_runs.actor_type
          AND players.actor_id = best_runs.actor_id
        ORDER BY best_runs.best_score DESC, players.display_name COLLATE NOCASE ASC
        LIMIT $limit
      `)
      .all({ tenantSlug, actorType, limit });

    return context.json({ tenantSlug, actorType, entries: rows });
  });

  app.notFound((context) =>
    context.json({ error: 'Endpoint tidak ditemukan.' }, 404),
  );

  return app;
}
