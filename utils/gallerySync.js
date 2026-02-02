import { db, collection, getDocs, addDoc, doc, setDoc, getDoc, deleteDoc } from './firebaseConfig';
import { 
  uploadImageToFirebase, 
  downloadImageFromFirebase, 
  deleteImageFromFirebase,
  generateStorageFilename,
  getStoragePathFromUrl
} from './firebaseStorage';
import { getItemsByCategory, getSubPhotos } from './galleryDatabase';

const GALLERY_ITEMS_COLLECTION = 'gallery_items';
const GALLERY_SUB_PHOTOS_COLLECTION = 'gallery_sub_photos';

/**
 * Sync Gallery Items with Firebase Storage
 * Upload local images to Firebase and update Firestore with download URLs
 */
export const syncGalleryToFirebase = async (categoryId) => {
  try {
    const result = await getItemsByCategory(categoryId);
    if (!result.success) {
      return { success: false, error: 'Failed to fetch local items' };
    }

    const items = result.items;
    let uploadedCount = 0;

    for (const item of items) {
      try {
        let mainPhotoUrl = item.main_photo;

        // Upload main photo if it's a local URI
        if (mainPhotoUrl && !mainPhotoUrl.startsWith('http')) {
          const storagePath = generateStorageFilename('gallery', 'jpg');
          const uploadResult = await uploadImageToFirebase(mainPhotoUrl, storagePath);
          
          if (uploadResult.success) {
            mainPhotoUrl = uploadResult.downloadUrl;
          }
        }

        // Prepare item data for Firestore
        const itemData = {
          categoryId: item.category_id,
          title: item.title,
          price: item.price,
          mainPhoto: mainPhotoUrl,
          description: item.description || '',
          isFeatured: item.is_featured || 0,
          createdAt: item.created_at,
          localId: item.id,
        };

        // Upload to Firestore (use localId as document ID for consistency)
        await setDoc(doc(db, GALLERY_ITEMS_COLLECTION, `item_${item.id}`), itemData);

        // Sync sub-photos
        await syncSubPhotosToFirebase(item.id);

        uploadedCount++;
      } catch (error) {
        console.error(`Error syncing item ${item.id}:`, error);
      }
    }

    return { success: true, uploadedCount };
  } catch (error) {
    console.error('Gallery Sync Error:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Sync Sub-Photos to Firebase
 */
const syncSubPhotosToFirebase = async (itemId) => {
  try {
    const result = await getSubPhotos(itemId);
    if (!result.success) return;

    const photos = result.photos;

    for (const photo of photos) {
      try {
        let photoUrl = photo.photo_uri;

        // Upload if local URI
        if (photoUrl && !photoUrl.startsWith('http')) {
          const storagePath = generateStorageFilename('gallery_sub', 'jpg');
          const uploadResult = await uploadImageToFirebase(photoUrl, storagePath);
          
          if (uploadResult.success) {
            photoUrl = uploadResult.downloadUrl;
          }
        }

        const photoData = {
          itemId: photo.item_id,
          photoUri: photoUrl,
          caption: photo.caption || '',
          sortOrder: photo.sort_order || 0,
          createdAt: photo.created_at,
          localId: photo.id,
        };

        await setDoc(doc(db, GALLERY_SUB_PHOTOS_COLLECTION, `photo_${photo.id}`), photoData);
      } catch (error) {
        console.error(`Error syncing sub-photo ${photo.id}:`, error);
      }
    }
  } catch (error) {
    console.error('Sub-photos sync error:', error);
  }
};

/**
 * Download Gallery Items from Firebase
 * Download images from Firebase Storage and save to local cache
 */
export const downloadGalleryFromFirebase = async (categoryId) => {
  try {
    const querySnapshot = await getDocs(collection(db, GALLERY_ITEMS_COLLECTION));
    const items = [];

    for (const docSnap of querySnapshot.docs) {
      const data = docSnap.data();
      
      // Filter by category
      if (data.categoryId !== categoryId) continue;

      let localPhotoUri = data.mainPhoto;

      // Download image if it's a Firebase URL
      if (localPhotoUri && localPhotoUri.startsWith('http')) {
        const filename = `gallery_${docSnap.id}.jpg`;
        const downloadResult = await downloadImageFromFirebase(localPhotoUri, filename);
        
        if (downloadResult.success) {
          localPhotoUri = downloadResult.localUri;
        }
      }

      items.push({
        id: docSnap.id,
        categoryId: data.categoryId,
        title: data.title,
        price: data.price,
        mainPhoto: localPhotoUri,
        description: data.description,
        isFeatured: data.isFeatured,
        createdAt: data.createdAt,
      });
    }

    return { success: true, items };
  } catch (error) {
    console.error('Gallery Download Error:', error);
    return { success: false, error: error.message, items: [] };
  }
};

/**
 * Delete Gallery Item from Firebase Storage
 */
export const deleteGalleryFromFirebase = async (itemId) => {
  try {
    // Get item data to find storage path
    const docRef = doc(db, GALLERY_ITEMS_COLLECTION, `item_${itemId}`);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      
      // Delete main photo from storage
      if (data.mainPhoto && data.mainPhoto.startsWith('http')) {
        const storagePath = getStoragePathFromUrl(data.mainPhoto);
        if (storagePath) {
          await deleteImageFromFirebase(storagePath);
        }
      }

      // Delete sub-photos
      const subPhotosSnapshot = await getDocs(collection(db, GALLERY_SUB_PHOTOS_COLLECTION));
      for (const subDoc of subPhotosSnapshot.docs) {
        const subData = subDoc.data();
        if (subData.itemId === itemId) {
          if (subData.photoUri && subData.photoUri.startsWith('http')) {
            const storagePath = getStoragePathFromUrl(subData.photoUri);
            if (storagePath) {
              await deleteImageFromFirebase(storagePath);
            }
          }
          await deleteDoc(doc(db, GALLERY_SUB_PHOTOS_COLLECTION, subDoc.id));
        }
      }

      // Delete Firestore document
      await deleteDoc(docRef);
    }

    return { success: true };
  } catch (error) {
    console.error('Gallery Delete Error:', error);
    return { success: false, error: error.message };
  }
};
