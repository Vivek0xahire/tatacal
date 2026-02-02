import { storage, ref, uploadBytes, getDownloadURL, deleteObject } from './firebaseConfig';
import * as FileSystem from 'expo-file-system';

/**
 * Upload image to Firebase Storage
 * @param {string} localUri - Local file URI
 * @param {string} path - Storage path (e.g., 'gallery/123.jpg' or 'preorders/456.jpg')
 * @returns {Promise<{success: boolean, downloadUrl?: string, error?: string}>}
 */
export const uploadImageToFirebase = async (localUri, path) => {
  try {
    if (!localUri) {
      return { success: false, error: 'No image URI provided' };
    }

    // Read file as blob
    const response = await fetch(localUri);
    const blob = await response.blob();

    // Create storage reference
    const storageRef = ref(storage, path);

    // Upload file
    await uploadBytes(storageRef, blob);

    // Get download URL
    const downloadUrl = await getDownloadURL(storageRef);

    return { success: true, downloadUrl };
  } catch (error) {
    console.error('Firebase Upload Error:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Download image from Firebase Storage to local cache
 * @param {string} downloadUrl - Firebase Storage download URL
 * @param {string} localPath - Local file path to save (e.g., 'gallery_123.jpg')
 * @returns {Promise<{success: boolean, localUri?: string, error?: string}>}
 */
export const downloadImageFromFirebase = async (downloadUrl, localPath) => {
  try {
    if (!downloadUrl) {
      return { success: false, error: 'No download URL provided' };
    }

    // Create local directory if needed
    const cacheDir = `${FileSystem.cacheDirectory}firebase_images/`;
    const dirInfo = await FileSystem.getInfoAsync(cacheDir);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(cacheDir, { intermediates: true });
    }

    const localUri = `${cacheDir}${localPath}`;

    // Check if already cached
    const fileInfo = await FileSystem.getInfoAsync(localUri);
    if (fileInfo.exists) {
      return { success: true, localUri };
    }

    // Download file
    const downloadResult = await FileSystem.downloadAsync(downloadUrl, localUri);

    if (downloadResult.status === 200) {
      return { success: true, localUri: downloadResult.uri };
    } else {
      return { success: false, error: 'Download failed' };
    }
  } catch (error) {
    console.error('Firebase Download Error:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Delete image from Firebase Storage
 * @param {string} path - Storage path
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export const deleteImageFromFirebase = async (path) => {
  try {
    if (!path) {
      return { success: true }; // Nothing to delete
    }

    const storageRef = ref(storage, path);
    await deleteObject(storageRef);

    return { success: true };
  } catch (error) {
    // Ignore if file doesn't exist
    if (error.code === 'storage/object-not-found') {
      return { success: true };
    }
    console.error('Firebase Delete Error:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Extract storage path from download URL
 * @param {string} downloadUrl - Firebase Storage download URL
 * @returns {string|null} - Storage path or null
 */
export const getStoragePathFromUrl = (downloadUrl) => {
  try {
    if (!downloadUrl || !downloadUrl.includes('firebasestorage.googleapis.com')) {
      return null;
    }

    const url = new URL(downloadUrl);
    const pathMatch = url.pathname.match(/\/o\/(.+?)\?/);
    if (pathMatch && pathMatch[1]) {
      return decodeURIComponent(pathMatch[1]);
    }
    return null;
  } catch (error) {
    return null;
  }
};

/**
 * Generate unique filename for storage
 * @param {string} prefix - Prefix (e.g., 'gallery', 'preorder')
 * @param {string} extension - File extension (e.g., 'jpg')
 * @returns {string} - Unique filename
 */
export const generateStorageFilename = (prefix, extension = 'jpg') => {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 9);
  return `${prefix}/${timestamp}_${random}.${extension}`;
};
