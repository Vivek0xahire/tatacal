import React from 'react';
import { View, Text, Image, ScrollView, StyleSheet } from 'react-native';
import AppCard from '../../components/AppCard';
import AppButton from '../../components/AppButton';
import { COLORS } from '../../constants/theme';

const OrderCard = React.memo(({ item, onEdit, onComplete, onDelete, onCall, onWhatsApp }) => {
  const bal = parseFloat(item.totalAmount || 0) - parseFloat(item.tokenNumber || 0);
  const now = new Date();
  const due = item.dueDate ? new Date(item.dueDate) : now;
  const daysDiff = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
  
  let pStatus = null;
  if (item.status === 'Pending') {
     if (daysDiff < 0) pStatus = { text: `Overdue ${Math.abs(daysDiff)} days`, color: COLORS.danger, bg: COLORS.dangerBg };
     else if (daysDiff === 0) pStatus = { text: 'Due Today', color: COLORS.warning, bg: COLORS.warningBg };
     else pStatus = { text: `Due in ${daysDiff} days`, color: COLORS.success, bg: COLORS.successBg };
  }

  let cardImages = [];
  try {
     if (item.photoUri && item.photoUri.startsWith('[')) cardImages = JSON.parse(item.photoUri);
     else if (item.photoUri) cardImages = [item.photoUri];
  } catch { cardImages = []; }

  return (
    <AppCard>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
         <View>
             <Text style={styles.tokenText}>ADV: ₹{item.tokenNumber}</Text>
             <Text style={styles.clientName}>{item.clientName}</Text>
             {item.notes ? <Text style={styles.notes}>{item.notes}</Text> : null}
         </View>
         <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.statusTag, item.status === 'Completed' ? { backgroundColor: COLORS.successBg, color: COLORS.success } : { backgroundColor: COLORS.warningBg, color: 'orange' }]}>
                {item.status || 'Pending'}
            </Text>
         </View>
      </View>

      {pStatus && (
          <View style={{ alignSelf: 'flex-start', backgroundColor: pStatus.bg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4, marginBottom: 8 }}>
              <Text style={{ color: pStatus.color, fontSize: 12, fontWeight: 'bold' }}>{pStatus.text}</Text>
          </View>
      )}

      {item.totalAmount ? (
          <View style={styles.balanceBox}>
             <Text style={{ fontSize: 13, color: COLORS.textSecondary }}>Total: ₹{item.totalAmount}</Text>
             <Text style={{ fontSize: 15, color: COLORS.danger, fontWeight: 'bold' }}>Due: ₹{bal.toFixed(0)}</Text>
          </View>
      ) : null}

      {cardImages.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
          {cardImages.map((uri, i) => (
             <Image key={i} source={{ uri }} style={{ width: 60, height: 60, borderRadius: 8, marginRight: 8, backgroundColor: '#f1f5f9' }} />
          ))}
        </ScrollView>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          <AppButton title="Edit" variant="outline" onPress={() => onEdit(item)} style={styles.tinyBtn} textStyle={{ fontSize: 12 }} />
          
          {item.status === 'Pending' && (
             <AppButton title="Done" variant="success" onPress={() => onComplete(item.id)} style={styles.tinyBtn} textStyle={{ fontSize: 12 }} />
          )}
          
          <AppButton title="Del" variant="danger" onPress={() => onDelete(item.id)} style={styles.tinyBtn} textStyle={{ fontSize: 12 }} />

          {item.mobileNumber && (
            <>
              <AppButton title="📞" variant="secondary" onPress={() => onCall(item.mobileNumber)} style={styles.tinyBtn} />
              <AppButton title="💬" variant="success" onPress={() => onWhatsApp(item)} style={styles.tinyBtn} />
            </>
          )}
      </View>
    </AppCard>
  );
});

const styles = StyleSheet.create({
  tokenText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '700' },
  clientName: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  notes: { fontSize: 13, color: COLORS.textSecondary, fontStyle: 'italic', marginTop: 4 },
  statusTag: { fontSize: 12, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  balanceBox: { padding: 8, backgroundColor: COLORS.primaryLight, borderRadius: 6, borderWidth: 1, borderColor: COLORS.primaryBorder, marginBottom: 8 },
  tinyBtn: { paddingVertical: 6, paddingHorizontal: 10, height: 32, minWidth: 40 },
});

export default OrderCard;
