import * as SQLite from 'expo-sqlite';
import uuid from 'react-native-uuid';

// Open Database
let db;
try {
  db = SQLite.openDatabaseSync('smartcal.db');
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
        firebaseId TEXT -- ID from Firebase to avoid duplicates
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
        isSynced INTEGER DEFAULT 0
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
      if (!preCols.includes('totalAmount')) {
         await db.execAsync('ALTER TABLE preorders ADD COLUMN totalAmount TEXT;');
         console.log('Added totalAmount col');
      }
      if (!preCols.includes('uuid')) {
         await db.execAsync('ALTER TABLE preorders ADD COLUMN uuid TEXT;');
         console.log('Added UUID col to preorders');
      }

      // Indexes for Performance
      await db.execAsync('CREATE INDEX IF NOT EXISTS idx_preorder_status ON preorders(status);');
      await db.execAsync('CREATE INDEX IF NOT EXISTS idx_preorder_date ON preorders(dueDate);');
    } catch (e) {
      console.log('Upgrade preorders error:', e);
    }

    console.log('Database Initialized');
  } catch (error) {
    console.error('Database Init Error:', error);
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
    
    await db.runAsync(
      'INSERT INTO upi_ids (value, label, isDefault) VALUES (?, ?, ?)',
      [value, label, isDefault]
    );
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const getUpiIds = async () => {
  try {
    const ids = await db.getAllAsync('SELECT * FROM upi_ids ORDER BY isDefault DESC, id DESC');
    return { success: true, ids };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const deleteUpiId = async (id) => {
  try {
    // Get the UPI ID first to check for firebaseId
    const upiId = await db.getFirstAsync('SELECT * FROM upi_ids WHERE id = ?', [id]);
    
    await db.runAsync('DELETE FROM upi_ids WHERE id = ?', [id]);
    
    return { success: true, firebaseId: upiId?.firebaseId };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const setDefaultUpiId = async (id) => {
  try {
    await db.runAsync('UPDATE upi_ids SET isDefault = 0'); // Reset all
    await db.runAsync('UPDATE upi_ids SET isDefault = 1 WHERE id = ?', [id]); // Set new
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
    const { clientName, items, totalQuantity, totalAmount, date, mobileNumber } = billData;
    const itemsJson = JSON.stringify(items);
    
    // Using current date ISO string if not provided
    const billDate = date || new Date().toISOString(); 
    const mobile = mobileNumber || '';
    const billUuid = billData.uuid || uuid.v4(); // Generate UUID if not provided


    try {
      await db.runAsync(
        'INSERT INTO bills (clientName, totalQuantity, totalAmount, date, items, mobileNumber, uuid) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [clientName, totalQuantity, totalAmount, billDate, itemsJson, mobile, billUuid]
      );
    } catch (insertError) {
      // Self-healing: If column missing error, add it and retry
      if (insertError.message.includes('has no column named')) {
        if (insertError.message.includes('mobileNumber')) {
          await db.execAsync('ALTER TABLE bills ADD COLUMN mobileNumber TEXT;');
        }
        if (insertError.message.includes('uuid')) {
          await db.execAsync('ALTER TABLE bills ADD COLUMN uuid TEXT;');
        }
        await db.runAsync(
          'INSERT INTO bills (clientName, totalQuantity, totalAmount, date, items, mobileNumber, uuid) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [clientName, totalQuantity, totalAmount, billDate, itemsJson, mobile, billUuid]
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
    // Filter by YYYY-MM-DD
    const result = await db.getAllAsync(
      `SELECT * FROM bills WHERE date LIKE ? ORDER BY date DESC`,
      [`${dateStr}%`]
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
    // Format Month to 'MM' (e.g., '1' -> '01')
    const formattedMonth = month.toString().padStart(2, '0');
    const searchStr = `${year}-${formattedMonth}`;

    const result = await db.getAllAsync(
      `SELECT * FROM bills WHERE date LIKE ? ORDER BY date DESC`,
      [`${searchStr}%`]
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
    const formattedMonth = month.toString().padStart(2, '0');
    const searchStr = `${year}-${formattedMonth}`;

    const result = await db.getAllAsync(
      `SELECT date, SUM(totalAmount) as sales FROM bills WHERE date LIKE ? GROUP BY DATE(date) ORDER BY date ASC`,
      [`${searchStr}%`]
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

    // Get all bills for the month
    const bills = await db.getAllAsync(
      `SELECT items FROM bills WHERE date LIKE ?`,
      [`${searchStr}%`]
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

    // Get all bills for the day
    const bills = await db.getAllAsync(
      `SELECT items FROM bills WHERE date LIKE ?`,
      [`${searchStr}%`]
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
// Get Customers with Mobile (For Marketing)
// ==========================================
export const getCustomersWithMobile = async () => {
  try {
    const result = await db.getAllAsync(
      `SELECT 
        mobileNumber, 
        MAX(clientName) as name, 
        SUM(totalAmount) as totalSpent, 
        COUNT(*) as visitCount, 
        MAX(date) as lastVisit 
      FROM bills 
      WHERE mobileNumber IS NOT NULL AND mobileNumber != '' 
      GROUP BY mobileNumber 
      ORDER BY totalSpent DESC`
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
    // Group by Client Name and Sum Amount
    const result = await db.getAllAsync(`
      SELECT 
        clientName as _id, 
        COUNT(id) as billCount, 
        SUM(totalQuantity) as totalQuantity, 
        SUM(totalAmount) as totalPurchases 
      FROM bills 
      GROUP BY clientName 
      ORDER BY totalPurchases DESC 
      LIMIT ?
    `, [limit]);

    return { success: true, topBuyers: result };
  } catch (error) {
    console.error('Top Buyers Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 5. Delete Bill
// ==========================================
// ==========================================
// 5. Delete Bill
// ==========================================
export const deleteBill = async (id) => {
  try {
    // Get the bill first to check for firebaseId
    const bill = await db.getFirstAsync('SELECT * FROM bills WHERE id = ?', [id]);
    
    await db.runAsync('DELETE FROM bills WHERE id = ?', [id]);
    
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
    const result = await db.getAllAsync('SELECT * FROM bills');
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
    const { clientName, mobileNumber, photoUri, notes, tokenNumber, dueDate, notificationId, totalAmount } = data;
    const orderDate = new Date().toISOString();
    const orderUuid = data.uuid || uuid.v4(); // Generate UUID if not provided
    
    // Self-healing: Ensure table exists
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
        dueDate TEXT,
        notificationId TEXT,
        totalAmount TEXT,
        firebaseId TEXT,
        isSynced INTEGER DEFAULT 0
      );
    `);

    const result = await db.runAsync(
      `INSERT INTO preorders (clientName, mobileNumber, photoUri, notes, tokenNumber, status, orderDate, dueDate, notificationId, totalAmount, uuid, isSynced) 
       VALUES (?, ?, ?, ?, ?, 'Pending', ?, ?, ?, ?, ?, 0)`,
      [clientName, mobileNumber, photoUri, notes, tokenNumber, orderDate, dueDate, notificationId, totalAmount, orderUuid]
    );
    return { success: true, id: result.lastInsertRowId };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const getPreOrders = async (status = 'All') => {
  try {
    let query = 'SELECT * FROM preorders ORDER BY id DESC';
    if (status !== 'All') {
      query = `SELECT * FROM preorders WHERE status = '${status}' ORDER BY id DESC`;
    }
    const orders = await db.getAllAsync(query);
    return { success: true, orders };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const updatePreOrder = async (id, data) => {
  try {
    const { clientName, mobileNumber, photoUri, notes, tokenNumber, dueDate, notificationId, totalAmount } = data;
    await db.runAsync(`
      UPDATE preorders 
      SET clientName=?, mobileNumber=?, photoUri=?, notes=?, tokenNumber=?, dueDate=?, notificationId=?, totalAmount=?, isSynced=0
      WHERE id = ?
    `, [clientName, mobileNumber, photoUri, notes, tokenNumber, dueDate, notificationId, totalAmount, id]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const completePreOrder = async (id) => {
  try {
    await db.runAsync("UPDATE preorders SET status = 'Completed', isSynced = 0 WHERE id = ?", [id]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const deletePreOrder = async (id) => {
  try {
    const order = await db.getFirstAsync('SELECT * FROM preorders WHERE id = ?', [id]);
    await db.runAsync('DELETE FROM preorders WHERE id = ?', [id]);
    return { success: true, firebaseId: order?.firebaseId };
  } catch (error) {
    console.error('Delete PreOrder Error:', error);
    return { success: false, error: error.message };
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
