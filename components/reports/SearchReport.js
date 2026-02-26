import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { COLORS } from '../../constants/theme';
import { searchBillsByClient } from '../../utils/database';

export default function SearchReport() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const handleSearch = useCallback(async (text) => {
    setQuery(text);
    if (text.trim().length < 1) {
      setResults([]);
      setSearched(false);
      setExpandedId(null);
      return;
    }
    setLoading(true);
    const res = await searchBillsByClient(text);
    setLoading(false);
    setSearched(true);
    if (res.success) {
      setResults(res.bills);
      setExpandedId(null);
    }
  }, []);

  const toggleExpand = (id) => {
    setExpandedId(prev => (prev === id ? null : id));
  };

  const handleCall = (mobile) => {
    if (mobile) Linking.openURL(`tel:${mobile}`);
  };

  // Aggregate summary for a client across all their shown bills
  const totalForClient = results.reduce(
    (acc, b) => ({
      amount: acc.amount + b.totalAmount,
      qty: acc.qty + b.totalQuantity,
      discount: acc.discount + (b.discount || 0),
    }),
    { amount: 0, qty: 0, discount: 0 }
  );

  const renderBill = ({ item: bill, index }) => {
    const isExpanded = expandedId === bill.id;
    const billDate = new Date(bill.date);
    const dateStr = billDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = billDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

    return (
      <TouchableOpacity
        style={[styles.billCard, isExpanded && styles.billCardExpanded]}
        activeOpacity={0.75}
        onPress={() => toggleExpand(bill.id)}
      >
        {/* ── Bill Row Header ── */}
        <View style={styles.billHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.billDate}>{dateStr}  {timeStr}</Text>
            {bill.mobileNumber ? (
              <Text style={styles.billMobile}>📱 {bill.mobileNumber}</Text>
            ) : null}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.billAmount}>₹{bill.totalAmount.toFixed(0)}</Text>
            {bill.discount > 0 && (
              <Text style={styles.billDiscount}>🏷️ -₹{bill.discount.toFixed(0)}</Text>
            )}
          </View>
          <Text style={styles.chevron}>{isExpanded ? '▲' : '▼'}</Text>
        </View>

        <View style={styles.billMeta}>
          <Text style={styles.metaText}>{bill.items.length} item{bill.items.length > 1 ? 's' : ''}</Text>
          <Text style={styles.metaDot}>·</Text>
          <Text style={styles.metaText}>{bill.totalQuantity.toFixed(2)} meters</Text>
        </View>

        {/* ── Expanded Detail ── */}
        {isExpanded && (
          <View style={styles.expandBox}>
            <View style={styles.divider} />

            {/* Call button */}
            {bill.mobileNumber ? (
              <TouchableOpacity style={styles.callRow} onPress={() => handleCall(bill.mobileNumber)}>
                <Text style={styles.callText}>📞 Call {bill.mobileNumber}</Text>
              </TouchableOpacity>
            ) : null}

            {/* Items Table Header */}
            <View style={styles.tableHead}>
              <Text style={[styles.th, { flex: 0.8 }]}>Qty</Text>
              <Text style={[styles.th, { flex: 0.8 }]}>Price</Text>
              <Text style={[styles.th, { flex: 1, textAlign: 'right' }]}>Amount</Text>
            </View>

            {/* Items */}
            {bill.items.map((item, i) => (
              <View key={i} style={styles.itemRow}>
                <Text style={[styles.td, { flex: 0.8 }]}>{item.quantity} {item.unit || 'm'}</Text>
                <Text style={[styles.td, { flex: 0.8 }]}>₹{item.price}</Text>
                <Text style={[styles.td, styles.tdRight, { flex: 1 }]}>₹{(item.amount || item.quantity * item.price).toFixed(0)}</Text>
              </View>
            ))}

            {/* Totals Block */}
            <View style={styles.totalsBlock}>
              {bill.discount > 0 && (
                <>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Subtotal</Text>
                    <Text style={styles.totalValue}>₹{(bill.totalAmount + bill.discount).toFixed(0)}</Text>
                  </View>
                  <View style={styles.totalRow}>
                    <Text style={[styles.totalLabel, { color: '#ef4444' }]}>Discount 🏷️</Text>
                    <Text style={[styles.totalValue, { color: '#ef4444' }]}>-₹{bill.discount.toFixed(0)}</Text>
                  </View>
                </>
              )}
              <View style={[styles.totalRow, styles.grandTotalRow]}>
                <Text style={styles.grandLabel}>Total Paid</Text>
                <Text style={styles.grandValue}>₹{bill.totalAmount.toFixed(0)}</Text>
              </View>
            </View>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* ── Search Bar ── */}
      <View style={styles.searchBox}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Client ka naam likhein..."
          placeholderTextColor={COLORS.textLight}
          value={query}
          onChangeText={handleSearch}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => { setQuery(''); setResults([]); setSearched(false); setExpandedId(null); }}>
            <Text style={styles.clearBtn}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ── Loading ── */}
      {loading && (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} size="large" />
      )}

      {/* ── Summary Strip (if results) ── */}
      {!loading && results.length > 0 && (
        <View style={styles.summaryStrip}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryVal}>{results.length}</Text>
            <Text style={styles.summaryLabel}>Bills</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryVal}>₹{totalForClient.amount.toFixed(0)}</Text>
            <Text style={styles.summaryLabel}>Total</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryVal, { color: '#ef4444' }]}>₹{totalForClient.discount.toFixed(0)}</Text>
            <Text style={styles.summaryLabel}>Discount</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryVal}>{totalForClient.qty.toFixed(1)}m</Text>
            <Text style={styles.summaryLabel}>Qty</Text>
          </View>
        </View>
      )}

      {/* ── Results List ── */}
      {!loading && (
        <View style={{ flex: 1, minHeight: 200 }}>
          <FlashList
            data={results}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderBill}
            contentContainerStyle={styles.listContent}
            estimatedItemSize={120}
            ListEmptyComponent={
              searched && !loading ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyIcon}>🔎</Text>
                  <Text style={styles.emptyTitle}>Koi bill nahi mila</Text>
                  <Text style={styles.emptySubtitle}>"{query}" ke liye koi record nahi hai</Text>
                </View>
              ) : !searched ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyIcon}>👆</Text>
                  <Text style={styles.emptyTitle}>Client naam search karein</Text>
                  <Text style={styles.emptySubtitle}>Upar search box mein naam likhein aur bills dhundein</Text>
                </View>
              ) : null
            }
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  // Search Bar
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 12,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBorder,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  searchIcon: { fontSize: 18, marginRight: 8 },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: COLORS.text,
    paddingVertical: 0,
  },
  clearBtn: { fontSize: 16, color: COLORS.textSecondary, paddingLeft: 8, fontWeight: 'bold' },

  // Summary Strip
  summaryStrip: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryVal: { fontSize: 16, fontWeight: '800', color: COLORS.primary },
  summaryLabel: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  summaryDivider: { width: 1, backgroundColor: COLORS.border },

  // List
  listContent: { paddingHorizontal: 16, paddingBottom: 60 },

  // Bill Card
  billCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  billCardExpanded: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: '#FAFCFF',
  },
  billHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  billDate: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  billMobile: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  billAmount: { fontSize: 17, fontWeight: '800', color: COLORS.primary },
  billDiscount: { fontSize: 12, color: '#ef4444', fontWeight: '600', marginTop: 2 },
  chevron: { fontSize: 11, color: COLORS.textSecondary, marginLeft: 8, marginTop: 3 },

  billMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 4 },
  metaText: { fontSize: 12, color: COLORS.textSecondary },
  metaDot: { fontSize: 12, color: COLORS.textSecondary },

  // Expanded
  expandBox: { marginTop: 8 },
  divider: { height: 1, backgroundColor: COLORS.border, marginBottom: 10 },

  callRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 12,
  },
  callText: { fontSize: 13, fontWeight: '600', color: COLORS.primary },

  // Items table
  tableHead: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: 6,
    marginBottom: 4,
  },
  th: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  itemRow: { flexDirection: 'row', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  td: { fontSize: 13, color: COLORS.text },
  tdRight: { textAlign: 'right', fontWeight: '600' },

  // Totals
  totalsBlock: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  totalLabel: { fontSize: 13, color: COLORS.textSecondary },
  totalValue: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  grandTotalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    marginTop: 4,
    marginBottom: 0,
  },
  grandLabel: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  grandValue: { fontSize: 15, fontWeight: '800', color: COLORS.primary },

  // Empty State
  emptyBox: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  emptyIcon: { fontSize: 52, marginBottom: 16 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, textAlign: 'center', marginBottom: 8 },
  emptySubtitle: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
});
