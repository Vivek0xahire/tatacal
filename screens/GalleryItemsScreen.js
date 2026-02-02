import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Image,
  Alert,
  Modal,
  PanResponder,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { getItemsByCategory, addGalleryItem, deleteGalleryItem, updateGalleryItem } from '../utils/galleryDatabase';
import { optimizeImage } from '../utils/imageOptimizer';
import { COLORS, SPACING, SIZES, SHADOWS } from '../constants/theme';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';

const { width } = Dimensions.get('window');
const hitSlop = { top: 12, bottom: 12, left: 12, right: 12 };

export default function GalleryItemsScreen({ route, navigation }) {
  const { categoryId, categoryName, categoryColor } = route.params;
  const insets = useSafeAreaInsets();
  
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemTitle, setItemTitle] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  
  // View & Sort Controls
  const [gridColumns, setGridColumns] = useState(2);
  const [sortBy, setSortBy] = useState('date');

  // Swipe Gesture for Add
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        return Math.abs(gestureState.dx) > Math.abs(gestureState.dy) && Math.abs(gestureState.dx) > 30;
      },
      onPanResponderRelease: (evt, gestureState) => {
        if (gestureState.dx < -80) {
          openAddModal();
        }
      },
    })
  ).current;

  useEffect(() => {
    loadItems();
  }, []);

  const loadItems = async () => {
    setLoading(true);
    const result = await getItemsByCategory(categoryId);
    if (result.success) {
      setItems(result.items);
    }
    setLoading(false);
  };

  const getSortedItems = () => {
    const sorted = [...items];
    switch (sortBy) {
      case 'price':
        return sorted.sort((a, b) => (b.price || 0) - (a.price || 0));
      case 'name':
        return sorted.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
      case 'date':
      default:
        return sorted.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }
  };

  const handlePickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.6, // Reduced from 0.8 for storage savings
        exif: false, // Remove EXIF metadata
      });

      if (!result.canceled) {
        // Optimize image before storing
        const optimizedUri = await optimizeImage(result.assets[0].uri, {
          maxWidth: 1080,
          quality: 0.6,
        });
        setSelectedPhoto(optimizedUri);
      }
    } catch (error) {
      Alert.alert('Error', 'Could not pick image');
    }
  };

  const openAddModal = () => {
    setEditingItem(null);
    setItemTitle('');
    setItemPrice('');
    setSelectedPhoto(null);
    setShowModal(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setItemTitle(item.title || '');
    setItemPrice(item.price?.toString() || '');
    setSelectedPhoto(item.main_photo);
    setShowModal(true);
  };

  const handleSaveItem = async () => {
    if (!itemTitle || !itemPrice || !selectedPhoto) {
      return Alert.alert('Missing Info', 'Please add title, price, and photo');
    }

    let result;
    if (editingItem) {
      result = await updateGalleryItem(
        editingItem.id,
        itemTitle.trim(),
        parseFloat(itemPrice),
        selectedPhoto
      );
    } else {
      result = await addGalleryItem(
        categoryId,
        itemTitle.trim(),
        parseFloat(itemPrice),
        selectedPhoto
      );
    }

    if (result.success) {
      setShowModal(false);
      loadItems();
    } else {
      Alert.alert('Error', result.error);
    }
  };

  const handleItemPress = (item) => {
    navigation.navigate('GalleryDetail', { 
      item,
      categoryColor 
    });
  };

  const handleDeleteItem = (item) => {
    Alert.alert(
      'Delete Item',
      `Delete "${item.title || 'this item'}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const result = await deleteGalleryItem(item.id);
            if (result.success) loadItems();
          }
        }
      ]
    );
  };

  const ITEM_WIDTH = gridColumns === 1 
    ? width - 32 
    : gridColumns === 2 
      ? (width - 48) / 2 
      : (width - 56) / 3;

  const sortedItems = getSortedItems();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]} {...panResponder.panHandlers}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: categoryColor + '20' }]}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={[styles.backBtn, { color: categoryColor }]}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{categoryName}</Text>
        <TouchableOpacity onPress={openAddModal}>
          <Text style={[styles.addBtn, { color: categoryColor }]}>+ Add</Text>
        </TouchableOpacity>
      </View>

      {/* Controls Bar */}
      <View style={styles.controlsBar}>
        <View style={styles.sortButtons}>
          <TouchableOpacity
            style={[styles.sortBtn, sortBy === 'date' && styles.sortBtnActive]}
            onPress={() => setSortBy('date')}
          >
            <Text style={[styles.sortText, sortBy === 'date' && styles.sortTextActive]}>📅</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sortBtn, sortBy === 'price' && styles.sortBtnActive]}
            onPress={() => setSortBy('price')}
          >
            <Text style={[styles.sortText, sortBy === 'price' && styles.sortTextActive]}>💰</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sortBtn, sortBy === 'name' && styles.sortBtnActive]}
            onPress={() => setSortBy('name')}
          >
            <Text style={[styles.sortText, sortBy === 'name' && styles.sortTextActive]}>🔤</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.viewButtons}>
          <TouchableOpacity
            style={[styles.viewBtn, gridColumns === 2 && styles.viewBtnActive]}
            onPress={() => setGridColumns(2)}
          >
            <Text style={styles.viewIcon}>▦</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.viewBtn, gridColumns === 3 && styles.viewBtnActive]}
            onPress={() => setGridColumns(3)}
          >
            <Text style={styles.viewIcon}>▦▦</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.viewBtn, gridColumns === 1 && styles.viewBtnActive]}
            onPress={() => setGridColumns(1)}
          >
            <Text style={styles.viewIcon}>☰</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Items Grid */}
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.itemsGrid}>
          {sortedItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              width={ITEM_WIDTH}
              isListView={gridColumns === 1}
              onPress={() => handleItemPress(item)}
              onEdit={() => openEditModal(item)}
              onDelete={() => handleDeleteItem(item)}
              color={categoryColor}
            />
          ))}
        </View>

        {/* Loading State */}
        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={categoryColor || COLORS.primary} />
            <Text style={styles.loadingText}>Loading items...</Text>
          </View>
        )}

        {/* Empty State */}
        {!loading && items.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📸</Text>
            <Text style={styles.emptyTitle}>No Items Yet</Text>
            <Text style={styles.emptyText}>Add your first product design</Text>
            <View style={styles.swipeHint}>
              <Text style={styles.swipeIcon}>👈</Text>
              <Text style={styles.swipeText}>Swipe left to add item</Text>
            </View>
            <AppButton
              title="+ Add Item"
              onPress={openAddModal}
              style={{ marginTop: SPACING.lg }}
            />
          </View>
        )}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity 
        style={[styles.fab, { bottom: insets.bottom + SPACING.lg }]}
        onPress={openAddModal}
        activeOpacity={0.9}
      >
        <Text style={styles.fabIcon}>➕</Text>
      </TouchableOpacity>

      {/* Add/Edit Item Modal */}
      <Modal
        visible={showModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {editingItem ? 'Edit Item' : 'Add New Item'}
            </Text>

            <AppInput
              placeholder="Item Title (e.g. Designer Kurti)"
              value={itemTitle}
              onChangeText={setItemTitle}
            />

            <AppInput
              placeholder="Price (₹)"
              value={itemPrice}
              onChangeText={setItemPrice}
              keyboardType="numeric"
            />

            <TouchableOpacity 
              style={styles.photoPickerBtn}
              onPress={handlePickPhoto}
            >
              {selectedPhoto ? (
                <Image source={{ uri: selectedPhoto }} style={styles.previewImage} />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <Text style={styles.photoIcon}>📷</Text>
                  <Text style={styles.photoText}>Tap to {editingItem ? 'change' : 'add'} photo</Text>
                </View>
              )}
            </TouchableOpacity>

            <View style={styles.modalActions}>
              <AppButton
                title="Cancel"
                variant="outline"
                onPress={() => setShowModal(false)}
                style={{ flex: 1, marginRight: 8 }}
              />
              <AppButton
                title={editingItem ? 'Update' : 'Save'}
                onPress={handleSaveItem}
                style={{ flex: 1, marginLeft: 8 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const ItemCard = ({ item, width, isListView, onPress, onEdit, onDelete, color }) => {
  const [showActions, setShowActions] = useState(false);

  if (isListView) {
    return (
      <TouchableOpacity
        style={styles.listItem}
        onPress={onPress}
        onLongPress={() => setShowActions(!showActions)}
        activeOpacity={0.9}
      >
        <Image 
          source={{ uri: item.main_photo }} 
          style={styles.listItemImage}
          resizeMode="cover"
        />
        
        <View style={styles.listItemInfo}>
          <Text style={styles.listItemTitle} numberOfLines={2}>
            {item.title || 'Untitled'}
          </Text>
          <Text style={styles.listItemPrice}>₹{item.price?.toFixed(0)}</Text>
          {item.sub_photo_count > 0 && (
            <Text style={styles.listItemPhotos}>📷 {item.sub_photo_count} photos</Text>
          )}
        </View>

        {showActions ? (
          <View style={styles.listActions}>
            <TouchableOpacity
              style={styles.listActionBtn}
              onPress={(e) => {
                e.stopPropagation();
                setShowActions(false);
                onEdit();
              }}
            >
              <Text style={styles.actionIcon}>✏️</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.listActionBtn, { backgroundColor: '#fee' }]}
              onPress={(e) => {
                e.stopPropagation();
                setShowActions(false);
                onDelete();
              }}
            >
              <Text style={styles.actionIcon}>🗑️</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.listDeleteBtn}
            onPress={onDelete}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.deleteIcon}>⋮</Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  }

  // Grid View
  const imageHeight = width * 1.3;

  return (
    <TouchableOpacity
      style={[styles.itemCard, { width, marginBottom: 16 }]}
      onPress={onPress}
      onLongPress={() => setShowActions(!showActions)}
      activeOpacity={0.9}
    >
      <Image 
        source={{ uri: item.main_photo }} 
        style={[styles.itemImage, { height: imageHeight }]}
        resizeMode="cover"
      />
      
      <View style={styles.itemOverlay}>
        <View style={styles.itemInfo}>
          {item.title && <Text style={styles.itemTitle} numberOfLines={1}>{item.title}</Text>}
          <Text style={styles.itemPrice}>₹{item.price?.toFixed(0)}</Text>
        </View>
        
        {item.sub_photo_count > 0 && !showActions && (
          <View style={styles.photoCountBadge}>
            <Text style={styles.photoCountText}>📷 {item.sub_photo_count}</Text>
          </View>
        )}
      </View>

      {/* Action Buttons (Edit/Delete) */}
      {showActions ? (
        <View style={styles.actionButtons}>
          <TouchableOpacity 
            style={styles.actionBtn}
            onPress={(e) => {
              e.stopPropagation();
              setShowActions(false);
              onEdit();
            }}
          >
            <Text style={styles.actionText}>✏️</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.actionBtn, { backgroundColor: 'rgba(255,68,68,0.3)' }]}
            onPress={(e) => {
              e.stopPropagation();
              setShowActions(false);
              onDelete();
            }}
          >
            <Text style={styles.actionText}>🗑️</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={onDelete}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.deleteIcon}>⋮</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  backBtn: {
    fontSize: 16,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
  },
  addBtn: {
    fontSize: 16,
    fontWeight: '700',
  },
  controlsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  sortButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  sortBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f8f9fa',
  },
  sortBtnActive: {
    backgroundColor: COLORS.primary,
  },
  sortText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  sortTextActive: {
    color: '#fff',
  },
  viewButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  viewBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewBtnActive: {
    backgroundColor: COLORS.primary,
  },
  viewIcon: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  itemsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  itemCard: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#fff',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  itemImage: {
    width: '100%',
    backgroundColor: '#e9ecef',
  },
  itemOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 12,
  },
  itemInfo: {
    marginBottom: 4,
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  itemPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: '#fff',
  },
  photoCountBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 4,
  },
  photoCountText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
  actionButtons: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  actionText: {
    fontSize: 18,
  },
  deleteBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  deleteIcon: {
    fontSize: 20,
    color: COLORS.textSecondary,
    fontWeight: 'bold',
  },
  listItem: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  listItemImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#e9ecef',
  },
  listItemInfo: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
  },
  listItemTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  listItemPrice: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primary,
    marginBottom: 4,
  },
  listItemPhotos: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  listActions: {
    flexDirection: 'row',
    gap: 8,
  },
  listActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#f8f9fa',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIcon: {
    fontSize: 20,
  },
  listDeleteBtn: {
    padding: 8,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 20,
  },
  photoPickerBtn: {
    marginVertical: 16,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#dee2e6',
    borderStyle: 'dashed',
  },
  photoPlaceholder: {
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8f9fa',
  },
  photoIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  photoText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  previewImage: {
    width: '100%',
    height: 200,
  },
  modalActions: {
    flexDirection: 'row',
    marginTop: 16,
  },
});
