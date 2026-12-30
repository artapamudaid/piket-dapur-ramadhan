export const ACTOR_TYPES = ['student', 'employee', 'user'];

export function isValidTenantSlug(value) {
  return (
    typeof value === 'string' &&
    value.length <= 64 &&
    /^[a-zA-Z0-9_-]+$/.test(value)
  );
}

export function isValidActorType(value) {
  return ACTOR_TYPES.includes(value);
}

export function validatePlayer(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return 'Body harus berupa object JSON.';
  }
  if (!isValidTenantSlug(payload.tenantSlug)) {
    return 'Tenant tidak valid.';
  }
  if (!isValidActorType(payload.actorType)) {
    return 'Jenis akun tidak valid.';
  }
  if (
    typeof payload.actorId !== 'string' ||
    payload.actorId.length < 1 ||
    payload.actorId.length > 80
  ) {
    return 'ID pemain tidak valid.';
  }
  if (
    typeof payload.displayName !== 'string' ||
    payload.displayName.trim().length < 2 ||
    payload.displayName.trim().length > 32
  ) {
    return 'Nama pemain harus berisi 2-32 karakter.';
  }

  return null;
}
