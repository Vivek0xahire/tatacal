import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { FlashList } from '@shopify/flash-list'; // not used here but kept for consistency
import { COLORS } from '../../constants/theme';
import Animated, { FadeIn } from 'react-native-reanimated';

/**
 * Memoized component for a single bill row.
 * Uses Reanimated's FadeIn animation for smooth entry.
 */
const BillItem = React.memo(({ bill, onPress, onDelete, onCall, hideFinancials }) => {
  const renderVal = (v, prefix = '₹') => hideFinancials === 'yes' ? `${prefix}***` : `${prefix}${v.toFixed(0)}`;

  return (
    <Animated.View entering={FadeIn.duration(200)}>
      <TouchableOpacity
        style={styles.billCard}
        onPress={() => onPress(bill.id)}
        activeOpacity={0.7}
      >
        <View style={styles.billHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.billClient}>{bill.clientName}</Text>
            {bill.discount > 0 && (
              <Text style={styles.discountBadge}>🏷️ -{renderVal(bill.discount, '')} discount</Text>
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.billAmount}>{renderVal(bill.totalAmount)}</Text>
            <TouchableOpacity
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => onDelete(bill.id)}
              style={{ marginLeft: 10 }}
            >
              <Text style={{ color: COLORS.danger, fontSize: 18, fontWeight: 'bold' }}>×</Text>
            </TouchableOpacity>
          </View>
        </View>
        <Text style={styles.billDetails}>
          {bill.items.length} items • {bill.totalQuantity.toFixed(2)} units
        </Text>
        <Text style={styles.billTime}>
          {new Date(bill.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
        </Text>
        {bill.expanded && (
          <View style={styles.expandedDetails}>
            <View style={styles.divider} />
            {bill.mobileNumber ? (
              <TouchableOpacity style={styles.callRow} onPress={() => onCall(bill.mobileNumber)}>
                <Text style={styles.callLabel}>📱 Mobile: {bill.mobileNumber}</Text>
                <Text style={styles.callIcon}>📞 Call</Text>
              </TouchableOpacity>
            ) : null}
            <Text style={[styles.expandedHeader, { marginTop: 8 }]}>Item Details:</Text>
            {bill.items.map((item, i) => (
              <View key={i} style={styles.itemRow}>
                <View>
                   <Text style={styles.itemTextDetail}>{i + 1}. {item.quantity} {item.unit} x {renderVal(item.price)}</Text>
                   {item.name && <Text style={{fontSize: 11, color: COLORS.textSecondary, marginLeft: 16}}>{item.name}</Text>}
                </View>
                <Text style={styles.itemAmountDetail}>{renderVal(item.amount)}</Text>
              </View>
            ))}
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
});

export default BillItem;

const styles = StyleSheet.create({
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
