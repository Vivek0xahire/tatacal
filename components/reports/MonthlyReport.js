import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions, Linking } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import AppButton from '../AppButton';
import AppInput from '../AppInput';
import AppCard from '../AppCard';
import { COLORS } from '../../constants/theme';

export default function MonthlyReport({
  monthlyYear, setMonthlyYear, monthlyMonth, setMonthlyMonth, loadMonthlyReport,
  monthlyData, monthlyChartData, priceGroupsData,
  toggleExpand, expandedBillId, handleDeleteBill 
}) {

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
              <Text style={styles.statValue}>₹{monthlyData.summary.totalSales.toFixed(0)}</Text>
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
                    <Text style={styles.priceText}>₹{group.price}</Text>
                    <Text style={styles.priceUnitPer}>/{group.unit}</Text>
                  </View>
                  <View style={styles.priceDetails}>
                    <Text style={styles.priceStats}>{group.totalQuantity.toFixed(2)} units</Text>
                    <Text style={styles.priceSales}>₹{group.totalSales.toFixed(0)}</Text>
                  </View>
                </View>
              ))}
            </AppCard>
          )}

          <AppCard>
            <Text style={styles.label}>All Bills</Text>
            {monthlyData.bills.slice(0, 30).map((bill, index) => (
              <TouchableOpacity
                key={index}
                style={styles.billCard}
                onPress={() => toggleExpand(bill.id)}
                activeOpacity={0.7}
              >
                <View style={styles.billHeader}>
                  <Text style={styles.billClient}>{bill.clientName}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.billAmount}>₹{bill.totalAmount.toFixed(0)}</Text>
                    <TouchableOpacity
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      onPress={() => handleDeleteBill(bill.id)}
                      style={{ marginLeft: 10 }}
                    >
                      <Text style={{ color: COLORS.danger, fontSize: 18, fontWeight: 'bold' }}>×</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <Text style={styles.billDetails}>
                   {new Date(bill.date).toLocaleDateString()} • {bill.items.length} items
                </Text>

                {expandedBillId === bill.id && (
                  <View style={styles.expandedDetails}>
                    <View style={styles.divider} />
                    {bill.mobileNumber ? (
                      <TouchableOpacity style={styles.callRow} onPress={() => handleCall(bill.mobileNumber)}>
                         <Text style={styles.callLabel}>📱 Mobile: {bill.mobileNumber}</Text>
                         <Text style={styles.callIcon}>📞 Call</Text>
                      </TouchableOpacity>
                    ) : null}
                    {bill.items.map((item, i) => (
                      <View key={i} style={styles.itemRow}>
                        <Text style={styles.itemTextDetail}>{i + 1}. {item.quantity} {item.unit} x ₹{item.price}</Text>
                        <Text style={styles.itemAmountDetail}>₹{item.amount.toFixed(0)}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </TouchableOpacity>
            ))}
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
