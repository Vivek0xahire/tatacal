import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { FlashList } from '@shopify/flash-list';
import ClientDetailsCard from '../components/calculator/ClientDetailsCard';
import QuickEntryCard from '../components/calculator/QuickEntryCard';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Linking,
  Modal,
  PanResponder,
  RefreshControl,
  TouchableOpacity,
  TextInput,
  FlatList,
  ActivityIndicator,
  Pressable
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import QRCode from 'react-native-qrcode-svg';
import * as Speech from 'expo-speech';
import Toast from 'react-native-root-toast';
import * as Contacts from 'expo-contacts';
import { saveBill, initDatabase, getUpiIds, getWorkers, getCategories, addCategory, getAppSetting } from '../utils/database';
import { syncData } from '../utils/sync';
import UpgradeModal from '../components/UpgradeModal';
import { printThermalReceipt } from '../utils/printer';

import { getShopDataLocal } from '../utils/shopStorage';

// Reusable Components & Theme
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import AppCard from '../components/AppCard';

import { COLORS, SPACING } from '../constants/theme';

export default function CalculatorScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  
  // State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [currentBill, setCurrentBill] = useState(null);
  const [shopUpiId, setShopUpiId] = useState(''); 
  const [availableUpiIds, setAvailableUpiIds] = useState([]);
  const [items, setItems] = useState([]);
  const [finalAmount, setFinalAmount] = useState('');
  const [cashReceived, setCashReceived] = useState('');
  const [upiReceived, setUpiReceived] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [workerName, setWorkerName] = useState('');
  const [categories, setCategories] = useState([]);
  const [heldBills, setHeldBills] = useState([]);
  const [showSplitPayment, setShowSplitPayment] = useState(false);
  const [shopProfile, setShopProfile] = useState(null);
  const [upgradeModalVisible, setUpgradeModalVisible] = useState(false);

  // Contact Picker State
  const [showContactModal, setShowContactModal] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [filteredContacts, setFilteredContacts] = useState([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [contactSearch, setContactSearch] = useState('');

  // Refs
  const scrollViewRef = useRef(null);
  const lastTap = useRef(null);
  const clientDetailsRef = useRef(null);
  const quickEntryRef = useRef(null);

  // Swipe Gesture
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // Only trigger if horizontal movement is clearly dominant and significant
        return Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 2 && Math.abs(gestureState.dx) > 30;
      },
      onPanResponderRelease: (evt, gestureState) => {
        if (gestureState.dx < -50) navigation.navigate('Reports');
        else if (gestureState.dx > 50) navigation.navigate('PreOrder');
      },
    })
  ).current;

  // Effects
  useEffect(() => {
    initDatabase();
    syncData();
  }, []);

  const { totalQty, totalAmount } = useMemo(() => {
    let qty = 0;
    let amt = 0;
    for (let i = 0; i < items.length; i++) {
      qty += items[i].quantity;
      amt += items[i].amount;
    }
    return { totalQty: qty, totalAmount: amt };
  }, [items]);

  const loadConfig = async () => {
    // Load Shop Profile from Async Storage
    const profile = await getShopDataLocal();
    if (profile) setShopProfile(profile);

    // Load UPI
    const res = await getUpiIds();
    if (res.success && res.ids.length > 0) {
      setAvailableUpiIds(res.ids);
      const def = res.ids.find(i => i.isDefault) || res.ids[0];
      setShopUpiId(def.value);
    }
    
    // Load default worker
    const workerRes = await getWorkers();
    if (workerRes.success && workerRes.workers.length > 0) {
      const defWorker = workerRes.workers.find(w => w.isDefault) || workerRes.workers[0];
      setWorkerName(defWorker.name);
    }

    // Load categories
    try {
      const catRes = await getCategories();
      if (catRes.success) {
        setCategories(catRes.categories.length > 0 ? catRes.categories : ['Plain Fabric', 'Printed Fabric', 'Matching', 'Other']);
      }
    } catch (e) { console.log('Category Load Error', e); }
  };

  useFocusEffect(
    useCallback(() => {
      loadConfig();
    }, [])
  );

  const addItem = useCallback((newItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setItems(prev => [...prev, newItem]);
  }, []);

  const handleAddNewCategory = useCallback(async (name, price) => {
    try {
      const res = await addCategory(name, price);
      if (res.success) {
         loadConfig(); // Reload to fetch the new category
      }
    } catch (e) { console.log('Add Category Error', e); }
  }, []);



  const removeItem = (index) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setItems(items.filter((_, i) => i !== index));
  };

  const editItem = useCallback((item, index) => {
    quickEntryRef.current?.setEditMode(item);
    removeItem(index);
  }, [items]);

  const holdCurrentBill = useCallback(() => {
     if (items.length === 0) return;
     Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
     
     const details = clientDetailsRef.current?.getDetails() || { clientName: '', customerMobile: '' };
     let finalClientName = details.clientName.trim();
     if (!finalClientName) {
       const now = new Date();
       finalClientName = `Draft-${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}`;
     }

     const newHeldBill = {
        id: Date.now().toString(),
        clientName: finalClientName,
        mobile: details.customerMobile.trim(),
        items: [...items],
        totalAmount,
        totalQty,
        timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
     };

     setHeldBills(prev => [newHeldBill, ...prev]);
     
     Toast.show('⏸️ Bill held. Ready for next.', {
         duration: Toast.durations.SHORT,
         position: Toast.positions.TOP + 40,
         backgroundColor: '#1e293b',
         textColor: '#fff',
         shadow: true,
         animation: true,
         hideOnPress: true,
         opacity: 1
     });
     
     // Reset
     setItems([]);
     quickEntryRef.current?.reset();
     clientDetailsRef.current?.reset();
     quickEntryRef.current?.focusPrice();
  }, [items, totalAmount, totalQty]);

  const resumeHeldBill = useCallback((heldBill, index) => {
     if (items.length > 0) {
        Toast.show('Current bill not empty! Please clear or hold current bill first', {
           duration: Toast.durations.SHORT,
           position: Toast.positions.CENTER,
           backgroundColor: '#f59e0b',
           textColor: '#fff'
        });
        return;
     }

     Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
     clientDetailsRef.current?.setContact(heldBill.clientName.startsWith('Draft-') ? '' : heldBill.clientName, heldBill.mobile);
     setItems(heldBill.items);
     
     // Remove from held
     setHeldBills(prev => prev.filter((_, i) => i !== index));
     
     Toast.show('▶️ Bill resumed', {
         duration: Toast.durations.SHORT,
         position: Toast.positions.TOP + 40,
         backgroundColor: '#22c55e',
         textColor: '#fff',
     });
  }, [items]);

  const clearAll = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert('Clear All', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Clear', 
        style: 'destructive', 
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          setItems([]);
          quickEntryRef.current?.reset();
          quickEntryRef.current?.focusPrice();
        } 
      }
    ]);
  }, []);

  const speakBillAmount = async (name, amountVal) => {
    try {
       // Logic: 
       const isNameProvided = name && name.trim().length > 0;
       
       const amountSpeak = parseFloat(amountVal).toFixed(0) == amountVal ? amountVal : parseFloat(amountVal).toFixed(2);
       const shopSpeakName = shopProfile?.shopName ? shopProfile.shopName + " dwara " : "";

       let text = '';
       if (isNameProvided) {
         text = `ધન્યવાદ, ${name}. ${shopSpeakName}₹${amountSpeak} નું બિલ થયું છે.`;
       } else {
         text = `ધન્યવાદ, ${shopSpeakName}₹${amountSpeak} નું બિલ થયું છે.`;
       }

       // Stop any previous speech
       await Speech.stop();

       // Check for Gujarati voice
       const voices = await Speech.getAvailableVoicesAsync();
       const guVoice = voices.find(v => v.language === 'gu-IN' || v.language.includes('gu'));

       const options = {
         language: 'gu-IN',
         pitch: 1.0,
         rate: 0.9,
         onDone: () => console.log('Speech finished'),
         onError: (e) => console.log('Speech error', e)
       };

       if (guVoice) {
         options.voice = guVoice.identifier;
       }

       Speech.speak(text, options);
    } catch (e) {
      console.error('TTS Error:', e);
    }
  };

  const submitBill = () => {
    if (items.length === 0) {
      Toast.show('Please add at least one item', {
         duration: Toast.durations.SHORT,
         position: Toast.positions.CENTER,
         backgroundColor: '#ef4444',
         textColor: '#fff'
      });
      return;
    }

    const details = clientDetailsRef.current?.getDetails() || { clientName: '', customerMobile: '' };
    let finalClientName = details.clientName.trim();
    if (!finalClientName) {
      const now = new Date();
      finalClientName = `Guest-${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}${String(now.getSeconds()).padStart(2,'0')}`;
    }

    setCurrentBill({
      clientName: finalClientName,
      totalAmount,
      items,
      mobile: details.customerMobile.trim()
    });
    setFinalAmount(totalAmount.toString());
    setCashReceived('');
    setUpiReceived('');
    setShowSplitPayment(false);
    setShowPaymentModal(true);
    
    // Speak the bill details
    speakBillAmount(finalClientName, totalAmount);
  };

  // ─── Save phone contact helper ───
  const saveToPhoneContacts = async (name, mobile) => {
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== 'granted') {
        Toast.show('Permission Denied: Contacts permission nahi mili. Settings me jaake allow karein.', {
           duration: Toast.durations.LONG,
           position: Toast.positions.BOTTOM,
           backgroundColor: '#ef4444',
           textColor: '#fff'
        });
        return false;
      }

      // Check if already exists
      const { data: existing } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers],
        name: name,
      });
      const alreadySaved = existing.some(c =>
        c.phoneNumbers?.some(p => p.number?.replace(/\D/g, '').endsWith(mobile))
      );

      if (alreadySaved) {
        console.log('Contact already in phone:', name);
        return true;
      }

      // Save new contact
      await Contacts.addContactAsync({
        [Contacts.Fields.FirstName]: name,
        [Contacts.Fields.PhoneNumbers]: [
          { label: 'mobile', number: mobile }
        ],
      });
      console.log('Contact saved to phone:', name, mobile);
      return true;
    } catch (e) {
      console.error('Phone Contact Save Error:', e);
      return false;
    }
  };

  // ─── Send WA Group invite link to client ───
  const addToWhatsAppGroup = async (mobile, groupLink) => {
    try {
      const msg = `Namaste! Aaj ka bill ban gaya hai.\nNaye product updates aur offers ke liye hamare group me judne ke liye is link par click karein:\n${groupLink}`;
      const url = `whatsapp://send?phone=91${mobile}&text=${encodeURIComponent(msg)}`;
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Toast.show('WhatsApp Error: WhatsApp install nahi hai ya open nahi ho raha.', {
           duration: Toast.durations.LONG,
           position: Toast.positions.BOTTOM,
           backgroundColor: '#ef4444',
           textColor: '#fff'
        });
      }
    } catch (e) {
      console.error('WA Group Error:', e);
    }
  };

  const saveBillToDatabase = async () => {
    try {
      const finalVal = parseFloat(finalAmount) || currentBill.totalAmount;
      const discount = currentBill.totalAmount - finalVal;
      
      const result = await saveBill({
        clientName: currentBill.clientName,
        items: currentBill.items,
        totalQuantity: totalQty,
        totalAmount: finalVal, 
        discount: discount,
        date: new Date().toISOString(),
        mobileNumber: currentBill.mobile,
        workerName: workerName
      });

      if (result.success) {
        // ─── Reset UI ───
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setShowPaymentModal(false);
        clientDetailsRef.current?.reset();
        quickEntryRef.current?.reset();
        setItems([]);

        const hasMobile = currentBill.mobile && currentBill.mobile.length >= 10;

        if (hasMobile) {
          // ─── Read Settings ───
          const autoSave  = await getAppSetting('auto_save_contact', 'yes');
          const groupLink = await getAppSetting('wa_group_link', '');
          const groupName = await getAppSetting('wa_group_name', 'WhatsApp Group');

          let contactSaved = false;

          // Step 1: Auto-save to phone contacts
          // Avoid saving 'Guest-...' if no name was provided to keep the phonebook clean
          const isGuestName = currentBill.clientName.startsWith('Guest-');
          
          if (autoSave === 'yes' && !isGuestName) {
            contactSaved = await saveToPhoneContacts(
              currentBill.clientName,
              currentBill.mobile
            );
          }

          // Step 2: Add to WhatsApp group (if group is configured)
          if (groupLink) {
            Alert.alert(
              '✅ Bill Saved!',
              `${contactSaved ? '📱 Contact phone me save ho gaya.\n' : ''}${isGuestName ? '⚠️ Name add nahi kiya tha isliye phone me save nahi hua.\n' : ''}\n📲 Kya aap WhatsApp group me add karna chahte ho?`,
              [
                {
                  text: 'Baad mein',
                  style: 'cancel',
                  onPress: () => clientDetailsRef.current?.focusClientName()
                },
                {
                  text: '📲 Invite Bheje',
                  onPress: async () => {
                    await addToWhatsAppGroup(currentBill.mobile, groupLink);
                    clientDetailsRef.current?.focusClientName();
                  }
                }
              ]
            );
          } else {
            // No group configured
            Toast.show('✅ Bill Saved successfully!', {
               duration: Toast.durations.LONG,
               position: Toast.positions.TOP + 40,
               backgroundColor: '#10b981',
               textColor: '#fff',
               opacity: 1,
               shadow: true
            });
            clientDetailsRef.current?.focusClientName();
          }
        } else {
          // No mobile number entered
          Toast.show('✅ Bill Saved successfully!', {
             duration: Toast.durations.SHORT,
             position: Toast.positions.TOP + 40,
             backgroundColor: '#10b981',
             textColor: '#fff',
             opacity: 1,
             shadow: true
          });
          clientDetailsRef.current?.focusClientName();
        }
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
       Toast.show(`Error: ${error.message || 'Failed to save bill'}`, {
           duration: Toast.durations.LONG,
           position: Toast.positions.CENTER,
           backgroundColor: '#ef4444',
           textColor: '#fff'
       });
    }
  };

  const shareOnWhatsApp = (client, mobile, billItems, total) => {
    const dShopName = shopProfile?.shopName || 'Shop';
    let msg = `🛍️ *${dShopName}*\n📄 *Bill Receipt*\n👤 Customer: ${client}\n📅 Date: ${new Date().toLocaleDateString('en-IN')}\n--------------------------------\n`;
    billItems.forEach((item, index) => {
      const cat = item.name ? `[${item.name}] ` : '';
      msg += `${index + 1}. ${cat}*${item.quantity} ${item.unit}* x ₹${item.price} = ₹${item.amount.toFixed(2)}\n`;
    });
    msg += `--------------------------------\n💰 *Grand Total: ₹${total.toFixed(2)}*\n--------------------------------\n\n🙏 *Tata Matching me aane ke liye shukriya!*\n✨ Kripya new fabric status dekhne ke liye hamara number save kijiye.\n\n⭐ *Rate your experience:*\nHamein aur behtar banane ke liye ye form bharein:\nhttps://docs.google.com/forms/d/e/1FAIpQLSfNckqHtlNaSTt7QK6H4kaGYA2mUcU9GWnFQDHu0KbWfM-kbw/viewform?usp=pp_url&entry.197481412=${encodeURIComponent(client)}${mobile ? `&entry.1093752390=${encodeURIComponent(mobile)}` : ''}\n\nReply with 1-5 stars ⭐`;

    const whatsappUrl = `whatsapp://send?phone=91${mobile}&text=${encodeURIComponent(msg)}`;
    
    Linking.canOpenURL(whatsappUrl).then(supported => {
      if (!supported) {
        const smsUrl = `sms:${mobile}?body=${encodeURIComponent(msg.replace(/\*/g, ''))}`;
        Linking.openURL(smsUrl).catch(() => Toast.show('Error: WhatsApp/SMS not available', {
           duration: Toast.durations.LONG,
           position: Toast.positions.BOTTOM,
           backgroundColor: '#ef4444',
           textColor: '#fff'
        }));
      } else {
        return Linking.openURL(whatsappUrl);
      }
    }).catch(err => console.error('Error', err));
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    quickEntryRef.current?.reset();
    setTimeout(() => {
      setRefreshing(false);
      quickEntryRef.current?.focusPrice();
    }, 500); 
  }, []);

  // Filter Contacts Effect
  useEffect(() => {
    if (contactSearch.trim() === '') {
      setFilteredContacts(contacts);
    } else {
      const lower = contactSearch.toLowerCase();
      setFilteredContacts(
        contacts.filter(c => c.name?.toLowerCase().includes(lower))
      );
    }
  }, [contactSearch, contacts]);

  // Contact Picker Logic
  const openContactPicker = async () => {
    setLoadingContacts(true);
    setShowContactModal(true);
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status === 'granted') {
        const { data } = await Contacts.getContactsAsync({
          fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
          sort: Contacts.SortTypes.FirstName,
        });
        
        if (data.length > 0) {
          const validContacts = data.filter(c => c.name);
          setContacts(validContacts);
          setFilteredContacts(validContacts);
        } else {
          Toast.show('No contacts found on this device', {
             duration: Toast.durations.LONG,
             position: Toast.positions.CENTER,
             backgroundColor: '#f59e0b',
             textColor: '#fff'
          });
          setShowContactModal(false);
        }
      } else {
        Toast.show('Permission to access contacts was denied', {
             duration: Toast.durations.LONG,
             position: Toast.positions.CENTER,
             backgroundColor: '#ef4444',
             textColor: '#fff'
        });
        setShowContactModal(false);
      }
    } catch (e) {
      console.error(e);
      Toast.show('Failed to load contacts', {
             duration: Toast.durations.LONG,
             position: Toast.positions.CENTER,
             backgroundColor: '#ef4444',
             textColor: '#fff'
      });
      setShowContactModal(false);
    } finally {
      setLoadingContacts(false);
    }
  };

  const handleContactSelect = (contact) => {
    if (contact.phoneNumbers && contact.phoneNumbers.length > 0) {
      let num = contact.phoneNumbers[0].number;
      const cleaned = num.replace(/\D/g, '');
      const finalNum = cleaned.length > 10 ? cleaned.slice(-10) : cleaned;
      
      clientDetailsRef.current?.setContact(contact.name, finalNum);
    } else {
      clientDetailsRef.current?.setContact(contact.name, '');
    }
    
    setShowContactModal(false);
    setContactSearch('');
    setTimeout(() => {
       quickEntryRef.current?.focusPrice();
    }, 500);
  };

  return (
    <>
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      {...panResponder.panHandlers}
    >
      <FlashList
        ref={scrollViewRef}
        data={items.length > 0 ? items : []}
        estimatedItemSize={70}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />
        }
        contentContainerStyle={{ paddingBottom: 150 }}
        ListHeaderComponent={<>
          <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
            <Text style={styles.headerTitle}>{shopProfile?.shopName || 'New Bill'}</Text>
          </View>
          <View style={styles.topActions}>
            <AppButton 
              title="📅 Bookings" 
              variant="outline"
              style={{ flex: 1, backgroundColor: '#f0fdf4', borderColor: '#bbf7d0', paddingVertical: 8, height: 40, marginRight: 8 }}
              textStyle={{ color: '#15803d', fontSize: 13 }}
              onPress={() => {
                if (shopProfile?.features && shopProfile.features.preorders === false) {
                    setUpgradeModalVisible(true);
                } else {
                    navigation.navigate('PreOrder');
                }
              }}
            />
            <AppButton 
              title="Reports →" 
              variant="outline"
              style={{ flex: 1, backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', paddingVertical: 8, height: 40 }}
              textStyle={{ color: COLORS.primary, fontSize: 13 }}
              onPress={() => navigation.navigate('Reports')}
            />
          </View>
          
          {heldBills.length > 0 && (
             <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                   {heldBills.map((hb, index) => (
                      <TouchableOpacity 
                         key={hb.id} 
                         style={{ backgroundColor: '#fef3c7', borderWidth: 1, borderColor: '#fcd34d', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, flexDirection: 'row', alignItems: 'center' }}
                         onPress={() => resumeHeldBill(hb, index)}
                      >
                         <Text style={{ marginRight: 8, fontSize: 16 }}>🕒</Text>
                         <View>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: '#b45309' }}>{hb.clientName}</Text>
                            <Text style={{ fontSize: 11, color: '#d97706' }}>{hb.items.length} items • ₹{hb.totalAmount.toFixed(0)}</Text>
                         </View>
                         <TouchableOpacity 
                           onPress={() => setHeldBills(prev => prev.filter((_, i) => i !== index))}
                           style={{ marginLeft: 12, padding: 4 }}
                         >
                            <Text style={{ color: '#b45309', fontWeight: 'bold' }}>✕</Text>
                         </TouchableOpacity>
                      </TouchableOpacity>
                   ))}
                </ScrollView>
             </View>
          )}

          <ClientDetailsCard 
            ref={clientDetailsRef} 
            onOpenContactPicker={openContactPicker} 
            onSubmitEditing={() => quickEntryRef.current?.focusPrice()} 
          />
          <QuickEntryCard 
            ref={quickEntryRef} 
            onAddItem={addItem}
            onAddNewCategory={handleAddNewCategory}
            categories={categories}
          />
          <AppCard style={{ marginBottom: items.length > 0 ? 0 : 16, borderBottomLeftRadius: items.length > 0 ? 0 : 16, borderBottomRightRadius: items.length > 0 ? 0 : 16 }}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.label}>Items ({items.length})</Text>
              {items.length > 0 && <Text style={styles.hintText}>Double tap to edit</Text>}
            </View>
            {items.length === 0 && (
              <Text style={styles.emptyText}>No items added yet</Text>
            )}
          </AppCard>
        </>}
        renderItem={({ item, index }) => (
          <View style={{ paddingHorizontal: 16, backgroundColor: COLORS.surface, marginHorizontal: 16 }}>
            <Pressable 
              style={({ pressed }) => [styles.itemRow, { opacity: pressed ? 0.9 : 1, padding: 0 }]}
              android_ripple={{ color: 'rgba(0,0,0,0.05)', borderless: false }}
              onPress={() => {
                 const now = Date.now();
                 if (lastTap.current && (now - lastTap.current) < 300) {
                     editItem(item, index);
                 } else {
                     lastTap.current = now;
                 }
              }}
            >
              <View style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 16 }}>
                <Text style={styles.itemText}>{item.quantity} {item.unit} x ₹{item.price}</Text>
                <Text style={styles.itemSubText}>{item.name ? item.name : `Ref: ${index + 1}`}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 16 }}>
                <Text style={styles.itemAmount}>₹{item.amount.toFixed(2)}</Text>
                <Pressable 
                  onPress={() => removeItem(index)} 
                  hitSlop={15}
                  style={({ pressed }) => [styles.deleteBtn, { opacity: pressed ? 0.6 : 1, transform: [{ scale: pressed ? 0.9 : 1 }] }]}
                >
                  <Text style={{ color: '#ef4444', fontWeight: 'bold' }}>×</Text>
                </Pressable>
              </View>
            </Pressable>
          </View>
        )}
        ListFooterComponent={<>
          {items.length > 0 && (
            <View style={{ height: 16, backgroundColor: COLORS.surface, borderBottomLeftRadius: 16, borderBottomRightRadius: 16, marginHorizontal: 16, marginBottom: 16 }} />
          )}
          <View style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Total Qty</Text>
                  <Text style={styles.summaryValue}>{totalQty.toFixed(2)}</Text>
              </View>
              <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Total Amount</Text>
                  <Text style={styles.summaryTotal}>₹{totalAmount.toFixed(2)}</Text>
              </View>
          </View>
          <View style={styles.footerActions}>
             {items.length > 0 ? (
                <>
                  <AppButton 
                    title="⏸️ Hold" 
                    variant="outline" 
                    onPress={holdCurrentBill} 
                    style={{ flex: 1, backgroundColor: '#fffbeb', borderColor: '#fde68a' }}
                    textStyle={{ color: '#d97706' }}
                  />
                  <AppButton 
                    title="Clear" 
                    variant="danger" 
                    onPress={clearAll} 
                    style={{ flex: 1, backgroundColor: '#fee2e2', borderColor: '#fee2e2' }}
                    textStyle={{ color: '#ef4444' }}
                  />
                </>
             ) : (
                <AppButton 
                  title="Clear" 
                  variant="danger" 
                  onPress={clearAll} 
                  style={{ flex: 1, backgroundColor: '#fee2e2', borderColor: '#fee2e2' }}
                  textStyle={{ color: '#ef4444' }}
                />
             )}
             <AppButton 
               title="Submit Bill" 
               variant="primary" 
               onPress={submitBill} 
               disabled={items.length === 0}
               style={{ flex: 2 }}
             />
          </View>
        </>}
      />

      {/* Payment Modal */}
      <Modal visible={showPaymentModal} transparent animationType="slide" onRequestClose={() => setShowPaymentModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Payment Request</Text>
            
            {/* Negotiable Amount Input */}
            <View style={{flexDirection: 'row', alignItems: 'center', marginBottom: 4}}>
              <Text style={{fontSize: 32, fontWeight: '800', color: COLORS.primary}}>₹</Text>
              <TextInput
                 value={finalAmount}
                 onChangeText={setFinalAmount}
                 keyboardType="decimal-pad"
                 style={styles.negotiableInput}
              />
            </View>
            
            {(parseFloat(finalAmount) || 0) < (currentBill?.totalAmount || 0) && (
               <Text style={{color: COLORS.textSecondary, textDecorationLine: 'line-through', marginBottom: 16}}>
                 Original: ₹{currentBill?.totalAmount ? currentBill.totalAmount.toFixed(2) : '0.00'}
               </Text>
            )}

            {/* Split Payment / Cash Return Calculator Button or View */}
            {!showSplitPayment ? (
               <TouchableOpacity 
                 onPress={() => setShowSplitPayment(true)}
                 style={{ width: '100%', backgroundColor: '#f1f5f9', padding: 12, borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' }}
               >
                 <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#475569' }}>� SPLIT OR CASH PAYMENT</Text>
                 <Text style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>Tap to enter cash / upi balance</Text>
               </TouchableOpacity>
            ) : (
            <View style={{ width: '100%', backgroundColor: '#f8fafc', padding: 12, borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' }}>
               <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                 <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#64748b' }}>💰 SPLIT PAYMENT & CALCULATOR</Text>
                 {(cashReceived || upiReceived) ? (
                    <TouchableOpacity onPress={() => { setCashReceived(''); setUpiReceived(''); }} style={{ paddingHorizontal: 8, paddingVertical: 2, backgroundColor: '#e2e8f0', borderRadius: 4 }}>
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#64748b' }}>CLEAR</Text>
                    </TouchableOpacity>
                 ) : null}
               </View>
               <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                 {(() => {
                    const amt = parseFloat(finalAmount) || 0;
                    if (amt <= 0) return null;
                    
                    let chips = [];
                    
                    // Available denominations in India
                    const notes = [10, 20, 50, 100, 200, 500];
                    
                    // Always add exact amount next highest round numbers based on common received cash multiples
                    let next10 = Math.ceil(amt / 10) * 10;
                    let next50 = Math.ceil(amt / 50) * 50;
                    let next100 = Math.ceil(amt / 100) * 100;
                    let next500 = Math.ceil(amt / 500) * 500;
                    
                    if (next10 > amt && next10 - amt <= 50) chips.push(next10);
                    if (next50 > amt) chips.push(next50);
                    if (next100 > amt && next100 !== next50) chips.push(next100);
                    if (next500 > amt && next500 !== next100 && next500 !== next50) chips.push(next500);

                    // Also add standard larger notes if they make sense
                    notes.forEach(note => {
                      if (note > amt && !chips.includes(note)) {
                        chips.push(note);
                      }
                    });

                    chips.sort((a,b) => a-b);
                    chips = Array.from(new Set(chips)).slice(0, 4);
                    
                    if (chips.length === 0) return null;

                    return chips.map(chip => (
                       <TouchableOpacity 
                         key={chip}
                         style={{ flex: 1, backgroundColor: '#e0e7ff', paddingVertical: 8, borderRadius: 8, alignItems: 'center' }}
                         onPress={() => {
                            setCashReceived(chip.toString());
                            setUpiReceived('0');
                         }}
                       >
                         <Text style={{ fontWeight: 'bold', color: COLORS.primary }}>₹{chip}</Text>
                       </TouchableOpacity>
                    ));
                 })()}
               </View>
               <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                 <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#64748b', marginBottom: 4 }}>💵 CASH RECEIVED</Text>
                    <TextInput
                      value={cashReceived}
                      onChangeText={(val) => {
                          setCashReceived(val);
                          const req = parseFloat(finalAmount) || 0;
                          const paidCash = parseFloat(val) || 0;
                          if (val === '') {
                              setUpiReceived('');
                          } else if (paidCash <= req) {
                              setUpiReceived((req - paidCash).toString());
                          } else {
                              setUpiReceived('0');
                          }
                      }}
                      placeholder="Amount (₹)"
                      keyboardType="decimal-pad"
                      style={{ borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#fff', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, fontWeight: '700' }}
                    />
                 </View>
                 <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#64748b', marginBottom: 4 }}>📱 UPI RECEIVED</Text>
                    <TextInput
                      value={upiReceived}
                      onChangeText={(val) => {
                          setUpiReceived(val);
                          const req = parseFloat(finalAmount) || 0;
                          const paidUpi = parseFloat(val) || 0;
                          if (val === '') {
                              setCashReceived('');
                          } else if (paidUpi <= req) {
                              setCashReceived((req - paidUpi).toString());
                          } else {
                              setCashReceived('0');
                          }
                      }}
                      placeholder="Amount (₹)"
                      keyboardType="decimal-pad"
                      style={{ borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#fff', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, fontWeight: '700' }}
                    />
                 </View>
               </View>

               {(() => {
                 const cash = parseFloat(cashReceived) || 0;
                 const upi = parseFloat(upiReceived) || 0;
                 const totalPaid = cash + upi;
                 const required = parseFloat(finalAmount) || 0;
                 
                 if (totalPaid > 0) {
                   const isSufficient = totalPaid >= required;
                   return (
                     <View style={{ 
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center', 
                        backgroundColor: isSufficient ? '#dcfce7' : '#fee2e2', 
                        paddingHorizontal: 12, 
                        paddingVertical: 10, 
                        borderRadius: 8, 
                     }}>
                       <View>
                         <Text style={{ fontSize: 11, color: '#64748b', fontWeight: 'bold' }}>TOTAL PAID</Text>
                         <Text style={{ fontSize: 16, fontWeight: '800', color: '#334155' }}>₹{totalPaid.toFixed(0)}</Text>
                       </View>
                       <View style={{ alignItems: 'flex-end' }}>
                         <Text style={{ 
                            fontSize: 11, 
                            color: isSufficient ? '#166534' : '#991b1b', 
                            fontWeight: 'bold' 
                         }}>
                           {isSufficient ? 'R E T U R N' : 'S H O R T'}
                         </Text>
                         <Text style={{ 
                            fontSize: 22, 
                            fontWeight: '900', 
                            color: isSufficient ? '#15803d' : '#dc2626' 
                         }}>
                           ₹{Math.abs(totalPaid - required).toFixed(0)}
                         </Text>
                       </View>
                     </View>
                   );
                 }
                 return null;
               })()}
            </View>
            )}
            
            <View style={{ width: '100%', alignItems: 'center' }}>
              <ScrollView 
                horizontal 
                pagingEnabled 
                showsHorizontalScrollIndicator={false}
                style={{ width: '100%' }}
                contentContainerStyle={{ alignItems: 'center', justifyContent: 'center' }}
              >
                {availableUpiIds.length > 0 ? (
                  availableUpiIds.map((upi, index) => {
                    const qrAmount = (parseFloat(finalAmount) || 0) - (parseFloat(cashReceived) || 0);
                    const finalQrAmount = qrAmount > 0 ? qrAmount : (finalAmount || (currentBill?.totalAmount || '0'));
                    
                    return (
                    <View key={index} style={{ width: 320, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
                      <View style={styles.qrContainer}>
                        {/* QR Code uses Remaining Amount if Cash is entered */}
                        <QRCode value={`upi://pay?pa=${upi.value}&pn=${encodeURIComponent(shopProfile?.shopName || 'Shop')}&am=${finalQrAmount}&cu=INR`} size={200} />
                      </View>
                      <Text style={{ fontWeight: 'bold', color: COLORS.text, marginBottom: 4, textAlign: 'center' }}>
                        {upi.label || 'UPI ID'} {upi.isDefault ? '(Primary)' : ''}
                      </Text>
                      <Text style={{ fontSize: 12, color: COLORS.textSecondary, textAlign: 'center' }}>{upi.value}</Text>
                    </View>
                    );
                  })
                ) : (
                  <View style={{ width: 320, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
                     <View style={styles.qrContainer}>
                        <QRCode value={`upi://pay?pa=${shopUpiId}&pn=${encodeURIComponent(shopProfile?.shopName || 'Shop')}&am=${((parseFloat(finalAmount) || 0) - (parseFloat(cashReceived) || 0) > 0) ? ((parseFloat(finalAmount) || 0) - (parseFloat(cashReceived) || 0)) : (finalAmount || (currentBill?.totalAmount || '0'))}&cu=INR`} size={200} />
                     </View>
                  </View>
                )}
              </ScrollView>
            </View>
            
            {availableUpiIds.length > 1 && (
               <View style={{ flexDirection: 'row', gap: 6, marginBottom: 16 }}>
                 {availableUpiIds.map((_, i) => (
                   <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#cbd5e1' }} />
                 ))}
               </View> 
            )}
            
            <Text style={styles.scanText}>Scan with any UPI App • Swipe for more</Text>

            <View style={{ flexDirection: 'row', gap: 12, width: '100%', marginBottom: 12 }}>
            {currentBill?.mobile?.length > 9 && shopProfile?.features?.shareWhatsapp !== false && (
              <AppButton 
                title="💬 WhatsApp" 
                variant="success" 
                style={{ flex: 1, backgroundColor: '#22c55e' }}
                onPress={() => shareOnWhatsApp(currentBill.clientName, currentBill.mobile, currentBill.items, currentBill.totalAmount)}
              />
            )}
               <AppButton 
                 title="🖨️ Print Bill" 
                 variant="secondary" 
                 style={{ flex: 1, backgroundColor: '#0f172a' }}
                 textStyle={{ color: '#fff' }}
                 onPress={() => printThermalReceipt(currentBill, shopUpiId, shopProfile?.shopName || 'Shop')}
               />
            </View>

            <View style={{ flexDirection: 'row', gap: 12, width: '100%' }}>
               <AppButton title="Cancel" variant="secondary" onPress={() => setShowPaymentModal(false)} style={{ flex: 1 }} />
               <AppButton title="Done & Save" variant="primary" onPress={saveBillToDatabase} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>


      {/* Contact Picker Modal */}
      <Modal visible={showContactModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowContactModal(false)}>
         <View style={styles.contactModalContainer}>
             <View style={styles.contactModalHeader}>
                 <Text style={styles.contactModalTitle}>Select Client</Text>
                 <TouchableOpacity onPress={() => setShowContactModal(false)} style={styles.closeBtn}>
                     <Text style={{color: COLORS.primary, fontWeight: '600'}}>Cancel</Text>
                 </TouchableOpacity>
             </View>
             
             <View style={styles.searchContainer}>
                 <TextInput 
                     style={styles.searchInput}
                     placeholder="Search contacts..."
                     value={contactSearch}
                     onChangeText={setContactSearch}
                     autoFocus
                 />
             </View>

             {loadingContacts ? (
                 <ActivityIndicator size="large" color={COLORS.primary} style={{marginTop: 50}} />
             ) : (
                 <FlatList
                    data={filteredContacts}
                    keyExtractor={(item) => item.id || Math.random().toString()}
                    keyboardShouldPersistTaps="handled"
                    removeClippedSubviews={true}
                    maxToRenderPerBatch={10}
                    updateCellsBatchingPeriod={50}
                    initialNumToRender={15}
                    windowSize={5}
                    renderItem={({ item }) => (
                         <TouchableOpacity 
                            style={styles.contactRow} 
                            onPress={() => handleContactSelect(item)}
                         >
                             <View style={styles.avatar}>
                                 <Text style={styles.avatarText}>{item.name?.[0] || '?'}</Text>
                             </View>
                             <View>
                                 <Text style={styles.contactName}>{item.name}</Text>
                                 {item.phoneNumbers && item.phoneNumbers.length > 0 && (
                                     <Text style={styles.contactPhone}>{item.phoneNumbers[0].number}</Text>
                                 )}
                             </View>
                         </TouchableOpacity>
                    )}
                 />
             )}
         </View>
      </Modal>

    </KeyboardAvoidingView>

      <UpgradeModal
        visible={upgradeModalVisible}
        featureName="Pre-Orders & Bookings"
        onClose={() => setUpgradeModalVisible(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollView: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  topActions: { flexDirection: 'row', justifyContent: 'space-between', padding: 16 },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16, alignItems: 'center' },
  label: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  smallLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  linkText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
  row: { flexDirection: 'row', marginBottom: 12 },
  amountBox: {
    backgroundColor: COLORS.successBg,
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    alignItems: 'center',
    marginTop: 8
  },
  amountText: { fontSize: 18, fontWeight: '800', color: COLORS.success },
  hintText: { fontSize: 12, color: COLORS.textSecondary, fontStyle: 'italic' },
  emptyText: { textAlign: 'center', color: COLORS.textSecondary, fontStyle: 'italic', padding: 16 },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    alignItems: 'center'
  },
  itemText: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  itemSubText: { fontSize: 12, color: COLORS.textSecondary },
  itemAmount: { fontSize: 16, fontWeight: '700', color: COLORS.primary, marginRight: 12 },
  deleteBtn: { padding: 4 },
  summaryCard: {
    backgroundColor: COLORS.text, // Dark bg for summary
    margin: 16,
    borderRadius: 16,
    padding: 20,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  summaryLabel: { color: '#94a3b8', fontSize: 14, fontWeight: '600' },
  summaryValue: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  summaryTotal: { color: '#4ade80', fontSize: 24, fontWeight: '800' },
  footerActions: { flexDirection: 'row', gap: 12, padding: 16 },
  
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { backgroundColor: 'white', borderRadius: 20, padding: 24, alignItems: 'center', width: '100%', maxWidth: 400 },
  modalTitle: { fontSize: 20, fontWeight: '800', marginBottom: 16, textAlign: 'center' },
  modalAmount: { fontSize: 32, fontWeight: '800', color: COLORS.primary, marginBottom: 24, textAlign: 'center' },
  qrContainer: { 
    padding: 16, 
    backgroundColor: 'white', 
    borderRadius: 12, 
    overflow: 'hidden', 
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  scanText: { color: COLORS.textSecondary, marginBottom: 24, textAlign: 'center' },
  negotiableInput: {
     fontSize: 32, 
     fontWeight: '800', 
     color: COLORS.primary, 
     minWidth: 120,
     textAlign: 'center',
     paddingVertical: 4,
     paddingHorizontal: 8
  },
  
  // Contact Modal
  contactModalContainer: { flex: 1, backgroundColor: '#fff', paddingTop: 20 },
  contactModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  contactModalTitle: { fontSize: 18, fontWeight: '700' },
  closeBtn: { padding: 8 },
  searchContainer: { padding: 16, backgroundColor: '#f8fafc' },
  searchInput: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 12, fontSize: 16 },
  contactRow: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#e0f2fe', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: '#0284c7', fontWeight: 'bold', fontSize: 18 },
  contactName: { fontSize: 16, fontWeight: '600', color: '#334155' },
  contactPhone: { fontSize: 14, color: '#64748b' }
});
