import React, { useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Dimensions } from 'react-native';
import { COLORS } from '../../constants/theme';
import Animated, { FadeInUp, FadeOutDown } from 'react-native-reanimated';

export default function CategoryModal({ visible, amount, price, categoriesFull, onSelectCategory, onAddNewCategory, onClose }) {
  const [selectedCat, setSelectedCat] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const { sortedCategories, matchedSet } = React.useMemo(() => {
    if (!visible || !categoriesFull) return { sortedCategories: [], matchedSet: new Set() };
    
    let matchedNames = [];
    let unmatchedNames = [];
    const priceStr = String(price);

    for (let i = 0; i < categoriesFull.length; i++) {
        const cat = categoriesFull[i];
        const name = typeof cat === 'string' ? cat : cat.name;
        let isMatch = false;
        
        if (cat.prices && priceStr && cat.prices.includes(priceStr)) {
            const pricesArray = cat.prices.split(',');
            for (let j = 0; j < pricesArray.length; j++) {
                if (pricesArray[j].trim() === priceStr) {
                    isMatch = true;
                    break;
                }
            }
        }
        
        if (isMatch) matchedNames.push(name);
        else unmatchedNames.push(name);
    }
    
    if (matchedNames.length === 0 && unmatchedNames.length === 0) {
        return { sortedCategories: ['Plain Fabric', 'Printed Fabric', 'Matching', 'Other'], matchedSet: new Set() };
    }
    
    return { 
        sortedCategories: matchedNames.concat(unmatchedNames), 
        matchedSet: new Set(matchedNames) 
    };
  }, [visible, categoriesFull, price]);

  React.useEffect(() => {
    if (visible) {
      if (sortedCategories.length > 0) {
        setSelectedCat(sortedCategories[0]);
      } else {
        setSelectedCat('Plain Fabric');
      }
    }
  }, [visible, price]);

  const handleCreateNew = async (nameToAdd) => {
    if (!nameToAdd.trim()) return;
    
    if (onAddNewCategory) {
       await onAddNewCategory(nameToAdd.trim(), String(price));
       onSelectCategory(nameToAdd.trim());
    }
    setSearchQuery('');
  };

  if (!visible) return null;

  const trimmedSearch = searchQuery.trim();
  const lowerSearch = trimmedSearch.toLowerCase();
  
  const filteredCategories = React.useMemo(() => {
    if (!lowerSearch) return sortedCategories;
    return sortedCategories.filter(c => c.toLowerCase().includes(lowerSearch));
  }, [sortedCategories, lowerSearch]);

  const showAddBtn = lowerSearch.length > 0 && !sortedCategories.some(c => c.toLowerCase() === lowerSearch);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View 
          entering={FadeInUp.duration(200).springify()} 
          exiting={FadeOutDown.duration(150)}
          style={styles.modalCard}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Select Category</Text>
            <Text style={styles.amountHint}>For {amount}</Text>
          </View>

          <View style={styles.searchContainer}>
             <Text style={{fontSize: 16, marginRight: 8}}>🔍</Text>
             <TextInput 
               style={styles.searchInput}
               placeholder="Search or Type new to Add..."
               value={searchQuery}
               onChangeText={setSearchQuery}
               placeholderTextColor="#94a3b8"
             />
             {searchQuery.length > 0 && (
               <TouchableOpacity onPress={() => setSearchQuery('')} style={{padding: 4}}>
                 <Text style={{fontSize: 16, color: '#94a3b8'}}>✕</Text>
               </TouchableOpacity>
             )}
          </View>

          <ScrollView style={{ maxHeight: Dimensions.get('window').height * 0.55 }} showsVerticalScrollIndicator={false}>
             <View style={styles.grid}>
             {filteredCategories.map((catName) => {
                const isSelected = selectedCat === catName;
                const isMatched = matchedSet.has(catName);
                
                return (
                  <TouchableOpacity 
                    key={catName} 
                    style={[
                      styles.btn, 
                      isSelected ? styles.btnPrimary : (isMatched ? styles.btnMatched : styles.btnDefault)
                    ]}
                    onPress={() => onSelectCategory(catName)}
                    activeOpacity={0.7}
                  >
                     <View style={styles.btnContent}>
                       <Text style={[
                         styles.btnText, 
                         isSelected ? styles.textSelected : (isMatched ? styles.textMatched : styles.textDefault)
                       ]}>
                          {catName}
                       </Text>
                       {isMatched && !isSelected && <Text style={styles.iconMatched}>🎯</Text>}
                       {isSelected && <Text style={styles.iconSelected}>✓</Text>}
                     </View>
                  </TouchableOpacity>
                );
             })}
             
             {showAddBtn && (
               <TouchableOpacity 
                 style={styles.addNewBtn}
                 onPress={() => handleCreateNew(searchQuery)}
                 activeOpacity={0.7}
               >
                  <Text style={styles.addNewBtnText}>✨ Add "{searchQuery}"</Text>
               </TouchableOpacity>
             )}
             
             {filteredCategories.length === 0 && !showAddBtn && (
               <Text style={styles.emptyText}>No categories found.</Text>
             )}
             </View>
          </ScrollView>
          
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
             <Text style={styles.closeBtnText}>Cancel</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    padding: 24,
    borderRadius: 20,
    width: '100%',
    maxWidth: 400,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 }
  },
  header: {
    alignItems: 'center',
    marginBottom: 16
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '500'
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
  },
  amountHint: {
    fontSize: 15,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 4
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'flex-start'
  },
  btn: {
    backgroundColor: '#f8fafc',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    width: '48%', // Ensures exactly 2 items per row
    alignItems: 'center',
    justifyContent: 'center'
  },
  btnPrimary: {
    backgroundColor: COLORS.primary,
    borderWidth: 0,
    elevation: 4,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 }
  },
  btnText: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center'
  },
  btnMatched: {
    borderWidth: 1.5,
    borderColor: COLORS.primary
  },
  btnDefault: {
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  btnContent: { flexDirection: 'row', alignItems: 'center' },
  textSelected: { color: 'white' },
  textMatched: { color: COLORS.primary },
  textDefault: { color: COLORS.text },
  iconMatched: { marginLeft: 4, fontSize: 12 },
  iconSelected: { marginLeft: 6, color: 'white', fontWeight: 'bold' },
  addNewBtn: {
    backgroundColor: '#fff',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#94a3b8',
    paddingVertical: 14,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8
  },
  addNewBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text
  },
  emptyText: {
    width: '100%',
    textAlign: 'center',
    color: COLORS.textSecondary,
    marginTop: 20,
    fontStyle: 'italic'
  },
  closeBtn: {
    marginTop: 20,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#f1f5f9'
  },
  closeBtnText: {
    color: COLORS.textSecondary,
    fontWeight: '700',
    fontSize: 16
  }
});
