const SERVICE_XP = {
  santri: 10,
  ustadz: 20,
  kyai: 30,
};

const MISTAKE_XP = {
  santri: 3,
  ustadz: 5,
  kyai: 8,
};

const ABANDONED_XP = {
  santri: 2,
  ustadz: 4,
  kyai: 6,
};

const QUICK_SERVICE_BONUS = 5;

export function getServiceXp(customerType, wasQuick) {
  const baseXp = SERVICE_XP[customerType];
  if (baseXp === undefined) {
    throw new Error(`Jenis pelanggan tidak dikenal: ${customerType}`);
  }
  return baseXp + (wasQuick ? QUICK_SERVICE_BONUS : 0);
}

export function getMistakeXp(customerType) {
  const penalty = MISTAKE_XP[customerType];
  if (penalty === undefined) {
    throw new Error(`Jenis pelanggan tidak dikenal: ${customerType}`);
  }
  return penalty;
}

export function getAbandonedXp(customerType) {
  const penalty = ABANDONED_XP[customerType];
  if (penalty === undefined) {
    throw new Error(`Jenis pelanggan tidak dikenal: ${customerType}`);
  }
  return penalty;
}
