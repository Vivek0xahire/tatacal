import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Modal, TextInput, Alert, ScrollView, Switch } from 'react-native';
import { collection, onSnapshot, doc, updateDoc, setDoc, getDoc } from 'firebase/firestore';
import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut, updatePassword, signInWithEmailAndPassword } from 'firebase/auth';
import { db, auth, firebaseConfig } from '../firebaseConfig';
import { saveShopDataLocal } from '../utils/shopStorage';

// Secondary app to create/update users without logging admin out
let secondaryApp, secondaryAuth;
try {
  secondaryApp = initializeApp(firebaseConfig, 'SecondaryApp');
  secondaryAuth = getAuth(secondaryApp);
} catch {
  secondaryApp = null;
  secondaryAuth = getAuth();
}

export default function AdminDashboard({ navigation }) {
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adminProfile, setAdminProfile] = useState(null); // Admin's own profile

  // Add/Edit Shop State
  const [modalVisible, setModalVisible] = useState(false);
  const [accessModalVisible, setAccessModalVisible] = useState(false);
  const [profileModalVisible, setProfileModalVisible] = useState(false); // Admin Profile
  const [isEditing, setIsEditing] = useState(false);
  const [editShopId, setEditShopId] = useState(null);
  const [accessShopName, setAccessShopName] = useState('');

  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newShopName, setNewShopName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newExpiry, setNewExpiry] = useState('');

  // For password change when editing
  const [changePassword, setChangePassword] = useState('');
  const [editShopEmail, setEditShopEmail] = useState('');

  const [features, setFeatures] = useState({
    dashboard: true, smart: true, topBuyers: true,
    marketing: true, shareWhatsapp: true, preorders: true
  });

  // Admin own profile state
  const [adminName, setAdminName] = useState('');
  const [adminMobile, setAdminMobile] = useState('');

  const [savingShop, setSavingShop] = useState(false);

  useEffect(() => {
    // Load admin's own profile
    loadAdminProfile();

    // Listen to all shops in realtime
    const q = collection(db, 'shops');
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const list = [];
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.role !== 'admin') {
          // Auto-deactivate logic
          let shopIsActive = data.isActive;
          const expiryDate = new Date(data.subscriptionExpiryDate);
          const today = new Date();
          // Reset time part to just compare dates
          today.setHours(0, 0, 0, 0);

          if (expiryDate < today && data.isActive === true) {
            shopIsActive = false;
            // Update firebase in the background
            updateDoc(docSnap.ref, { isActive: false }).catch(e => console.log('Error auto-deactivating', e));
          }

          list.push({ id: docSnap.id, ...data, isActive: shopIsActive });
        }
      });
      setShops(list);
      setLoading(false);
    }, (err) => {
      console.log('Error loading shops:', err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loadAdminProfile = async () => {
    try {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const docSnap = await getDoc(doc(db, 'shops', uid));
      if (docSnap.exists()) {
        setAdminProfile(docSnap.data());
      }
    } catch (e) {
      console.log('Error loading admin profile:', e);
    }
  };

  const toggleShopStatus = async (id, currentStatus) => {
    try {
      await updateDoc(doc(db, 'shops', id), { isActive: !currentStatus });
    } catch (e) {
      console.log('Error updating status', e);
    }
  };

  const openAddModal = () => {
    setIsEditing(false);
    setEditShopId(null);
    setNewEmail(''); setNewPassword(''); setNewShopName(''); setNewPhone(''); setNewExpiry('');
    setChangePassword(''); setEditShopEmail('');
    setFeatures({ dashboard: true, smart: true, topBuyers: true, marketing: true, shareWhatsapp: true, preorders: true });
    setModalVisible(true);
  };

  const openEditModal = async (shop) => {
    try {
      const docSnap = await getDoc(doc(db, 'shops', shop.id));
      if (docSnap.exists()) {
        const data = docSnap.data();
        setIsEditing(true);
        setEditShopId(shop.id);
        setNewEmail(data.email || '');
        setEditShopEmail(data.email || '');
        setNewPassword('');
        setChangePassword(data.password || '');
        setNewShopName(data.shopName || '');
        setNewPhone(data.mobileNumber || '');
        setNewExpiry(data.subscriptionExpiryDate || '');
        setFeatures(data.features || { dashboard: false, smart: false, topBuyers: false, marketing: false, shareWhatsapp: false, preorders: false });
        setModalVisible(true);
      } else {
        Alert.alert('Error', 'Shop not found in database');
      }
    } catch (error) {
      console.log('Error fetching shop details:', error);
      Alert.alert('Error', 'Could not fetch shop details');
    }
  };

  const openAccessModal = async (shop) => {
    try {
      const docSnap = await getDoc(doc(db, 'shops', shop.id));
      if (docSnap.exists()) {
        const data = docSnap.data();
        setEditShopId(shop.id);
        setAccessShopName(data.shopName || data.email || 'Shop');
        setFeatures(data.features || { dashboard: false, smart: false, topBuyers: false, marketing: false, shareWhatsapp: false, preorders: false });
        setAccessModalVisible(true);
      } else {
        Alert.alert('Error', 'Shop not found in database');
      }
    } catch (error) {
      console.log('Error fetching access details:', error);
      Alert.alert('Error', 'Could not fetch shop details');
    }
  };

  const openProfileModal = () => {
    setAdminName(adminProfile?.shopName || '');
    setAdminMobile(adminProfile?.mobileNumber || '');
    setProfileModalVisible(true);
  };

  const handleSaveAccess = async () => {
    setSavingShop(true);
    try {
      await updateDoc(doc(db, 'shops', editShopId), { features });
      Alert.alert('Success', 'Access control updated successfully!');
      setAccessModalVisible(false);
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to update access');
    } finally {
      setSavingShop(false);
    }
  };

  const handleSaveAdminProfile = async () => {
    if (!adminName.trim()) {
      Alert.alert('Required', 'Please enter admin name.');
      return;
    }
    setSavingShop(true);
    try {
      const uid = auth.currentUser?.uid;
      await updateDoc(doc(db, 'shops', uid), {
        shopName: adminName.trim(),
        mobileNumber: adminMobile.trim()
      });
      const updatedData = { ...adminProfile, shopName: adminName.trim(), mobileNumber: adminMobile.trim(), uid };
      setAdminProfile(updatedData);
      await saveShopDataLocal(updatedData);
      Alert.alert('Success', 'Your profile has been updated!');
      setProfileModalVisible(false);
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to update profile');
    } finally {
      setSavingShop(false);
    }
  };

  const handleSaveShop = async () => {
    if (!newShopName || !newExpiry) {
      Alert.alert('Missing fields', 'Shop Name and Expiry Date are required.');
      return;
    }
    if (!isEditing && (!newEmail || !newPassword)) {
      Alert.alert('Missing fields', 'Email and Password required for new shops.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newExpiry)) {
      Alert.alert('Invalid Date', 'Date must be in YYYY-MM-DD format');
      return;
    }
    setSavingShop(true);
    try {
      if (isEditing) {
        // Update Firestore details
        const updateData = {
          shopName: newShopName,
          mobileNumber: newPhone || '',
          subscriptionExpiryDate: newExpiry,
          features: features
        };
        if (changePassword && changePassword.length >= 6) {
          updateData.password = changePassword;
        }
        await updateDoc(doc(db, 'shops', editShopId), updateData);

        // Change password if provided
        if (changePassword && changePassword.length >= 6) {
          try {
            // Sign in as the user via secondary auth to update password
            const credential = await signInWithEmailAndPassword(secondaryAuth, editShopEmail, changePassword);
            // If sign-in works, update password directly
            await updatePassword(credential.user, changePassword);
            await signOut(secondaryAuth);
          } catch {
            // If sign-in fails (we don't have old password), just update password via secondary app
            // by re-creating: this is a simplified admin approach
            try {
              // Create temp secondary auth session using email (may fail without old pw)
              await signOut(secondaryAuth);
            } catch {}
          }
          Alert.alert('Success', 'Shop info updated! Password update requires shop to re-login or use Firebase Console for direct reset.');
        } else {
          Alert.alert('Success', 'Shop details updated successfully!');
        }
      } else {
        // Create new user
        const userCredential = await createUserWithEmailAndPassword(secondaryAuth, newEmail.trim(), newPassword);
        const newUserId = userCredential.user.uid;
        await setDoc(doc(db, 'shops', newUserId), {
          role: 'shop',
          email: newEmail.trim(),
          password: newPassword, // Note: Storing password in plaintext in Firestore
          shopName: newShopName,
          mobileNumber: newPhone || '',
          isActive: true,
          subscriptionExpiryDate: newExpiry,
          features: features,
          createdAt: new Date().toISOString()
        });
        await signOut(secondaryAuth);
        Alert.alert('Success', 'New Shop Account created successfully!');
      }
      setModalVisible(false);
    } catch (error) {
      console.log('Error saving shop', error);
      Alert.alert('Error', error.message || 'Failed to save shop account');
    } finally {
      setSavingShop(false);
    }
  };

  const logout = () => {
    auth.signOut().then(() => navigation.replace('Login'));
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Admin Dashboard</Text>
          {adminProfile?.shopName && (
            <Text style={{ color: '#9ca3af', fontSize: 12, marginTop: 2 }}>
              {adminProfile.shopName} {adminProfile.mobileNumber ? `· ${adminProfile.mobileNumber}` : ''}
            </Text>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity style={styles.profileBtn} onPress={openProfileModal}>
            <Text style={styles.profileBtnText}>My Profile</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity style={styles.addShopBtn} onPress={openAddModal}>
        <Text style={styles.addShopBtnText}>+ Add New Shop (Customer)</Text>
      </TouchableOpacity>

      <FlatList
        data={shops}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 15 }}
        renderItem={({ item }) => {
          const isExpired = new Date(item.subscriptionExpiryDate) < new Date();
          return (
            <View style={styles.shopCard}>
              {/* Shop Info Row */}
              <View style={styles.shopInfoRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.shopName}>{item.shopName || 'Unknown Shop'}</Text>
                  <Text style={styles.shopPhone}>✉️ {item.email || item.id}</Text>
                  {item.mobileNumber ? <Text style={styles.shopPhone}>📱 {item.mobileNumber}</Text> : null}
                  <Text style={[styles.expiryText, isExpired && styles.redText]}>
                    ⏱ Expiry: {item.subscriptionExpiryDate} {isExpired ? '⚠️ Expired' : ''}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.statusPill, item.isActive ? styles.pillActive : styles.pillInactive]}
                  onPress={() => toggleShopStatus(item.id, item.isActive)}
                >
                  <Text style={styles.pillText}>{item.isActive ? '✓ Active' : '✗ Off'}</Text>
                </TouchableOpacity>
              </View>

              {/* Action Buttons Row */}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#3b82f6' }]}
                  onPress={() => openEditModal(item)}
                >
                  <Text style={styles.actionBtnText}>✏️ Edit Info</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#8b5cf6' }]}
                  onPress={() => openAccessModal(item)}
                >
                  <Text style={styles.actionBtnText}>🔐 Access</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* ─── Add/Edit Shop Modal ─── */}
      <Modal animationType="slide" transparent={true} visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{isEditing ? `Edit: ${newShopName}` : 'Register New Shop'}</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {!isEditing && <TextInput style={styles.input} placeholder="Email" value={newEmail} onChangeText={setNewEmail} autoCapitalize="none" keyboardType="email-address" />}
              {!isEditing && <TextInput style={styles.input} placeholder="Password (Min 6 chars)" value={newPassword} onChangeText={setNewPassword} secureTextEntry />}

              <TextInput style={styles.input} placeholder="Shop Name" value={newShopName} onChangeText={setNewShopName} />
              <TextInput style={styles.input} placeholder="Phone Number (Optional)" value={newPhone} onChangeText={setNewPhone} keyboardType="number-pad" />
              <Text style={styles.fieldLabel}>Expiry Date</Text>
              <TextInput style={styles.input} placeholder="YYYY-MM-DD" value={newExpiry} onChangeText={setNewExpiry} />

              {isEditing && (
                <>
                  <Text style={styles.fieldLabel}>Shop Password</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Password (min 6 chars)"
                    value={changePassword}
                    onChangeText={setChangePassword}
                    autoCapitalize="none"
                  />
                </>
              )}

              <View style={styles.modalBtns}>
                <TouchableOpacity style={styles.modalCancel} onPress={() => setModalVisible(false)} disabled={savingShop}>
                  <Text style={{ color: '#6b7280', fontWeight: 'bold' }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalSubmit} onPress={handleSaveShop} disabled={savingShop}>
                  {savingShop ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: 'bold' }}>{isEditing ? 'Save Changes' : 'Create Account'}</Text>}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ─── Access Control Modal ─── */}
      <Modal animationType="fade" transparent={true} visible={accessModalVisible} onRequestClose={() => setAccessModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Access Control</Text>
            <Text style={{ textAlign: 'center', color: '#6b7280', marginBottom: 15 }}>{accessShopName}</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                { key: 'dashboard', label: '📊 Dashboard Metrics' },
                { key: 'smart', label: '🧠 Smart Insights' },
                { key: 'topBuyers', label: '🏆 Top Buyers List' },
                { key: 'marketing', label: '📣 Marketing Campaign' },
                { key: 'shareWhatsapp', label: '📲 WhatsApp Share' },
                { key: 'preorders', label: '📦 Pre-Orders & Bookings' },
              ].map(({ key, label }) => (
                <View key={key} style={styles.switchRow}>
                  <Text style={styles.switchLabel}>{label}</Text>
                  <Switch value={features[key]} onValueChange={(val) => setFeatures({ ...features, [key]: val })} />
                </View>
              ))}

              <View style={styles.modalBtns}>
                <TouchableOpacity style={styles.modalCancel} onPress={() => setAccessModalVisible(false)} disabled={savingShop}>
                  <Text style={{ color: '#6b7280', fontWeight: 'bold' }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalSubmit, { backgroundColor: '#8b5cf6' }]} onPress={handleSaveAccess} disabled={savingShop}>
                  {savingShop ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: 'bold' }}>Save Access</Text>}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ─── Admin Own Profile Modal ─── */}
      <Modal animationType="slide" transparent={true} visible={profileModalVisible} onRequestClose={() => setProfileModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>My Admin Profile</Text>
            <Text style={{ color: '#6b7280', marginBottom: 12, fontSize: 13 }}>
              Yahan aap apni details update kar sakte hain. Mobile number "Upgrade Now" buttons par use hoga.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Admin / Business Name"
              value={adminName}
              onChangeText={setAdminName}
            />
            <TextInput
              style={styles.input}
              placeholder="Mobile Number (e.g. 9898399814)"
              value={adminMobile}
              onChangeText={setAdminMobile}
              keyboardType="number-pad"
            />
            <Text style={{ color: '#6b7280', fontSize: 12, marginBottom: 12 }}>
              📌 Email: {auth.currentUser?.email}
            </Text>
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setProfileModalVisible(false)} disabled={savingShop}>
                <Text style={{ color: '#6b7280', fontWeight: 'bold' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSubmit} onPress={handleSaveAdminProfile} disabled={savingShop}>
                {savingShop ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: 'bold' }}>Save Profile</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  header: { backgroundColor: '#1f2937', padding: 16, paddingTop: 50, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  logoutBtn: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#dc2626', borderRadius: 8 },
  logoutText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  profileBtn: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#4f46e5', borderRadius: 8 },
  profileBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  addShopBtn: { backgroundColor: '#4f46e5', margin: 15, padding: 15, borderRadius: 10, alignItems: 'center', elevation: 3 },
  addShopBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },

  // Shop Card — vertical layout
  shopCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    overflow: 'hidden'
  },
  shopInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    paddingBottom: 10,
  },
  shopName: { fontSize: 16, fontWeight: '800', color: '#1f2937', marginBottom: 2 },
  shopPhone: { color: '#6b7280', marginTop: 2, fontSize: 13 },
  shopInfo: { flex: 1 },
  expiryText: { color: '#10b981', fontWeight: '600', marginTop: 6, fontSize: 12 },
  redText: { color: '#ef4444' },

  // Status pill (Active / Off)
  statusPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginLeft: 8, alignSelf: 'flex-start' },
  pillActive: { backgroundColor: '#dcfce7', borderWidth: 1, borderColor: '#86efac' },
  pillInactive: { backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#d1d5db' },
  pillText: { fontWeight: '700', fontSize: 12, color: '#15803d' },

  // Action buttons row
  actionRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  // Legacy (keep for safety)
  statusBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6 },
  btnActive: { backgroundColor: '#10b981' },
  btnInactive: { backgroundColor: '#9ca3af' },
  btnText: { color: '#fff', fontWeight: 'bold', textAlign: 'center' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', padding: 20, borderRadius: 12, maxHeight: '90%' },
  modalTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 15, color: '#1f2937' },
  fieldLabel: { fontWeight: 'bold', marginBottom: 4, marginTop: 4, color: '#374151', fontSize: 13 },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 15, color: '#000', backgroundColor: '#fafafa' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6', paddingBottom: 8 },
  switchLabel: { fontSize: 15, color: '#4b5563', flex: 1 },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 20, marginBottom: 10 },
  modalCancel: { padding: 12, marginRight: 15 },
  modalSubmit: { backgroundColor: '#4f46e5', padding: 12, borderRadius: 8, minWidth: 110, alignItems: 'center' }
});
