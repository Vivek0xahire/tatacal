import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import AppButton from '../AppButton';
import AppInput from '../AppInput';
import AppCard from '../AppCard';
import { COLORS } from '../../constants/theme';

export default function SettingsReport({ 
  upiList, newUpiLabel, setNewUpiLabel, newUpiValue, setNewUpiValue,
  handleAddUpi, handleSetDefaultUpi, handleDeleteUpi 
}) {
  return (
    <View style={{ paddingHorizontal: 16 }}>
      <Text style={styles.sectionTitle}>Shop Settings</Text>
      
      <AppCard>
        <Text style={styles.label}>Manage UPI IDs</Text>
        
        <AppInput
          placeholder="Label (e.g. Shop, Personal)"
          value={newUpiLabel}
          onChangeText={setNewUpiLabel}
        />
        <AppInput
          placeholder="UPI ID (e.g. mob@bank)"
          value={newUpiValue}
          onChangeText={setNewUpiValue}
        />
        <AppButton title="Add UPI ID" onPress={handleAddUpi} style={{ marginTop: 8 }} />

        <View style={styles.divider} />

        <Text style={[styles.label, { fontSize: 14 }]}>Saved IDs:</Text>
        {upiList.length === 0 ? (
          <Text style={{ color: COLORS.textLight, fontStyle: 'italic' }}>No UPI IDs added.</Text>
        ) : (
          upiList.map((item) => (
             <View key={item.id} style={styles.upiRow}>
                <View style={{ flex: 1 }}>
                   <Text style={{ fontWeight: 'bold', color: COLORS.text }}>
                      {item.label} 
                      {item.isDefault && <Text style={{ color: COLORS.success }}> (Default)</Text>}
                   </Text>
                   <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>{item.value}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {!item.isDefault && (
                    <AppButton 
                      title="Set Default" 
                      variant="outline" 
                      onPress={() => handleSetDefaultUpi(item.id)} 
                      style={{ paddingVertical: 6, paddingHorizontal: 8, height: 32 }}
                      textStyle={{ fontSize: 10 }}
                    />
                  )}
                  <AppButton 
                    title="Delete" 
                    variant="danger" 
                    onPress={() => handleDeleteUpi(item.id)}
                    style={{ paddingVertical: 6, paddingHorizontal: 8, height: 32 }}
                    textStyle={{ fontSize: 10 }}
                  />
                </View>
             </View>
          ))
        )}
      </AppCard>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: 16 },
  label: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 16 },
  upiRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border },
});
