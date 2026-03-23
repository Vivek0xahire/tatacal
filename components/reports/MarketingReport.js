import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Linking, ScrollView, RefreshControl } from 'react-native';
import AppButton from '../AppButton';
import AppCard from '../AppCard';
import { COLORS } from '../../constants/theme';
import Toast from 'react-native-root-toast';
import { getShopDataLocal } from '../../utils/shopStorage';

const CustomerCard = React.memo(({ name, lastVisit, totalSpent, visitCount, mobileNumber, onWhatsApp, onSMS }) => (
  <View style={styles.cardContainer}>
    <View style={{ flex: 1 }}>
      <Text style={styles.buyerName} numberOfLines={1}>{name || 'Unknown'}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
        <Text style={styles.buyerStats}>Visit: {new Date(lastVisit).toLocaleDateString()}</Text>
        <View style={styles.dot} />
        <Text style={styles.buyerStats}>Spend: ₹{totalSpent.toFixed(0)}</Text>
      </View>
    </View>
    <View style={{ flexDirection: 'row', gap: 6 }}>
       <AppButton 
         title="WhatsApp" 
         variant="success" 
         onPress={() => onWhatsApp(mobileNumber, name)}
         style={styles.actionBtn}
         textStyle={styles.actionBtnText}
       />
       <AppButton 
         title="SMS" 
         variant="outline" 
         onPress={() => onSMS(mobileNumber)}
         style={styles.actionBtnOutline}
         textStyle={styles.actionBtnOutlineText}
       />
    </View>
  </View>
));

