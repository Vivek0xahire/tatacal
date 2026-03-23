import { db, auth } from '../firebaseConfig';
import { collection, getDocs, addDoc, doc, deleteDoc, query, where } from 'firebase/firestore';
import { 
  getAllBills, saveBill, updateBillSyncStatus, 
  getPreOrders, savePreOrder, updatePreOrderSyncStatus,
  getUpiIds, addUpiId, updateUpiSyncStatus,
  getWorkers, addWorker, updateWorkerSyncStatus,
  getCategories, saveCategoryWithShopId, updateCategorySyncStatus
} from './database';

const BILLS_COLLECTION = 'user_bills';
const PREORDERS_COLLECTION = 'user_preorders';
const UPI_COLLECTION = 'user_upi_ids';
const WORKERS_COLLECTION = 'user_workers';
const CATEGORIES_COLLECTION = 'user_categories';

export const syncData = async () => {
  const status = { bills: 0, preorders: 0, upi: 0, errors: [] };

  try {
    // 1. Sync Bills
    await syncCollection(
        BILLS_COLLECTION, 
        getAllBills, 
        (res) => res.bills, 
        saveBill, 
        updateBillSyncStatus, 
        (count) => status.bills = count
    );

    // 2. Sync Pre-Orders
    await syncCollection(
        PREORDERS_COLLECTION, 
        async () => {
            const res = await getPreOrders('All');
            return { success: res.success, items: res.orders };
        }, 
        (res) => res.items, 
        savePreOrder, 
        updatePreOrderSyncStatus, 
        (count) => status.preorders = count
    );

    // 3. Sync UPI IDs
    await syncCollection(
        UPI_COLLECTION, 
        async () => {
            const res = await getUpiIds();
            return { success: res.success, items: res.ids };
        },
        (res) => res.items,
        async (data) => {
            // saveUpi if not exists logic
            return await addUpiId(data.value, data.label);
        },
        updateUpiSyncStatus,
        (count) => status.upi = count
    );

    // 4. Sync Workers
    await syncCollection(
        WORKERS_COLLECTION, 
        async () => {
            const res = await getWorkers();
            return { success: res.success, items: res.workers };
        },
        (res) => res.items,
        async (data) => {
            return await addWorker(data.name); 
        },
        updateWorkerSyncStatus,
        (count) => status.workers = count
    );

    // 5. Sync Categories
    const shopId = auth.currentUser?.uid;
    await syncCollection(
        CATEGORIES_COLLECTION,
        async () => {
            const res = await getCategories();
            return { success: res.success, items: res.categories };
        },
        (res) => res.items,
        async (data) => {
            return await saveCategoryWithShopId(data.name, data.prices, shopId, data.firebaseId);
        },
        updateCategorySyncStatus,
        (count) => status.categories = count
    );

    return { success: true, status };
  } catch (error) {
    console.error('Global Sync Error:', error);
    return { success: false, error: error.message };
  }
};

