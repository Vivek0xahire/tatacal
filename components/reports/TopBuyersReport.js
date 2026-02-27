import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import AppCard from '../AppCard';
import AppButton from '../AppButton';
import AppInput from '../AppInput';
import { FlashList } from '@shopify/flash-list';
import { COLORS } from '../../constants/theme';

const MEDALS = ['🥇', '🥈', '🥉'];

export default function TopBuyersReport({
  topBuyersLimit, setTopBuyersLimit,
  loadTopBuyers, topBuyersData,
  hideFinancials
}) {
  const maxPurchase = topBuyersData && topBuyersData.length > 0 ? topBuyersData[0].totalPurchases : 1;
  const renderVal = (v) => hideFinancials === 'yes' ? '***' : v.toFixed(0);

  return (
    <View>
      {/* Controls */}
      <AppCard>
        <Text style={styles.label}>Top Buyers</Text>
        <AppInput
          value={topBuyersLimit}
          onChangeText={setTopBuyersLimit}
          placeholder="Limit (e.g. 10)"
          keyboardType="numeric"
        />
        <AppButton title="Load Top Buyers" onPress={loadTopBuyers} />
      </AppCard>

      {/* Results */}
      {topBuyersData && topBuyersData.length > 0 ? (
        <AppCard style={{ flex: 1, minHeight: 300 }}>
          <Text style={styles.label}>Ranking ({topBuyersData.length} customers)</Text>
          <View style={{ flex: 1, minHeight: 250, width: '100%' }}>
            <FlashList
              data={topBuyersData}
              estimatedItemSize={80}
              keyExtractor={(item, index) => index.toString()}
              renderItem={({ item: buyer, index }) => {
                const widthPct = (buyer.totalPurchases / maxPurchase) * 100;
                return (
                  <View style={styles.buyerRow}>
                    {/* Rank */}
                    <Text style={styles.rank}>
                      {index < 3 ? MEDALS[index] : `#${index + 1}`}
                    </Text>

                    {/* Info */}
                    <View style={{ flex: 1 }}>
                      <View style={styles.buyerHeader}>
                        <Text style={styles.buyerName} numberOfLines={1}>
                          {buyer._id || 'Unknown'}
                        </Text>
                        <Text style={styles.buyerAmount}>
                          ₹{renderVal(buyer.totalPurchases)}
                        </Text>
                      </View>

                      {/* Progress bar */}
                      <View style={styles.barBg}>
                        <View style={[styles.barFill, { width: `${widthPct}%` }]} />
                      </View>

                      <View style={styles.buyerMeta}>
                        <Text style={styles.metaText}>{buyer.billCount} bills</Text>
                        <Text style={styles.metaDot}>·</Text>
                        <Text style={styles.metaText}>{buyer.totalQuantity.toFixed(1)} meters</Text>
                      </View>
                    </View>
                  </View>
                );
              }}
            />
          </View>
        </AppCard>
      ) : topBuyersData && topBuyersData.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyIcon}>🏆</Text>
          <Text style={styles.emptyText}>Koi data nahi mila</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 12 },

  buyerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rank: { fontSize: 20, width: 40, textAlign: 'center', marginTop: 2 },

  buyerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  buyerName: { fontSize: 15, fontWeight: '700', color: COLORS.text, flex: 1, marginRight: 8 },
  buyerAmount: { fontSize: 15, fontWeight: '800', color: COLORS.primary },

  barBg: { height: 6, backgroundColor: COLORS.border, borderRadius: 3, overflow: 'hidden', marginBottom: 6 },
  barFill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: 3 },

  buyerMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: COLORS.textSecondary },
  metaDot: { fontSize: 12, color: COLORS.textSecondary },

  emptyBox: { alignItems: 'center', paddingVertical: 48 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 16, color: COLORS.textSecondary },
});
