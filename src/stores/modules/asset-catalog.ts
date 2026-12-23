import type { BgmAssetItem, SfxAssetItem } from '@/types';

type Item = SfxAssetItem | BgmAssetItem;
interface CatalogRecord {
  item: Item;
  position: number;
  file?: Blob;
}

/** 只在初次建库时写入基础包目录。移出目录不会改动安装包，也不会在刷新后补回。 */
export const openCatalog = (initial: Item[]) =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('foleystage-assets', 1);
    request.onupgradeneeded = () => {
      const table = request.result.createObjectStore('catalog', { keyPath: 'item.id' });
      table.createIndex('position', 'position');
      initial.forEach((item, position) => table.add({ item, position }));
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });

export const readCatalog = (db: IDBDatabase) =>
  new Promise<Item[]>((resolve, reject) => {
    const request: IDBRequest<CatalogRecord[]> = db
      .transaction('catalog')
      .objectStore('catalog')
      .index('position')
      .getAll();
    request.onerror = () => reject(request.error);
    request.onsuccess = () =>
      resolve(
        request.result.map(({ item, file }) => ({
          ...item,
          audioUrl: file ? URL.createObjectURL(file) : undefined,
        }))
      );
  });

/** 以事务提交为成功条件，批量删除只操作目录和浏览器保存的副本。 */
const writeCatalog = (db: IDBDatabase, write: (table: IDBObjectStore) => void) =>
  new Promise<void>((resolve, reject) => {
    const tx = db.transaction('catalog', 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    write(tx.objectStore('catalog'));
  });

export const addCatalogItem = (db: IDBDatabase, item: Item, file?: Blob) =>
  writeCatalog(db, (table) => table.add({ item: { ...item, audioUrl: undefined }, file, position: -Date.now() }));

export const removeCatalogItems = (db: IDBDatabase, ids: string[]) =>
  writeCatalog(db, (table) => ids.forEach((id) => table.delete(id)));

export const editCatalogItem = (db: IDBDatabase, item: Item) =>
  writeCatalog(db, (table) => {
    const request: IDBRequest<CatalogRecord | undefined> = table.get(item.id);
    request.onsuccess = () => {
      if (!request.result) {
        table.transaction.abort();
        return;
      }
      table.put({
        ...request.result,
        item: {
          ...item,
          keywords: [...item.keywords],
          ...('wave' in item ? { wave: [...item.wave] } : {}),
          audioUrl: undefined,
        },
      });
    };
  });