export default function MarketingReport({ 
  marketingData, loadMarketingList 
}) {
  const [filterMonth, setFilterMonth] = useState('All');
  const [sortBy, setSortBy] = useState('date_desc');
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const itemsPerPage = 20;

  const months = [
    { value: 'All', label: 'All' },
    { value: '01', label: 'Jan' },
    { value: '02', label: 'Feb' },
    { value: '03', label: 'Mar' },
    { value: '04', label: 'Apr' },
    { value: '05', label: 'May' },
    { value: '06', label: 'Jun' },
    { value: '07', label: 'Jul' },
    { value: '08', label: 'Aug' },
    { value: '09', label: 'Sep' },
    { value: '10', label: 'Oct' },
    { value: '11', label: 'Nov' },
    { value: '12', label: 'Dec' },
  ];

  const sortOptions = [
    { value: 'date_desc', label: 'Latest First' },
    { value: 'price_desc', label: 'Highest Spend' },
    { value: 'price_asc', label: 'Lowest Spend' },
    { value: 'name_asc', label: 'Name (A-Z)' },
  ];

  const processedData = useMemo(() => {
    if (!marketingData) return [];
    
    let result = [...marketingData];

    if (filterMonth !== 'All') {
      result = result.filter(item => {
        if (!item.lastVisit) return false;
        const date = new Date(item.lastVisit);
        return (date.getMonth() + 1).toString().padStart(2, '0') === filterMonth;
      });
    }

    result.sort((a, b) => {
      if (sortBy === 'date_desc') return new Date(b.lastVisit || 0) - new Date(a.lastVisit || 0);
      if (sortBy === 'date_asc') return new Date(a.lastVisit || 0) - new Date(b.lastVisit || 0);
      if (sortBy === 'price_desc') return (b.totalSpent || 0) - (a.totalSpent || 0);
      if (sortBy === 'price_asc') return (a.totalSpent || 0) - (b.totalSpent || 0);
      if (sortBy === 'name_asc') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'name_desc') return (b.name || '').localeCompare(a.name || '');
      return 0;
    });

    return result;
  }, [marketingData, filterMonth, sortBy]);

  const pagedData = processedData.slice(0, page * itemsPerPage);
  const hasMore = pagedData.length < processedData.length;

  const handleFilterMonth = (val) => {
    setFilterMonth(val);
    setPage(1);
  };

  const handleSortBy = (val) => {
    setSortBy(val);
    setPage(1);
  };
  
  const openWhatsAppChat = useCallback(async (mobile, name) => {
    let dShopName = 'Your Shop';
    try {
      const shopProfile = await getShopDataLocal();
      if (shopProfile?.shopName) dShopName = shopProfile.shopName;
    } catch {}

    const msg = `Namaste ${name || ''} ji,\n\n${dShopName} me naya stock aaya hai! 🛍️\nEk baar jarur visit karein.\n\nThank you!`;
    const url = `whatsapp://send?phone=91${mobile}&text=${encodeURIComponent(msg)}`;
    Linking.openURL(url).catch(() => Toast.show('Error: WhatsApp not found', { duration: Toast.durations.LONG, position: Toast.positions.BOTTOM, backgroundColor: '#ef4444', textColor: '#fff' }));
  }, []);

  const openSMSApp = useCallback(async (mobile) => {
    let dShopName = 'Your Shop';
    try {
      const shopProfile = await getShopDataLocal();
      if (shopProfile?.shopName) dShopName = shopProfile.shopName;
    } catch {}

    const msg = `${dShopName} me naya stock aaya hai! Visit us soon.`;
    const url = `sms:${mobile}?body=${encodeURIComponent(msg)}`;
    Linking.openURL(url).catch(() => Toast.show('Error: Could not open SMS app', { duration: Toast.durations.LONG, position: Toast.positions.BOTTOM, backgroundColor: '#ef4444', textColor: '#fff' }));
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    if (loadMarketingList) {
      await loadMarketingList();
    }
    setRefreshing(false);
  }, [loadMarketingList]);

  return (
    <ScrollView 
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
      }
      contentContainerStyle={{ paddingTop: 16 }}
    >
      <View style={styles.controlsContainer}>
        <Text style={styles.controlLabel}>Month</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {months.map(m => (
            <TouchableOpacity 
              key={m.value} 
              style={[styles.chip, filterMonth === m.value && styles.chipActive]} 
              onPress={() => handleFilterMonth(m.value)}
            >
              <Text style={[styles.chipText, filterMonth === m.value && styles.chipTextActive]}>{m.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={[styles.controlsContainer, { marginBottom: 12 }]}>
        <Text style={styles.controlLabel}>Sort</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {sortOptions.map(s => (
            <TouchableOpacity 
              key={s.value} 
              style={[styles.chip, sortBy === s.value && styles.chipActive]} 
              onPress={() => handleSortBy(s.value)}
            >
              <Text style={[styles.chipText, sortBy === s.value && styles.chipTextActive]}>{s.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {!marketingData ? (
        <Text style={styles.emptyText}>Pull down to load list</Text>
      ) : (
        <View style={{ paddingHorizontal: 16 }}>
          <Text style={{ fontSize: 11, color: COLORS.textLight, marginBottom: 8, fontWeight: '500' }}>
             Showing {pagedData.length} of {processedData.length} customers
          </Text>
          {pagedData.map((customer, index) => (
            <CustomerCard 
              key={customer.mobileNumber || index}
              name={customer.name}
              lastVisit={customer.lastVisit}
              totalSpent={customer.totalSpent}
              visitCount={customer.visitCount}
              mobileNumber={customer.mobileNumber}
              onWhatsApp={openWhatsAppChat}
              onSMS={openSMSApp}
            />
          ))}
          
          {processedData.length === 0 && <Text style={styles.emptyText}>No customers match the active filters.</Text>}

          {hasMore && (
            <TouchableOpacity style={styles.loadMoreBtn} onPress={() => setPage(page + 1)}>
              <Text style={styles.loadMoreText}>Load More</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  emptyText: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 24, paddingBottom: 24 },
  
  // Controls
  controlsContainer: {
    paddingHorizontal: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  controlLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textLight,
    marginRight: 12,
    width: 45,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  chipTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  
  // Cards
  cardContainer: {
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  buyerName: { fontSize: 15, fontWeight: '600', color: COLORS.text, marginBottom: 2 },
  buyerStats: { fontSize: 12, color: COLORS.textSecondary },
  dot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: COLORS.textLight, marginHorizontal: 6 },
  
  // Actions
  actionBtn: { paddingVertical: 6, paddingHorizontal: 10, minWidth: 80, height: 28 },
  actionBtnText: { fontSize: 11, fontWeight: '600' },
  actionBtnOutline: { paddingVertical: 5, paddingHorizontal: 10, minWidth: 60, height: 28, backgroundColor: 'transparent', borderWidth: 1, borderColor: COLORS.border },
  actionBtnOutlineText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  
  loadMoreBtn: {
    paddingVertical: 10,
    alignItems: 'center',
    marginVertical: 16,
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  loadMoreText: {
    color: COLORS.primary,
    fontWeight: '600',
    fontSize: 13,
  },
});
