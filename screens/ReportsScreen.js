import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,

  Alert,
  Linking,
  Modal,
  PanResponder, 
  ActivityIndicator,
} from 'react-native';
import Toast from 'react-native-root-toast';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DashboardReport from '../components/reports/DashboardReport';
import { 
  getUpiIds, addUpiId, updateUpiId, deleteUpiId, setDefaultUpiId,
  getMonthlyReport, getDailyReport, getDailySalesForMonth, getTopSellingPrices,
  getTopSellingCategories, getTopSellingCategoriesForDate,
  getTopSellingPricesForDate, getTopSellingCategoriesForMonth,
  addPreOrder, getPreOrders, updatePreOrder, completePreOrder, deletePreOrder,
  addWorker, getWorkers, deleteWorker, setDefaultWorker,
  getCategories, addCategory, updateCategory, deleteCategory
} from '../utils/database';
import { syncData, deleteRemoteItem } from '../utils/sync';
import UpgradeModal from '../components/UpgradeModal';
import { auth } from '../firebaseConfig';
import { clearShopDataLocal, getShopDataLocal } from '../utils/shopStorage';
import { COLORS } from '../constants/theme';

import DailyReport from '../components/reports/DailyReport';
import MonthlyReport from '../components/reports/MonthlyReport';
import MarketingReport from '../components/reports/MarketingReport';
import TopBuyersReport from '../components/reports/TopBuyersReport';
import SettingsReport from '../components/reports/SettingsReport';
import SearchReport from '../components/reports/SearchReport';
import SmartInsightsReport from '../components/reports/SmartInsightsReport';

