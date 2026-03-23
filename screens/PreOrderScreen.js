import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  View, Text, ScrollView, StyleSheet, Alert, 
  TouchableOpacity, Linking, PanResponder 
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { savePreOrder, getPreOrders, completePreOrder, deletePreOrder, updatePreOrder, clearAllLocalPreorders } from '../utils/database';
import { deleteRemoteItem } from '../utils/sync';
import UpgradeModal from '../components/UpgradeModal';

import Toast from 'react-native-root-toast';

import { COLORS } from '../constants/theme';
import { getShopDataLocal } from '../utils/shopStorage';

// Sub-components
import PreOrderForm from '../components/preorder/PreOrderForm';
import OrderList from '../components/preorder/OrderList';

export default function PreOrderScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef(null);
  
  // Navigation Gesture
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        return Math.abs(gestureState.dx) > Math.abs(gestureState.dy) && Math.abs(gestureState.dx) > 10;
      },
      onPanResponderRelease: (evt, gestureState) => {
        if (gestureState.dx < -50) navigation.navigate('Calculator');
      },
    })
  ).current;

  // State
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('pending');
  
  // Form State
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showList, setShowList] = useState(false);
  const [clientName, setClientName] = useState('');
  const [mobile, setMobile] = useState('');
  const [tokenNumber, setTokenNumber] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [images, setImages] = useState([]);
  const [dueDate, setDueDate] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);

  const [shopFeatures, setShopFeatures] = useState({ preorders: true });
  const [upgradeModalVisible, setUpgradeModalVisible] = useState(false);

  useEffect(() => {
    loadOrders();
    fetchShopProfile();
  }, []);

  const fetchShopProfile = async () => {
    try {
      const profile = await getShopDataLocal();
      if (profile && profile.features) {
        setShopFeatures(profile.features);
      }
    } catch {}
  };

  const loadOrders = async () => {
    const data = await getPreOrders();
    if (data.success && data.orders) {
      setOrders(data.orders);
    } else {
      setOrders([]);
    }
  };

  const takePhoto = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.3,
        exif: false,
      });

      if (!result.canceled) {
        setImages(prev => [...prev, result.assets[0].uri]);
      }
    } catch {
      Toast.show('Error: Could not open camera', {
         duration: Toast.durations.LONG,
         position: Toast.positions.CENTER,
         backgroundColor: '#ef4444',
         textColor: '#fff'
      });
    }
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        selectionLimit: 5,
        quality: 0.3,
        exif: false,
      });

      if (!result.canceled) {
        const imageUris = result.assets.map(a => a.uri);
        setImages(prev => [...prev, ...imageUris]);
      }
    } catch {
      Toast.show('Error: Could not open gallery', {
         duration: Toast.durations.LONG,
         position: Toast.positions.CENTER,
         backgroundColor: '#ef4444',
         textColor: '#fff'
      });
    }
  };

  const removeImage = (index) => {
      setImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleEdit = useCallback((item) => {
    setEditingId(item.id);
    setClientName(item.clientName);
    setMobile(item.mobileNumber);
    setTokenNumber(item.tokenNumber);
    setTotalAmount(item.totalAmount || '');
    setNotes(item.notes);
    
    try {
        if (!item.photoUri) setImages([]);
        else if (item.photoUri.startsWith('[')) setImages(JSON.parse(item.photoUri));
        else setImages([item.photoUri]);
    } catch { setImages([]); }

    if (item.dueDate) setDueDate(new Date(item.dueDate));
    if (scrollRef.current) scrollRef.current.scrollTo({ y: 0, animated: true });
  }, []);

  const cancelEdit = () => {
    setEditingId(null);
    setClientName('');
    setMobile('');
    setTokenNumber('');
    setTotalAmount('');
    setNotes('');
    setImages([]);
    setDueDate(new Date());
  };

  const handleSubmit = async () => {
    if (!clientName || !tokenNumber) {
      Toast.show('Please enter Client Name and Token Amount', {
         duration: Toast.durations.SHORT,
         position: Toast.positions.CENTER,
         backgroundColor: '#ef4444',
         textColor: '#fff'
      });
      return;
    }

    const data = {
      clientName,
      mobileNumber: mobile,
      tokenNumber,
      totalAmount,
      notes,
      photoUri: JSON.stringify(images),
      dueDate: dueDate.toISOString(),
      notificationId: null
    };

    let res;
    if (editingId) res = await updatePreOrder(editingId, data);
    else res = await savePreOrder(data);

    if (res.success) {
      Toast.show(`✅ Order ${editingId ? 'Updated' : 'Saved'}!`, {
         duration: Toast.durations.SHORT,
         position: Toast.positions.TOP + 40,
         backgroundColor: '#10b981',
         textColor: '#fff'
      });
      cancelEdit();
      loadOrders();
    } else {
      Toast.show(`Error: ${res.error}`, {
         duration: Toast.durations.LONG,
         position: Toast.positions.CENTER,
         backgroundColor: '#ef4444',
         textColor: '#fff'
      });
    }
  };

  const handleComplete = useCallback(async (id) => {
    Alert.alert('Complete', 'Mark this order as delivered?', [
        { text: 'Cancel' },
        { text: 'Yes', onPress: async () => {
             await completePreOrder(id);
             loadOrders();
        }}
    ]);
  }, []);

  const handleDelete = useCallback(async (id) => {
    Alert.alert(
        '⚠️ Permanent Delete', 
        'Are you sure you want to delete this order?', 
        [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: async () => {
                 const result = await deletePreOrder(id);
                 if (result.success) {
                   if (result.firebaseId) await deleteRemoteItem('preorders', result.firebaseId);
                   loadOrders();
                 } else {
                   Toast.show(`Error: ${result.error}`, {
                       duration: Toast.durations.LONG,
                       position: Toast.positions.CENTER,
                       backgroundColor: '#ef4444',
                       textColor: '#fff'
                   });
                 }
            }}
        ]
    );
  }, []);

  const handleCall = useCallback((mobile) => {
    if (mobile) Linking.openURL(`tel:${mobile}`);
    else Toast.show('Error: No mobile number', {
         duration: Toast.durations.SHORT,
         position: Toast.positions.CENTER,
         backgroundColor: '#ef4444',
         textColor: '#fff'
    });
  }, []);

  const handleClearAll = () => {
    Alert.alert('⚠️ Clear ALL Orders', 'Sab local preorders delete ho jayenge. Firebase se pehle hi clear ho chuke hain.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete All', style: 'destructive', onPress: async () => {
        const res = await clearAllLocalPreorders();
        if (res.success) {
          setOrders([]);
          Toast.show('✅ Sab preorders clear ho gaye!', {
               duration: Toast.durations.SHORT,
               position: Toast.positions.TOP + 40,
               backgroundColor: '#10b981',
               textColor: '#fff'
          });
        }
      }}
    ]);
  };

  const handleWhatsApp = useCallback(async (item) => {
    if (!item.mobileNumber) {
        Toast.show('Error: No mobile number', {
           duration: Toast.durations.SHORT,
           position: Toast.positions.CENTER,
           backgroundColor: '#ef4444',
           textColor: '#fff'
        });
        return;
    }
    let phone = item.mobileNumber.replace(/[^\d]/g, '');
    if (phone.length === 10) phone = '91' + phone;

    let dShopName = 'Your Shop';
    try {
      const shopProfile = await getShopDataLocal();
      if (shopProfile?.shopName) dShopName = shopProfile.shopName;
    } catch {
      // ignore
    }

    const bal = (parseFloat(item.totalAmount||0) - parseFloat(item.tokenNumber||0)).toFixed(0);
    const date = item.dueDate ? new Date(item.dueDate).toDateString() : 'N/A';
    const msg = `${item.clientName} Bhai Namaste 🙏,\n\nAapka order aa chuka hai (Ready hai).\n\n📦 Token/Adv: ₹${item.tokenNumber}\n🧾 Total: ₹${item.totalAmount}\n💰 Balance: ₹${bal}\n📅 Due Date: ${date}\n\nJaldi aakar le jayein. Thank you! - ${dShopName}`;
    
    Linking.openURL(`whatsapp://send?phone=${phone}&text=${encodeURIComponent(msg)}`);
  }, []);

  const filteredOrders = orders.filter(o => {
      const matchTab = activeTab === 'pending' ? (o.status === 'Pending' || o.status === 'pending') : (o.status === 'Completed' || o.status === 'completed');
      const cName = (o.clientName || '').toLowerCase();
      const tNum = (o.tokenNumber || '').toString();
      const q = searchQuery.toLowerCase();
      return matchTab && (cName.includes(q) || tNum.includes(q));
  });

  if (shopFeatures.preorders === false) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 8 }}>
             <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Bookings</Text>
          <View style={{ marginLeft: 'auto', padding: 8 }} />
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: COLORS.surface, margin: 16, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border }}>
           <Text style={{ fontSize: 50, marginBottom: 16 }}>🔒</Text>
           <Text style={{ fontSize: 22, fontWeight: 'bold', color: COLORS.text, marginBottom: 8, textAlign: 'center' }}>Bookings Locked</Text>
           <Text style={{ textAlign: 'center', color: COLORS.textSecondary, marginBottom: 24, fontSize: 15, lineHeight: 22 }}>
             Please buy a premium subscription to unlock this feature. Contact the admin for assistance.
           </Text>
           <TouchableOpacity style={{ backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8, elevation: 2 }} onPress={() => setUpgradeModalVisible(true)}>
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>Upgrade Now 🚀</Text>
           </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]} {...panResponder.panHandlers}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 8 }}>
           <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Booking & Pre-Order</Text>
        <TouchableOpacity onPress={handleClearAll} style={{ marginLeft: 'auto', padding: 8 }}>
           <Text style={{ color: '#ef4444', fontSize: 12, fontWeight: '700' }}>🗑️ Clear All</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} ref={scrollRef} contentContainerStyle={{ paddingBottom: 100 }}>
        
        <PreOrderForm 
            editingId={editingId}
            clientName={clientName} setClientName={setClientName}
            mobile={mobile} setMobile={setMobile}
            totalAmount={totalAmount} setTotalAmount={setTotalAmount}
            tokenNumber={tokenNumber} setTokenNumber={setTokenNumber}
            notes={notes} setNotes={setNotes}
            images={images} removeImage={removeImage}
            takePhoto={takePhoto} pickImage={pickImage}
            dueDate={dueDate} setDueDate={setDueDate}
            showPicker={showPicker} setShowPicker={setShowPicker}
            handleSubmit={handleSubmit} cancelEdit={cancelEdit}
        />

        <OrderList 
            showList={showList} setShowList={setShowList}
            searchQuery={searchQuery} setSearchQuery={setSearchQuery}
            activeTab={activeTab} setActiveTab={setActiveTab}
            filteredOrders={filteredOrders}
            onEdit={handleEdit} onComplete={handleComplete}
            onDelete={handleDelete} onCall={handleCall}
            onWhatsApp={handleWhatsApp}
        />
        
      </ScrollView>

      <UpgradeModal
        visible={upgradeModalVisible}
        featureName="Pre-Orders & Bookings"
        onClose={() => setUpgradeModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { padding: 16, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border, flexDirection: 'row', alignItems: 'center' },
  backText: { color: COLORS.primary, fontSize: 16, marginRight: 16, fontWeight: '600' },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  content: { padding: 16 },
});
