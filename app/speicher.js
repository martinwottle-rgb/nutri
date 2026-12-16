// Schlüssel-Wert-Speicher in IndexedDB (Datenbank "nutri", Store "kv").
// Alle Funktionen sind async. lies() liefert null, wenn der Schlüssel fehlt.

const DB_NAME = 'nutri';
const STORE = 'kv';

let dbZusage = null;

function oeffne() {
  if (!dbZusage) {
    dbZusage = new Promise((resolve, reject) => {
      const anfrage = indexedDB.open(DB_NAME, 1);
      anfrage.onupgradeneeded = () => {
        const db = anfrage.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      anfrage.onsuccess = () => resolve(anfrage.result);
      anfrage.onerror = () => reject(anfrage.error);
    }).catch((fehler) => {
      dbZusage = null;
      throw fehler;
    });
  }
  return dbZusage;
}

async function transaktion(modus, arbeit) {
  const db = await oeffne();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, modus);
    let ergebnis;
    const anfrage = arbeit(tx.objectStore(STORE));
    if (anfrage) anfrage.onsuccess = () => (ergebnis = anfrage.result);
    tx.oncomplete = () => resolve(ergebnis);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** Liest einen Wert. Liefert null, wenn es ihn nicht gibt. */
export async function lies(schluessel) {
  const wert = await transaktion('readonly', (store) => store.get(schluessel));
  return wert === undefined ? null : wert;
}

/** Schreibt einen Wert unter dem Schlüssel. */
export async function schreibe(schluessel, wert) {
  await transaktion('readwrite', (store) => store.put(wert, schluessel));
}

/** Löscht den Schlüssel. Fehlt er, passiert nichts. */
export async function loesche(schluessel) {
  await transaktion('readwrite', (store) => store.delete(schluessel));
}

/** Schreibt mehrere Werte und löscht Schlüssel in einer Transaktion: alles oder nichts. */
export async function tausche(werte, weg = []) {
  await transaktion('readwrite', (store) => {
    for (const [schluessel, wert] of Object.entries(werte)) store.put(wert, schluessel);
    for (const schluessel of weg) store.delete(schluessel);
  });
}
