import { Linking } from 'react-native';
import { db } from '../firebaseConfig';
import { collection, query, where, getDocs } from 'firebase/firestore';

let _cachedAdminPhone = null;
let _cacheTime = 0;

/**
 * Gets the admin's WhatsApp number for Upgrade Now buttons.
 * Caches for 10 minutes to avoid repeated Firestore calls.
 * Falls back to hardcoded admin number if offline or not found.
 */
export const getAdminWhatsAppNumber = async () => {
  const FALLBACK = '919898399814';
  const CACHE_TTL = 10 * 60 * 1000; // 10 minutes

  // Return cached value if fresh
  if (_cachedAdminPhone && Date.now() - _cacheTime < CACHE_TTL) {
    return _cachedAdminPhone;
  }

  try {
    const q = query(collection(db, 'shops'), where('role', '==', 'admin'));
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      const adminData = snapshot.docs[0].data();
      if (adminData.mobileNumber) {
        let phone = adminData.mobileNumber.replace(/[^\d]/g, '');
        if (phone.length === 10) phone = '91' + phone;
        _cachedAdminPhone = phone;
        _cacheTime = Date.now();
        return phone;
      }
    }
  } catch {
    // Offline or error — fall through to fallback
  }

  return FALLBACK;
};

/**
 * Opens WhatsApp upgrade chat with admin number.
 * usage: openUpgradeWhatsApp('Pre-Orders & Bookings')
 */
export const openUpgradeWhatsApp = async (featureName = 'this feature') => {
  const phone = await getAdminWhatsAppNumber();
  const msg = encodeURIComponent(`I want to upgrade my SmartBill subscription for ${featureName}.`);
  Linking.openURL(`whatsapp://send?phone=${phone}&text=${msg}`);
};
