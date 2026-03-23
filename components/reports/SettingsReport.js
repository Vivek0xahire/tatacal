import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Linking, LayoutAnimation, UIManager, Platform } from 'react-native';
import Toast from 'react-native-root-toast';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import AppButton from '../AppButton';
import AppInput from '../AppInput';
import AppCard from '../AppCard';
import { COLORS } from '../../constants/theme';
import { saveAppSetting, getAppSetting, addWorker, updateWorker, getWorkers, deleteWorker, setDefaultWorker, getCategories, addCategory, updateCategory, deleteCategory } from '../../utils/database';
import { deleteRemoteItem } from '../../utils/sync';
import DateTimePicker from '@react-native-community/datetimepicker';
import { 
  triggerDailyReportNotification,
  triggerWeeklyNotification,
  triggerMorningNotification,
  triggerMiddayNotification
} from '../../utils/notifications';

// --- Memoized Micro Components --

const WhatsAppSettingsGroup = React.memo(({
  savedGroupLink, savedGroupName, waGroupName, setWaGroupName, waGroupLink, setWaGroupLink,
  handleSaveGroupSetting, handleClearGroup, testGroupLink
}) => (
  <View style={{ paddingTop: 16 }}>
    <Text style={styles.hint}>
      Jab bhi aap bill save karoge aur client ka mobile number hoga, toh client ko
      automatically is WhatsApp group me add kiya jayega.
    </Text>

    {savedGroupLink ? (
      <View style={styles.savedGroupBox}>
        <View style={{ flex: 1 }}>
          <Text style={styles.savedGroupName}>👥 {savedGroupName || 'My Group'}</Text>
          <Text style={styles.savedGroupLink} numberOfLines={1}>{savedGroupLink}</Text>
        </View>
        <TouchableOpacity onPress={testGroupLink} style={styles.testBtn}>
          <Text style={{ color: COLORS.success, fontWeight: '700', fontSize: 12 }}>Test</Text>
        </TouchableOpacity>
      </View>
    ) : null}

    <AppInput
      placeholder="Group Name (e.g. New Customers, VIP)"
      value={waGroupName}
      onChangeText={setWaGroupName}
      style={{ marginTop: 8 }}
    />
    <AppInput
      placeholder="WhatsApp Group Invite Link"
      value={waGroupLink}
      onChangeText={setWaGroupLink}
      style={{ marginTop: 4 }}
    />

    <View style={styles.instructionBox}>
      <Text style={styles.instructionTitle}>📌 Group link kaise banaye?</Text>
      <Text style={styles.instructionText}>
        1. Pehle apna WhatsApp group kholein (Aap Admin hone chahiye){'\n'}
        2. Group ke naam pe tap karein (Group Info){'\n'}
        3. Thoda niche scroll karein aur <Text style={{fontWeight:'bold'}}>"Invite via link"</Text> dabayein{'\n'}
        4. <Text style={{fontWeight:'bold'}}>"Copy link"</Text> dabayein{'\n'}
        5. Waapas aakar upar box mein paste ('Paste') karein!
      </Text>
      <AppButton 
        title="Open WhatsApp" 
        variant="outline"
        style={{ marginTop: 10, backgroundColor: '#fff', borderColor: '#bfdbfe' }}
        textStyle={{ color: COLORS.primary }}
        onPress={() => { Linking.openURL('whatsapp://app').catch(() => Toast.show('Error: WhatsApp app nahi mili.', { duration: Toast.durations.SHORT, position: Toast.positions.BOTTOM, backgroundColor: '#ef4444', textColor: '#fff' })); }}
      />
    </View>

    <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
      <AppButton title="💾 Save Group" variant="primary" onPress={handleSaveGroupSetting} style={{ flex: 2 }} />
      {savedGroupLink ? (
        <AppButton 
          title="Remove" variant="danger" onPress={handleClearGroup} 
          style={{ flex: 1, backgroundColor: '#fee2e2', borderColor: '#fee2e2' }} 
          textStyle={{ color: '#ef4444', fontSize: 12 }} 
        />
      ) : null}
    </View>
  </View>
));

