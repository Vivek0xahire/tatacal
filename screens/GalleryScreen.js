import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Alert,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { getCategories, addCategory, deleteCategory, updateCategory } from '../utils/galleryDatabase';
import { COLORS, SPACING, SIZES, SHADOWS } from '../constants/theme';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - (SPACING.base * 3)) / 2;

// Icon & Color options
const ICON_OPTIONS = [
  '👗', '👚', '🎀', '🌸', '👸', '💃', '🌺',
  '👔', '🧥', '👖', '🩱', '🧣', '🎩', '👑',
  '💍', '👠', '🥿', '👢', '🧢', '🎊', '✨',
  '🌟', '💎', '🎁', '🛍️', '📦', '🎨', '🌈'
];

const COLOR_OPTIONS = [
  '#FF6B9D', '#C44569', '#FEA47F', '#F97F51',
  '#25CCF7', '#EAB543', '#55E6C1', '#667eea',
  '#764ba2', '#f093fb', '#4facfe', '#43e97b',
  '#fa709a', '#fee140', '#30cfd0', '#a8edea'
];

export default function GalleryScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  
  const [categoryName, setCategoryName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('📦');
  const [selectedColor, setSelectedColor] = useState('#667eea');

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    setLoading(true);
    const result = await getCategories();
    if (result.success) {
      setCategories(result.categories);
    }
    setLoading(false);
  };

  const handleCategoryPress = (category) => {
    navigation.navigate('GalleryItems', { 
      categoryId: category.id, 
      categoryName: category.name,
      categoryColor: category.color 
    });
  };

  const openAddModal = () => {
    setEditingCategory(null);
    setCategoryName('');
    setSelectedIcon('📦');
    setSelectedColor('#667eea');
    setShowModal(true);
  };

  const openEditModal = (category) => {
    setEditingCategory(category);
    setCategoryName(category.name);
    setSelectedIcon(category.icon || '📦');
    setSelectedColor(category.color || '#667eea');
    setShowModal(true);
  };

  const handleSaveCategory = async () => {
    if (!categoryName.trim()) {
      return Alert.alert('Error', 'Please enter category name');
    }

    let result;
    if (editingCategory) {
      result = await updateCategory(editingCategory.id, categoryName.trim(), selectedIcon, selectedColor);
    } else {
      result = await addCategory(categoryName.trim(), selectedIcon, selectedColor);
    }

    if (result.success) {
      setShowModal(false);
      loadCategories();
    } else {
      Alert.alert('Error', result.error);
    }
  };

  const handleDeleteCategory = (category) => {
    Alert.alert(
      'Delete Category',
      `Delete "${category.name}"? All items will be lost.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: async () => {
            const result = await deleteCategory(category.id);
            if (result.success) loadCategories();
            else Alert.alert('Error', result.error);
          }
        }
      ]
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={hitSlop}>
          <Text style={styles.backBtn}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>✨ Gallery</Text>
        <View style={{ width: 60 }} />
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading categories...</Text>
        </View>
      ) : (
        <ScrollView 
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.categoriesGrid}>
            {categories.map((category) => (
              <CategoryCard
                key={category.id}
                category={category}
                onPress={() => handleCategoryPress(category)}
                onEdit={() => openEditModal(category)}
                onDelete={() => handleDeleteCategory(category)}
              />
            ))}

            {/* Add Category Card */}
            <TouchableOpacity 
              style={styles.addCard}
              onPress={openAddModal}
              activeOpacity={0.7}
            >
              <View style={styles.addCardContent}>
                <Text style={styles.addIcon}>➕</Text>
                <Text style={styles.addText}>Add Category</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Empty State */}
          {categories.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>📁</Text>
              <Text style={styles.emptyTitle}>No Categories Yet</Text>
              <Text style={styles.emptyText}>Create your first category to organize designs</Text>
              <AppButton
                title="+ Create Category"
                onPress={openAddModal}
                style={{ marginTop: SPACING.lg }}
              />
            </View>
          )}
        </ScrollView>
      )}

      {/* Floating Action Button */}
      <TouchableOpacity 
        style={[styles.fab, { bottom: insets.bottom + SPACING.lg }]}
        onPress={openAddModal}
        activeOpacity={0.9}
      >
        <Text style={styles.fabIcon}>➕</Text>
      </TouchableOpacity>

      {/* Add/Edit Modal */}
      <Modal visible={showModal} animationType="slide" transparent={true} onRequestClose={() => setShowModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{editingCategory ? 'Edit Category' : 'Add Category'}</Text>

            <AppInput placeholder="Category Name (e.g. Saree)" value={categoryName} onChangeText={setCategoryName} />

            <Text style={styles.sectionLabel}>Select Icon</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.iconScroll}>
              {ICON_OPTIONS.map((icon) => (
                <TouchableOpacity
                  key={icon}
                  style={[styles.iconOption, selectedIcon === icon && styles.iconSelected]}
                  onPress={() => setSelectedIcon(icon)}
                  hitSlop={smallHitSlop}
                >
                  <Text style={styles.iconEmoji}>{icon}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.sectionLabel}>Select Color</Text>
            <View style={styles.colorGrid}>
              {COLOR_OPTIONS.map((color) => (
                <TouchableOpacity
                  key={color}
                  style={[styles.colorOption, { backgroundColor: color }, selectedColor === color && styles.colorSelected]}
                  onPress={() => setSelectedColor(color)}
                  hitSlop={smallHitSlop}
                >
                  {selectedColor === color && <Text style={styles.checkMark}>✓</Text>}
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.previewSection}>
              <Text style={styles.sectionLabel}>Preview</Text>
              <LinearGradient
                colors={[selectedColor, adjustColor(selectedColor, -30)]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.previewCard}
              >
                <Text style={styles.previewIcon}>{selectedIcon}</Text>
                <Text style={styles.previewName}>{categoryName || 'Category Name'}</Text>
              </LinearGradient>
            </View>

            <View style={styles.modalActions}>
              <AppButton
                title="Cancel"
                variant="outline"
                onPress={() => setShowModal(false)}
                style={{ flex: 1, marginRight: SPACING.sm }}
              />
              <AppButton
                title={editingCategory ? 'Update' : 'Add'}
                onPress={handleSaveCategory}
                style={{ flex: 1, marginLeft: SPACING.sm }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const CategoryCard = ({ category, onPress, onEdit, onDelete }) => {
  const [showActions, setShowActions] = useState(false);
  const gradientColors = [category.color || '#667eea', adjustColor(category.color || '#667eea', -30)];

  return (
    <TouchableOpacity
      style={styles.categoryCard}
      onPress={onPress}
      onLongPress={() => setShowActions(!showActions)}
      activeOpacity={0.8}
    >
      <LinearGradient colors={gradientColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradientCard}>
        <Text style={styles.categoryIcon}>{category.icon || '📦'}</Text>
        <Text style={styles.categoryName} numberOfLines={2}>{category.name}</Text>
        
        {showActions ? (
          <View style={styles.actionButtons}>
            <TouchableOpacity style={styles.actionBtn} onPress={(e) => { e.stopPropagation(); setShowActions(false); onEdit(); }} hitSlop={smallHitSlop}>
              <Text style={styles.actionText}>✏️</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: 'rgba(255,68,68,0.3)' }]} onPress={(e) => { e.stopPropagation(); setShowActions(false); onDelete(); }} hitSlop={smallHitSlop}>
              <Text style={styles.actionText}>🗑️</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.arrowBadge}>
            <Text style={styles.arrowIcon}>→</Text>
          </View>
        )}
      </LinearGradient>
    </TouchableOpacity>
  );
};

const adjustColor = (color, amount) => {
  const clamp = (val) => Math.min(Math.max(val, 0), 255);
  const num = parseInt(color.replace('#', ''), 16);
  const r = clamp((num >> 16) + amount);
  const g = clamp(((num >> 8) & 0x00FF) + amount);
  const b = clamp((num & 0x0000FF) + amount);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
};

const hitSlop = { top: 12, bottom: 12, left: 12, right: 12 };
const smallHitSlop = { top: 8, bottom: 8, left: 8, right: 8 };

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: SPACING.base, 
    paddingVertical: SPACING.base, 
    backgroundColor: COLORS.surface, 
    borderBottomWidth: 1, 
    borderBottomColor: COLORS.border 
  },
  backBtn: { fontSize: 16, color: COLORS.primary, fontWeight: '600' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  loadingText: { marginTop: SPACING.md, fontSize: 14, color: COLORS.textSecondary },
  scrollContent: { padding: SPACING.base },
  categoriesGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  categoryCard: { width: CARD_WIDTH, height: CARD_WIDTH * 1.2, marginBottom: SPACING.base, borderRadius: 20, overflow: 'hidden', ...SHADOWS.large },
  gradientCard: { flex: 1, padding: SPACING.lg, justifyContent: 'space-between' },
  categoryIcon: { fontSize: 48, marginBottom: SPACING.sm },
  categoryName: { fontSize: 18, fontWeight: '700', color: '#fff', textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  actionButtons: { position: 'absolute', bottom: SPACING.base, right: SPACING.base, flexDirection: 'row', gap: SPACING.sm },
  actionBtn: { width: SIZES.buttonHeightSmall, height: SIZES.buttonHeightSmall, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' },
  actionText: { fontSize: 18 },
  arrowBadge: { position: 'absolute', bottom: SPACING.base, right: SPACING.base, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' },
  arrowIcon: { fontSize: 16, color: '#fff', fontWeight: 'bold' },
  addCard: { width: CARD_WIDTH, height: CARD_WIDTH * 1.2, marginBottom: SPACING.base, borderRadius: 20, backgroundColor: COLORS.surface, borderWidth: 2, borderColor: COLORS.border, borderStyle: 'dashed' },
  addCardContent: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  addIcon: { fontSize: 40, marginBottom: SPACING.sm, color: COLORS.textSecondary },
  addText: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  emptyState: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: SPACING.xl },
  emptyIcon: { fontSize: 64, marginBottom: SPACING.base },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: SPACING.sm },
  emptyText: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 22 },
  fab: { position: 'absolute', right: SPACING.lg, width: 60, height: 60, borderRadius: 30, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', ...SHADOWS.large },
  fabIcon: { fontSize: 28, color: '#fff' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: SPACING.lg },
  modalContent: { backgroundColor: COLORS.surface, borderRadius: 20, padding: SPACING.xl, maxHeight: '90%' },
  modalTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text, marginBottom: SPACING.lg },
  sectionLabel: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginTop: SPACING.base, marginBottom: SPACING.md },
  iconScroll: { marginBottom: SPACING.sm },
  iconOption: { width: 50, height: 50, borderRadius: 12, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center', marginRight: SPACING.md, borderWidth: 2, borderColor: 'transparent' },
  iconSelected: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  iconEmoji: { fontSize: 28 },
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  colorOption: { width: SIZES.touchTarget, height: SIZES.touchTarget, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'transparent' },
  colorSelected: { borderColor: '#fff', ...SHADOWS.medium },
  checkMark: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  previewSection: { marginTop: SPACING.sm },
  previewCard: { height: 120, borderRadius: 16, padding: SPACING.base, justifyContent: 'center', alignItems: 'center' },
  previewIcon: { fontSize: 40, marginBottom: SPACING.sm },
  previewName: { fontSize: 16, fontWeight: '700', color: '#fff' },
  modalActions: { flexDirection: 'row', marginTop: SPACING.lg },
});
