import React, { useState, useRef, useEffect } from 'react';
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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import * as Speech from 'expo-speech';
import { saveBill, initDatabase, getUpiIds } from '../utils/database';
import { syncData } from '../utils/sync';

// Reusable Components & Theme
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import AppCard from '../components/AppCard';

import { COLORS, SPACING } from '../constants/theme';

export default function CalculatorScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  
  // State
  const [clientName, setClientName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [showMobileInput, setShowMobileInput] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [currentBill, setCurrentBill] = useState(null);
  const [shopUpiId, setShopUpiId] = useState(''); 
  const [availableUpiIds, setAvailableUpiIds] = useState([]);
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('meter');
  const [items, setItems] = useState([]);
  const [totalQty, setTotalQty] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0);
  const [finalAmount, setFinalAmount] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Refs
  const priceRef = useRef(null);
  const quantityRef = useRef(null);
  const clientNameRef = useRef(null);
  const mobileRef = useRef(null);
  const scrollViewRef = useRef(null);
  const lastTap = useRef(null);

  // Computed
  const amount = (parseFloat(price) || 0) * (parseFloat(quantity) || 0);

  // Swipe Gesture
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        return Math.abs(gestureState.dx) > Math.abs(gestureState.dy) && Math.abs(gestureState.dx) > 10;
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
    loadUpiConfig();
  }, []);

  useEffect(() => {
    let qty = 0;
    let amt = 0;
    items.forEach(item => {
      qty += item.quantity;
      amt += item.amount;
    });
    setTotalQty(qty);
    setTotalAmount(amt);
  }, [items]);

  const loadUpiConfig = async () => {
    const res = await getUpiIds();
    if (res.success && res.ids.length > 0) {
      setAvailableUpiIds(res.ids);
      const def = res.ids.find(i => i.isDefault) || res.ids[0];
      setShopUpiId(def.value);
    }
  };

  const addItem = () => {
    const p = parseFloat(price);
    const q = parseFloat(quantity);

    if (!p || !q) {
      Alert.alert('Error', 'Please enter price and quantity');
      return;
    }

    const newItem = { price: p, quantity: q, unit, amount: p * q };
    setItems([...items, newItem]);
    setPrice('');
    setQuantity('');
    setTimeout(() => priceRef.current?.focus(), 100);
  };



  const removeItem = (index) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const editItem = (item, index) => {
    setPrice(item.price.toString());
    setQuantity(item.quantity.toString());
    setUnit(item.unit);
    removeItem(index);
    priceRef.current?.focus();
  };

  const clearAll = () => {
    Alert.alert('Clear All', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Clear', 
        style: 'destructive', 
        onPress: () => {
          setItems([]);
          setPrice('');
          setQuantity('');
          priceRef.current?.focus();
        } 
      }
    ]);
  };

  const speakBillAmount = async (name, amountVal) => {
    try {
       // Logic: 
       // If Name: "Dhanyavad [Name] tamara [Amount] rupees nu bill tayu"
       // Else: "Dhanyavad tamara [Amount] rupees thaya"
       
       const isNameProvided = name && name.trim().length > 0;
       
       // Round to 2 decimal places if needed, or just integer if .00
       // Usually speaking "120.50" is fine.
       const amountSpeak = parseFloat(amountVal).toFixed(0) == amountVal ? amountVal : parseFloat(amountVal).toFixed(2);
       
       let text = '';
       if (isNameProvided) {
         text = `Dhanyavad ${name} tamara ${amountSpeak} rupees nu bill thayu`;
       } else {
         text = `Dhanyavad tamara ${amountSpeak} rupees thaya`;
       }

       // Stop any previous speech
       await Speech.stop();

       // Check for Gujarati voice
       const voices = await Speech.getAvailableVoicesAsync();
       // Filter for Gujarati. If strictly female is needed, it's hard to guarantee without specific ID, 
       // but strictly 'gu-IN' usually defaults correctly on Android/iOS for local languages.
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
      Alert.alert('Error', 'Please add at least one item');
      return;
    }

    let finalClientName = clientName.trim();
    if (!finalClientName) {
      const now = new Date();
      finalClientName = `Guest-${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}${String(now.getSeconds()).padStart(2,'0')}`;
    }

    setCurrentBill({
      clientName: finalClientName,
      totalAmount,
      items,
      mobile: customerMobile.trim()
    });
    setFinalAmount(totalAmount.toString());
    setShowPaymentModal(true);
    
    // Speak the bill details
    speakBillAmount(clientName, totalAmount);
  };

  const saveBillToDatabase = async () => {
    try {
      const finalVal = parseFloat(finalAmount) || currentBill.totalAmount;
      const discount = currentBill.totalAmount - finalVal;
      
      // USER REQUEST: Save the Negotiated Final Amount as the main "totalAmount"
      // This ensures all dashboards/reports reflect actual revenue collected.
      const result = await saveBill({
        clientName: currentBill.clientName,
        items: currentBill.items,
        totalQuantity: totalQty,
        totalAmount: finalVal, // <--- Using negotiated amount here
        discount: discount,
        date: new Date().toISOString(),
        mobileNumber: currentBill.mobile
      });

      if (result.success) {
        Alert.alert('Success', 'Bill saved successfully!');
        setShowPaymentModal(false);
        setClientName('');
        setCustomerMobile('');
        setItems([]);
        setPrice('');
        setQuantity('');
        clientNameRef.current?.focus();
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to save bill');
    }
  };

  const shareOnWhatsApp = (client, mobile, billItems, total) => {
    let msg = `🛍️ *Tata Matching Center*\n📄 *Bill Receipt*\n👤 Customer: ${client}\n📅 Date: ${new Date().toLocaleDateString('en-IN')}\n--------------------------------\n`;
    billItems.forEach((item, index) => {
      msg += `${index + 1}. *${item.quantity} ${item.unit}* x ₹${item.price} = ₹${item.amount.toFixed(2)}\n`;
    });
    msg += `--------------------------------\n💰 *Grand Total: ₹${total.toFixed(2)}*\n--------------------------------\n\n🙏 *Tata Matching me aane ke liye shukriya!*\n✨ Kripya new fabric status dekhne ke liye hamara number save kijiye.\n\n⭐ *Rate your experience:*\nHamein aur behtar banane ke liye ye form bharein:\nhttps://docs.google.com/forms/d/e/1FAIpQLSfNckqHtlNaSTt7QK6H4kaGYA2mUcU9GWnFQDHu0KbWfM-kbw/viewform?usp=pp_url&entry.197481412=${encodeURIComponent(client)}${mobile ? `&entry.1093752390=${encodeURIComponent(mobile)}` : ''}\n\nReply with 1-5 stars ⭐`;

    const whatsappUrl = `whatsapp://send?phone=91${mobile}&text=${encodeURIComponent(msg)}`;
    
    Linking.canOpenURL(whatsappUrl).then(supported => {
      if (!supported) {
        const smsUrl = `sms:${mobile}?body=${encodeURIComponent(msg.replace(/\*/g, ''))}`;
        Linking.openURL(smsUrl).catch(() => Alert.alert('Error', 'WhatsApp/SMS not available'));
      } else {
        return Linking.openURL(whatsappUrl);
      }
    }).catch(err => console.error('Error', err));
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    setPrice('');
    setQuantity('');
    setTimeout(() => {
      setRefreshing(false);
      priceRef.current?.focus();
    }, 500); 
  }, []);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      {...panResponder.panHandlers}
    >
      <ScrollView 
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={{ paddingBottom: 150 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />
        }
      >
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <Text style={styles.headerTitle}>New Bill</Text>
        </View>

        {/* Navigation Links */}
        <View style={styles.topActions}>
          <AppButton 
            title="📅 Bookings" 
            variant="outline"
            style={{ flex: 1, backgroundColor: '#f0fdf4', borderColor: '#bbf7d0', paddingVertical: 8, height: 40, marginRight: 8 }}
            textStyle={{ color: '#15803d', fontSize: 13 }}
            onPress={() => navigation.navigate('PreOrder')}
          />
          <AppButton 
            title="📸 Gallery" 
            variant="outline"
            style={{ flex: 1, backgroundColor: '#fef3c7', borderColor: '#fcd34d', paddingVertical: 8, height: 40, marginRight: 8 }}
            textStyle={{ color: '#b45309', fontSize: 13 }}
            onPress={() => navigation.navigate('Gallery')}
          />
          <AppButton 
            title="Reports →" 
            variant="outline"
            style={{ flex: 1, backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', paddingVertical: 8, height: 40 }}
            textStyle={{ color: COLORS.primary, fontSize: 13 }}
            onPress={() => navigation.navigate('Reports')}
          />
        </View>

        {/* Client Details */}
        <AppCard>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.label}>Client Details</Text>
            <TouchableOpacity onPress={() => {
                setShowMobileInput(!showMobileInput);
                if (!showMobileInput) setTimeout(() => mobileRef.current?.focus(), 100);
            }}>
               <Text style={[styles.linkText, showMobileInput && { color: COLORS.success }]}>
                 {showMobileInput ? 'Cancel Share' : '💬 Share on WhatsApp'}
               </Text>
            </TouchableOpacity>
          </View>
          
          <AppInput
            ref={clientNameRef}
            placeholder="Client Name (Optional)"
            value={clientName}
            onChangeText={setClientName}
            returnKeyType="next"
            onSubmitEditing={() => showMobileInput ? mobileRef.current?.focus() : priceRef.current?.focus()}
          />
          
          {showMobileInput && (
            <AppInput
              ref={mobileRef}
              label="Mobile Number"
              placeholder="Enter 10-digit number"
              value={customerMobile}
              onChangeText={setCustomerMobile}
              keyboardType="phone-pad"
              maxLength={15}
              style={{ borderColor: COLORS.success }}
              returnKeyType="next"
              onSubmitEditing={() => priceRef.current?.focus()}
            />
          )}
        </AppCard>



        {/* Quick Entry */}
        <AppCard>
          <Text style={styles.label}>Quick Entry</Text>
          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <AppInput
                ref={priceRef}
                label="Price (₹)"
                value={price}
                onChangeText={setPrice}
                placeholder="0"
                keyboardType="decimal-pad"
                returnKeyType="next"
                onSubmitEditing={() => quantityRef.current?.focus()}
                blurOnSubmit={false}
              />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <AppInput
                ref={quantityRef}
                label="Quantity"
                value={quantity}
                onChangeText={setQuantity}
                placeholder="0"
                keyboardType="decimal-pad"
                returnKeyType="done"
                onSubmitEditing={addItem}
              />
            </View>
          </View>

          <View style={styles.row}>
             <View style={{ flex: 1, marginRight: 8 }}>
                 <Text style={[styles.smallLabel, { marginBottom: 8 }]}>Unit</Text>
                 <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                   {['meter', 'foot', 'piece', 'yard'].map((u) => (
                     <AppButton
                       key={u}
                       title={u}
                       variant={unit === u ? 'primary' : 'outline'}
                       onPress={() => setUnit(u)}
                       style={{ 
                         flex: 1, 
                         minWidth: 60, 
                         paddingVertical: 8, 
                         paddingHorizontal: 0,
                         backgroundColor: unit === u ? COLORS.primary : COLORS.background 
                       }}
                       textStyle={{ fontSize: 12 }}
                     />
                   ))}
                 </View>
             </View>
             <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.smallLabel}>Amount</Text>
                <View style={styles.amountBox}>
                  <Text style={styles.amountText}>₹{amount.toFixed(2)}</Text>
                </View>
             </View>
          </View>
          
          <AppButton 
             title="↓ Hide Keypad" 
             variant="ghost" 
             onPress={Keyboard.dismiss} 
             style={{ marginTop: 8 }}
          />
        </AppCard>

        {/* Items List */}
        <AppCard>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.label}>Items ({items.length})</Text>
            {items.length > 0 && <Text style={styles.hintText}>Double tap to edit</Text>}
          </View>

          {items.length === 0 ? (
            <Text style={styles.emptyText}>No items added yet</Text>
          ) : (
            items.map((item, index) => (
              <TouchableOpacity 
                key={index} 
                style={styles.itemRow}
                activeOpacity={0.7}
                onPress={() => {
                   const now = Date.now();
                   if (lastTap.current && (now - lastTap.current) < 300) {
                       editItem(item, index);
                   } else {
                       lastTap.current = now;
                   }
                }}
              >
                <View>
                  <Text style={styles.itemText}>{item.quantity} {item.unit} x ₹{item.price}</Text>
                  <Text style={styles.itemSubText}>Ref: {index + 1}</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={styles.itemAmount}>₹{item.amount.toFixed(2)}</Text>
                  <TouchableOpacity onPress={() => removeItem(index)} style={styles.deleteBtn}>
                    <Text style={{ color: '#ef4444', fontWeight: 'bold' }}>×</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))
          )}
        </AppCard>

        {/* Summary Card */}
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

        {/* Footer Actions */}
        <View style={styles.footerActions}>
           <AppButton 
             title="Clear" 
             variant="danger" 
             onPress={clearAll} 
             style={{ flex: 1, backgroundColor: '#fee2e2', borderColor: '#fee2e2' }}
             textStyle={{ color: '#ef4444' }}
           />
           <AppButton 
             title="Submit Bill" 
             variant="primary" 
             onPress={submitBill} 
             disabled={items.length === 0}
             style={{ flex: 2 }}
           />
        </View>

      </ScrollView>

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
            
            
            <View style={{ width: '100%', alignItems: 'center' }}>
              <ScrollView 
                horizontal 
                pagingEnabled 
                showsHorizontalScrollIndicator={false}
                style={{ width: '100%' }}
                contentContainerStyle={{ alignItems: 'center', justifyContent: 'center' }}
              >
                {availableUpiIds.length > 0 ? (
                  availableUpiIds.map((upi, index) => (
                    <View key={index} style={{ width: 320, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
                      <View style={styles.qrContainer}>
                        {/* QR Code uses Negotiated Amount */}
                        <QRCode value={`upi://pay?pa=${upi.value}&pn=Tata Matching&am=${finalAmount || (currentBill?.totalAmount || '0')}&cu=INR`} size={200} />
                      </View>
                      <Text style={{ fontWeight: 'bold', color: COLORS.text, marginBottom: 4, textAlign: 'center' }}>
                        {upi.label || 'UPI ID'} {upi.isDefault ? '(Primary)' : ''}
                      </Text>
                      <Text style={{ fontSize: 12, color: COLORS.textSecondary, textAlign: 'center' }}>{upi.value}</Text>
                    </View>
                  ))
                ) : (
                  <View style={{ width: 320, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
                     <View style={styles.qrContainer}>
                        <QRCode value={`upi://pay?pa=${shopUpiId}&pn=Tata Matching&am=${finalAmount || (currentBill?.totalAmount || '0')}&cu=INR`} size={200} />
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

            {currentBill?.mobile?.length > 9 && (
              <AppButton 
                title="💬 Share on WhatsApp" 
                variant="success" 
                style={{ width: '100%', marginBottom: 12, backgroundColor: '#22c55e' }}
                onPress={() => shareOnWhatsApp(currentBill.clientName, currentBill.mobile, currentBill.items, currentBill.totalAmount)}
              />
            )}

            <View style={{ flexDirection: 'row', gap: 12, width: '100%' }}>
               <AppButton title="Cancel" variant="secondary" onPress={() => setShowPaymentModal(false)} style={{ flex: 1 }} />
               <AppButton title="Done & Save" variant="primary" onPress={saveBillToDatabase} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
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
  }
});
