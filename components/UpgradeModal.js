import React, { useEffect, useState } from 'react';
import {
  View, Text, Modal, TouchableOpacity, StyleSheet,
  Animated, Share, Linking
} from 'react-native';
import { getAdminWhatsAppNumber } from '../utils/adminContact';
import { getShopDataLocal } from '../utils/shopStorage';

/**
 * UpgradeModal — A share bottom sheet for Upgrade Now button.
 *
 * Props:
 *   visible     (bool)    — whether modal is shown
 *   featureName (string)  — e.g. 'Pre-Orders & Bookings'
 *   onClose     (func)    — called when modal is dismissed
 */
export default function UpgradeModal({ visible, featureName = 'this feature', onClose }) {
  const [slideAnim] = useState(new Animated.Value(400));
  const [shopName, setShopName] = useState('');
  const [shopMobile, setShopMobile] = useState('');
  const [adminPhone, setAdminPhone] = useState('919898399814');

  useEffect(() => {
    if (visible) {
      // Animate in
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 80,
        friction: 12,
      }).start();

      // Load shop info + admin contact
      (async () => {
        try {
          const profile = await getShopDataLocal();
          if (profile?.shopName) setShopName(profile.shopName);
          if (profile?.mobileNumber) setShopMobile(profile.mobileNumber);
        } catch {}
        try {
          const phone = await getAdminWhatsAppNumber();
          setAdminPhone(phone);
        } catch {}
      })();
    } else {
      // Reset slide
      slideAnim.setValue(400);
    }
  }, [visible]);

  const close = () => {
    Animated.timing(slideAnim, {
      toValue: 400,
      duration: 220,
      useNativeDriver: true,
    }).start(() => onClose && onClose());
  };

  const buildMessage = () => {
    const shop = shopName ? `*${shopName}*` : 'Ek shop';
    const mobile = shopMobile ? ` (${shopMobile})` : '';
    return `🔔 *Upgrade Request*\n\n${shop}${mobile} ne "${featureName}" feature ke liye subscription upgrade karne ki request ki hai.\n\nKripya unhe call karein! 🙏`;
  };

  const handleWhatsApp = async () => {
    const msg = encodeURIComponent(buildMessage());
    Linking.openURL(`whatsapp://send?phone=${adminPhone}&text=${msg}`);
    close();
  };

  const handleNativeShare = async () => {
    try {
      await Share.share({
        message: buildMessage(),
        title: 'SmartBill Upgrade Request',
      });
    } catch {}
    close();
  };

  if (!visible) return null;

  return (
    <Modal transparent animationType="none" visible={visible} onRequestClose={close}>
      {/* Backdrop */}
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={close} />

      {/* Bottom Sheet */}
      <Animated.View style={[styles.sheet, { transform: [{ translateY: slideAnim }] }]}>
        {/* Handle Bar */}
        <View style={styles.handleBar} />

        {/* Header */}
        <View style={styles.lockIcon}>
          <Text style={{ fontSize: 44 }}>🔓</Text>
        </View>
        <Text style={styles.title}>Upgrade Required</Text>
        <Text style={styles.featureTag}>{featureName}</Text>
        <Text style={styles.subtitle}>
          Is feature ko unlock karne ke liye admin se contact karein. Neeche wale button se seedha message bhej sakte hain!
        </Text>

        {/* Message Preview */}
        <View style={styles.previewBox}>
          <Text style={styles.previewLabel}>📩 Message Preview</Text>
          <Text style={styles.previewText}>{buildMessage()}</Text>
        </View>

        {/* Share Options */}
        <TouchableOpacity style={styles.whatsappBtn} onPress={handleWhatsApp}>
          <Text style={styles.waIcon}>💬</Text>
          <View>
            <Text style={styles.whatsappBtnText}>Message Admin on WhatsApp</Text>
            <Text style={styles.whatsappBtnSub}>Admin ko seedha WhatsApp pe bhejein</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.shareBtn} onPress={handleNativeShare}>
          <Text style={{ fontSize: 20, marginRight: 10 }}>📤</Text>
          <Text style={styles.shareBtnText}>Share via Other App</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelBtn} onPress={close}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingBottom: 36,
    paddingTop: 12,
    elevation: 20,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 16,
  },
  handleBar: {
    width: 42,
    height: 5,
    backgroundColor: '#e2e8f0',
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 16,
  },
  lockIcon: {
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1e293b',
    textAlign: 'center',
    marginBottom: 6,
  },
  featureTag: {
    alignSelf: 'center',
    backgroundColor: '#ede9fe',
    color: '#7c3aed',
    fontWeight: '700',
    fontSize: 13,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 20,
    marginBottom: 10,
    overflow: 'hidden',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
  },
  previewBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  previewLabel: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  previewText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
  },
  whatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#25D366',
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    elevation: 3,
  },
  waIcon: { fontSize: 26, marginRight: 12 },
  whatsappBtnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  whatsappBtnSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 2 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  shareBtnText: { color: '#475569', fontWeight: '700', fontSize: 15 },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  cancelText: { color: '#94a3b8', fontWeight: '600', fontSize: 15 },
});
