const DATABASE = "schooldb-private-vault";
const STORE = "device-keys";

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function storeDeviceKeyPair(deviceId: string, keyPair: CryptoKeyPair) {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).put({ privateKey: keyPair.privateKey, publicKey: keyPair.publicKey }, deviceId);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  database.close();
}

export async function loadDeviceKeyPair(deviceId: string) {
  const database = await openDatabase();
  const result = await new Promise<{ privateKey: CryptoKey; publicKey: CryptoKey } | undefined>((resolve, reject) => {
    const request = database.transaction(STORE).objectStore(STORE).get(deviceId);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  database.close();
  return result;
}