const ManageWorkersGroup = React.memo(({
  newWorkerName, setNewWorkerName, handleAddWorker, workerList, 
  handleSetDefaultWorker, handleDeleteWorker
}) => (
  <View style={{ paddingTop: 16 }}>
    <AppInput
      placeholder="New Worker Name"
      value={newWorkerName}
      onChangeText={setNewWorkerName}
      style={{ marginTop: 8 }}
    />
    <AppButton title="Add Worker" onPress={handleAddWorker} style={{ marginTop: 8 }} />

    <View style={styles.divider} />
    <Text style={[styles.label, { fontSize: 14 }]}>Available Workers:</Text>
    
    {workerList.length === 0 ? (
      <Text style={{ color: COLORS.textLight, fontStyle: 'italic' }}>No workers added.</Text>
    ) : (
      workerList.map((item) => (
         <View key={item.id} style={styles.upiRow}>
            <View style={{ flex: 1 }}>
               <Text style={{ fontWeight: 'bold', color: COLORS.text }}>
                  {item.name} 
                  {item.isDefault ? <Text style={{ color: COLORS.success }}> (Default Worker)</Text> : null}
               </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {!item.isDefault && (
                <TouchableOpacity onPress={() => handleSetDefaultWorker(item.id)} style={[styles.miniBtn, { backgroundColor: '#dcfce7' }]}>
                  <Text style={{ fontSize: 10, color: COLORS.success }}>Set Pref</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={() => handleEditWorker(item)} style={[styles.miniBtn, { backgroundColor: '#e0f2fe' }]}>
                 <Text style={{ fontSize: 10, color: '#0284c7' }}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDeleteWorker(item.id)} style={[styles.miniBtn, { backgroundColor: '#fee2e2' }]}>
                 <Text style={{ fontSize: 10, color: '#ef4444' }}>Delete</Text>
              </TouchableOpacity>
            </View>
         </View>
      ))
    )}
  </View>
));

const AutoSaveToggleGroup = React.memo(({ autoSaveContact, handleToggleAutoSave }) => (
  <View style={{ paddingTop: 16 }}>
    <Text style={styles.hint}>
      Bill save hone par client ka number automatically phone contacts me save ho?
    </Text>
    <View style={styles.toggleRow}>
      <TouchableOpacity
        style={[styles.toggleBtn, autoSaveContact === 'yes' && styles.toggleBtnActive]}
        onPress={() => handleToggleAutoSave('yes')}
      >
        <Text style={[styles.toggleText, autoSaveContact === 'yes' && styles.toggleTextActive]}>
          ✅ Haan (Auto Save)
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.toggleBtn, autoSaveContact === 'no' && styles.toggleBtnDanger]}
        onPress={() => handleToggleAutoSave('no')}
      >
        <Text style={[styles.toggleText, autoSaveContact === 'no' && styles.toggleTextDanger]}>
          ❌ Nahi (Skip)
        </Text>
      </TouchableOpacity>
    </View>
    {autoSaveContact === 'yes' && (
      <Text style={[styles.hint, { color: COLORS.success, marginTop: 6 }]}>
        ✓ Client ka number bill save hote hi phone contacts me save hoga (permission maangi jayegi)
      </Text>
    )}
  </View>
));

const PrivacyToggleGroup = React.memo(({ hideFinancials, handleToggleHideFinancials }) => (
  <View style={{ paddingTop: 16 }}>
    <Text style={styles.hint}>
      Kiya aap dashboard par kamayi (earnings, revenue) chhupana chahte hain?
    </Text>
    <View style={styles.toggleRow}>
      <TouchableOpacity
        style={[styles.toggleBtn, hideFinancials === 'yes' && styles.toggleBtnActive]}
        onPress={() => handleToggleHideFinancials('yes')}
      >
        <Text style={[styles.toggleText, hideFinancials === 'yes' && styles.toggleTextActive]}>
          ✅ Haan (Hide)
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.toggleBtn, hideFinancials === 'no' && styles.toggleBtnDanger]}
        onPress={() => handleToggleHideFinancials('no')}
      >
        <Text style={[styles.toggleText, hideFinancials === 'no' && styles.toggleTextDanger]}>
          ❌ Nahi (Show)
        </Text>
      </TouchableOpacity>
    </View>
    {hideFinancials === 'yes' && (
      <Text style={[styles.hint, { color: COLORS.success, marginTop: 6 }]}>
        ✓ Dashboard par ab details blur (****) dikhengi
      </Text>
    )}
  </View>
));

