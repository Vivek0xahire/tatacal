import * as SQLite from 'expo-sqlite';
import uuid from 'react-native-uuid';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Gets currently logged-in shopId from local storage (shopStorage cache)
export const getCurrentShopId = async () => {
  try {
    const raw = await AsyncStorage.getItem('@shop_profile_data');
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data?.uid || data?.shopId || null;
  } catch {
    return null;
  }
};

// Open Database
let db;
try {
  db = SQLite.openDatabaseSync('smartbill_saas.db');
} catch (e) {
  console.log('Error opening database', e);
}

// Initialize Database (Create Tables)
export const initDatabase = async () => {
  try {
    if (!db) return;
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS bills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        clientName TEXT NOT NULL,
        totalQuantity REAL NOT NULL,
        totalAmount REAL NOT NULL,
        date TEXT NOT NULL,
        items TEXT NOT NULL, -- Store items as JSON string
        firebaseId TEXT, -- ID from Firebase to avoid duplicates
        shopId TEXT -- ID of the shop this bill belongs to
      );
    `);
    

    // Check if columns exist using PRAGMA
    const tableInfo = await db.getAllAsync('PRAGMA table_info(bills)');
    const columns = tableInfo.map(col => col.name);

    // 1. Add firebaseId if missing
    if (!columns.includes('firebaseId')) {
      try {
        await db.execAsync('ALTER TABLE bills ADD COLUMN firebaseId TEXT;');
        console.log('Column firebaseId added');
      } catch (e) {
        console.log('firebaseId column error:', e);
      }
    }

    // Add workerName if missing
    if (!columns.includes('workerName')) {
      try {
        await db.execAsync('ALTER TABLE bills ADD COLUMN workerName TEXT DEFAULT "";');
        console.log('Column workerName added to bills');
      } catch (e) {
        console.log('workerName column error:', e);
      }
    }

    // Default existing bills to shop name (or 'Owner' if not available)
    try {
      let defaultName = 'Owner';
      try {
        const raw = await AsyncStorage.getItem('@shop_profile_data');
        if (raw) {
          const shopData = JSON.parse(raw);
          if (shopData?.shopName) defaultName = shopData.shopName;
        }
      } catch {}
      await db.execAsync(`UPDATE bills SET workerName = '${defaultName.replace(/'/g, "''")}' WHERE workerName IS NULL OR workerName = ''`);
    } catch (e) {
      console.log('workerName update error:', e);
    }

    // 2. Add mobileNumber if missing
    if (!columns.includes('mobileNumber')) {
      try {
        await db.execAsync('ALTER TABLE bills ADD COLUMN mobileNumber TEXT;');
        console.log('Column mobileNumber added');
      } catch (e) {
        console.log('mobileNumber column error:', e);
      }
    }

    // 3. Add UUID if missing
    if (!columns.includes('uuid')) {
      try {
        await db.execAsync('ALTER TABLE bills ADD COLUMN uuid TEXT;');
        console.log('Column uuid added to bills');
      } catch (e) {
        console.log('uuid column error:', e);
      }
    }

    // 4. Add shopId if missing
    if (!columns.includes('shopId')) {
      try {
        await db.execAsync('ALTER TABLE bills ADD COLUMN shopId TEXT;');
        console.log('Column shopId added to bills');
      } catch (e) {
        console.log('shopId column error:', e);
      }
    }

    // 5. Migrate NULL shopIds to current shop for existing data
    try {
      const currentId = await getCurrentShopId();
      if (currentId) {
        await db.runAsync('UPDATE bills SET shopId = ? WHERE shopId IS NULL', [currentId]);
        await db.runAsync('UPDATE upi_ids SET shopId = ? WHERE shopId IS NULL', [currentId]);
        await db.runAsync('UPDATE preorders SET shopId = ? WHERE shopId IS NULL', [currentId]);
        await db.runAsync('UPDATE workers SET shopId = ? WHERE shopId IS NULL', [currentId]);
        await db.runAsync('UPDATE categories SET shopId = ? WHERE shopId IS NULL', [currentId]);
        console.log('Migrated NULL shopIds across all tables');
      }
    } catch (e) {
      console.log('shopId migration error:', e);
    }

    // 4. Add discount column if missing (was not in original schema)
    if (!columns.includes('discount')) {
      try {
        await db.execAsync('ALTER TABLE bills ADD COLUMN discount REAL DEFAULT 0;');
        console.log('Column discount added to bills');
      } catch (e) {
        console.log('discount column error:', e);
      }
    }

    // 3. Create UPI IDs table if missing
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS upi_ids (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        value TEXT NOT NULL,
        label TEXT,
        isDefault INTEGER DEFAULT 0,
        firebaseId TEXT,
        isSynced INTEGER DEFAULT 0
      );
    `);

    // 4. Create Pre-Orders table if missing
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS preorders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        clientName TEXT,
        mobileNumber TEXT,
        photoUri TEXT,
        notes TEXT,
        tokenNumber TEXT,
        status TEXT DEFAULT 'Pending',
        orderDate TEXT,
        firebaseId TEXT,
        isSynced INTEGER DEFAULT 0,
        shopId TEXT
      );
    `);

      // Upgrade UPI IDs: Add sync cols if missing
      try {
        const upiInfo = await db.getAllAsync('PRAGMA table_info(upi_ids);');
        const upiCols = upiInfo.map(c => c.name);
        if (!upiCols.includes('firebaseId')) {
           await db.execAsync('ALTER TABLE upi_ids ADD COLUMN firebaseId TEXT;');
           await db.execAsync('ALTER TABLE upi_ids ADD COLUMN isSynced INTEGER DEFAULT 0;');
           console.log('Added UPI sync cols');
        }
        if (!upiCols.includes('shopId')) {
           await db.execAsync('ALTER TABLE upi_ids ADD COLUMN shopId TEXT;');
           console.log('Added shopId col to UPI IDs');
        }
      } catch (e) { console.log('UPI upgrade error:', e); }

      // Upgrade Pre-Orders: Add dueDate if missing
    try {
      const preOrderInfo = await db.getAllAsync('PRAGMA table_info(preorders);');
      const preCols = preOrderInfo.map(c => c.name);
      if (!preCols.includes('dueDate')) {
         await db.execAsync('ALTER TABLE preorders ADD COLUMN dueDate TEXT;');
         await db.execAsync('ALTER TABLE preorders ADD COLUMN notificationId TEXT;');
         console.log('Added dueDate cols');
      }
      if (!preCols.includes('amountPaid')) {
         await db.execAsync('ALTER TABLE preorders ADD COLUMN amountPaid TEXT;');
         console.log('Added amountPaid col');
      }
      if (!preCols.includes('totalAmount')) {
         await db.execAsync('ALTER TABLE preorders ADD COLUMN totalAmount TEXT;');
         console.log('Added totalAmount col');
      }
      if (!preCols.includes('uuid')) {
         await db.execAsync('ALTER TABLE preorders ADD COLUMN uuid TEXT;');
         console.log('Added UUID col to preorders');
      }
      if (!preCols.includes('shopId')) {
         await db.execAsync('ALTER TABLE preorders ADD COLUMN shopId TEXT;');
         console.log('Added shopId col to preorders');
      }

      // Indexes for Performance
      await db.execAsync('CREATE INDEX IF NOT EXISTS idx_preorder_status ON preorders(status);');
      await db.execAsync('CREATE INDEX IF NOT EXISTS idx_preorder_date ON preorders(dueDate);');
    } catch (e) {
      console.log('Preorder upgrade error:', e);
    }

    // 5. Create App Settings table (Key-Value Store)
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT
      );
    `);

    // 6. Create Workers table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS workers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        isDefault INTEGER DEFAULT 0,
        firebaseId TEXT,
        isSynced INTEGER DEFAULT 0,
        shopId TEXT
      );
    `);

    // Upgrade Workers: Add sync cols if missing
    try {
      const workerInfo = await db.getAllAsync('PRAGMA table_info(workers);');
      const wCols = workerInfo.map(c => c.name);
      if (!wCols.includes('firebaseId')) {
         await db.execAsync('ALTER TABLE workers ADD COLUMN firebaseId TEXT;');
         await db.execAsync('ALTER TABLE workers ADD COLUMN isSynced INTEGER DEFAULT 0;');
      }
      if (!wCols.includes('shopId')) {
         await db.execAsync('ALTER TABLE workers ADD COLUMN shopId TEXT;');
         console.log('Added shopId col to workers');
      }
    } catch (e) { console.log('Worker upgrade error:', e); }

    // Seed default worker array if first time — use shop name dynamically
    try {
       const shopId = await getCurrentShopId();
       if (shopId) {
         const existingWorkers = await db.getAllAsync('SELECT * FROM workers WHERE shopId = ?', [shopId]);
         if (existingWorkers.length === 0) {
           let defaultWorkerName = 'Owner';
           try {
             const raw = await AsyncStorage.getItem('@shop_profile_data');
             if (raw) {
               const shopData = JSON.parse(raw);
               if (shopData?.shopName) defaultWorkerName = shopData.shopName;
             }
           } catch {}
           await db.runAsync('INSERT INTO workers (name, isDefault, shopId) VALUES (?, ?, ?)', [defaultWorkerName, 1, shopId]);
           console.log('Seeded default worker:', defaultWorkerName);
         }
       }
    } catch {}
    
    // Legacy app_settings seed
    try {
      const existingWorkerSetting = await db.getFirstAsync('SELECT value FROM app_settings WHERE key = ?', ['default_worker']);
      if (!existingWorkerSetting || !existingWorkerSetting.value) {
        let defaultWorkerName = 'Owner';
        try {
          const raw = await AsyncStorage.getItem('@shop_profile_data');
          if (raw) {
            const shopData = JSON.parse(raw);
            if (shopData?.shopName) defaultWorkerName = shopData.shopName;
          }
        } catch {}
        await db.runAsync('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)', ['default_worker', defaultWorkerName]);
      }
    } catch {}

    // Create Categories Table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        prices TEXT NOT NULL,
        isDefault INTEGER DEFAULT 0,
        shopId TEXT,
        firebaseId TEXT,
        isSynced INTEGER DEFAULT 0
      );
    `);

    // Upgrade Categories: Add sync cols if missing
    try {
      const catInfo = await db.getAllAsync('PRAGMA table_info(categories);');
      const catCols = catInfo.map(c => c.name);
      if (!catCols.includes('firebaseId')) {
        await db.execAsync('ALTER TABLE categories ADD COLUMN firebaseId TEXT;');
        await db.execAsync('ALTER TABLE categories ADD COLUMN isSynced INTEGER DEFAULT 0;');
        console.log('Added category sync cols');
      }
      if (!catCols.includes('shopId')) {
        await db.execAsync('ALTER TABLE categories ADD COLUMN shopId TEXT;');
        console.log('Added shopId col to categories');
      }
    } catch (e) { console.log('Category upgrade error:', e); }

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Database Init Error:', error);
  }
};

// ==========================================
// App Settings (Key-Value Store) — per-shop
// Each key is prefixed with shopId for isolation
// ==========================================
export const saveAppSetting = async (key, value) => {
  try {
    const shopId = await getCurrentShopId();
    const scopedKey = shopId ? `${shopId}_${key}` : key;
    await db.runAsync(
      `INSERT INTO app_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [scopedKey, value]
    );
    return { success: true };
  } catch (error) {
    console.error('Save Setting Error:', error);
    return { success: false, error: error.message };
  }
};

