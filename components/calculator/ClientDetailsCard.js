import React, { useState, forwardRef, useImperativeHandle, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import AppCard from '../AppCard';
import AppInput from '../AppInput';
import { COLORS } from '../../constants/theme';

const ClientDetailsCard = forwardRef(({ onOpenContactPicker, onSubmitEditing }, ref) => {
  const [clientName, setClientName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [showMobileInput, setShowMobileInput] = useState(false);

  const clientNameRef = useRef(null);
  const mobileRef = useRef(null);

  useImperativeHandle(ref, () => ({
    getDetails: () => ({ clientName, customerMobile }),
    setContact: (name, mobile) => {
      setClientName(name || '');
      if (mobile) {
        setCustomerMobile(mobile);
        setShowMobileInput(true);
      } else {
        setCustomerMobile('');
        setShowMobileInput(true);
      }
    },
    reset: () => {
      setClientName('');
      setCustomerMobile('');
      setShowMobileInput(false);
    },
    focusClientName: () => clientNameRef.current?.focus(),
    focusMobile: () => mobileRef.current?.focus(),
  }));

  return (
    <AppCard>
      <View style={styles.cardHeaderRow}>
        <Text style={styles.label}>Client Details</Text>
        <View style={{flexDirection:'row', gap:10}}>
            <TouchableOpacity onPress={onOpenContactPicker}>
                <Text style={[styles.linkText, { marginRight: 8 }]}>📖 Contacts</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => {
                const toggled = !showMobileInput;
                setShowMobileInput(toggled);
                if (toggled) setTimeout(() => mobileRef.current?.focus(), 100);
            }}>
               <Text style={[styles.linkText, showMobileInput && { color: COLORS.success }]}>
                 {showMobileInput ? 'Hide Mobile' : 'Add Mobile'}
               </Text>
            </TouchableOpacity>
        </View>
      </View>
      
      <AppInput
        ref={clientNameRef}
        placeholder="Client Name (Optional)"
        value={clientName}
        onChangeText={setClientName}
        returnKeyType="next"
        onSubmitEditing={() => showMobileInput ? mobileRef.current?.focus() : onSubmitEditing()}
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
          onSubmitEditing={onSubmitEditing}
        />
      )}
    </AppCard>
  );
});

export default React.memo(ClientDetailsCard);

const styles = StyleSheet.create({
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16, alignItems: 'center' },
  label: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  linkText: { fontSize: 14, color: COLORS.primary, fontWeight: '600' },
});
