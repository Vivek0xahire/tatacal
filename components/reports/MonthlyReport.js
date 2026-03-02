import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions, Linking } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import AppButton from '../AppButton';
import AppInput from '../AppInput';
import AppCard from '../AppCard';
import BillItem from './BillItem';
import { FlashList } from '@shopify/flash-list';
import { COLORS } from '../../constants/theme';

export default function MonthlyReport({
  monthlyYear, setMonthlyYear, monthlyMonth, setMonthlyMonth, loadMonthlyReport,
  monthlyData, monthlyChartData, priceGroupsData, monthlyCategoryGroupsData,
  toggleExpand, expandedBillId, handleDeleteBill, hideFinancials
}) {
  const renderVal = (v, decimals = 0) => hideFinancials === 'yes' ? '***' : v.toFixed(decimals);

  const handleCall = (mobile) => {
    if (mobile) Linking.openURL(`tel:${mobile}`);
  };

  return (
    <View>
      <AppCard>
        <Text style={styles.label}>Select Month</Text>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <AppInput
              label="Year"
              value={monthlyYear}
              onChangeText={setMonthlyYear}
              placeholder="2026"
              keyboardType="number-pad"
            />
          </View>
          <View style={{ flex: 1, marginLeft: 8 }}>
            <AppInput
              label="Month"
              value={monthlyMonth}
              onChangeText={setMonthlyMonth}
              placeholder="1-12"
              keyboardType="number-pad"
            />
          </View>
        </View>
        <AppButton title="Load Report" onPress={loadMonthlyReport} />
      </AppCard>

      {monthlyData && (
        <>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Sales</Text>
              <Text style={styles.statValue}>₹{renderVal(monthlyData.summary.totalSales)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Qty</Text>
              <Text style={styles.statValue}>{monthlyData.summary.totalQuantity.toFixed(0)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Count</Text>
              <Text style={styles.statValue}>{monthlyData.summary.billCount}</Text>
            </View>
          </View>

          {monthlyChartData && monthlyChartData.length > 0 && (
            <AppCard>
              <Text style={styles.label}>Sales Trend</Text>
              <LineChart
                data={{
                  labels: monthlyChartData.map(d => d.day.toString()),
                  datasets: [{
                    data: monthlyChartData.map(d => d.sales),
                    color: (opacity = 1) => COLORS.primary,
                    strokeWidth: 2
                  }]
                }}
                width={Dimensions.get('window').width - 64} // Card padding (16*2) + Screen padding (16*2)
                height={200}
                chartConfig={{
                  backgroundColor: '#ffffff',
                  backgroundGradientFrom: '#ffffff',
                  backgroundGradientTo: '#ffffff',
                  decimalPlaces: 0,
                  color: (opacity = 1) => COLORS.primary,
                  labelColor: (opacity = 1) => COLORS.textSecondary,
                  style: { borderRadius: 12 },
                  propsForDots: { r: '3', strokeWidth: '1', stroke: COLORS.primary }
                }}
                formatYLabel={(val) => hideFinancials === 'yes' ? '***' : val}
                bezier
                style={{ marginVertical: 8, borderRadius: 12 }}
              />
            </AppCard>
          )}

          {priceGroupsData && priceGroupsData.length > 0 && (
            <AppCard>
              <Text style={styles.label}>Top Selling Prices</Text>
              {priceGroupsData.map((group, index) => (
                <View key={index} style={styles.priceGroupRow}>
                  <View style={styles.priceBadge}>
                    <Text style={styles.priceText}>₹{renderVal(group.price)}</Text>
                    <Text style={styles.priceUnitPer}>/{group.unit}</Text>
                  </View>
                  <View style={styles.priceDetails}>
                    <Text style={styles.priceStats}>{group.totalQuantity.toFixed(2)} units</Text>
                    <Text style={styles.priceSales}>₹{renderVal(group.totalSales)}</Text>
                  </View>
                </View>
              ))}
            </AppCard>
          )}

          {monthlyCategoryGroupsData && monthlyCategoryGroupsData.length > 0 && (
            <AppCard>
              <Text style={styles.label}>Top Categories</Text>
              {monthlyCategoryGroupsData.map((group, index) => (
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
              <Text style={styles.label}>All Bills</Text>
            </View>
            <View style={{ flex: 1, minHeight: 300, width: '100%', paddingHorizontal: 16 }}>
              <FlashList
                data={monthlyData.bills.slice(0, 30)}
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
  statsGrid: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 16, marginBottom: 16 },
  statCard: { flex: 1, backgroundColor: COLORS.surface, padding: 12, borderRadius: 12, alignItems: 'center', marginHorizontal: 4, borderWidth: 1, borderColor: COLORS.border },
  statLabel: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 4 },
  statValue: { fontSize: 16, fontWeight: '800', color: COLORS.primary },

  priceGroupRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  priceBadge: { paddingHorizontal: 10, paddingVertical: 4, backgroundColor: COLORS.primaryLight, borderRadius: 8, marginRight: 12, minWidth: 60, alignItems: 'center' },
  priceText: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  priceUnitPer: { fontSize: 10, color: COLORS.primary },
  priceDetails: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceStats: { fontSize: 13, color: COLORS.textSecondary },
  priceSales: { fontSize: 13, fontWeight: '700', color: COLORS.success },

  billCard: { backgroundColor: COLORS.background, borderRadius: 8, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border },
  billHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  billClient: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  billAmount: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  billDetails: { fontSize: 12, color: COLORS.textSecondary },
  
  expandedDetails: { marginTop: 10 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 8 },
  callRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#eef2ff', padding: 8, borderRadius: 6, marginBottom: 8 },
  callLabel: { fontSize: 13, color: COLORS.text, fontWeight: '500' },
  callIcon: { fontSize: 12, color: COLORS.primary, fontWeight: '700' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  itemTextDetail: { fontSize: 13, color: COLORS.text },
  itemAmountDetail: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
});
