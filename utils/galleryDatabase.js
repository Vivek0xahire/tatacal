import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('bills.db');

// Initialize Gallery Tables
export const initGalleryTables = () => {
  try {
    // Categories Table
    db.execSync(`
      CREATE TABLE IF NOT EXISTS gallery_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        icon TEXT,
        color TEXT,
        sort_order INTEGER DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Gallery Items Table (Main Photos)
    db.execSync(`
      CREATE TABLE IF NOT EXISTS gallery_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER NOT NULL,
        title TEXT,
        price REAL,
        main_photo TEXT NOT NULL,
        description TEXT,
        is_featured INTEGER DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES gallery_categories(id) ON DELETE CASCADE
      );
    `);

    // Sub-Photos Table
    db.execSync(`
      CREATE TABLE IF NOT EXISTS gallery_sub_photos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER NOT NULL,
        photo_uri TEXT NOT NULL,
        caption TEXT,
        sort_order INTEGER DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (item_id) REFERENCES gallery_items(id) ON DELETE CASCADE
      );
    `);

    // Insert default categories if table is empty
    const count = db.getFirstSync('SELECT COUNT(*) as count FROM gallery_categories');
    if (count.count === 0) {
      const defaultCategories = [
        { name: 'Kurti', icon: '👗', color: '#FF6B9D' },
        { name: 'Short Kurti', icon: '👚', color: '#C44569' },
        { name: 'Lehnga', icon: '🎀', color: '#FEA47F' },
        { name: 'Blouse', icon: '🌸', color: '#F97F51' },
        { name: 'Frock', icon: '👸', color: '#25CCF7' },
        { name: 'Gown', icon: '💃', color: '#EAB543' },
        { name: 'Chaniya Choli', icon: '🌺', color: '#55E6C1' },
      ];

      defaultCategories.forEach((cat, index) => {
        db.runSync(
          'INSERT INTO gallery_categories (name, icon, color, sort_order) VALUES (?, ?, ?, ?)',
          [cat.name, cat.icon, cat.color, index]
        );
      });
    }

    return { success: true };
  } catch (error) {
    console.error('Gallery DB Init Error:', error);
    return { success: false, error: error.message };
  }
};

// ==================== CATEGORIES ====================

export const getCategories = () => {
  try {
    const categories = db.getAllSync(
      'SELECT * FROM gallery_categories ORDER BY sort_order, name'
    );
    return { success: true, categories };
  } catch (error) {
    return { success: false, error: error.message, categories: [] };
  }
};

export const addCategory = (name, icon = '📦', color = '#667eea') => {
  try {
    const result = db.runSync(
      'INSERT INTO gallery_categories (name, icon, color) VALUES (?, ?, ?)',
      [name, icon, color]
    );
    return { success: true, id: result.lastInsertRowId };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const deleteCategory = (id) => {
  try {
    db.runSync('DELETE FROM gallery_categories WHERE id = ?', [id]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const updateCategory = (id, name, icon, color) => {
  try {
    db.runSync(
      'UPDATE gallery_categories SET name = ?, icon = ?, color = ? WHERE id = ?',
      [name, icon, color, id]
    );
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};


// ==================== GALLERY ITEMS ====================

export const getItemsByCategory = (categoryId) => {
  try {
    const items = db.getAllSync(
      `SELECT gi.*, 
              (SELECT COUNT(*) FROM gallery_sub_photos WHERE item_id = gi.id) as sub_photo_count
       FROM gallery_items gi 
       WHERE category_id = ? 
       ORDER BY is_featured DESC, created_at DESC`,
      [categoryId]
    );
    return { success: true, items };
  } catch (error) {
    return { success: false, error: error.message, items: [] };
  }
};

export const addGalleryItem = (categoryId, title, price, mainPhoto, description = '') => {
  try {
    const result = db.runSync(
      'INSERT INTO gallery_items (category_id, title, price, main_photo, description) VALUES (?, ?, ?, ?, ?)',
      [categoryId, title, price, mainPhoto, description]
    );
    return { success: true, id: result.lastInsertRowId };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const deleteGalleryItem = (id) => {
  try {
    db.runSync('DELETE FROM gallery_items WHERE id = ?', [id]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const updateGalleryItem = (id, title, price, mainPhoto, description = '') => {
  try {
    db.runSync(
      'UPDATE gallery_items SET title = ?, price = ?, main_photo = ?, description = ? WHERE id = ?',
      [title, price, mainPhoto, description, id]
    );
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};


// ==================== SUB-PHOTOS ====================

export const getSubPhotos = (itemId) => {
  try {
    const photos = db.getAllSync(
      'SELECT * FROM gallery_sub_photos WHERE item_id = ? ORDER BY sort_order, id',
      [itemId]
    );
    return { success: true, photos };
  } catch (error) {
    return { success: false, error: error.message, photos: [] };
  }
};

export const addSubPhoto = (itemId, photoUri, caption = '') => {
  try {
    const result = db.runSync(
      'INSERT INTO gallery_sub_photos (item_id, photo_uri, caption) VALUES (?, ?, ?)',
      [itemId, photoUri, caption]
    );
    return { success: true, id: result.lastInsertRowId };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const deleteSubPhoto = (id) => {
  try {
    db.runSync('DELETE FROM gallery_sub_photos WHERE id = ?', [id]);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};