const ManageUPIGroup = React.memo(({
  newUpiLabel, setNewUpiLabel, newUpiValue, setNewUpiValue, handleAddUpi,
  upiList, handleSetDefaultUpi, handleDeleteUpi
}) => (
  <View style={{ paddingTop: 16 }}>
    <AppInput placeholder="Label (e.g. Shop, Personal)" value={newUpiLabel} onChangeText={setNewUpiLabel} />
    <AppInput placeholder="UPI ID (e.g. mob@bank)" value={newUpiValue} onChangeText={setNewUpiValue} />
    <AppButton title="Add UPI ID" onPress={handleAddUpi} style={{ marginTop: 8 }} />

    <View style={styles.divider} />

    <Text style={[styles.label, { fontSize: 14 }]}>Saved IDs:</Text>
    {upiList.length === 0 ? (
      <Text style={{ color: COLORS.textLight, fontStyle: 'italic' }}>No UPI IDs added.</Text>
    ) : (
      upiList.map((item) => (
         <View key={item.id} style={styles.upiRow}>
            <View style={{ flex: 1 }}>
               <Text style={{ fontWeight: 'bold', color: COLORS.text }}>
                  {item.label} 
                  {item.isDefault && <Text style={{ color: COLORS.success }}> (Default)</Text>}
               </Text>
               <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>{item.value}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {!item.isDefault && (
                <TouchableOpacity onPress={() => handleSetDefaultUpi(item.id)} style={[styles.miniBtn, { backgroundColor: '#dcfce7' }]}>
                   <Text style={{ fontSize: 10, color: COLORS.success }}>Set Default</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={() => handleEditUpi(item)} style={[styles.miniBtn, { backgroundColor: '#e0f2fe' }]}>
                 <Text style={{ fontSize: 10, color: '#0284c7' }}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDeleteUpi(item.id)} style={[styles.miniBtn, { backgroundColor: '#fee2e2' }]}>
                 <Text style={{ fontSize: 10, color: '#ef4444' }}>Delete</Text>
              </TouchableOpacity>
            </View>
         </View>
      ))
    )}
  </View>
));


export default function SettingsReport({ 
  upiList, newUpiLabel, setNewUpiLabel, newUpiValue, setNewUpiValue,
  handleAddUpi, handleSetDefaultUpi, handleDeleteUpi,
  editUpiId, handleEditUpi, handleCancelEditUpi
}) {
  // ─── WhatsApp Group Setting State ───
  const [waGroupLink, setWaGroupLink] = useState('');
  const [waGroupName, setWaGroupName] = useState('');
  const [savedGroupLink, setSavedGroupLink] = useState('');
  const [savedGroupName, setSavedGroupName] = useState('');
  const [autoSaveContact, setAutoSaveContact] = useState('yes'); // "yes" or "no"
  const [hideFinancials, setHideFinancials] = useState('no'); // "yes" or "no"

  // ─── Category Setting State ───
  const [categoryList, setCategoryList] = useState([]);
  const [newCatName, setNewCatName] = useState('');
  const [newCatPrices, setNewCatPrices] = useState('');
  const [editCategoryId, setEditCategoryId] = useState(null);
  const [editWorkerId, setEditWorkerId] = useState(null);

  // ─── Worker Setting State ───
  const [workerList, setWorkerList] = useState([]);
  const [newWorkerName, setNewWorkerName] = useState('');

  // ─── Notification Setting State ───
  const [notificationTime, setNotificationTime] = useState(new Date());
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [activeTimePicker, setActiveTimePicker] = useState('evening'); // 'morning' | 'midday' | 'evening'
  const [morningTime, setMorningTime] = useState(new Date());
  const [middayTime, setMiddayTime] = useState(new Date());

  const [expandedSection, setExpandedSection] = useState(null);

  const toggleSection = (section) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedSection(expandedSection === section ? null : section);
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const link = await getAppSetting('wa_group_link', '');
    const name = await getAppSetting('wa_group_name', '');
    const autoSave = await getAppSetting('auto_save_contact', 'yes');
    const hideFin = await getAppSetting('hide_financials', 'no');
    const timeStr = await getAppSetting('notification_time', '20:30');
    const morningStr = await getAppSetting('notification_morning', '09:00');
    const middayStr = await getAppSetting('notification_midday', '15:00');
    
    setSavedGroupLink(link);
    setSavedGroupName(name);
    setWaGroupLink(link);
    setWaGroupName(name);
    setAutoSaveContact(autoSave);
    setHideFinancials(hideFin);

    // Fetch Workers List
    loadWorkerList();

    // Fetch Categories
    loadCategoryList();

    // Setup date objects for time pickers
    const setupTime = (str, fallbackH, fallbackM) => {
      const parts = str.split(':');
      const d = new Date();
      d.setHours(parseInt(parts[0], 10) || fallbackH);
      d.setMinutes(parseInt(parts[1], 10) || fallbackM);
      return d;
    };
    setNotificationTime(setupTime(timeStr, 20, 30));
    setMorningTime(setupTime(morningStr, 9, 0));
    setMiddayTime(setupTime(middayStr, 15, 0));
  };

  const handleTimeChange = async (event, selectedDate) => {
    setShowTimePicker(false);
    if (selectedDate) {
      const hours = selectedDate.getHours().toString().padStart(2, '0');
      const minutes = selectedDate.getMinutes().toString().padStart(2, '0');
      const timeVal = `${hours}:${minutes}`;

      if (activeTimePicker === 'morning') {
        setMorningTime(selectedDate);
        await saveAppSetting('notification_morning', timeVal);
        Toast.show(`Saved: Morning notification at ${hours}:${minutes}`, { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#10b981', textColor: '#fff' });
      } else if (activeTimePicker === 'midday') {
        setMiddayTime(selectedDate);
        await saveAppSetting('notification_midday', timeVal);
        Toast.show(`Saved: Mid-day notification at ${hours}:${minutes}`, { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#10b981', textColor: '#fff' });
      } else {
        setNotificationTime(selectedDate);
        await saveAppSetting('notification_time', timeVal);
        Toast.show(`Saved: Evening notification at ${hours}:${minutes}`, { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#10b981', textColor: '#fff' });
      }
    }
  };

  const openTimePicker = (type) => {
    setActiveTimePicker(type);
    setShowTimePicker(true);
  };

  const testNotification = async (type) => {
    Toast.show('Testing... Smart notification generate ho raha hai...', { duration: Toast.durations.SHORT, position: Toast.positions.BOTTOM, backgroundColor: '#3b82f6', textColor: '#fff' });
    let sent = false;
    switch (type) {
      case 'morning':
        sent = await triggerMorningNotification(true);
        break;
      case 'midday':
        sent = await triggerMiddayNotification(true);
        break;
      case 'weekly':
        sent = await triggerWeeklyNotification(true);
        break;
      default:
        sent = await triggerDailyReportNotification(true);
    }
    if (!sent) {
      Toast.show('No Data: Data nahi mila ya notification fail ho gaya.', { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#f59e0b', textColor: '#fff' });
    }
  };

  const handleSaveGroupSetting = async () => {
    if (!waGroupLink.trim()) {
      Toast.show('Please paste a WhatsApp group invite link', { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
      return;
    }
    if (!waGroupLink.trim().startsWith('https://chat.whatsapp.com/')) {
      Toast.show('Invalid Link: Please paste a valid WhatsApp group invite link.', { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
      return;
    }
    const r1 = await saveAppSetting('wa_group_link', waGroupLink.trim());
    const r2 = await saveAppSetting('wa_group_name', waGroupName.trim() || 'My Group');
    if (r1.success && r2.success) {
      setSavedGroupLink(waGroupLink.trim());
      setSavedGroupName(waGroupName.trim() || 'My Group');
      Toast.show('✅ Saved! WhatsApp group link has been saved.', { duration: Toast.durations.SHORT, position: Toast.positions.TOP + 40, backgroundColor: '#10b981', textColor: '#fff' });
    } else {
      Toast.show('Error: Could not save settings', { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
    }
  };

  const handleClearGroup = async () => {
    Alert.alert('Remove Group', 'Are you sure you want to remove the WhatsApp group setting?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
          await saveAppSetting('wa_group_link', '');
          await saveAppSetting('wa_group_name', '');
          setSavedGroupLink('');
          setSavedGroupName('');
          setWaGroupLink('');
          setWaGroupName('');
          Toast.show('Removed: Group link cleared.', { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#10b981', textColor: '#fff' });
      }}
    ]);
  };

  const handleToggleAutoSave = async (value) => {
    setAutoSaveContact(value);
    await saveAppSetting('auto_save_contact', value);
  };

  const handleToggleHideFinancials = async (value) => {
    setHideFinancials(value);
    await saveAppSetting('hide_financials', value);
  };

  const testGroupLink = () => {
    if (savedGroupLink) {
      Linking.openURL(savedGroupLink).catch(() =>
        Toast.show('Error: Could not open WhatsApp', { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' })
      );
    }
  };

  const loadWorkerList = async () => {
    const res = await getWorkers();
    if (res.success) setWorkerList(res.workers);
  };

  const loadCategoryList = async () => {
    try {
      const res = await getCategories();
      if (res.success) setCategoryList(res.categories);
    } catch {}
  };

  const handleAddWorker = async () => {
    if (!newWorkerName.trim()) return Toast.show('Error: Please enter a worker name', { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
    let res;
    if (editWorkerId) {
      res = await updateWorker(editWorkerId, newWorkerName.trim());
    } else {
      res = await addWorker(newWorkerName.trim());
    }

    if (res.success) {
      setNewWorkerName('');
      setEditWorkerId(null);
      loadWorkerList();
      Toast.show(editWorkerId ? 'Worker Updated' : 'Worker Added', { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#10b981', textColor: '#fff' });
    } else Toast.show(`Error: ${res.error}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
  };

  const handleEditWorker = (item) => {
    setEditWorkerId(item.id);
    setNewWorkerName(item.name);
  };

  const handleSetDefaultWorker = async (id) => {
    const res = await setDefaultWorker(id);
    if (res.success) loadWorkerList();
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim() || !newCatPrices.trim()) return Toast.show('Error: Naam aur Prices (comma separated) dono zaruri hain', { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
    try {
      if (editCategoryId) {
        const res = await updateCategory(editCategoryId, newCatName.trim(), newCatPrices.trim());
        if (res.success) {
          setNewCatName('');
          setNewCatPrices('');
          setEditCategoryId(null);
          loadCategoryList();
          Toast.show('Success: Category Update ho gayi', { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#10b981', textColor: '#fff' });
        } else Toast.show(`Error: ${res.error}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
      } else {
        const res = await addCategory(newCatName.trim(), newCatPrices.trim());
        if (res.success) {
          setNewCatName('');
          setNewCatPrices('');
          loadCategoryList();
          Toast.show('Success: Category Add ho gayi', { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#10b981', textColor: '#fff' });
        } else Toast.show(`Error: ${res.error}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
      }
    } catch { Toast.show('Wait: Category logic is loading...', { duration: Toast.durations.SHORT, position: Toast.positions.BOTTOM, backgroundColor: '#f59e0b', textColor: '#fff' }); }
  };

  const handleEditCategory = (item) => {
    setEditCategoryId(item.id);
    setNewCatName(item.name);
    setNewCatPrices(item.prices);
  };
  
  const handleCancelEditCategory = () => {
    setEditCategoryId(null);
    setNewCatName('');
    setNewCatPrices('');
  };

  const handleDeleteCategory = async (id) => {
    Alert.alert('Delete', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
         try {
           const res = await deleteCategory(id);
           if (res.success) {
             // Also delete from Firebase if synced
             if (res.firebaseId) await deleteRemoteItem('categories', res.firebaseId);
             loadCategoryList();
           }
         } catch {}
      }}
    ]);
  };

  return (
    <View style={{ paddingHorizontal: 16 }}>
      <Text style={styles.sectionTitle}>Shop Settings</Text>

      {/* ─── WhatsApp Group Setting Card ─── */}
      <AppCard>
        <TouchableOpacity onPress={() => toggleSection('whatsapp')} style={styles.accordionHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flex: 1 }}>
            <Text style={[styles.label, { marginBottom: 0 }]}>📲 WhatsApp Group Setting</Text>
            {savedGroupLink ? (
              <View style={styles.activeBadge}>
                <Text style={styles.activeBadgeText}>✓ Active</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.accordionIcon}>{expandedSection === 'whatsapp' ? '▲' : '▼'}</Text>
        </TouchableOpacity>

        {expandedSection === 'whatsapp' && (
          <View style={{ paddingTop: 16 }}>
            <Text style={styles.hint}>
          Jab bhi aap bill save karoge aur client ka mobile number hoga, toh client ko
          automatically is WhatsApp group me add kiya jayega.
        </Text>

        {/* Current Saved Group */}
        {savedGroupLink ? (
          <View style={styles.savedGroupBox}>
            <View style={{ flex: 1 }}>
              <Text style={styles.savedGroupName}>
                👥 {savedGroupName || 'My Group'}
              </Text>
              <Text style={styles.savedGroupLink} numberOfLines={1}>
                {savedGroupLink}
              </Text>
            </View>
            <TouchableOpacity onPress={testGroupLink} style={styles.testBtn}>
              <Text style={{ color: COLORS.success, fontWeight: '700', fontSize: 12 }}>Test</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <AppInput
          placeholder="Group Name (e.g. New Customers, VIP)"
          value={waGroupName}
          onChangeText={setWaGroupName}
          style={{ marginTop: 8 }}
        />
        <AppInput
          placeholder="WhatsApp Group Invite Link"
          value={waGroupLink}
          onChangeText={setWaGroupLink}
          style={{ marginTop: 4 }}
        />

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <AppButton
            title="💾 Save Group"
            variant="primary"
            onPress={handleSaveGroupSetting}
            style={{ flex: 2 }}
          />
          {savedGroupLink ? (
            <AppButton
              title="Remove"
              variant="danger"
              onPress={handleClearGroup}
              style={{ flex: 1, backgroundColor: '#fee2e2', borderColor: '#fee2e2' }}
              textStyle={{ color: '#ef4444', fontSize: 12 }}
            />
          ) : null}
        </View>
          </View>
        )}
      </AppCard>

      {/* ─── Worker / Bhai Performance Setting ─── */}
      <AppCard>
        <TouchableOpacity onPress={() => toggleSection('workers')} style={styles.accordionHeader}>
          <Text style={[styles.label, { marginBottom: 0 }]}>🧑‍💼 Manage Workers</Text>
          <Text style={styles.accordionIcon}>{expandedSection === 'workers' ? '▲' : '▼'}</Text>
        </TouchableOpacity>

        {expandedSection === 'workers' && (
          <View style={{ paddingTop: 16 }}>
            <AppInput placeholder="Worker Name" value={newWorkerName} onChangeText={setNewWorkerName} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
               <AppButton title={editWorkerId ? "Update Worker" : "Add Worker"} variant="primary" onPress={handleAddWorker} style={{ flex: 1 }} />
               {editWorkerId && (
                 <AppButton title="Cancel" variant="outline" onPress={() => { setEditWorkerId(null); setNewWorkerName(''); }} style={{ flex: 0.5 }} />
               )}
            </View>

            <View style={styles.divider} />
            <Text style={[styles.label, { fontSize: 14 }]}>Available Workers:</Text>
            
            {workerList.length === 0 ? (
              <Text style={{ color: COLORS.textLight, fontStyle: 'italic' }}>No workers added.</Text>
            ) : (
              workerList.map((item) => (
                <View key={item.id} style={styles.upiRow}>
                   <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: 'bold', color: COLORS.text }}>
                         {item.name} 
                         {item.isDefault ? <Text style={{ color: COLORS.success }}> (Default)</Text> : null}
                      </Text>
                   </View>
                   <View style={{ flexDirection: 'row', gap: 6 }}>
                      {!item.isDefault && (
                        <TouchableOpacity onPress={() => handleSetDefaultWorker(item.id)} style={[styles.miniBtn, { backgroundColor: '#dcfce7' }]}>
                           <Text style={{ fontSize: 10, color: COLORS.success }}>Set Pref</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity onPress={() => handleEditWorker(item)} style={[styles.miniBtn, { backgroundColor: '#e0f2fe' }]}>
                         <Text style={{ fontSize: 10, color: '#0284c7' }}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteWorker(item.id)} style={[styles.miniBtn, { backgroundColor: '#fee2e2' }]}>
                         <Text style={{ fontSize: 10, color: '#ef4444' }}>Del</Text>
                      </TouchableOpacity>
                   </View>
                </View>
              ))
            )}
          </View>
        )}
      </AppCard>

      {/* ─── Manage Categories (Prices) ─── */}
      <AppCard>
        <TouchableOpacity onPress={() => toggleSection('categories')} style={styles.accordionHeader}>
          <Text style={[styles.label, { marginBottom: 0 }]}>🛒 Manage Item Categories & Prices</Text>
          <Text style={styles.accordionIcon}>{expandedSection === 'categories' ? '▲' : '▼'}</Text>
        </TouchableOpacity>

        {expandedSection === 'categories' && (
          <View style={{ paddingTop: 16 }}>
            <Text style={styles.hint}>
               Calculator me auto-select ke liye category aur prices dalein. Ex: Plain Fabric - 25, 30, 45
            </Text>
            <AppInput placeholder="Category Name (e.g. Plain Fabric)" value={newCatName} onChangeText={setNewCatName} />
            <AppInput placeholder="Prices, comma separated (e.g. 25, 35, 100)" value={newCatPrices} onChangeText={setNewCatPrices} keyboardType="numbers-and-punctuation" style={{marginTop: 8}} />
            <View style={{flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 16}}>
               <AppButton title={editCategoryId ? "Update Category" : "Add Category"} variant="primary" onPress={handleAddCategory} style={{flex: 2}} />
               {editCategoryId && (
                 <AppButton title="Cancel" variant="outline" onPress={handleCancelEditCategory} style={{flex: 1}} />
               )}
            </View>

            {categoryList.map((item, index) => (
              <View key={item.id || index} style={{
                 flexDirection: 'row', 
                 justifyContent: 'space-between', 
                 alignItems: 'center', 
                 backgroundColor: '#ffffff', 
                 padding: 16, 
                 borderRadius: 16, 
                 marginBottom: 12, 
                 borderWidth: 1, 
                 borderColor: '#e2e8f0',
                 shadowColor: '#000',
                 shadowOpacity: 0.04,
                 shadowRadius: 6,
                 elevation: 2,
                 borderLeftWidth: 5,
                 borderLeftColor: COLORS.primary
              }}>
                <View style={{flex: 1}}>
                  <Text style={{fontSize: 16, fontWeight: '800', color: COLORS.text, marginBottom: 8}}>{item.name}</Text>
                  <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
                    {item.prices.split(',').filter(p => p.trim() !== '').map((p, i) => (
                      <View key={i} style={{backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: '#e2e8f0'}}>
                        <Text style={{fontSize: 12, color: '#475569', fontWeight: '700'}}>₹{p.trim()}</Text>
                      </View>
                    ))}
                  </View>
                </View>
                <View style={{flexDirection: 'row', marginLeft: 12}}>
                  <TouchableOpacity 
                     onPress={() => handleEditCategory(item)} 
                     style={{
                        backgroundColor: '#e0f2fe', 
                        width: 36,
                        height: 36,
                        borderRadius: 18, 
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 6
                     }}>
                    <Text style={{color: '#0284c7', fontSize: 16}}>✏️</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                     onPress={() => handleDeleteCategory(item.id)} 
                     style={{
                        backgroundColor: '#fee2e2', 
                        width: 36,
                        height: 36,
                        borderRadius: 18, 
                        alignItems: 'center',
                        justifyContent: 'center' 
                     }}>
                    <Text style={{color: '#ef4444', fontSize: 16}}>🗑️</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </AppCard>

      {/* ─── Auto-Save Contact Toggle ─── */}
      <AppCard>
        <TouchableOpacity onPress={() => toggleSection('autosave')} style={styles.accordionHeader}>
          <Text style={[styles.label, { marginBottom: 0 }]}>📱 Auto Save Contact</Text>
          <Text style={styles.accordionIcon}>{expandedSection === 'autosave' ? '▲' : '▼'}</Text>
        </TouchableOpacity>

        {expandedSection === 'autosave' && (
          <AutoSaveToggleGroup 
            autoSaveContact={autoSaveContact}
            handleToggleAutoSave={handleToggleAutoSave}
          />
        )}
      </AppCard>

      {/* ─── Privacy Toggle (Hide Financials) ─── */}
      <AppCard>
        <TouchableOpacity onPress={() => toggleSection('privacy')} style={styles.accordionHeader}>
          <Text style={[styles.label, { marginBottom: 0 }]}>👁️ Privacy Settings</Text>
          <Text style={styles.accordionIcon}>{expandedSection === 'privacy' ? '▲' : '▼'}</Text>
        </TouchableOpacity>

        {expandedSection === 'privacy' && (
          <PrivacyToggleGroup 
            hideFinancials={hideFinancials}
            handleToggleHideFinancials={handleToggleHideFinancials}
          />
        )}
      </AppCard>

      {/* ─── Smart Notifications Setting ─── */}
      <AppCard>
        <TouchableOpacity onPress={() => toggleSection('notifications')} style={styles.accordionHeader}>
          <Text style={[styles.label, { marginBottom: 0 }]}>🧠 Smart Notifications</Text>
          <Text style={styles.accordionIcon}>{expandedSection === 'notifications' ? '▲' : '▼'}</Text>
        </TouchableOpacity>

        {expandedSection === 'notifications' && (
          <View style={{ paddingTop: 16 }}>
            <Text style={styles.hint}>
          AI-powered smart notifications — subah plan, dopahar check, raat summary, hafte ka report.
        </Text>

        {/* Morning Notification */}
        <View style={styles.notifRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.notifTitle}>🌅 Morning Plan</Text>
            <Text style={styles.notifDesc}>Pre-orders + revenue prediction</Text>
          </View>
          <Text style={styles.notifTime}>
            {morningTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
          <TouchableOpacity onPress={() => openTimePicker('morning')} style={styles.changeBtn}>
            <Text style={styles.changeBtnText}>⏰</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => testNotification('morning')} style={styles.testSmallBtn}>
            <Text style={styles.testSmallBtnText}>Test</Text>
          </TouchableOpacity>
        </View>

        {/* Midday Notification */}
        <View style={styles.notifRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.notifTitle}>🌤️ Mid-Day Check</Text>
            <Text style={styles.notifDesc}>Target vs actual sale</Text>
          </View>
          <Text style={styles.notifTime}>
            {middayTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
          <TouchableOpacity onPress={() => openTimePicker('midday')} style={styles.changeBtn}>
            <Text style={styles.changeBtnText}>⏰</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => testNotification('midday')} style={styles.testSmallBtn}>
            <Text style={styles.testSmallBtnText}>Test</Text>
          </TouchableOpacity>
        </View>

        {/* Evening Notification */}
        <View style={styles.notifRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.notifTitle}>🌙 Evening Summary</Text>
            <Text style={styles.notifDesc}>Full smart hisab + churn alerts</Text>
          </View>
          <Text style={styles.notifTime}>
            {notificationTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
          <TouchableOpacity onPress={() => openTimePicker('evening')} style={styles.changeBtn}>
            <Text style={styles.changeBtnText}>⏰</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => testNotification('evening')} style={styles.testSmallBtn}>
            <Text style={styles.testSmallBtnText}>Test</Text>
          </TouchableOpacity>
        </View>

        {/* Weekly Notification */}
        <View style={styles.notifRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.notifTitle}>📅 Weekly Report</Text>
            <Text style={styles.notifDesc}>Har Sunday — hafta ka summary</Text>
          </View>
          <Text style={[styles.notifTime, { color: COLORS.textSecondary }]}>Sun 9PM</Text>
          <TouchableOpacity onPress={() => testNotification('weekly')} style={[styles.testSmallBtn, { marginLeft: 32 }]}>
            <Text style={styles.testSmallBtnText}>Test</Text>
          </TouchableOpacity>
        </View>

        {showTimePicker && (
          <DateTimePicker
            value={activeTimePicker === 'morning' ? morningTime : activeTimePicker === 'midday' ? middayTime : notificationTime}
            mode="time"
            is24Hour={false}
            display="default"
            onChange={handleTimeChange}
          />
        )}
          </View>
        )}
      </AppCard>

      {/* ─── UPI IDs Card ─── */}
      <AppCard>
        <TouchableOpacity onPress={() => toggleSection('upi')} style={styles.accordionHeader}>
          <Text style={[styles.label, { marginBottom: 0 }]}>💳 Manage UPI IDs</Text>
          <Text style={styles.accordionIcon}>{expandedSection === 'upi' ? '▲' : '▼'}</Text>
        </TouchableOpacity>

        {expandedSection === 'upi' && (
          <View style={{ paddingTop: 16 }}>
            <AppInput placeholder="Label (Shop/Personal)" value={newUpiLabel} onChangeText={setNewUpiLabel} />
            <AppInput placeholder="UPI ID" value={newUpiValue} onChangeText={setNewUpiValue} style={{ marginTop: 8 }} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
               <AppButton title={editUpiId ? "Update UPI" : "Add UPI ID"} variant="primary" onPress={handleAddUpi} style={{ flex: 1 }} />
               {editUpiId && (
                 <AppButton title="Cancel" variant="outline" onPress={handleCancelEditUpi} style={{ flex: 0.5 }} />
               )}
            </View>

            <View style={styles.divider} />
            <Text style={[styles.label, { fontSize: 14 }]}>Saved IDs:</Text>
            {upiList.map((item) => (
               <View key={item.id} style={styles.upiRow}>
                  <View style={{ flex: 1 }}>
                     <Text style={{ fontWeight: 'bold', color: COLORS.text }}>
                        {item.label} 
                        {item.isDefault && <Text style={{ color: COLORS.success }}> (Default)</Text>}
                     </Text>
                     <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>{item.value}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {!item.isDefault && (
                      <TouchableOpacity onPress={() => handleSetDefaultUpi(item.id)} style={[styles.miniBtn, { backgroundColor: '#dcfce7' }]}>
                         <Text style={{ fontSize: 10, color: COLORS.success }}>Set Default</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity onPress={() => handleEditUpi(item)} style={[styles.miniBtn, { backgroundColor: '#e0f2fe' }]}>
                       <Text style={{ fontSize: 10, color: '#0284c7' }}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDeleteUpi(item.id)} style={[styles.miniBtn, { backgroundColor: '#fee2e2' }]}>
                       <Text style={{ fontSize: 10, color: '#ef4444' }}>Del</Text>
                    </TouchableOpacity>
                  </View>
               </View>
            ))}
          </View>
        )}
      </AppCard>
    </View>
  );
}

const styles = StyleSheet.create({
  accordionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  accordionIcon: { fontSize: 16, color: COLORS.textSecondary, fontWeight: 'bold' },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: 16 },
  label: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  activeBadge: { backgroundColor: '#dcfce7', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, borderWidth: 1, borderColor: '#bbf7d0' },
  activeBadgeText: { color: COLORS.success, fontSize: 12, fontWeight: '700' },
  hint: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 10, lineHeight: 19 },
  savedGroupBox: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#f0fdf4', borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: '#bbf7d0', marginBottom: 12
  },
  savedGroupName: { fontWeight: '700', color: '#15803d', fontSize: 14 },
  savedGroupLink: { color: COLORS.textSecondary, fontSize: 11, marginTop: 2 },
  testBtn: { padding: 8 },
  instructionBox: {
    backgroundColor: '#eff6ff', borderRadius: 8, padding: 12,
    marginTop: 8, borderWidth: 1, borderColor: '#bfdbfe'
  },
  instructionTitle: { fontWeight: '700', color: COLORS.primary, marginBottom: 6, fontSize: 13 },
  instructionText: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 20 },
  toggleRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  toggleBtn: {
    flex: 1, paddingVertical: 10, borderRadius: 10,
    borderWidth: 1.5, borderColor: COLORS.border,
    alignItems: 'center', backgroundColor: COLORS.background
  },
  toggleBtnActive: { borderColor: COLORS.success, backgroundColor: '#dcfce7' },
  toggleBtnDanger: { borderColor: COLORS.danger, backgroundColor: '#fee2e2' },
  toggleText: { fontWeight: '600', color: COLORS.textSecondary, fontSize: 13 },
  toggleTextActive: { color: '#15803d' },
  toggleTextDanger: { color: COLORS.danger },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 16 },
  upiRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  notifRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  notifTitle: { fontWeight: '700', color: COLORS.text, fontSize: 14 },
  notifDesc: { fontSize: 11, color: COLORS.textSecondary },
  notifTime: { fontWeight: '700', color: COLORS.primary, fontSize: 13, marginRight: 8 },
  changeBtn: { padding: 6, marginRight: 4 },
  changeBtnText: { fontSize: 16 },
  miniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center'
  },
  testSmallBtn: { backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: '#bfdbfe' },
  testSmallBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 11 },
});
