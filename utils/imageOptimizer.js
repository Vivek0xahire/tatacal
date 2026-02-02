import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

/**
 * Optimizes an image by resizing and compressing
 * @param {string} imageUri - Original image URI
 * @param {object} options - Optimization options
 * @returns {Promise<string>} Optimized image URI
 */
export const optimizeImage = async (imageUri, options = {}) => {
  const {
    maxWidth = 1080,
    maxHeight = 1440,
    quality = 0.6,
    format = SaveFormat.JPEG,
  } = options;

  try {
    const manipulateOptions = [];

    // Resize to maximum dimensions (maintains aspect ratio)
    manipulateOptions.push({
      resize: {
        width: maxWidth,
        // height will be auto-calculated to maintain aspect ratio
      },
    });

    // Apply optimizations
    const optimizedImage = await manipulateAsync(
      imageUri,
      manipulateOptions,
      {
        compress: quality,
        format: format,
        // Remove EXIF data to save space
        base64: false,
      }
    );

    return optimizedImage.uri;
  } catch (error) {
    console.error('Image optimization failed:', error);
    // Return original if optimization fails
    return imageUri;
  }
};

/**
 * Optimizes multiple images in batch
 * @param {string[]} imageUris - Array of image URIs
 * @param {object} options - Optimization options
 * @returns {Promise<string[]>} Array of optimized image URIs
 */
export const optimizeImages = async (imageUris, options = {}) => {
  try {
    const optimizedUris = await Promise.all(
      imageUris.map(uri => optimizeImage(uri, options))
    );
    return optimizedUris;
  } catch (error) {
    console.error('Batch image optimization failed:', error);
    return imageUris;
  }
};

/**
 * Get estimated file size reduction
 * Original: ~5MB per image
 * Optimized: ~500KB per image (90% reduction)
 */
export const getEstimatedSavings = (imageCount) => {
  const originalSize = imageCount * 5; // MB
  const optimizedSize = imageCount * 0.5; // MB
  const savings = originalSize - optimizedSize;
  const savingsPercent = (savings / originalSize) * 100;

  return {
    originalSize: originalSize.toFixed(2),
    optimizedSize: optimizedSize.toFixed(2),
    savings: savings.toFixed(2),
    savingsPercent: savingsPercent.toFixed(0),
  };
};