export const getAppSetting = async (key, defaultValue = null) => {
  try {
    const shopId = await getCurrentShopId();
    const scopedKey = shopId ? `${shopId}_${key}` : key;
    let result = await db.getFirstAsync(
      'SELECT value FROM app_settings WHERE key = ?',
      [scopedKey]
    );
    // Fallback to non-scoped key (for backwards compatibility)
    if (!result && shopId) {
      result = await db.getFirstAsync(
        'SELECT value FROM app_settings WHERE key = ?',
        [key]
      );
    }
    return result ? result.value : defaultValue;
  } catch (error) {
    console.error('Get Setting Error:', error);
    return defaultValue;
  }
};

// ==========================================
// UPI ID Management
// ==========================================
export const addUpiId = async (value, label) => {
  try {
    // Self-healing: Ensure table exists
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS upi_ids (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        value TEXT NOT NULL,
        label TEXT,
        isDefault INTEGER DEFAULT 0
      );
    `);

    // If first ID, make it default
    const existing = await db.getAllAsync('SELECT * FROM upi_ids');
    const isDefault = existing.length === 0 ? 1 : 0;
    
    const shopId = await getCurrentShopId();
    await db.runAsync(
      'INSERT INTO upi_ids (value, label, isDefault, shopId) VALUES (?, ?, ?, ?)',
      [value, label, isDefault, shopId]
    );
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const getUpiIds = async () => {
  try {
    const shopId = await getCurrentShopId();
    const ids = await db.getAllAsync('SELECT * FROM upi_ids WHERE shopId = ? ORDER BY isDefault DESC, id DESC', [shopId]);
    return { success: true, ids };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const deleteUpiId = async (id) => {
  try {
    const shopId = await getCurrentShopId();
    const numericId = Number(id);
    const upiId = await db.getFirstAsync('SELECT * FROM upi_ids WHERE id = ? AND shopId = ?', [numericId, shopId]);
    if (!upiId) return { success: false, error: 'UPI ID not found' };
    
    await db.runAsync('DELETE FROM upi_ids WHERE id = ? AND shopId = ?', [numericId, shopId]);
    return { success: true, firebaseId: upiId?.firebaseId };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const setDefaultUpiId = async (id) => {
  try {
    const shopId = await getCurrentShopId();
    const numericId = Number(id);
    await db.runAsync('UPDATE upi_ids SET isDefault = 0 WHERE shopId = ?', [shopId]);
    await db.runAsync('UPDATE upi_ids SET isDefault = 1 WHERE id = ? AND shopId = ?', [numericId, shopId]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// ==========================================
// Worker Management
// ==========================================
export const addWorker = async (name) => {
  try {
    const shopId = await getCurrentShopId();
    const existing = await db.getAllAsync('SELECT * FROM workers WHERE shopId = ?', [shopId]);
    const isDefault = existing.length === 0 ? 1 : 0;
    
    await db.runAsync('INSERT INTO workers (name, isDefault, shopId) VALUES (?, ?, ?)', [name.trim(), isDefault, shopId]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const getWorkers = async () => {
  try {
    const shopId = await getCurrentShopId();
    const list = await db.getAllAsync('SELECT * FROM workers WHERE shopId = ? ORDER BY name ASC', [shopId]);
    return { success: true, workers: list };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

export const deleteWorker = async (id) => {
  try {
    const numericId = Number(id);
    const worker = await db.getFirstAsync('SELECT * FROM workers WHERE id = ?', [numericId]);
    await db.runAsync('DELETE FROM workers WHERE id = ?', [numericId]);
    return { success: true, firebaseId: worker?.firebaseId };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const setDefaultWorker = async (id) => {
  try {
    const shopId = await getCurrentShopId();
    const numericId = Number(id);
    await db.runAsync('UPDATE workers SET isDefault = 0 WHERE shopId = ?', [shopId]);
    await db.runAsync('UPDATE workers SET isDefault = 1 WHERE id = ? AND shopId = ?', [numericId, shopId]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const updateWorkerSyncStatus = async (localId, firebaseId) => {
  try {
    await db.runAsync('UPDATE workers SET firebaseId = ?, isSynced = 1 WHERE id = ?', [firebaseId, localId]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// ==========================================
// 1. Save Bill (Instead of POST /api/bills)
// ==========================================
export const saveBill = async (billData) => {
  try {
    const shopId = await getCurrentShopId();
    const { clientName, items, totalQuantity, totalAmount, date, mobileNumber, discount = 0, workerName = '' } = billData;
    const itemsJson = JSON.stringify(items);
    
    const billDate = date || new Date().toISOString(); 
    const mobile = mobileNumber || '';
    const billUuid = billData.uuid || uuid.v4(); 

    try {
      await db.runAsync(
        'INSERT INTO bills (clientName, totalQuantity, totalAmount, date, items, mobileNumber, uuid, discount, workerName, shopId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [clientName, totalQuantity, totalAmount, billDate, itemsJson, mobile, billUuid, discount, workerName, shopId]
      );
    } catch (insertError) {
      if (insertError.message.includes('has no column named')) {
        if (insertError.message.includes('discount')) await db.execAsync('ALTER TABLE bills ADD COLUMN discount REAL DEFAULT 0;');
        if (insertError.message.includes('mobileNumber')) await db.execAsync('ALTER TABLE bills ADD COLUMN mobileNumber TEXT;');
        if (insertError.message.includes('uuid')) await db.execAsync('ALTER TABLE bills ADD COLUMN uuid TEXT;');
        if (insertError.message.includes('workerName')) await db.execAsync('ALTER TABLE bills ADD COLUMN workerName TEXT DEFAULT "";');
        if (insertError.message.includes('shopId')) await db.execAsync('ALTER TABLE bills ADD COLUMN shopId TEXT;');
        
        await db.runAsync(
          'INSERT INTO bills (clientName, totalQuantity, totalAmount, date, items, mobileNumber, uuid, discount, workerName, shopId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [clientName, totalQuantity, totalAmount, billDate, itemsJson, mobile, billUuid, discount, workerName, shopId]
        );
      } else {
        throw insertError;
      }
    }
    
    return { success: true };
  } catch (error) {
    console.error('Save Bill Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 2. Get Daily Report
// ==========================================
export const getDailyReport = async (dateStr) => {
  try {
    const shopId = await getCurrentShopId();
    const result = await db.getAllAsync(
      `SELECT * FROM bills WHERE shopId = ? AND date LIKE ? ORDER BY date DESC`,
      [shopId, `${dateStr}%`]
    );

    // Parse items back to JSON
    const bills = result.map(bill => ({
      ...bill,
      items: JSON.parse(bill.items)
    }));

    // Calculate Summaries
    const summary = {
      totalSales: bills.reduce((sum, b) => sum + b.totalAmount, 0),
      totalQuantity: bills.reduce((sum, b) => sum + b.totalQuantity, 0),
      totalDiscount: bills.reduce((sum, b) => sum + (b.discount || 0), 0),
      billCount: bills.length
    };

    return { success: true, bills, summary };
  } catch (error) {
    console.error('Daily Report Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 3. Get Monthly Report
// ==========================================
export const getMonthlyReport = async (year, month) => {
  try {
    const shopId = await getCurrentShopId();
    // Format Month to 'MM' (e.g., '1' -> '01')
    const formattedMonth = month.toString().padStart(2, '0');
    const searchStr = `${year}-${formattedMonth}`;

    const result = await db.getAllAsync(
      `SELECT * FROM bills WHERE shopId = ? AND date LIKE ? ORDER BY date DESC`,
      [shopId, `${searchStr}%`]
    );

    const bills = result.map(bill => ({
      ...bill,
      items: JSON.parse(bill.items)
    }));

    const summary = {
      totalSales: bills.reduce((sum, b) => sum + b.totalAmount, 0),
      totalQuantity: bills.reduce((sum, b) => sum + b.totalQuantity, 0),
      billCount: bills.length
    };

    return { success: true, bills, summary };
  } catch (error) {
    console.error('Monthly Report Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// Get Daily Sales for Month (For Chart)
// ==========================================
export const getDailySalesForMonth = async (year, month) => {
  try {
    const shopId = await getCurrentShopId();
    const formattedMonth = month.toString().padStart(2, '0');
    const searchStr = `${year}-${formattedMonth}`;

    const result = await db.getAllAsync(
      `SELECT date, SUM(totalAmount) as sales FROM bills WHERE shopId = ? AND date LIKE ? GROUP BY DATE(date) ORDER BY date ASC`,
      [shopId, `${searchStr}%`]
    );

    // Extract day and sales
    const chartData = result.map(row => ({
      day: new Date(row.date).getDate(),
      sales: row.sales
    }));

    return { success: true, chartData };
  } catch (error) {
    console.error('Daily Sales Chart Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// Get Top Selling Prices for Month
// ==========================================
export const getTopSellingPrices = async (year, month, limit = 5) => {
  try {
    const formattedMonth = month.toString().padStart(2, '0');
    const searchStr = `${year}-${formattedMonth}`;

    const shopId = await getCurrentShopId();
    // Get all bills for the month
    const bills = await db.getAllAsync(
      `SELECT items FROM bills WHERE shopId = ? AND date LIKE ?`,
      [shopId, `${searchStr}%`]
    );

    // Parse items and aggregate by price
    const priceMap = {};
    
    bills.forEach(bill => {
      const items = JSON.parse(bill.items);
      items.forEach(item => {
        const price = item.price;
        if (!priceMap[price]) {
          priceMap[price] = {
            price: price,
            totalQuantity: 0,
            totalSales: 0,
            unit: item.unit || 'meter' // Use first unit found
          };
        }
        priceMap[price].totalQuantity += item.quantity;
        priceMap[price].totalSales += item.amount;
      });
    });

    // Convert to array and sort by total quantity
    const priceGroups = Object.values(priceMap)
      .sort((a, b) => b.totalQuantity - a.totalQuantity)
      .slice(0, limit);

    return { success: true, priceGroups };
  } catch (error) {
    console.error('Top Selling Prices Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// Get Top Selling Prices for Specific Date
// ==========================================
export const getTopSellingPricesForDate = async (dateIsoString, limit = 5) => {
  try {
    const searchStr = dateIsoString; // Input is YYYY-MM-DD

    const shopId = await getCurrentShopId();
    // Get all bills for the day
    const bills = await db.getAllAsync(
      `SELECT items FROM bills WHERE shopId = ? AND date LIKE ?`,
      [shopId, `${searchStr}%`]
    );

    // Parse items and aggregate by price
    const priceMap = {};
    
    bills.forEach(bill => {
      const items = JSON.parse(bill.items);
      items.forEach(item => {
        const price = item.price;
        if (!priceMap[price]) {
          priceMap[price] = {
            price: price,
            totalQuantity: 0,
            totalSales: 0,
            unit: item.unit || 'meter'
          };
        }
        priceMap[price].totalQuantity += item.quantity;
        priceMap[price].totalSales += item.amount;
      });
    });

    // Convert to array and sort by total quantity
    const priceGroups = Object.values(priceMap)
      .sort((a, b) => b.totalQuantity - a.totalQuantity)
      .slice(0, limit);

    return { success: true, priceGroups };
  } catch (error) {
    console.error('Top Selling Prices Daily Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// Get Top Selling Categories for Specific Date
// ==========================================
export const getTopSellingCategoriesForDate = async (dateIsoString, limit = 5) => {
  try {
    const searchStr = dateIsoString;
    const shopId = await getCurrentShopId();
    const bills = await db.getAllAsync(`SELECT items FROM bills WHERE shopId = ? AND date LIKE ?`, [shopId, `${searchStr}%`]);

    const catMap = {};
    bills.forEach(bill => {
      const items = JSON.parse(bill.items);
      items.forEach(item => {
        const cat = item.name || 'Other';
        if (!catMap[cat]) {
          catMap[cat] = { category: cat, totalQuantity: 0, totalSales: 0 };
        }
        catMap[cat].totalQuantity += (parseFloat(item.quantity) || 0);
        catMap[cat].totalSales += (parseFloat(item.amount) || 0);
      });
    });

    const catGroups = Object.values(catMap)
      .filter(c => c.totalQuantity > 0)
      .sort((a, b) => b.totalSales - a.totalSales)
      .slice(0, limit);

    return { success: true, catGroups };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// ==========================================
// Get Top Selling Categories for Month
// ==========================================
export const getTopSellingCategoriesForMonth = async (year, month, limit = 5) => {
  try {
    const formattedMonth = month.toString().padStart(2, '0');
    const searchStr = `${year}-${formattedMonth}`;
    const shopId = await getCurrentShopId();
    const bills = await db.getAllAsync(`SELECT items FROM bills WHERE shopId = ? AND date LIKE ?`, [shopId, `${searchStr}%`]);

    const catMap = {};
    bills.forEach(bill => {
      const items = JSON.parse(bill.items);
      items.forEach(item => {
        const cat = item.name || 'Other';
        if (!catMap[cat]) {
          catMap[cat] = { category: cat, totalQuantity: 0, totalSales: 0 };
        }
        catMap[cat].totalQuantity += (parseFloat(item.quantity) || 0);
        catMap[cat].totalSales += (parseFloat(item.amount) || 0);
      });
    });

    const catGroups = Object.values(catMap)
      .filter(c => c.totalQuantity > 0)
      .sort((a, b) => b.totalSales - a.totalSales)
      .slice(0, limit);

    return { success: true, catGroups };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// ==========================================
// Get Top Selling Categories
// ==========================================
export const getTopSellingCategories = async (year, selectedMonths = []) => {
  try {
     const shopId = await getCurrentShopId();
     let query = `SELECT items FROM bills WHERE shopId = ? AND date LIKE ?`;
     let params = [shopId, `${year}-%`];

     if (selectedMonths && selectedMonths.length > 0) {
        const placeholders = selectedMonths.map(() => `date LIKE ?`).join(' OR ');
        query = `SELECT items FROM bills WHERE shopId = ? AND (${placeholders})`;
        params = [shopId, ...selectedMonths.map(m => `${year}-${m}-%`)];
     }

     const bills = await db.getAllAsync(query, params);
     const catMap = {};

     bills.forEach(bill => {
       const items = JSON.parse(bill.items);
       items.forEach(item => {
         const catName = item.name || 'Other';
         if (!catMap[catName]) {
           catMap[catName] = {
             category: catName,
             totalQuantity: 0,
             totalSales: 0
           };
         }
         catMap[catName].totalQuantity += (parseFloat(item.quantity) || 0);
         catMap[catName].totalSales += (parseFloat(item.amount) || 0);
       });
     });

     // Filter out 0 quantities, then sort by sales descending
     const catGroups = Object.values(catMap)
       .filter(c => c.totalQuantity > 0)
       .sort((a, b) => b.totalSales - a.totalSales)
       .slice(0, 10); // Show top 10

     return { success: true, catGroups };
  } catch (error) {
     return { success: false, error: error.message };
  }
};


// ==========================================
// Get Customers with Mobile (For Marketing)
// ==========================================
export const getCustomersWithMobile = async () => {
  try {
    const shopId = await getCurrentShopId();
    const result = await db.getAllAsync(
      `SELECT 
        mobileNumber, 
        MAX(clientName) as name, 
        SUM(totalAmount) as totalSpent, 
        COUNT(*) as visitCount, 
        MAX(date) as lastVisit 
      FROM bills 
      WHERE shopId = ? AND mobileNumber IS NOT NULL AND mobileNumber != '' 
      GROUP BY mobileNumber 
      ORDER BY totalSpent DESC`,
      [shopId]
    );

    return { success: true, customers: result };
  } catch (error) {
    console.error('Marketing List Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 4. Get Top Buyers
// ==========================================
export const getTopBuyers = async (limit = 10) => {
  try {
    const shopId = await getCurrentShopId();
    // Group by Client Name and Sum Amount
    const result = await db.getAllAsync(`
      SELECT 
        clientName as _id, 
        COUNT(id) as billCount, 
        SUM(totalQuantity) as totalQuantity, 
        SUM(totalAmount) as totalPurchases 
      FROM bills 
      WHERE shopId = ?
      GROUP BY clientName 
      ORDER BY totalPurchases DESC 
      LIMIT ?
    `, [shopId, limit]);

    return { success: true, topBuyers: result };
  } catch (error) {
    console.error('Top Buyers Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 5. Delete Bill
// ==========================================
export const deleteBill = async (id) => {
  try {
    const shopId = await getCurrentShopId();
    // Get the bill first to check for firebaseId and ensure ownership
    const bill = await db.getFirstAsync('SELECT * FROM bills WHERE id = ? AND shopId = ?', [id, shopId]);
    if (!bill) return { success: false, error: 'Bill not found or access denied' };
    
    await db.runAsync('DELETE FROM bills WHERE id = ? AND shopId = ?', [id, shopId]);
    
    return { success: true, firebaseId: bill?.firebaseId };
  } catch (error) {
    console.error('Delete Bill Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 6. Get All Bills (For Sync)
// ==========================================
export const getAllBills = async () => {
  try {
    const shopId = await getCurrentShopId();
    const result = await db.getAllAsync('SELECT * FROM bills WHERE shopId = ?', [shopId]);
    return { 
      success: true, 
      bills: result.map(b => ({ ...b, items: JSON.parse(b.items) })) 
    };
  } catch (error) {
    console.error('Get All Bills Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 7. Update Bill Sync Status
// ==========================================
export const updateBillSyncStatus = async (localId, firebaseId) => {
  try {
    await db.runAsync('UPDATE bills SET firebaseId = ? WHERE id = ?', [firebaseId, localId]);
    return { success: true };
  } catch (error) {
    console.error('Update Sync Status Error:', error);
    return { success: false, error: error.message };
  }
};


// ==========================================
// Pre-Order Management
// ==========================================
export const savePreOrder = async (data) => {
  try {
    const shopId = await getCurrentShopId();
    const { clientName, mobileNumber, photoUri, notes, tokenNumber, dueDate, notificationId, totalAmount, status = 'Pending', firebaseId = null } = data;
    const orderDate = data.orderDate || new Date().toISOString();
    const orderUuid = data.uuid || uuid.v4();
    const isSynced = firebaseId ? 1 : 0;

    const result = await db.runAsync(
      `INSERT INTO preorders (clientName, mobileNumber, photoUri, notes, tokenNumber, status, orderDate, dueDate, notificationId, totalAmount, uuid, firebaseId, isSynced, shopId) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [clientName, mobileNumber, photoUri, notes, tokenNumber, status, orderDate, dueDate, notificationId, totalAmount, orderUuid, firebaseId, isSynced, shopId]
    );
    return { success: true, id: result.lastInsertRowId };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const addPreOrder = async (data) => {
  try {
    const shopId = await getCurrentShopId();
    const uid = uuid.v4();
    const isSynced = 0;
    const itemsJson = typeof data.items === 'string' ? data.items : JSON.stringify(data.items);
    
    const finalAmountVal = parseFloat(data.totalAmount) || 0;
    const paidAmountVal = parseFloat(data.amountPaid) || 0;

    await db.runAsync(
      `INSERT INTO preorders (
        clientName, mobileNumber, items, totalQuantity, 
        tokenNumber, status, orderDate, firebaseId, isSynced, dueDate,
        totalAmount, amountPaid, shopId
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.clientName, data.mobileNumber || '', itemsJson, data.totalQuantity,
        data.tokenNumber, 'Pending', new Date().toISOString(), uid, isSynced, data.dueDate || '',
        finalAmountVal.toString(), paidAmountVal.toString(), shopId
      ]
    );
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const getPreOrders = async (status = 'All') => {
  try {
    const shopId = await getCurrentShopId();
    let query = 'SELECT * FROM preorders WHERE shopId = ? ORDER BY id DESC';
    let params = [shopId];
    if (status !== 'All') {
      query = `SELECT * FROM preorders WHERE shopId = ? AND status = ? ORDER BY id DESC`;
      params = [shopId, status];
    }
    const orders = await db.getAllAsync(query, params);
    return { success: true, orders };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const updatePreOrder = async (id, data) => {
  try {
    const shopId = await getCurrentShopId();
    const { clientName, mobileNumber, photoUri, notes, tokenNumber, dueDate, notificationId, totalAmount } = data;
    await db.runAsync(`
      UPDATE preorders 
      SET clientName=?, mobileNumber=?, photoUri=?, notes=?, tokenNumber=?, dueDate=?, notificationId=?, totalAmount=?, isSynced=0
      WHERE id = ? AND shopId = ?
    `, [clientName, mobileNumber, photoUri, notes, tokenNumber, dueDate, notificationId, totalAmount, id, shopId]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const completePreOrder = async (id) => {
  try {
    const shopId = await getCurrentShopId();
    await db.runAsync("UPDATE preorders SET status = 'Completed', isSynced = 0 WHERE id = ? AND shopId = ?", [id, shopId]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const deletePreOrder = async (id) => {
  try {
    const shopId = await getCurrentShopId();
    const list = await db.getAllAsync('SELECT notificationId FROM preorders WHERE id = ? AND shopId = ?', [id, shopId]);
    const notifId = list[0]?.notificationId;

    await db.runAsync('DELETE FROM preorders WHERE id = ? AND shopId = ?', [id, shopId]);
    return { success: true, notificationId: notifId };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// --- CATEGORIES ---

export const getCategories = async () => {
  try {
    const shopId = await getCurrentShopId();
    const list = await db.getAllAsync(
      'SELECT * FROM categories WHERE shopId = ? OR shopId IS NULL OR shopId = "" ORDER BY id DESC',
      [shopId]
    );
    return { success: true, categories: list };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

export const updateCategory = async (id, name, prices) => {
  try {
    const shopId = await getCurrentShopId();
    await db.runAsync('UPDATE categories SET name = ?, prices = ? WHERE id = ? AND shopId = ?', [name, prices, id, shopId]);
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

export const addCategory = async (name, prices) => {
  try {
    const shopId = await getCurrentShopId();
    await db.runAsync(
      'INSERT INTO categories (name, prices, shopId, isSynced) VALUES (?, ?, ?, 0)',
      [name, prices || '', shopId || '']
    );
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

export const deleteCategory = async (id) => {
  try {
    const shopId = await getCurrentShopId();
    const cat = await db.getFirstAsync('SELECT * FROM categories WHERE id = ? AND shopId = ?', [Number(id), shopId]);
    await db.runAsync('DELETE FROM categories WHERE id = ? AND shopId = ?', [Number(id), shopId]);
    return { success: true, firebaseId: cat?.firebaseId };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

export const updateCategorySyncStatus = async (localId, firebaseId) => {
  try {
    await db.runAsync('UPDATE categories SET firebaseId = ?, isSynced = 1 WHERE id = ?', [firebaseId, localId]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// Save category with shopId attached (used syncing downloads)
export const saveCategoryWithShopId = async (name, prices, shopId, firebaseId) => {
  try {
    const result = await db.runAsync(
      'INSERT INTO categories (name, prices, shopId, firebaseId, isSynced) VALUES (?, ?, ?, ?, 1)',
      [name, prices || '', shopId || '', firebaseId || '']
    );
    return { success: true, id: result.lastInsertRowId };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

export const getCategoriesForShop = async (shopId) => {
  try {
    // Returns shop-specific categories OR global categories without shopId
    const list = await db.getAllAsync(
      'SELECT * FROM categories WHERE shopId = ? OR shopId IS NULL OR shopId = ? ORDER BY id DESC',
      [shopId, '']
    );
    return { success: true, categories: list };
  } catch (e) {
    return { success: false, error: e.message };
  }
};

export const updatePreOrderSyncStatus = async (localId, firebaseId) => {
  try {
    await db.runAsync('UPDATE preorders SET firebaseId = ?, isSynced = 1 WHERE id = ?', [firebaseId, localId]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const updateUpiSyncStatus = async (localId, firebaseId) => {
  try {
    await db.runAsync('UPDATE upi_ids SET firebaseId = ?, isSynced = 1 WHERE id = ?', [firebaseId, localId]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// ==========================================
// Clear ALL Local Pre-Orders (For cleanup)
// ==========================================
export const clearAllLocalPreorders = async () => {
  try {
    await db.runAsync('DELETE FROM preorders');
    console.log('All local preorders cleared');
    return { success: true };
  } catch (error) {
    console.error('Clear Preorders Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// Search Bills By Client Name
// ==========================================
export const searchBillsByClient = async (query) => {
  try {
    if (!query || query.trim().length === 0) return { success: true, bills: [] };
    const shopId = await getCurrentShopId();
    const result = await db.getAllAsync(
      `SELECT * FROM bills WHERE shopId = ? AND clientName LIKE ? ORDER BY date DESC LIMIT 100`,
      [shopId, `%${query.trim()}%`]
    );
    const bills = result.map(b => ({
      ...b,
      items: JSON.parse(b.items)
    }));
    return { success: true, bills };
  } catch (error) {
    console.error('Search Bills Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// Dashboard Analytics (Advanced AI Powered)
// ==========================================
export const getDashboardData = async (year, selectedMonths) => {
  try {
    const shopId = await getCurrentShopId();
    // 1. Yearly Overview
    const yearlyRes = await db.getFirstAsync(
      `SELECT SUM(totalAmount) as total, COUNT(id) as count, SUM(totalQuantity) as qty, SUM(discount) as discount FROM bills WHERE shopId = ? AND strftime('%Y', date) = ?`,
      [shopId, year]
    );
    const yearlyStats = {
      total: yearlyRes?.total || 0,
      count: yearlyRes?.count || 0,
      qty: yearlyRes?.qty || 0,
      discount: yearlyRes?.discount || 0
    };

    // 2. Metrics for Selected Period (Current)
    let queryWhere = `strftime('%Y', date) = ?`;
    let queryArgs = [year];
    let prevQueryWhere = `strftime('%Y', date) = ?`; // For comparison
    let prevQueryArgs = [year];

    if (selectedMonths && selectedMonths.length > 0) {
       const placeholders = selectedMonths.map(() => '?').join(',');
       queryWhere += ` AND strftime('%m', date) IN (${placeholders})`;
       queryArgs.push(...selectedMonths);
       
       // Simple Previous Month logic (approximate for multi-select, robust for single)
       // If "Feb" selected, we compare with "Jan".
       // If multiple, we skip growth calc or compare to same period last year (advanced).
       // Let's keep it simple: Compare to *Previous Month* of the *First* selected month.
       const firstMonth = parseInt(selectedMonths[0]);
       let prevMonth = firstMonth - 1;
       let prevYear = parseInt(year);
       if (prevMonth === 0) { prevMonth = 12; prevYear -= 1; }
       
       prevQueryWhere = `strftime('%Y', date) = ? AND strftime('%m', date) = ?`;
       prevQueryArgs = [prevYear.toString(), prevMonth.toString().padStart(2, '0')];
    } else {
       // If whole year, compare to last year
       prevQueryWhere = `strftime('%Y', date) = ?`;
       prevQueryArgs = [(parseInt(year) - 1).toString()];
    }

    // A. Current Period Data
    const periodRes = await db.getAllAsync(`SELECT * FROM bills WHERE shopId = ? AND ${queryWhere}`, [shopId, ...queryArgs]);
    const bills = periodRes.map(b => ({ 
      ...b, 
      items: JSON.parse(b.items),
      dateObj: new Date(b.date)
    }));
    
    // B. Previous Period Data (For Growth Comparison)
    const prevRes = await db.getFirstAsync(`SELECT SUM(totalAmount) as total FROM bills WHERE shopId = ? AND ${prevQueryWhere}`, [shopId, ...prevQueryArgs]);
    const prevTotal = prevRes?.total || 0;

    // C. Process Metrics
    const totalSales = bills.reduce((sum, b) => sum + b.totalAmount, 0);
    const totalQty = bills.reduce((sum, b) => sum + b.totalQuantity, 0);
    const totalDiscount = bills.reduce((sum, b) => sum + (b.discount || 0), 0); // New
    const billCount = bills.length;
    const aov = billCount > 0 ? totalSales / billCount : 0;
    
    // Growth %
    let growthPct = 0;
    if (prevTotal > 0) {
       growthPct = ((totalSales - prevTotal) / prevTotal) * 100;
    } else if (totalSales > 0) {
       growthPct = 100; // 0 to something is 100% growth
    }

    // D. Peak Hour Analysis
    const hourCounts = new Array(24).fill(0);
    bills.forEach(b => {
      const h = b.dateObj.getHours(); // 0-23
      hourCounts[h]++;
    });
    // Find top 3 hours
    const peakHours = hourCounts
      .map((count, hour) => ({ hour, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .filter(h => h.count > 0);

    // E. Ticket Size Distribution (Small, Medium, Large, Whale)
    const ticketDist = { small: 0, medium: 0, large: 0, whale: 0 };
    // Define ranges: Small < 500, Med 500-2000, Large 2000-5000, Whale > 5000
    bills.forEach(b => {
       if (b.totalAmount < 500) ticketDist.small++;
       else if (b.totalAmount < 2000) ticketDist.medium++;
       else if (b.totalAmount < 5000) ticketDist.large++;
       else ticketDist.whale++;
    });

    // F. Worker Performance
    const workerMap = {};
    bills.forEach(b => {
      const wName = b.workerName || 'Unknown';
      if (!workerMap[wName]) workerMap[wName] = { sales: 0, count: 0 };
      workerMap[wName].sales += b.totalAmount;
      workerMap[wName].count += 1;
    });

    const workerPerformance = Object.entries(workerMap).map(([name, data]) => ({
      name,
      sales: data.sales,
      count: data.count
    })).sort((a, b) => b.sales - a.sales);

    // F. Existing Trend & Price Data
    const dailyMap = {};
    bills.forEach(b => {
      const d = b.date.split('T')[0];
      dailyMap[d] = (dailyMap[d] || 0) + b.totalAmount;
    });
    const trendData = Object.entries(dailyMap)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, amount]) => ({ date, amount }));

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayCounts = new Array(7).fill(0);
    const daySales = new Array(7).fill(0);
    bills.forEach(b => {
      const d = b.dateObj.getDay();
      dayCounts[d]++;
      daySales[d] += b.totalAmount;
    });
    const dayWiseData = days.map((day, i) => ({
      day,
      sales: daySales[i],
      count: dayCounts[i],
      avg: dayCounts[i] > 0 ? daySales[i] / dayCounts[i] : 0
    }));

    const priceMap = {};
    const catMap = {}; // NEW - Category Analytics

    bills.forEach(bill => {
      bill.items.forEach(item => {
        // Price Mapping
        const p = item.price;
        if (!priceMap[p]) priceMap[p] = { qty: 0, revenue: 0 };
        priceMap[p].qty += item.quantity;
        priceMap[p].revenue += item.amount;
        
        // Category Mapping
        const c = item.name || 'Other';
        if (!catMap[c]) catMap[c] = { qty: 0, revenue: 0 };
        catMap[c].qty += item.quantity;
        catMap[c].revenue += item.amount;
      });
    });

    const pricePerformance = Object.entries(priceMap)
      .map(([price, data]) => ({
         price: parseFloat(price),
         qty: data.qty,
         revenue: data.revenue
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    const categoryPerformance = Object.entries(catMap)
      .map(([category, data]) => ({
         category,
         qty: data.qty,
         revenue: data.revenue
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    // G. Customer Loyalty (New vs Returning)
    // Mobile numbers in current period
    const periodMobiles = [...new Set(bills.map(b => b.mobileNumber).filter(m => m))];
    let newCustomers = 0;
    let returningCustomers = 0;

    if (periodMobiles.length > 0) {
       // Check if these mobiles existed before the selected period
       // Find the start date of the selected period for comparison
       // Simple approximation: If we selected months, take the first bill's date or start of year
       let startDateStr = `${year}-01-01`; 
       if (selectedMonths && selectedMonths.length > 0) {
          const firstMonth = selectedMonths.sort()[0];
          startDateStr = `${year}-${firstMonth}-01`;
       }
       
       const placeholders = periodMobiles.map(() => '?').join(',');
       const existingRes = await db.getAllAsync(
         `SELECT DISTINCT mobileNumber FROM bills WHERE shopId = ? AND date < ? AND mobileNumber IN (${placeholders})`,
         [shopId, startDateStr, ...periodMobiles]
       );
       
       const existingSet = new Set(existingRes.map(e => e.mobileNumber));
       
       periodMobiles.forEach(m => {
          if (existingSet.has(m)) returningCustomers++;
          else newCustomers++;
       });
    }

    // H. Sales Forecast (Only if current month is selected)
    let forecast = null;
    const today = new Date();
    const currentMonthStr = (today.getMonth() + 1).toString().padStart(2, '0');
    const isCurrentMonth = selectedMonths && selectedMonths.includes(currentMonthStr) && year === today.getFullYear().toString();
    
    if (isCurrentMonth) {
       const dayOfMonth = today.getDate();
       const daysInMonth = new Date(year, today.getMonth() + 1, 0).getDate();
       if (dayOfMonth < daysInMonth) {
          // Linear Projection
          const avgDaily = totalSales / dayOfMonth;
          forecast = Math.round(avgDaily * daysInMonth);
       }
    }

    return { 
      success: true, 
      data: {
        yearlyStats,
        period: {
          totalSales,
          totalQty,
          totalDiscount,
          billCount,
          aov,
          prevTotal,
          growthPct
        },
        peakHours,
        ticketDist,
        trendData,
        dayWiseData,
        pricePerformance,
        categoryPerformance,
        workerPerformance,
        loyalty: { new: newCustomers, returning: returningCustomers },
        forecast
      }
    };

  } catch (error) {
    console.error('Advanced Dashboard Error:', error);
    return { success: false, error: error.message };
  }
};
