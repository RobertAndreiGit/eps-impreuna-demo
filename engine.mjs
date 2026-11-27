import { step } from './engine/reducer.mjs';

const STORE = 'demo', KEY = 'inventory';
let opening;

function connect() {
  if (!opening) opening = new Promise((resolve, reject) => {
    const request = indexedDB.open('eps-impreuna-inventory-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); opening = undefined; };
      db.onclose = () => { opening = undefined; };
      resolve(db);
    };
  }).catch(() => {
    opening = undefined;
    throw new Error('Stocarea locală nu este disponibilă în acest browser.');
  });
  return opening;
}

async function transaction(type, payload) {
  const connection = await connect();
  return new Promise((resolve, reject) => {
    // Overlapping readwrite transactions on this store serialize across connections.
    const tx = connection.transaction(STORE, 'readwrite', { durability: 'strict' });
    const store = tx.objectStore(STORE);
    let result;
    const read = store.get(KEY);
    read.onsuccess = () => {
      result = step(read.result, Date.now(), type, payload);
      store.put(result.db, KEY);
    };
    tx.onabort = () => reject(new Error('Modificarea nu a putut fi salvată în browser. Reîncearcă.'));
    tx.oncomplete = () => result.error ? reject(new Error(result.error)) : resolve(result.state);
  });
}

export const snapshot = () => transaction();
export const act = (type, payload = {}) => typeof type === 'string'
  ? transaction(type, payload) : Promise.reject(new Error('Acțiune necunoscută.'));
