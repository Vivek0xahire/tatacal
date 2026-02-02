import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, StyleSheet } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import AppCard from '../../components/AppCard';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import { COLORS } from '../../constants/theme';

export default function PreOrderForm({ 
    editingId, clientName, setClientName, mobile, setMobile,
    totalAmount, setTotalAmount, tokenNumber, setTokenNumber,
    notes, setNotes, images, removeImage, takePhoto, pickImage,
    dueDate, setDueDate, showPicker, setShowPicker,
    handleSubmit, cancelEdit
}) {
    return (
        <AppCard>
             <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                 <Text style={styles.sectionTitle}>{editingId ? '✏️ Edit Order' : '📝 New Order'}</Text>
                 {editingId && (
                     <TouchableOpacity onPress={cancelEdit}>
                         <Text style={{ color: COLORS.danger, fontWeight: 'bold' }}>Cancel</Text>
                     </TouchableOpacity>
                 )}
             </View>
             
             <AppInput 
                placeholder="Client Name" 
                value={clientName}
                onChangeText={setClientName}
             />
             
             <AppInput 
                placeholder="Mobile Number (Optional)" 
                keyboardType="phone-pad"
                value={mobile}
                onChangeText={setMobile}
                maxLength={10}
             />

             <View style={[styles.row, { gap: 10 }]}>
                 <View style={{ flex: 1 }}>
                     <AppInput 
                        label="Total Value (₹)"
                        placeholder="5000" 
                        keyboardType="numeric"
                        value={totalAmount}
                        onChangeText={setTotalAmount}
                     />
                 </View>
                 <View style={{ flex: 1 }}>
                     <AppInput 
                        label="Advance (₹)"
                        placeholder="500" 
                        keyboardType="numeric"
                        value={tokenNumber}
                        onChangeText={setTokenNumber}
                     />
                 </View>
             </View>

             <View style={styles.photoRow}>
                 <TouchableOpacity style={styles.cameraBtn} onPress={takePhoto}>
                     <Text style={{ fontSize: 24 }}>📷</Text>
                 </TouchableOpacity>
                 <TouchableOpacity style={[styles.cameraBtn, { marginLeft: 16 }]} onPress={pickImage}>
                     <Text style={{ fontSize: 24 }}>🖼️</Text>
                 </TouchableOpacity>
                 
                 <ScrollView horizontal style={{ marginLeft: 16, flex: 1 }} showsHorizontalScrollIndicator={false}>
                    {images.map((uri, index) => (
                        <View key={index} style={{ marginRight: 12 }}>
                            <Image source={{ uri: uri }} style={{ width: 80, height: 80, borderRadius: 8 }} />
                            <TouchableOpacity 
                                onPress={() => removeImage(index)}
                                style={styles.removeImgBtn}
                            >
                                <Text style={{ color: 'white', fontSize: 10, fontWeight: 'bold' }}>✕</Text>
                            </TouchableOpacity>
                        </View>
                    ))}
                 </ScrollView>
             </View>

             <View style={[styles.row, { alignItems: 'center', marginBottom: 16 }]}>
                <Text style={{ fontSize: 16, marginRight: 10, color: COLORS.textSecondary }}>Due Date:</Text>
                <TouchableOpacity 
                    style={styles.dateBtn}
                    onPress={() => setShowPicker(true)}
                >
                    <Text style={{ color: COLORS.primary, fontWeight: 'bold' }}>
                        {dueDate.toDateString()} 📅
                    </Text>
                </TouchableOpacity>
             </View>
             
             {showPicker && (
                 <DateTimePicker 
                    value={dueDate}
                    mode="date"
                    display="default"
                    onChange={(event, selectedDate) => {
                        setShowPicker(false);
                        if (selectedDate) setDueDate(selectedDate);
                    }}
                 />
             )}
             
             <AppInput 
                placeholder="Notes (e.g. 50pcs Safa)" 
                value={notes}
                onChangeText={setNotes}
             />
             
             <AppButton 
                title={editingId ? 'Update Order' : 'Save Pre-Order'}
                onPress={handleSubmit}
                variant={editingId ? 'warning' : 'primary'}
                style={{ marginTop: 8 }}
             />
        </AppCard>
    );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  row: { flexDirection: 'row' },
  photoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  cameraBtn: { width: 80, height: 80, backgroundColor: COLORS.background, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: COLORS.inputBorder, borderStyle: 'dashed' },
  removeImgBtn: { position: 'absolute', top: -6, right: -6, backgroundColor: COLORS.danger, borderRadius: 12, width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  dateBtn: { paddingVertical: 8, paddingHorizontal: 12, backgroundColor: COLORS.primaryLight, borderRadius: 8, borderWidth: 1, borderColor: COLORS.primaryBorder },
});
