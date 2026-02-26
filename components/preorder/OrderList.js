import React, { useCallback, useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import OrderCard from './OrderCard';
import { COLORS } from '../../constants/theme';

const PAGE_SIZE = 10; // Load 10 orders at a time

export default function OrderList({
    showList, setShowList, searchQuery, setSearchQuery,
    activeTab, setActiveTab, filteredOrders,
    onEdit, onComplete, onDelete, onCall, onWhatsApp
}) {
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

    // Reset visible count when tab or search changes
    useEffect(() => {
        setVisibleCount(PAGE_SIZE);
    }, [activeTab, searchQuery]);

    const visibleOrders = filteredOrders.slice(0, visibleCount);
    const hasMore = visibleCount < filteredOrders.length;
    const remaining = filteredOrders.length - visibleCount;

    const loadMore = () => {
        setVisibleCount(prev => prev + PAGE_SIZE);
    };

    return (
        <>
            {/* View Orders Toggle */}
            <AppButton 
                title={showList ? '🙈 Hide Orders' : `👇 View Orders List (${filteredOrders.length})`}
                variant="ghost"
                onPress={() => setShowList(!showList)}
                style={{ marginBottom: 12, backgroundColor: '#e2e8f0' }}
                textStyle={{ color: COLORS.textSecondary }}
            />

            {showList && (
            <View style={styles.listSection}>
                 <AppInput 
                      placeholder="🔍 Search Client or Token..."
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      style={{ backgroundColor: '#fff' }}
                  />

                 <View style={styles.tabs}>
                     <TouchableOpacity style={[styles.tab, activeTab === 'pending' && styles.tabActive]} onPress={() => setActiveTab('pending')}>
                         <Text style={[styles.tabText, activeTab === 'pending' && styles.tabTextActive]}>
                           Pending ({activeTab === 'pending' ? filteredOrders.length : ''})
                         </Text>
                     </TouchableOpacity>
                     <TouchableOpacity style={[styles.tab, activeTab === 'completed' && styles.tabActive]} onPress={() => setActiveTab('completed')}>
                         <Text style={[styles.tabText, activeTab === 'completed' && styles.tabTextActive]}>
                           Completed ({activeTab === 'completed' ? filteredOrders.length : ''})
                         </Text>
                     </TouchableOpacity>
                 </View>

                 {/* Render only visible orders (paginated) */}
                 {visibleOrders.length === 0 ? (
                   <Text style={styles.emptyText}>No orders found.</Text>
                 ) : (
                   visibleOrders.map(item => (
                     <OrderCard 
                       key={item.id.toString()}
                       item={item} 
                       onEdit={onEdit} 
                       onComplete={onComplete} 
                       onDelete={onDelete}
                       onCall={onCall}
                       onWhatsApp={onWhatsApp}
                     />
                   ))
                 )}

                 {/* Load More Button */}
                 {hasMore && (
                   <TouchableOpacity style={styles.loadMoreBtn} onPress={loadMore}>
                     <Text style={styles.loadMoreText}>
                       👇 Load More ({remaining} remaining)
                     </Text>
                   </TouchableOpacity>
                 )}

                 {/* Total count info */}
                 {filteredOrders.length > 0 && (
                   <Text style={styles.countText}>
                     Showing {visibleOrders.length} of {filteredOrders.length} orders
                   </Text>
                 )}
            </View>
            )}
        </>
    );
}

const styles = StyleSheet.create({
  listSection: { marginTop: 8 },
  tabs: { flexDirection: 'row', marginBottom: 16, backgroundColor: COLORS.border, borderRadius: 10, padding: 4 },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  tabActive: { backgroundColor: COLORS.surface, shadowOpacity: 0.1 },
  tabText: { fontWeight: '700', color: COLORS.textSecondary },
  tabTextActive: { color: COLORS.primary },
  emptyText: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 20 },
  loadMoreBtn: { 
    padding: 14, 
    backgroundColor: '#eff6ff', 
    borderRadius: 10, 
    alignItems: 'center', 
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe'
  },
  loadMoreText: { color: COLORS.primary, fontWeight: '700', fontSize: 14 },
  countText: { textAlign: 'center', color: COLORS.textSecondary, fontSize: 12, marginTop: 8, marginBottom: 16 },
});
