import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Linking } from 'react-native';
import AppButton from '../AppButton';
import AppCard from '../AppCard';
import { COLORS } from '../../constants/theme';

export default function MarketingReport({ 
  marketingData, loadMarketingList 
}) {
  
  const openWhatsAppChat = (mobile, name) => {
    const msg = `Namaste ${name || ''} ji,\n\nTata Matching Center me naya stock aaya hai! 🛍️\nEk baar jarur visit karein.\n\nThank you!`;
    const url = `whatsapp://send?phone=91${mobile}&text=${encodeURIComponent(msg)}`;
    Linking.openURL(url).catch(() => Alert.alert('Error', 'WhatsApp not found'));
  };

  const openSMSApp = (mobile) => {
    const msg = `Tata Matching Center me naya stock aaya hai! Visit us soon.`;
    const url = `sms:${mobile}?body=${encodeURIComponent(msg)}`;
    Linking.openURL(url).catch(() => Alert.alert('Error', 'Could not open SMS app'));
  };

  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, paddingHorizontal: 16 }}>
        <Text style={styles.sectionTitle}>Marketing List</Text>
        <AppButton title="Refresh List" onPress={loadMarketingList} variant="outline" style={{ height: 40, paddingVertical: 0 }} />
      </View>

      {!marketingData ? (
        <Text style={styles.emptyText}>Click Refresh to load list</Text>
      ) : (
        <View style={{ paddingHorizontal: 16 }}>
          {marketingData.map((customer, index) => (
            <AppCard key={index} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.buyerName}>{customer.name || 'Unknown'}</Text>
                  <Text style={styles.buyerStats}>Last Visit: {new Date(customer.lastVisit).toLocaleDateString()}</Text>
                  <Text style={styles.buyerSubStats}>Spend: ₹{customer.totalSpent.toFixed(0)} • Visits: {customer.visitCount}</Text>
                </View>
                <View style={{ gap: 8 }}>
                   <AppButton 
                     title="WhatsApp" 
                     variant="success" 
                     onPress={() => openWhatsAppChat(customer.mobileNumber, customer.name)}
                     style={{ paddingVertical: 6, paddingHorizontal: 10, minWidth: 90 }}
                     textStyle={{ fontSize: 12 }}
                   />
                   <AppButton 
                     title="SMS" 
                     variant="primary" 
                     onPress={() => openSMSApp(customer.mobileNumber)}
                     style={{ paddingVertical: 6, paddingHorizontal: 10, minWidth: 90 }}
                     textStyle={{ fontSize: 12 }}
                   />
                </View>
              </View>
            </AppCard>
          ))}
          {marketingData.length === 0 && <Text style={styles.emptyText}>No customers with mobile numbers found.</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text },
  emptyText: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 24 },
  buyerName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  buyerStats: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  buyerSubStats: { fontSize: 12, color: COLORS.textLight, marginTop: 2 },
});
