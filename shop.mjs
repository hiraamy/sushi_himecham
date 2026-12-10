import { rengaOffersHelp } from './rules.mjs';

const memory = { gifts: 0, offer: 0 };
let useMemory = false;

// Keep the original numeric giftCount. The offer is identified by the gift that earned it.
async function updateShop(update) {
  if (useMemory) return update(memory);
  let db;
  try {
    db = await new Promise((resolve, reject) => {
      const open = indexedDB.open('himechamu-omiyage', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('shop');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('shop', 'readwrite');
      const store = tx.objectStore('shop');
      const gifts = store.get('giftCount');
      const offer = store.get('rengaOffer');
      let shop, result;
      // IndexedDB runs these two reads in order within the same transaction.
      offer.onsuccess = () => {
        shop = {
          gifts: Number.isSafeInteger(gifts.result) ? gifts.result : 0,
          offer: Number.isSafeInteger(offer.result) ? offer.result : 0
        };
        result = update(shop);
        if (shop.gifts !== (gifts.result ?? 0)) store.put(shop.gifts, 'giftCount');
        if (shop.offer !== (offer.result ?? 0)) store.put(shop.offer, 'rengaOffer');
      };
      tx.oncomplete = () => {
        Object.assign(memory, shop);
        resolve(result);
      };
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    // Webviews without persistent storage still support consecutive days in this play.
    useMemory = true;
    return update(memory);
  } finally {
    db?.close();
  }
}

export function pendingRengaOffer() {
  return updateShop(shop => shop.offer);
}

export function takeRengaOffer(number) {
  return updateShop(shop => {
    if (!number || shop.offer !== number) return false;
    shop.offer = 0;
    return true;
  });
}

export function closeShopDay(isGift, todaysOffer) {
  return updateShop(shop => {
    if (shop.offer === todaysOffer) shop.offer = 0;
    if (!isGift) return 0;
    shop.gifts++;
    if (rengaOffersHelp(shop.gifts)) shop.offer = shop.gifts;
    return shop.gifts;
  });
}
