const DB_NAME = 'GraviSonicArenaVault_v1';
const DB_VERSION = 1;
const STORES = ['campaign_progress', 'ghost_replays', 'custom_wfc_arenas', 'neuromotor_telemetry', 'sync_outbox_queue'];
let databasePromise;

function openDatabase() {
  if (!('indexedDB' in globalThis)) return Promise.resolve(null);
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const name of STORES) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return databasePromise;
}

export async function vaultPut(store, value) {
  if (!STORES.includes(store)) throw new Error('Unknown vault store: ' + store);
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put({ ...value, id: value.id || crypto.randomUUID(), updatedAt: Date.now() });
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function vaultGetAll(store) {
  if (!STORES.includes(store)) throw new Error('Unknown vault store: ' + store);
  const db = await openDatabase();
  if (!db) return [];
  return new Promise((resolve, reject) => {
    const request = db.transaction(store, 'readonly').objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

export async function vaultDelete(store, id) {
  if (!STORES.includes(store)) throw new Error('Unknown vault store: ' + store);
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function enqueueTelemetry(payload) {
  return vaultPut('sync_outbox_queue', { payload, queuedAt: Date.now() });
}

export async function flushTelemetry(endpoint = '/api/arena_telemetry') {
  const queue = await vaultGetAll('sync_outbox_queue');
  if (!queue.length) return { sent: 0, pending: 0 };
  if (!navigator.onLine) return { sent: 0, pending: queue.length };
  let sent = 0;
  for (const item of queue) {
    const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(item.payload) });
    if (!response.ok) break;
    await vaultDelete('sync_outbox_queue', item.id);
    sent++;
  }
  return { sent, pending: queue.length - sent };
}
