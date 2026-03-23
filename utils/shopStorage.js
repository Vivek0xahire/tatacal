import AsyncStorage from '@react-native-async-storage/async-storage';

const SHOP_DATA_KEY = '@shop_profile_data';

// Save all shop data to local storage
export const saveShopDataLocal = async (shopData) => {
  try {
    const jsonValue = JSON.stringify(shopData);
    await AsyncStorage.setItem(SHOP_DATA_KEY, jsonValue);
    console.log('Shop data cached locally for offline use.');
  } catch (e) {
    console.warn('Error saving shop data locally:', e);
  }
};

// Retrieve shop data from local storage
export const getShopDataLocal = async () => {
  try {
    const jsonValue = await AsyncStorage.getItem(SHOP_DATA_KEY);
    return jsonValue != null ? JSON.parse(jsonValue) : null;
  } catch (e) {
    console.warn('Error reading shop data locally:', e);
    return null;
  }
};

// Clear shop data on logout or ban
export const clearShopDataLocal = async () => {
  try {
    await AsyncStorage.removeItem(SHOP_DATA_KEY);
  } catch(e) {
    console.warn('Error clearing shop data:', e);
  }
};

// Check if subscription is expired locally
// This is used if the device starts completely offline
export const checkLocalSubscriptionStatus = async () => {
  const shopData = await getShopDataLocal();
  if (!shopData) return 'NO_DATA'; // User must connect to internet at least once

  if (shopData.role === 'admin') return 'ACTIVE'; // Admin is always active

  if (shopData.isActive === false) return 'BANNED'; 

  const [year, month, day] = shopData.subscriptionExpiryDate.split('-');
  const expiryDate = new Date(year, month - 1, day);
  const today = new Date();
  
  if (expiryDate < today) {
    return 'EXPIRED';
  }

  return 'ACTIVE';
};
