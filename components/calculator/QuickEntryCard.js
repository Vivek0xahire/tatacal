import React, { useState, forwardRef, useImperativeHandle, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Keyboard, Alert } from 'react-native';
import AppCard from '../AppCard';
import AppInput from '../AppInput';
import AppButton from '../AppButton';
import { COLORS } from '../../constants/theme';
import CategoryModal from './CategoryModal';
import Toast from 'react-native-root-toast';

const QuickEntryCard = forwardRef(({ onAddItem, onAddNewCategory, categories }, ref) => {
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('meter'); // To be set via settings
  
  // Category Selection State
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [tempItem, setTempItem] = useState(null);

  const priceRef = useRef(null);
  const quantityRef = useRef(null);

  const amount = (parseFloat(price) || 0) * (parseFloat(quantity) || 0);

  const handleAddItem = useCallback(() => {
    const p = parseFloat(price);
    const q = parseFloat(quantity);

    if (!p || !q) {
      Toast.show('Please enter price and quantity', {
         duration: Toast.durations.SHORT,
         position: Toast.positions.CENTER,
         backgroundColor: '#ef4444',
         textColor: '#fff',
         shadow: true
      });
      return;
    }

    setTempItem({ price: p, quantity: q, unit, amount: p * q });
    Keyboard.dismiss(); // Hide keyboard to show modal clearly
    setShowCategoryModal(true);
  }, [price, quantity, unit]);

  const handleCategorySelected = (categoryName) => {
    setShowCategoryModal(false);
    if (tempItem) {
      onAddItem({ ...tempItem, name: categoryName });
      setPrice('');
      setQuantity('');
      setTempItem(null);
      setTimeout(() => priceRef.current?.focus(), 150);
    }
  };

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

      {/* Replaced Unit Toggle with Category Modal invocation */}
      <View style={[styles.row, { justifyContent: 'flex-end' }]}>
         <View style={{ flex: 1, marginRight: 8 }}>
            {/* Unit options removed to free up space. Will use default meter for now. */}
            <AppButton 
               title="↓ Hide Keypad" 
               variant="ghost" 
               onPress={Keyboard.dismiss} 
               style={{ marginTop: 8 }}
            />
         </View>
         <View style={{ flex: 1, marginLeft: 8 }}>
            <Text style={styles.smallLabel}>Amount</Text>
            <View style={styles.amountBox}>
              <Text style={styles.amountText}>₹{amount.toFixed(2)}</Text>
            </View>
         </View>
      </View>
      
       {showCategoryModal && (
         <CategoryModal 
           visible={showCategoryModal} 
           amount={`₹${amount.toFixed(2)}`}
           price={price}
           categoriesFull={categories}
           onSelectCategory={handleCategorySelected}
           onAddNewCategory={onAddNewCategory}
           onClose={() => setShowCategoryModal(false)}
         />
      )}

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
