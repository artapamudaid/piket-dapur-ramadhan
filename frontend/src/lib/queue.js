export const QUEUE_LANES = [
  { id: 'line-1', label: 'Antrean 1', x: 0.17, y: 0.235 },
  { id: 'line-2', label: 'Antrean 2', x: 0.5, y: 0.235 },
  { id: 'line-3', label: 'Antrean 3', x: 0.83, y: 0.235 },
];

export const CUSTOMER_TYPES = [
  { id: 'santri', label: 'Santri', icon: '👦🏻', weight: 70 },
  { id: 'ustadz', label: 'Ustadz', icon: '🧔🏻', weight: 22 },
  { id: 'kyai', label: 'Kyai', icon: '🧓🏻', weight: 8 },
];

const ARRIVAL_INTERVAL = 3.5;
const ARRIVAL_VARIATION = 0.2;
const PATIENCE_ACCELERATION_SECONDS = 8;
const PATIENCE_ACCELERATION_STEP = 0.1;
const MAX_PATIENCE_DRAIN_RATE = 1.7;

export function selectQueueForArrival(random = Math.random) {
  return Math.min(
    QUEUE_LANES.length - 1,
    Math.floor(random() * QUEUE_LANES.length),
  );
}

export function selectCustomerType(random = Math.random) {
  const totalWeight = CUSTOMER_TYPES.reduce(
    (total, customer) => total + customer.weight,
    0,
  );
  let choice = Math.min(totalWeight - 1, Math.floor(random() * totalWeight));

  for (const customer of CUSTOMER_TYPES) {
    if (choice < customer.weight) return customer.id;
    choice -= customer.weight;
  }

  return CUSTOMER_TYPES.at(-1).id;
}

export function getArrivalInterval(random = Math.random) {
  return ARRIVAL_INTERVAL + (random() - 0.5) * ARRIVAL_VARIATION;
}

export function getPatienceDrainRate(elapsedSeconds) {
  const accelerationSteps = Math.floor(
    Math.max(0, elapsedSeconds) / PATIENCE_ACCELERATION_SECONDS,
  );
  return Math.min(
    MAX_PATIENCE_DRAIN_RATE,
    1 + accelerationSteps * PATIENCE_ACCELERATION_STEP,
  );
}
