import {
  addTreasuryLoot,
  createDefaultSaveData,
  ECONOMY_RESET_VERSION,
  loadSaveData,
  spendDrachmas,
  STARTING_DRACHMAS,
  STORAGE_KEY,
} from './storage';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

// Mock localStorage in Node test runtime
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  get length() {
    return store.size;
  },
  clear() {
    store.clear();
  },
  getItem(k: string) {
    return store.has(k) ? store.get(k)! : null;
  },
  key(i: number) {
    return Array.from(store.keys())[i] ?? null;
  },
  removeItem(k: string) {
    store.delete(k);
  },
  setItem(k: string, v: string) {
    store.set(k, String(v));
  },
};

// 1. Fresh profile starts strictly at 0 Drachmas
{
  const fresh = createDefaultSaveData();
  assert(STARTING_DRACHMAS === 0, 'STARTING_DRACHMAS must be 0');
  assert(fresh.drachmas === 0, `Fresh save must start with 0 Drachmas, got ${fresh.drachmas}`);
  assert(fresh.economyResetVersion === ECONOMY_RESET_VERSION, 'Fresh save must carry reset stamp');
}

// 2. Legacy profiles with 999999 test Drachmas are automatically zeroed across all save keys
{
  store.set(
    STORAGE_KEY,
    JSON.stringify({
      schemaVersion: '2.0.0',
      drachmas: 999999,
      stages: { gre_b1_01: { completed: true, stars: 3, bestScore: 4200 } },
    })
  );
  store.set('arkagod_save_v4', JSON.stringify({ drachmas: 500000 }));
  store.set('godbreaker_save_guest', JSON.stringify({ drachmas: 12345 }));

  const loaded = loadSaveData();
  assert(loaded.drachmas === 0, `Migrated active profile must be zeroed to 0, got ${loaded.drachmas}`);
  assert(loaded.economyResetVersion === ECONOMY_RESET_VERSION, 'Migrated save must be stamped');
  assert(loaded.stages.gre_b1_01?.completed === true, 'Stage progress must be preserved during coin reset');

  const v4 = JSON.parse(store.get('arkagod_save_v4')!);
  const guest = JSON.parse(store.get('godbreaker_save_guest')!);
  assert(v4.drachmas === 0, 'Legacy v4 profile balance must be zeroed');
  assert(guest.drachmas === 0, 'Secondary profile balance must be zeroed');
}

// 3. Real earning & spending decisions (never snaps back to 999999!)
{
  let save = loadSaveData();
  save = addTreasuryLoot(save, 35);
  assert(save.drachmas === 35, `Expected 35 Drachmas after looting 35, got ${save.drachmas}`);
  assert(spendDrachmas(save, 50) === null, 'Buying a 50-Drachma life with 35 Drachmas must fail');

  save = addTreasuryLoot(save, 40);
  assert(save.drachmas === 75, `Expected 75 Drachmas, got ${save.drachmas}`);
  const afterBuy = spendDrachmas(save, 50);
  assert(afterBuy !== null && afterBuy.drachmas === 25, 'Spending 50 Drachmas must leave 25');

  // Reloading after migration keeps earned/remaining real Drachmas
  const reloaded = loadSaveData();
  assert(reloaded.drachmas === 25, `Reloaded balance must persist real 25 Drachmas, got ${reloaded.drachmas}`);
}

console.log('ALL ECONOMY RESET & REAL DRACHMA TESTS PASSED');