// Generic Sync Function with UUID Support
async function syncCollection(collName, fetchLocal, extractItems, saveLocal, updateId, setCount) {
    const shopId = auth.currentUser?.uid;
    if (!shopId) {
      console.log('No user logged in, skipping sync collection:', collName);
      return;
    }

    // Fetch Remote (only for this shop)
    const q = query(collection(db, collName), where('shopId', '==', shopId));
    const querySnapshot = await getDocs(q);
    const remoteItems = [];
    querySnapshot.forEach((doc) => {
      remoteItems.push({ id: doc.id, ...doc.data() });
    });

    // Fetch Local
    const localResult = await fetchLocal();
    if (!localResult.success) return;
    const localItems = extractItems(localResult);

    // UPLOAD: Local -> Remote
    let uploaded = 0;
    for (const local of localItems) {
      if (local.firebaseId) continue;
      
      // Match strategy: UUID first (most reliable), then fallback to field combination
      let existsRemote = null;
      
      if (local.uuid) {
        // Primary: Match by UUID
        existsRemote = remoteItems.find(r => r.uuid === local.uuid);
      } else {
        // Fallback for old data without UUID
        if (collName === BILLS_COLLECTION) {
          existsRemote = remoteItems.find(r => 
            r.clientName === local.clientName && 
            r.date === local.date && 
            Math.abs(r.totalAmount - local.totalAmount) < 0.01
          );
        } else if (collName === PREORDERS_COLLECTION) {
          existsRemote = remoteItems.find(r => 
            r.clientName === local.clientName && 
            r.orderDate === local.orderDate && 
            r.mobileNumber === local.mobileNumber
          );
        } else if (collName === UPI_COLLECTION) {
          existsRemote = remoteItems.find(r => r.value === local.value);
        } else if (collName === WORKERS_COLLECTION) {
          existsRemote = remoteItems.find(r => r.name === local.name);
        } else if (collName === CATEGORIES_COLLECTION) {
          existsRemote = remoteItems.find(r => r.name === local.name);
        }
      }

      if (existsRemote) {
        await updateId(local.id, existsRemote.id);
      } else {
        try {
          const dataToUpload = { ...local };
          delete dataToUpload.id;
          delete dataToUpload.firebaseId;
          delete dataToUpload.isSynced;
          dataToUpload.syncedAt = new Date().toISOString();
          dataToUpload.shopId = shopId;

          const docRef = await addDoc(collection(db, collName), dataToUpload);
          await updateId(local.id, docRef.id);
          uploaded++;
        } catch (e) { console.error(`Upload error ${collName}`, e); }
      }
    }

    // DOWNLOAD: Remote -> Local
    let downloaded = 0;
    for (const remote of remoteItems) {
      let existsLocal = null;
      
      // Multi-level matching: firebaseId -> UUID -> field combination
      existsLocal = localItems.find(l => l.firebaseId === remote.id);
      
      if (!existsLocal && remote.uuid) {
        existsLocal = localItems.find(l => l.uuid === remote.uuid);
      }
      
      if (!existsLocal) {
        // Fallback for old data
        if (collName === BILLS_COLLECTION) {
          existsLocal = localItems.find(l => 
            l.clientName === remote.clientName && 
            l.date === remote.date && 
            Math.abs(l.totalAmount - remote.totalAmount) < 0.01
          );
        } else if (collName === PREORDERS_COLLECTION) {
          existsLocal = localItems.find(l => 
            l.clientName === remote.clientName && 
            l.orderDate === remote.orderDate && 
            l.mobileNumber === remote.mobileNumber
          );
        } else if (collName === UPI_COLLECTION) {
          existsLocal = localItems.find(l => l.value === remote.value);
        } else if (collName === WORKERS_COLLECTION) {
          existsLocal = localItems.find(l => l.name === remote.name);
        } else if (collName === CATEGORIES_COLLECTION) {
          existsLocal = localItems.find(l => l.name === remote.name);
        }
      }

      if (!existsLocal) {
        try {
          const dataToSave = { ...remote };
          const remoteFirebaseId = dataToSave.id; // Save firebase doc ID
          delete dataToSave.id;
          // Pass firebaseId so it gets stored directly — prevents duplicates on next sync!
          dataToSave.firebaseId = remoteFirebaseId;
          const saveResult = await saveLocal(dataToSave);
          // If saveLocal didn't store firebaseId, update it separately
          if (saveResult && saveResult.success && saveResult.id) {
            await updateId(saveResult.id, remoteFirebaseId);
          }
          downloaded++;
        } catch (e) { console.error(`Download error ${collName}`, e); }
      }
    }
    setCount(uploaded + downloaded);
}

export const deleteRemoteItem = async (collName, firebaseId) => {
  if (!firebaseId) return { success: true };
  try {
    const coll = collName === 'bills'      ? BILLS_COLLECTION :
                 collName === 'preorders'  ? PREORDERS_COLLECTION :
                 collName === 'workers'    ? WORKERS_COLLECTION :
                 collName === 'categories' ? CATEGORIES_COLLECTION :
                                            UPI_COLLECTION;
    await deleteDoc(doc(db, coll, firebaseId));
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
};
