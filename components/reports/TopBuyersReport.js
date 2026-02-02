import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import AppButton from '../AppButton';
import AppInput from '../AppInput';
import AppCard from '../AppCard';
import { COLORS } from '../../constants/theme';

export default function TopBuyersReport({ 
  topBuyersLimit, setTopBuyersLimit, loadTopBuyers, topBuyersData 
}) {
  return (
    <View>
      <AppCard>
        <Text style={styles.label}>Top Buyers Limit</Text>
        <AppInput
          value={topBuyersLimit}
          onChangeText={setTopBuyersLimit}
          keyboardType="number-pad"
          placeholder="10"
        />
        <AppButton title="Load Top Buyers" onPress={loadTopBuyers} />
      </AppCard>

      {topBuyersData && (
        <View style={{ paddingHorizontal: 16 }}>
          <Text style={[styles.label, { marginVertical: 12 }]}>Ranking</Text>
          {topBuyersData.map((buyer, index) => (
            <AppCard key={index} style={{ marginBottom: 12 }}>
               <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={styles.rankBadge}>
                      <Text style={styles.rankText}>#{index + 1}</Text>
                    </View>
                    <View>
                      <Text style={styles.buyerName}>{buyer._id || 'Unknown'}</Text>
                      <Text style={styles.buyerStats}>{buyer.billCount} bills • {buyer.totalQuantity.toFixed(1)} units</Text>
                    </View>
                  </View>
                  <Text style={styles.buyerAmount}>₹{buyer.totalPurchases.toFixed(0)}</Text>
               </View>
            </AppCard>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  rankBadge: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  rankText: { fontWeight: 'bold', color: COLORS.primary, fontSize: 12 },
  buyerName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  buyerStats: { fontSize: 13, color: COLORS.textSecondary },
  buyerAmount: { fontSize: 16, fontWeight: '800', color: COLORS.success },
});
