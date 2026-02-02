import React, { useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import OrderCard from './OrderCard';
import { COLORS } from '../../constants/theme';

export default function OrderList({
    showList, setShowList, searchQuery, setSearchQuery,
    activeTab, setActiveTab, filteredOrders,
    onEdit, onComplete, onDelete, onCall, onWhatsApp
}) {
    
    const renderItem = useCallback(({ item }) => (
        <OrderCard 
           item={item} 
           onEdit={onEdit} 
           onComplete={onComplete} 
           onDelete={onDelete}
           onCall={onCall}
           onWhatsApp={onWhatsApp}
        />
    ), [onEdit, onComplete, onDelete, onCall, onWhatsApp]);

    return (
        <>
            {/* View Orders Toggle */}
            <AppButton 
                title={showList ? '🙈 Hide Orders' : '👇 View Orders List'}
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
                         <Text style={[styles.tabText, activeTab === 'pending' && styles.tabTextActive]}>Pending</Text>
                     </TouchableOpacity>
                     <TouchableOpacity style={[styles.tab, activeTab === 'completed' && styles.tabActive]} onPress={() => setActiveTab('completed')}>
                         <Text style={[styles.tabText, activeTab === 'completed' && styles.tabTextActive]}>Completed</Text>
                     </TouchableOpacity>
                 </View>

                 <FlatList
                    data={filteredOrders}
                    renderItem={renderItem}
                    keyExtractor={item => item.id.toString()}
                    scrollEnabled={false}
                    initialNumToRender={5}
                    ListEmptyComponent={<Text style={styles.emptyText}>No orders found.</Text>}
                 />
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
});
