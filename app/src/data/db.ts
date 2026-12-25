/** Kis IndexedDB réteg. Minden művelet időkorlátos, mert iOS-en ritkán beragadhat. */
const NAME = 'hukr', VER = 1;
let dbp: Promise<IDBDatabase> | null = null;

function timeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new Error('idb timeout')), ms); })])
    .finally(() => clearTimeout(t));
}
function open(): Promise<IDBDatabase> {
  dbp ??= timeout(new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open(NAME, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      if (!d.objectStoreNames.contains('cards')) d.createObjectStore('cards', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('log')) d.createObjectStore('log', { autoIncrement: true });
      if (!d.objectStoreNames.contains('rec')) d.createObjectStore('rec', { keyPath: 'id' });
    };
    r.onsuccess = () => { r.result.onclose = () => { dbp = null; }; ok(r.result); };
    r.onerror = () => no(r.error);
  }), 6000).catch((e) => { dbp = null; throw e; });
  return dbp;
}
async function run<T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const once = async () => {
    const d = await open();
    return timeout(new Promise<T>((ok, no) => {
      const tx = d.transaction(store, mode);
      const rq = f(tx.objectStore(store));
      tx.oncomplete = () => ok(rq ? rq.result : (undefined as T));
      tx.onerror = () => no(tx.error);
      tx.onabort = () => no(tx.error);
    }), 6000);
  };
  try { return await once(); } catch { dbp = null; return once(); }
}
export const db = {
  get: <T>(k: string) => run<T | undefined>('kv', 'readonly', (s) => s.get(k)),
  set: (k: string, v: unknown) => run('kv', 'readwrite', (s) => { s.put(v, k); }),
  all: <T>(store: string) => run<T[]>(store, 'readonly', (s) => s.getAll()),
  put: (store: string, v: unknown | unknown[]) => run(store, 'readwrite', (s) => { for (const x of Array.isArray(v) ? v : [v]) s.put(x); }),
  add: (store: string, v: unknown) => run(store, 'readwrite', (s) => { s.add(v); }),
  del: (store: string, k: IDBValidKey) => run(store, 'readwrite', (s) => { s.delete(k); }),
  clear: (store: string) => run(store, 'readwrite', (s) => { s.clear(); }),
};
