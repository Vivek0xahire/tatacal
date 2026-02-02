import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Image,
  Alert,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ImageView from 'react-native-image-viewing';
import * as ImagePicker from 'expo-image-picker';
import { getSubPhotos, addSubPhoto, deleteSubPhoto } from '../utils/galleryDatabase';
import { optimizeImage, optimizeImages } from '../utils/imageOptimizer';
import { COLORS } from '../constants/theme';
import AppButton from '../components/AppButton';

const { width } = Dimensions.get('window');

export default function GalleryDetailScreen({ route, navigation }) {
  const { item, categoryColor } = route.params;
  const insets = useSafeAreaInsets();
  
  const [subPhotos, setSubPhotos] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showImageViewer, setShowImageViewer] = useState(false);

  useEffect(() => {
    loadSubPhotos();
  }, []);

  const loadSubPhotos = async () => {
    const result = await getSubPhotos(item.id);
    if (result.success) {
      setSubPhotos(result.photos);
    }
  };

  const handleAddPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        selectionLimit: 5,
        quality: 0.6, // Reduced from 0.8
        exif: false, // Remove EXIF metadata
      });

      if (!result.canceled) {
        // Optimize all selected images
        const imageUris = result.assets.map(asset => asset.uri);
        const optimizedUris = await optimizeImages(imageUris, {
          maxWidth: 1080,
          quality: 0.6,
        });

        // Save optimized images
        for (const uri of optimizedUris) {
          await addSubPhoto(item.id, uri);
        }
        loadSubPhotos();
      }
    } catch (error) {
      Alert.alert('Error', 'Could not add photos');
    }
  };

  const handleDeletePhoto = (photoId) => {
    Alert.alert(
      'Delete Photo',
      'Remove this photo?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const result = await deleteSubPhoto(photoId);
            if (result.success) loadSubPhotos();
          }
        }
      ]
    );
  };

  const handleShare = () => {
    const msg = `✨ ${item.title || 'New Design'}\n\n💰 Price: ₹${item.price}\n\n${item.description || ''}`;
    
    Alert.prompt(
      'Share via WhatsApp',
      'Enter customer mobile number (10 digits):',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Share',
          onPress: (phone) => {
            if (phone && phone.length >= 10) {
              const cleanPhone = phone.replace(/\D/g, '');
              const fullPhone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
              Linking.openURL(`whatsapp://send?phone=${fullPhone}&text=${encodeURIComponent(msg)}`);
            } else {
              Linking.openURL(`whatsapp://send?text=${encodeURIComponent(msg)}`);
            }
          }
        }
      ],
      'plain-text'
    );
  };

  // All photos (main + sub)
  const allPhotos = [
    { uri: item.main_photo },
    ...subPhotos.map(p => ({ uri: p.photo_uri }))
  ];

  const thumbnails = [
    { id: 'main', uri: item.main_photo },
    ...subPhotos.map(p => ({ id: p.id, uri: p.photo_uri }))
  ];

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity 
          style={styles.iconBtn}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.iconText}>✕</Text>
        </TouchableOpacity>
        
        <View style={styles.topRight}>
          <TouchableOpacity 
            style={styles.iconBtn}
            onPress={handleShare}
          >
            <Text style={styles.iconText}>📤</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Content */}
      <ScrollView 
        style={styles.scrollContent}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Photo Gallery with Thumbnails */}
        <View style={styles.gallerySection}>
          <TouchableOpacity
            onPress={() => setShowImageViewer(true)}
            activeOpacity={0.9}
          >
            <Image
              source={{ uri: allPhotos[currentIndex].uri }}
              style={styles.mainImage}
              resizeMode="cover"
            />
            <View style={styles.zoomHint}>
              <Text style={styles.zoomHintText}>Tap to zoom 🔍</Text>
            </View>
          </TouchableOpacity>

          {/* Photo Counter */}
          <View style={styles.photoCounter}>
            <Text style={styles.counterText}>
              {currentIndex + 1} / {allPhotos.length}
            </Text>
          </View>

          {/* Thumbnails */}
          {thumbnails.length > 1 && (
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              style={styles.thumbnailScroll}
            >
              {thumbnails.map((photo, index) => (
                <TouchableOpacity
                  key={photo.id}
                  style={[
                    styles.thumbnail,
                    currentIndex === index && styles.thumbnailActive
                  ]}
                  onPress={() => setCurrentIndex(index)}
                >
                  <Image
                    source={{ uri: photo.uri }}
                    style={styles.thumbnailImage}
                    resizeMode="cover"
                  />
                  {index > 0 && (
                    <TouchableOpacity
                      style={styles.thumbnailDelete}
                      onPress={() => handleDeletePhoto(photo.id)}
                    >
                      <Text style={styles.thumbnailDeleteText}>✕</Text>
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        {/* Item Details */}
        <View style={styles.detailsSection}>
          <Text style={styles.itemTitle}>{item.title || 'Untitled Design'}</Text>
          
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Price:</Text>
            <Text style={[styles.priceValue, { color: categoryColor || COLORS.primary }]}>
              ₹{item.price?.toFixed(0)}
            </Text>
          </View>
          
          {item.description && (
            <Text style={styles.description}>{item.description}</Text>
          )}

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <AppButton
              title="📷 Add Photos"
              variant="outline"
              onPress={handleAddPhoto}
              style={{ flex: 1, marginRight: 8 }}
            />
            <AppButton
              title="💬 Share"
              onPress={handleShare}
              style={{ flex: 1, marginLeft: 8 }}
            />
          </View>
        </View>
      </ScrollView>

      {/* Full Screen Zoom Modal */}
      <ImageView
        images={allPhotos}
        imageIndex={currentIndex}
        visible={showImageViewer}
        onRequestClose={() => setShowImageViewer(false)}
        onImageIndexChange={setCurrentIndex}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    zIndex: 10,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
    paddingBottom: 8,
  },
  topRight: {
    flexDirection: 'row',
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f8f9fa',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  iconText: {
    fontSize: 20,
    color: COLORS.text,
  },
  scrollContent: {
    flex: 1,
    marginTop: 60,
  },
  gallerySection: {
    backgroundColor: '#f8f9fa',
    paddingVertical: 20,
  },
  mainImage: {
    width: width,
    height: width * 1.3,
    backgroundColor: '#e9ecef',
  },
  zoomHint: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  zoomHintText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  photoCounter: {
    alignItems: 'center',
    marginVertical: 12,
  },
  counterText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    elevation: 2,
  },
  thumbnailScroll: {
    paddingHorizontal: 16,
    marginTop: 8,
  },
  thumbnail: {
    width: 70,
    height: 90,
    borderRadius: 8,
    marginRight: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: '#fff',
    elevation: 2,
    position: 'relative',
  },
  thumbnailActive: {
    borderColor: COLORS.primary,
    elevation: 4,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  thumbnailDelete: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255,0,0,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnailDeleteText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  detailsSection: {
    padding: 20,
    backgroundColor: '#fff',
  },
  itemTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 12,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  priceLabel: {
    fontSize: 16,
    color: COLORS.textSecondary,
    marginRight: 8,
  },
  priceValue: {
    fontSize: 28,
    fontWeight: '800',
  },
  description: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 22,
    marginBottom: 16,
  },
  actionButtons: {
    flexDirection: 'row',
    marginTop: 20,
  },
});
