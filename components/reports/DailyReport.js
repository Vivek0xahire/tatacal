import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Linking } from 'react-native';
import AppButton from '../AppButton';
import AppInput from '../AppInput';
import AppCard from '../AppCard';
import BillItem from './BillItem';
import { FlashList } from '@shopify/flash-list';
import { COLORS } from '../../constants/theme';

export default function DailyReport({ 
  dailyDate, setDailyDate, loadDailyReport, dailyData, dailyPriceGroupsData, dailyCategoryGroupsData,
  toggleExpand, expandedBillId, handleDeleteBill, hideFinancials
}) {
  const renderVal = (v, decimals = 0) => hideFinancials === 'yes' ? '***' : v.toFixed(decimals);
  
  const handleCall = (mobile) => {
    if (mobile) Linking.openURL(`tel:${mobile}`);
  };

  return (
    <View>
      <AppCard>
        <Text style={styles.label}>Select Date</Text>
        <AppInput
          value={dailyDate}
          onChangeText={setDailyDate}
          placeholder="YYYY-MM-DD"
        />
        <AppButton title="Load Report" onPress={loadDailyReport} />
      </AppCard>

      {dailyData && (
        <>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Total Sales</Text>
              <Text style={styles.statValue}>₹{renderVal(dailyData.summary.totalSales, 2)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Total Qty</Text>
              <Text style={styles.statValue}>{dailyData.summary.totalQuantity.toFixed(2)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Bills</Text>
              <Text style={styles.statValue}>{dailyData.summary.billCount}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Discount</Text>
              <Text style={[styles.statValue, {color: '#ef4444'}]}>₹{renderVal(dailyData.summary.totalDiscount || 0)}</Text>
            </View>
          </View>

          {dailyPriceGroupsData && dailyPriceGroupsData.length > 0 && (
            <AppCard>
              <Text style={styles.label}>Top Selling Prices</Text>
              {dailyPriceGroupsData.map((group, index) => (
                <View key={index} style={styles.priceGroupRow}>
                  <View style={styles.priceBadge}>
                    <Text style={styles.priceText}>₹{renderVal(group.price)}</Text>
                    <Text style={styles.priceUnitPer}>/{group.unit}</Text>
                  </View>
                  <View style={styles.priceDetails}>
                    <Text style={styles.priceStats}>{group.totalQuantity.toFixed(2)} {group.unit}s</Text>
                    <Text style={styles.priceSales}>₹{renderVal(group.totalSales)}</Text>
                  </View>
                </View>
              ))}
            </AppCard>
          )}

          {dailyCategoryGroupsData && dailyCategoryGroupsData.length > 0 && (
            <AppCard>
              <Text style={styles.label}>Top Categories</Text>
              {dailyCategoryGroupsData.map((group, index) => (
                <View key={index} style={styles.priceGroupRow}>
                  <View style={[styles.priceBadge, {backgroundColor: '#d1fae5'}]}>
                    <Text style={[styles.priceText, {color: '#059669', fontSize: 13}]} numberOfLines={1}>{group.category}</Text>
                  </View>
                  <View style={styles.priceDetails}>
                    <Text style={styles.priceStats}>{group.totalQuantity.toFixed(2)} units</Text>
                    <Text style={[styles.priceSales, {color: '#059669'}]}>₹{renderVal(group.totalSales)}</Text>
                  </View>
                </View>
              ))}
            </AppCard>
          )}

          <AppCard style={{ padding: 0 }}>
            <View style={{ padding: 16 }}>
              <Text style={styles.label}>Bills ({dailyData.bills.length})</Text>
            </View>
            <View style={{ flex: 1, minHeight: 300, width: '100%', paddingHorizontal: 16 }}>
              <FlashList
                data={dailyData.bills}
                estimatedItemSize={120}
                keyExtractor={(item, index) => item.id ? item.id.toString() : index.toString()}
                renderItem={({ item: bill }) => {
                  const billWithExpanded = { ...bill, expanded: expandedBillId === bill.id };
                  return (
                    <BillItem
                      bill={billWithExpanded}
                      onPress={toggleExpand}
                      onDelete={handleDeleteBill}
                      onCall={handleCall}
                      hideFinancials={hideFinancials}
                    />
                  );
                }}
              />
            </View>
          </AppCard>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  statsGrid: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 16, gap: 8 },
  statCard: { 
    flex: 1, 
    backgroundColor: COLORS.surface, 
    padding: 16, 
    borderRadius: 12, 
    alignItems: 'center', 
    justifyContent: 'center',
    borderWidth: 1, 
    borderColor: COLORS.border,
    minHeight: 80
  },
  statLabel: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 6, textAlign: 'center' },
  statValue: { fontSize: 18, fontWeight: '800', color: COLORS.primary, textAlign: 'center' },
  
  priceGroupRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  priceBadge: { paddingHorizontal: 10, paddingVertical: 4, backgroundColor: COLORS.primaryLight, borderRadius: 8, marginRight: 12, minWidth: 70, alignItems: 'center' },
  priceText: { fontSize: 16, fontWeight: '800', color: COLORS.primary },
  priceUnitPer: { fontSize: 10, color: COLORS.primary },
  priceDetails: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceStats: { fontSize: 14, color: COLORS.textSecondary },
  priceSales: { fontSize: 14, fontWeight: '700', color: COLORS.success },

  billCard: { backgroundColor: COLORS.background, borderRadius: 8, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border },
  billHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  billClient: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  discountBadge: { fontSize: 11, color: '#ef4444', marginTop: 2, fontWeight: '600' },
  billAmount: { fontSize: 16, fontWeight: '800', color: COLORS.primary },
  billDetails: { fontSize: 13, color: COLORS.textSecondary },
  billTime: { fontSize: 12, color: '#94a3b8', marginTop: 4, textAlign: 'right' },
  
  expandedDetails: { marginTop: 10 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 8 },
  callRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#eef2ff', padding: 8, borderRadius: 6, marginBottom: 8 },
  callLabel: { fontSize: 14, color: COLORS.text, fontWeight: '500' },
  callIcon: { fontSize: 13, color: COLORS.primary, fontWeight: '700' },
  expandedHeader: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  itemTextDetail: { fontSize: 14, color: COLORS.text },
  itemAmountDetail: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
});