export default function ReportsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState('dashboard');
  const activeTabRef = useRef('dashboard');
  
  React.useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);
  
  const tabOrder = ['dashboard', 'smart', 'search', 'daily', 'monthly', 'topbuyers', 'marketing', 'feedback', 'analytics', 'birthdays', 'settings'];
  
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        const isHorizontal = Math.abs(gestureState.dx) > Math.abs(gestureState.dy);
        const isSignificant = Math.abs(gestureState.dx) > 30;
        return isHorizontal && isSignificant;
      },
      onPanResponderRelease: (evt, gestureState) => {
        const currentIndex = tabOrder.indexOf(activeTabRef.current);
        if (gestureState.dx < -80 && currentIndex < tabOrder.length - 1) {
          setActiveTab(tabOrder[currentIndex + 1]);
        }
        else if (gestureState.dx > 80) {
          if (currentIndex > 0) {
            setActiveTab(tabOrder[currentIndex - 1]);
          } else if (currentIndex === 0) {
            navigation.goBack();
          }
        }
      },
    })
  ).current;
  const [dailyDate, setDailyDate] = useState(new Date().toISOString().split('T')[0]);
  const [monthlyYear, setMonthlyYear] = useState(new Date().getFullYear().toString());
  const [monthlyMonth, setMonthlyMonth] = useState((new Date().getMonth() + 1).toString());
  const [topBuyersLimit, setTopBuyersLimit] = useState('10');
  const [expandedBillId, setExpandedBillId] = useState(null);

  // Dashboard State
  const [dashboardYear, setDashboardYear] = useState(new Date().getFullYear().toString());
  const [selectedMonths, setSelectedMonths] = useState([]);
  const [dashboardData, setDashboardData] = useState(null);
  const [hideFinancials, setHideFinancials] = useState('no');

  // ... (Other Data State) ...
  const [dailyData, setDailyData] = useState(null);
  const [monthlyData, setMonthlyData] = useState(null);
  const [topBuyersData, setTopBuyersData] = useState(null);
  const [monthlyChartData, setMonthlyChartData] = useState(null);
  const [priceGroupsData, setPriceGroupsData] = useState(null);
  const [monthlyCategoryGroupsData, setMonthlyCategoryGroupsData] = useState(null);
  const [dailyPriceGroupsData, setDailyPriceGroupsData] = useState(null);
  const [dailyCategoryGroupsData, setDailyCategoryGroupsData] = useState(null);
  const [marketingData, setMarketingData] = useState(null);
  const [feedbackData, setFeedbackData] = useState(null); 
  const [selectedReview, setSelectedReview] = useState(null);
  const [showReviewModal, setShowReviewModal] = useState(false); 
  const [upiList, setUpiList] = useState([]);
  const [newUpiValue, setNewUpiValue] = useState('');
  const [newUpiLabel, setNewUpiLabel] = useState('');
  const [editUpiId, setEditUpiId] = useState(null);
  const [shopFeatures, setShopFeatures] = useState({});
  const [upgradeModal, setUpgradeModal] = useState({ visible: false, feature: '' });
  
  React.useEffect(() => {
    const fetchShopProfile = async () => {
      try {
        const profile = await getShopDataLocal();
        if (profile && profile.features) {
          setShopFeatures(profile.features);
        }
      } catch {}
    };
    fetchShopProfile();
  }, []);

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Kya aap logout karna chahte hain?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await clearShopDataLocal();
              await auth.signOut();
              navigation.replace('Login');
            } catch {
              Toast.show('Logout failed. Please try again.', {
                duration: Toast.durations.SHORT,
                position: Toast.positions.CENTER,
                backgroundColor: '#ef4444',
                textColor: '#fff'
              });
            }
          }
        }
      ]
    );
  };

  React.useEffect(() => {
    const fetchSettings = async () => {
      const hideFin = await getAppSetting('hide_financials', 'no');
      setHideFinancials(hideFin);
    };
    fetchSettings();

    if (activeTab === 'dashboard') loadDashboardData();
    if (activeTab === 'marketing') loadMarketingList();
    if (activeTab === 'settings') loadUpiList();
    if (activeTab === 'topbuyers') loadTopBuyers();
    if (['feedback', 'analytics', 'birthdays'].includes(activeTab)) {
      if (!feedbackData) loadFeedbackData();
    }
  }, [activeTab]);

  const renderPremiumLocked = (title) => (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, marginTop: 50, backgroundColor: COLORS.surface, margin: 16, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border }}>
       <Text style={{ fontSize: 50, marginBottom: 16 }}>🔒</Text>
       <Text style={{ fontSize: 22, fontWeight: 'bold', color: COLORS.text, marginBottom: 8, textAlign: 'center' }}>{title} Locked</Text>
       <Text style={{ textAlign: 'center', color: COLORS.textSecondary, marginBottom: 24, fontSize: 15, lineHeight: 22 }}>
         Please buy a premium subscription to unlock this feature. Contact the admin for assistance.
       </Text>
       <TouchableOpacity
         style={{ backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8, elevation: 2 }}
         onPress={() => setUpgradeModal({ visible: true, feature: title })}
       >
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>Upgrade Now 🚀</Text>
       </TouchableOpacity>
    </View>
  );

  const loadDashboardData = async () => {
    try {
      const data = await getDashboardData(dashboardYear, selectedMonths);
      if (data.success) setDashboardData(data.data);
      else Toast.show(`Error: ${data.error}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
    } catch (error) {Toast.show(`Error: ${error.message || 'Failed to load dashboard data'}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });}
  };

  // ... (rest of functions) ...


  const loadDailyReport = async () => {
    try {
      const result = await getDailyReport(dailyDate);
      if (result.success) {
        setDailyData(result);
        const priceResult = await getTopSellingPricesForDate(dailyDate, 5);
        if (priceResult.success) setDailyPriceGroupsData(priceResult.priceGroups);
        const catResult = await getTopSellingCategoriesForDate(dailyDate, 5);
        if (catResult.success) setDailyCategoryGroupsData(catResult.catGroups);
      } else throw new Error(result.error);
    } catch (error) { Toast.show(`Error: ${error.message || 'Failed to load report'}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' }); }
  };

  const loadMonthlyReport = async () => {
    try {
      const result = await getMonthlyReport(monthlyYear, monthlyMonth);
      if (result.success) {
        setMonthlyData(result);
        const chartResult = await getDailySalesForMonth(monthlyYear, monthlyMonth);
        if (chartResult.success) setMonthlyChartData(chartResult.chartData);
        const priceResult = await getTopSellingPrices(monthlyYear, monthlyMonth, 5);
        if (priceResult.success) setPriceGroupsData(priceResult.priceGroups);
        const catResult = await getTopSellingCategoriesForMonth(monthlyYear, monthlyMonth, 5);
        if (catResult.success) setMonthlyCategoryGroupsData(catResult.catGroups);
      } else throw new Error(result.error);
    } catch (error) { Toast.show(`Error: ${error.message || 'Failed to load report'}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' }); }
  };

  const loadMarketingList = async () => {
    try {
      const result = await getCustomersWithMobile();
      if (result.success) setMarketingData(result.customers);
      else throw new Error(result.error);
    } catch (error) { Toast.show(`Error: ${error.message || 'Failed to load marketing list'}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' }); }
  };

  const loadUpiList = async () => {
    const res = await getUpiIds();
    if (res.success) setUpiList(res.ids);
  };

  const handleAddUpi = async () => {
    if (!newUpiValue || !newUpiLabel) return Toast.show('Error: Please enter both Label and UPI ID', { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
    
    let res;
    if (editUpiId) {
      res = await updateUpiId(editUpiId, newUpiValue.trim(), newUpiLabel.trim());
    } else {
      res = await addUpiId(newUpiValue.trim(), newUpiLabel.trim());
    }

    if (res.success) {
      setNewUpiValue('');
      setNewUpiLabel('');
      setEditUpiId(null);
      loadUpiList();
      Toast.show(editUpiId ? 'Success: UPI ID updated' : 'Success: UPI ID added', { duration: Toast.durations.SHORT, position: Toast.positions.TOP + 40, backgroundColor: '#10b981', textColor: '#fff' });
    } else Toast.show(`Error: ${res.error}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
  };

  const handleEditUpi = (item) => {
    setEditUpiId(item.id);
    setNewUpiLabel(item.label);
    setNewUpiValue(item.value);
  };

  const handleCancelEditUpi = () => {
    setEditUpiId(null);
    setNewUpiLabel('');
    setNewUpiValue('');
  };

  const handleDeleteUpi = async (id) => {
    Alert.alert('Delete UPI ID', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          const res = await deleteUpiId(id);
          if (res.success) {
            if (res.firebaseId) await deleteRemoteItem('upi', res.firebaseId);
            loadUpiList();
          } else Toast.show(`Error: ${res.error}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
      }}
    ]);
  };

  const handleSetDefaultUpi = async (id) => {
    const res = await setDefaultUpiId(id);
    if (res.success) loadUpiList();
  };

  const loadTopBuyers = async () => {
    try {
      const result = await getTopBuyers(parseInt(topBuyersLimit));
      if (result.success) setTopBuyersData(result.topBuyers);
      else throw new Error(result.error);
    } catch (error) { Toast.show(`Error: ${error.message || 'Failed to load report'}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' }); }
  };

  const handleSync = async () => {
    Alert.alert('Sync Data', 'Backup local bills to Firebase?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Start Sync', onPress: async () => {
          try {
            const result = await syncData();
            if (result.success) {
              const { bills, preorders, upi } = result.status;
              Toast.show(`✅ Sync Complete!\nBills: ${bills} | Orders: ${preorders} | UPI: ${upi}`, { duration: Toast.durations.LONG, position: Toast.positions.TOP + 40, backgroundColor: '#10b981', textColor: '#fff' });
              if (activeTab === 'daily') loadDailyReport();
              else if (activeTab === 'monthly') loadMonthlyReport();
            } else Toast.show(`Sync Failed: ${result.error}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
          } catch (e) { Toast.show(`Error: ${e.message}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' }); }
      }}
    ]);
  };

  const handleDeleteBill = (id) => {
    Alert.alert('Delete Bill', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          const result = await deleteBill(id);
          if (result.success) {
            if (result.firebaseId) await deleteRemoteItem('bills', result.firebaseId);
            if (activeTab === 'daily') loadDailyReport();
            else if (activeTab === 'monthly') loadMonthlyReport();
          } else Toast.show(`Error: ${result.error}`, { duration: Toast.durations.LONG, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
      }},
    ]);
  };

  const toggleExpand = (id) => setExpandedBillId(expandedBillId === id ? null : id);

  // Feedback Logic (Inline)
  const loadFeedbackData = async () => {
    try {
      const csvUrl = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSR4cNwEbw7S7POHQNTkAZRkExCpydPxmAee-qveqGSQThPHjKxFqQyLVhb5Ca7JDb7wbNgYG2SFPlk/pub?gid=828957472&single=true&output=csv';
      const response = await fetch(csvUrl);
      const csvText = await response.text();
      // Parsing logic omitted for brevity, assumed same as before but simplified
      // ... (Use previous complex logic if needed, simplifed here for size)
      // Re-inserting the previous parsing logic because it's custom CSV parsing:
        const rows = csvText.split('\n');
        const data = rows.slice(1).map(row => {
          const cols = row.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || [];
          const safeCols = cols.length > 0 ? cols.map(c => c.replace(/^"|"$/g, '')) : row.split(',');
          return {
            timestamp: safeCols[0],
            name: safeCols[1],
            mobile: safeCols[2],
            birthdate: safeCols[3],
            city: safeCols[4],
            appearance: safeCols[5],
            suggestion: safeCols[6],
            rating: safeCols[7] ? parseInt(safeCols[7]) : 0
          };
        }).filter(r => r.name); 

        const cityCounts = {};
        const ratingCounts = { 5:0, 4:0, 3:0, 2:0, 1:0 };
        const upcomingBirthdays = [];
        const today = new Date();
        const currentYear = today.getFullYear();

        data.forEach(item => {
          if (item.city) { const c = item.city.trim(); cityCounts[c] = (cityCounts[c] || 0) + 1; }
          if (item.rating) ratingCounts[item.rating] = (ratingCounts[item.rating] || 0) + 1;
          if (item.birthdate) {
             const parts = item.birthdate.split('/');
             if (parts.length === 3) {
               const day = parseInt(parts[0]);
               const month = parseInt(parts[1]) - 1; 
               const bdayThisYear = new Date(currentYear, month, day);
               const diffTime = bdayThisYear - today;
               const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
               const isUpcoming = (day === today.getDate() && month === today.getMonth()) || (diffDays > 0 && diffDays <= 7);
               if (isUpcoming) upcomingBirthdays.push({ ...item, isToday: (day === today.getDate() && month === today.getMonth()) });
             }
          }
        });

        setFeedbackData({
          reviews: data.reverse().slice(0, 50),
          avgRating: data.length > 0 ? (data.reduce((s, r) => s + (r.rating||0), 0) / data.length).toFixed(1) : '0.0',
          totalReviews: data.length,
          cityCounts,
          ratingCounts,
          upcomingBirthdays,
          allData: data
        });

    } catch { Toast.show('Error: Failed to load feedback data', { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' }); }
  };

  const handleBirthdayWish = async (name, mobile) => {
    if (!mobile) return Toast.show('No Mobile: Customer mobile not found', { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#f59e0b', textColor: '#fff' });
    
    try {
      // 1. Clean the number: Remove all non-numeric characters
      let phone = mobile.toString().replace(/[^\d]/g, '');
      
      // 2. Format: Ensure it starts with 91 (India code) and has 10 digits
      if (phone.length >= 10) {
        // If it's more than 10 digits (e.g. 9198...), keep it. 
        // If it's 10 digits, add '91'.
        if (phone.length === 10) phone = '91' + phone;
        else if (phone.length > 10 && phone.startsWith('0')) phone = '91' + phone.substring(1);
        // If it's 12 digits (91...), it's fine.
      } else {
        return Toast.show(`Invalid Number: Mobile number '${mobile}' is too short.`, { duration: Toast.durations.SHORT, position: Toast.positions.CENTER, backgroundColor: '#ef4444', textColor: '#fff' });
      }

      // 3. Get Shop Name
      let dShopName = 'Your Shop';
      try {
        const shopProfile = await getShopDataLocal();
        if (shopProfile?.shopName) dShopName = shopProfile.shopName;
      } catch {}

      const msg = `🎂 Happy Birthday ${name} ji!\n\n${dShopName} ki taraf se janma din ki hardik shubhechha! 🎉\n\nIs tour pe aap jo bhi kapda lenge, uska Astar FREE rahega! 🎁`;
      const url = `whatsapp://send?phone=${phone}&text=${encodeURIComponent(msg)}`;

      // 3. Open URL
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Toast.show('Error: WhatsApp not installed or cannot handle this request.', { duration: Toast.durations.LONG, position: Toast.positions.BOTTOM, backgroundColor: '#ef4444', textColor: '#fff' });
      }
    } catch (err) {
      Toast.show(`Error: Could not open WhatsApp: ${err.message}`, { duration: Toast.durations.LONG, position: Toast.positions.BOTTOM, backgroundColor: '#ef4444', textColor: '#fff' });
    }
  };

  // Render Functions for Feedback/Analytics (kept inline as per instruction, slightly optimized)
  const renderFeedbackBirthdays = () => {
    if (!feedbackData) return <Text style={{textAlign:'center', marginTop:20}}>Loading...</Text>;
    const bdays = feedbackData.upcomingBirthdays || [];
    return (
      <View style={{ paddingHorizontal: 16 }}>
        <Text style={styles.sectionTitle}>🎂 Upcoming Birthdays</Text>
        {bdays.length === 0 ? <Text style={styles.emptyText}>No upcoming birthdays.</Text> : bdays.map((bday, i) => (
             <View key={i} style={styles.birthdayCard}>
               <View>
                 <Text style={{ fontSize: 16, fontWeight: '700', color: COLORS.text }}>{bday.name} {bday.isToday && '🎉 TODAY'}</Text>
                 <Text style={{ color: COLORS.textSecondary }}>{bday.birthdate}</Text>
               </View>
               <TouchableOpacity onPress={() => handleBirthdayWish(bday.name, bday.mobile)} style={styles.wishBtn}>
                 <Text style={{ color: 'white', fontWeight: 'bold' }}>Wish 🎁</Text>
               </TouchableOpacity>
             </View>
        ))}
      </View>
    );
  };

  const renderFeedbackAnalytics = () => {
    if (!feedbackData) return <Text style={{textAlign:'center', marginTop:20}}>Loading...</Text>;
    const cityList = Object.entries(feedbackData.cityCounts || {}).sort(([,a], [,b]) => b - a);
    const maxCityCount = cityList.length > 0 ? cityList[0][1] : 1; 

    return (
      <View style={{ paddingHorizontal: 16 }}>
         <Text style={styles.sectionTitle}>📊 Analytics Dashboard</Text>
         
         {/* Summary Row */}
         <View style={{flexDirection:'row', justifyContent:'space-between', marginBottom:16}}>
            <View style={[styles.statCard, {flex:1, marginRight:8, backgroundColor:'#eff6ff', borderColor:'#bfdbfe', borderWidth:1}]}>
               <Text style={{fontSize:24, fontWeight:'bold', color:'#2563eb'}}>{feedbackData.avgRating}</Text>
               <Text style={styles.statLabel}>Avg Rating</Text>
            </View>
            <View style={[styles.statCard, {flex:1, marginLeft:8, backgroundColor:'#f0fdf4', borderColor:'#bbf7d0', borderWidth:1}]}>
               <Text style={{fontSize:24, fontWeight:'bold', color:'#16a34a'}}>{feedbackData.totalReviews}</Text>
               <Text style={styles.statLabel}>Total Reviews</Text>
            </View>
         </View>

         {/* Ratings Chart (Horizontal) */}
         <View style={{ padding: 16, backgroundColor: '#fff', borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: COLORS.border }}>
            <Text style={{fontSize:16, fontWeight:'bold', marginBottom:12, color:'#334155'}}>Rating Distribution</Text>
            {[5, 4, 3, 2, 1].map(star => {
                 const count = feedbackData.ratingCounts[star] || 0;
                 const percent = feedbackData.totalReviews > 0 ? (count / feedbackData.totalReviews) * 100 : 0;
                 return (
                   <View key={star} style={{ flexDirection:'row', alignItems:'center', marginBottom:8 }}>
                     <Text style={{ width: 30, fontSize: 12, fontWeight:'bold', color:'#64748b' }}>{star} ★</Text>
                     <View style={{ flex:1, height:8, backgroundColor:'#f1f5f9', borderRadius:4, marginHorizontal:8, overflow:'hidden' }}>
                        <View style={{ width: `${percent}%`, height:'100%', backgroundColor: star >= 4 ? '#22c55e' : star === 3 ? '#eab308' : '#ef4444' }} />
                     </View>
                     <Text style={{ width: 40, fontSize: 12, color:'#64748b', textAlign:'right' }}>{count}</Text>
                   </View>
                 );
            })}
         </View>

         {/* City List (Visualized) */}
         <Text style={[styles.sectionTitle, { fontSize: 16, marginTop: 10 }]}>🌍 Top Cities</Text>
         <View style={{backgroundColor:'#fff', borderRadius:12, padding:16, borderWidth:1, borderColor: COLORS.border}}>
            {cityList.slice(0, 10).map(([city, count], index) => { 
               const widthPercent = (count / maxCityCount) * 100;
               return (
                <View key={index} style={{ marginBottom: 12 }}>
                   <View style={{flexDirection:'row', justifyContent:'space-between', marginBottom:4}}>
                      <Text style={{ fontSize: 14, fontWeight:'500', color:'#334155' }}>{index + 1}. {city}</Text>
                      <Text style={{ fontWeight:'bold', color:'#0f172a' }}>{count}</Text>
                   </View>
                   <View style={{ height:6, backgroundColor:'#f1f5f9', borderRadius:3, overflow:'hidden' }}>
                      <View style={{ width: `${widthPercent}%`, height:'100%', backgroundColor: '#3b82f6' }} />
                   </View>
                </View>
               );
            })}
            {cityList.length === 0 && <Text style={{textAlign:'center', color:'#94a3b8'}}>No city data available</Text>}
         </View>
      </View>
    );
  };

  const renderFeedbackList = () => {
    if (!feedbackData) return <Text style={{textAlign:'center', marginTop:20}}>Loading...</Text>;
    return (
      <View style={{ paddingHorizontal: 16 }}>
         <TouchableOpacity onPress={loadFeedbackData} style={{ alignSelf: 'flex-end', padding: 8 }}>
            <Text style={{ color: COLORS.primary, fontWeight: 'bold' }}>↻ Refresh</Text>
         </TouchableOpacity>
         {feedbackData.reviews.slice(0, 50).map((review, i) => (
             <TouchableOpacity 
                key={i} 
                style={styles.reviewCard} 
                activeOpacity={0.7}
                onPress={() => {
                   setSelectedReview(review);
                   setShowReviewModal(true);
                }}
             >
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewName}>{review.name || 'Anonymous'}</Text>
                  <Text style={styles.reviewMeta}>{review.timestamp}</Text>
                </View>
                <Text style={{ color: COLORS.textSecondary }}>{review.rating} ★ • {review.city}</Text>
                {review.suggestion ? <Text style={{ fontStyle: 'italic', marginTop: 4 }}>"{review.suggestion}"</Text> : null}
             </TouchableOpacity>
         ))}

        {/* Full Info Modal */}
        <Modal
          animationType="slide"
          transparent={true}
          visible={showReviewModal}
          onRequestClose={() => setShowReviewModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.reviewModalContent}>
              <TouchableOpacity 
                  style={{ position: 'absolute', top: 12, right: 12, zIndex: 10, padding: 8, backgroundColor: '#f1f5f9', borderRadius: 20 }} 
                  onPress={() => setShowReviewModal(false)}
              >
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: COLORS.textSecondary }}>✕</Text>
              </TouchableOpacity>
              <ScrollView showsVerticalScrollIndicator={false}>
                {selectedReview && (
                  <>
                    <View style={{ alignItems: 'center', marginBottom: 20 }}>
                       <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                          <Text style={{ fontSize: 24, fontWeight: 'bold', color: COLORS.primary }}>
                             {selectedReview.name ? selectedReview.name.charAt(0).toUpperCase() : '?'}
                          </Text>
                       </View>
                       <Text style={{ fontSize: 22, fontWeight: 'bold', color: COLORS.text }}>{selectedReview.name}</Text>
                       <Text style={{ color: COLORS.textSecondary }}>{selectedReview.timestamp}</Text>
                    </View>

                    <View style={styles.detailCard}>
                       <Text style={styles.detailLabel}>📞 Mobile</Text>
                       <Text style={styles.detailValue}>{selectedReview.mobile || 'N/A'}</Text>
                    </View>

                    <View style={styles.detailCard}>
                       <Text style={styles.detailLabel}>📍 City</Text>
                       <Text style={styles.detailValue}>{selectedReview.city || 'N/A'}</Text>
                    </View>

                    <View style={styles.detailCard}>
                       <Text style={styles.detailLabel}>🎂 Birthday</Text>
                       <Text style={styles.detailValue}>{selectedReview.birthdate || 'N/A'}</Text>
                    </View>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                       <View style={[styles.detailCard, { flex: 1, marginRight: 8 }]}>
                          <Text style={styles.detailLabel}>⭐ Rating</Text>
                          <Text style={[styles.detailValue, {color:'#eab308', fontWeight:'bold'}]}>{selectedReview.rating} / 5</Text>
                       </View>
                       <View style={[styles.detailCard, { flex: 1, marginLeft: 8 }]}>
                          <Text style={styles.detailLabel}>✨ Appearance</Text>
                          <Text style={styles.detailValue}>{selectedReview.appearance || 'N/A'}</Text>
                       </View>
                    </View>

                    {selectedReview.suggestion && (
                      <View style={[styles.detailCard, { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }]}>
                         <Text style={styles.detailLabel}>💡 Suggestion</Text>
                         <Text style={{ fontStyle: 'italic', color: '#15803d', marginTop: 4 }}>"{selectedReview.suggestion}"</Text>
                      </View>
                    )}

                    <TouchableOpacity 
                      style={styles.modalCloseBtn}
                      onPress={() => setShowReviewModal(false)}
                    >
                      <Text style={styles.modalCloseBtnText}>Close Details</Text>
                    </TouchableOpacity>
                  </>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backBtn}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Reports</Text>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TouchableOpacity onPress={handleSync} style={styles.syncBtn}>
            <Text style={styles.syncBtnText}>🔄 Sync</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleLogout}
            style={[styles.syncBtn, { backgroundColor: '#fee2e2', borderColor: '#fca5a5' }]}
          >
            <Text style={[styles.syncBtnText, { color: '#dc2626' }]}>🚪 Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.tabContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 8 }}>
          {tabOrder.map(tab => (
            <TouchableOpacity 
              key={tab} 
              style={[styles.tab, activeTab === tab && styles.tabActive]} 
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {tab === 'topbuyers' ? 'Buyers' : tab === 'search' ? '🔍 Search' : tab === 'smart' ? '🧠 Smart' : tab.charAt(0).toUpperCase() + tab.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={{ flex: 1 }} {...panResponder.panHandlers}>
          {activeTab === 'search' ? (
            <SearchReport />
          ) : (
            <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
              {activeTab === 'dashboard' && (
                shopFeatures?.dashboard !== true ? renderPremiumLocked('Dashboard Metrics') : (
                <DashboardReport 
                  dashboardYear={dashboardYear} setDashboardYear={setDashboardYear}
                  selectedMonths={selectedMonths} setSelectedMonths={setSelectedMonths}
                  loadDashboardData={loadDashboardData} dashboardData={dashboardData}
                  hideFinancials={hideFinancials}
                />
                )
              )}
              {activeTab === 'smart' && (
                shopFeatures?.smart !== true ? renderPremiumLocked('Smart Insights') : <SmartInsightsReport />
              )}
              {activeTab === 'daily' && (
                <DailyReport 
                  dailyDate={dailyDate} setDailyDate={setDailyDate} 
                  loadDailyReport={loadDailyReport} dailyData={dailyData} 
                  dailyPriceGroupsData={dailyPriceGroupsData}
                  dailyCategoryGroupsData={dailyCategoryGroupsData}
                  toggleExpand={toggleExpand} 
                  expandedBillId={expandedBillId} handleDeleteBill={handleDeleteBill} 
                  hideFinancials={hideFinancials}
                />
              )}
              {activeTab === 'monthly' && (
                <MonthlyReport 
                  monthlyYear={monthlyYear} setMonthlyYear={setMonthlyYear}
                  monthlyMonth={monthlyMonth} setMonthlyMonth={setMonthlyMonth}
                  loadMonthlyReport={loadMonthlyReport} monthlyData={monthlyData}
                  monthlyChartData={monthlyChartData} priceGroupsData={priceGroupsData}
                  monthlyCategoryGroupsData={monthlyCategoryGroupsData}
                  toggleExpand={toggleExpand} expandedBillId={expandedBillId}
                  handleDeleteBill={handleDeleteBill}
                  hideFinancials={hideFinancials}
                />
              )}
              {activeTab === 'topbuyers' && (
                shopFeatures?.topBuyers !== true ? renderPremiumLocked('Top Buyers List') : (
                <TopBuyersReport 
                  topBuyersLimit={topBuyersLimit} setTopBuyersLimit={setTopBuyersLimit}
                  loadTopBuyers={loadTopBuyers} topBuyersData={topBuyersData}
                  hideFinancials={hideFinancials}
                />
                )
              )}
              {activeTab === 'marketing' && (
                shopFeatures?.marketing !== true ? renderPremiumLocked('Marketing Center') : (
                <MarketingReport marketingData={marketingData} loadMarketingList={loadMarketingList} />
                )
              )}
              {activeTab === 'settings' && (
                <SettingsReport 
                  upiList={upiList} newUpiLabel={newUpiLabel} setNewUpiLabel={setNewUpiLabel}
                  newUpiValue={newUpiValue} setNewUpiValue={setNewUpiValue}
                  handleAddUpi={handleAddUpi} handleSetDefaultUpi={handleSetDefaultUpi} handleDeleteUpi={handleDeleteUpi}
                  editUpiId={editUpiId} handleEditUpi={handleEditUpi} handleCancelEditUpi={handleCancelEditUpi}
                />
              )}
              {activeTab === 'feedback' && renderFeedbackList()}
              {activeTab === 'analytics' && renderFeedbackAnalytics()}
              {activeTab === 'birthdays' && renderFeedbackBirthdays()}
            </ScrollView>
          )}
      </View>

      <UpgradeModal
        visible={upgradeModal.visible}
        featureName={upgradeModal.feature}
        onClose={() => setUpgradeModal({ visible: false, feature: '' })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
    paddingTop: 16 // Safe area handled dynamically in component
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text },
  backBtn: { color: COLORS.primary, fontSize: 16, fontWeight: '600' },
  syncBtn: { backgroundColor: COLORS.primaryLight, padding: 8, borderRadius: 8 },
  syncBtnText: { color: COLORS.primary, fontWeight: 'bold', fontSize: 12 },
  tabContainer: { height: 50, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.surface },
  tab: { paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: COLORS.primary },
  tabText: { fontWeight: '600', color: COLORS.textSecondary },
  tabTextActive: { color: COLORS.primary, fontWeight: '700' },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  emptyText: { textAlign: 'center', color: COLORS.textSecondary, fontStyle: 'italic', marginTop: 20 },
  statCard: { flex: 1, padding: 16, borderRadius: 12, alignItems: 'center' },
  statValue: { fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  statLabel: { fontSize: 12, color: COLORS.textSecondary },
  birthdayCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: COLORS.surface, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: COLORS.dangerBg },
  wishBtn: { backgroundColor: COLORS.success, padding: 8, borderRadius: 20 },
  reviewCard: { backgroundColor: COLORS.surface, padding: 16, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  reviewName: { fontWeight: 'bold', color: COLORS.text },
  reviewMeta: { fontSize: 12, color: COLORS.textSecondary },
  row: { flexDirection: 'row' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  reviewModalContent: { backgroundColor: COLORS.surface, borderRadius: 20, padding: 24, maxHeight: '80%' },
  detailCard: { backgroundColor: COLORS.background, padding: 12, borderRadius: 8, marginBottom: 8 },
  detailLabel: { fontSize: 12, fontWeight: 'bold', color: COLORS.textSecondary },
  detailValue: { fontSize: 16, color: COLORS.text },
  modalCloseBtn: { marginTop: 16, backgroundColor: COLORS.primary, padding: 12, borderRadius: 8, alignItems: 'center' },
    modalCloseBtnText: { color: COLORS.surface, fontWeight: 'bold' },
  

});



