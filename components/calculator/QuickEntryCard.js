import React, { useState, forwardRef, useImperativeHandle, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Keyboard, Alert } from 'react-native';
import AppCard from '../AppCard';
import AppInput from '../AppInput';
import AppButton from '../AppButton';
import { COLORS } from '../../constants/theme';

const QuickEntryCard = forwardRef(({ onAddItem }, ref) => {
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('meter');

  const priceRef = useRef(null);
  const quantityRef = useRef(null);

  const amount = (parseFloat(price) || 0) * (parseFloat(quantity) || 0);

  const handleAddItem = useCallback(() => {
    const p = parseFloat(price);
    const q = parseFloat(quantity);

    if (!p || !q) {
      Alert.alert('Error', 'Please enter price and quantity');
      return;
    }

    onAddItem({ price: p, quantity: q, unit, amount: p * q });
    setPrice('');
    setQuantity('');
    setTimeout(() => priceRef.current?.focus(), 100);
  }, [price, quantity, unit, onAddItem]);

  useImperativeHandle(ref, () => ({
    focusPrice: () => priceRef.current?.focus(),
    focusQuantity: () => quantityRef.current?.focus(),
    reset: () => {
      setPrice('');
      setQuantity('');
    },
    setEditMode: (item) => {
      setPrice(item.price.toString());
      setQuantity(item.quantity.toString());
      setUnit(item.unit);
      priceRef.current?.focus();
    },
  }));

  return (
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
            onSubmitEditing={handleAddItem}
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
  );
});

export default React.memo(QuickEntryCard);

const styles = StyleSheet.create({
  label: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  smallLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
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
});
