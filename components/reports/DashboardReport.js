import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { LineChart, BarChart, PieChart } from 'react-native-chart-kit';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../../constants/theme';
import AppCard from '../AppCard';

const screenWidth = Dimensions.get('window').width;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function DashboardReport({ 
  dashboardYear, setDashboardYear, 
  selectedMonths, setSelectedMonths,
  loadDashboardData, dashboardData,
  hideFinancials
}) {
  
  const toggleMonth = (index) => {
    const monthStr = (index + 1).toString().padStart(2, '0');
    let newSelection = selectedMonths.includes(monthStr) 
      ? selectedMonths.filter(m => m !== monthStr)
      : [...selectedMonths, monthStr];
    setSelectedMonths(newSelection);
  };

  // --- Chart Configs ---
  const lineChartConfig = {
    backgroundGradientFrom: "#ffffff",
    backgroundGradientTo: "#ffffff",
    color: (opacity = 1) => `rgba(37, 99, 235, ${opacity})`, // Blue
    strokeWidth: 3,
    decimalPlaces: 0,
    propsForDots: { r: "4", strokeWidth: "2", stroke: "#2563eb" }
  };

  const barChartConfig = {
    backgroundGradientFrom: "#ffffff",
    backgroundGradientTo: "#ffffff",
    color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`, // Emerald
    barPercentage: 0.6,
    decimalPlaces: 0,
    labelColor: (opacity = 1) => `rgba(51, 65, 85, ${opacity})`,
  };

  const pieChartConfig = {
    color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
  };

  // --- Data Prep ---
  let trendLabels = [];
  let trendValues = [0];
  if (dashboardData?.trendData?.length > 0) {
     const data = dashboardData.trendData;
     trendLabels = data.map(d => d.date.split('-')[2]); 
     trendValues = data.map(d => d.amount);
  }

  let dayLabels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  let dayValues = [0,0,0,0,0,0,0];
  if (dashboardData?.dayWiseData) {
     dayValues = dashboardData.dayWiseData.map(d => d.sales);
  }
  
  // Growth
  const growth = dashboardData?.period?.growthPct || 0;
  const isUp = growth >= 0;

  // Ticket Size Pie Data
  const ticketData = dashboardData?.ticketDist ? [
    { name: 'Small (<500)', population: dashboardData.ticketDist.small, color: '#94a3b8', legendFontColor: '#7F7F7F', legendFontSize: 12 },
    { name: 'Med (500-2k)', population: dashboardData.ticketDist.medium, color: '#60a5fa', legendFontColor: '#7F7F7F', legendFontSize: 12 },
    { name: 'Large (2k-5k)', population: dashboardData.ticketDist.large, color: '#2563eb', legendFontColor: '#7F7F7F', legendFontSize: 12 },
    { name: 'Whale (>5k)', population: dashboardData.ticketDist.whale, color: '#4f46e5', legendFontColor: '#7F7F7F', legendFontSize: 12 },
  ].filter(i => i.population > 0) : [];

  // Loyalty Data
  const loyaltyData = dashboardData?.loyalty ? [
    { name: 'New', population: dashboardData.loyalty.new, color: '#22c55e', legendFontColor: '#7F7F7F', legendFontSize: 12 },
    { name: 'Returning', population: dashboardData.loyalty.returning, color: '#3b82f6', legendFontColor: '#7F7F7F', legendFontSize: 12 },
  ].filter(i => i.population > 0) : [];

  const forecast = dashboardData?.forecast;

  const renderValue = (val, prefix = '₹', isK = false) => {
    if (hideFinancials === 'yes') {
      return `${prefix}****`;
    }
    return `${prefix}${isK ? val + 'k' : val}`;
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      
      {/* 1. Controller Section */}
      <View style={styles.controlsSection}>
         <View style={styles.yearSelector}>
            <TouchableOpacity onPress={() => setDashboardYear((parseInt(dashboardYear)-1).toString())}>
               <Text style={styles.arrow}>◀</Text>
            </TouchableOpacity>
            <Text style={styles.yearTitle}>{dashboardYear}</Text>
            <TouchableOpacity onPress={() => setDashboardYear((parseInt(dashboardYear)+1).toString())}>
               <Text style={styles.arrow}>▶</Text>
            </TouchableOpacity>
         </View>
         
         <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingVertical: 10}}>
            {MONTHS.map((m, i) => {
               const mStr = (i+1).toString().padStart(2, '0');
               const isActive = selectedMonths.includes(mStr);
               return (
                 <TouchableOpacity 
                   key={i} 
                   style={[styles.monthPill, isActive && styles.monthPillActive]}
                   onPress={() => toggleMonth(i)}
                 >
                   <Text style={[styles.monthText, isActive && styles.monthTextActive]}>{m}</Text>
                 </TouchableOpacity>
               )
            })}
         </ScrollView>

         <TouchableOpacity style={styles.updateBtn} onPress={loadDashboardData}>
            <Text style={styles.updateBtnText}>🔄 Refresh Insights</Text>
         </TouchableOpacity>
      </View>

      {dashboardData ? (
      <>
        {/* 2. Hero KPI Cards (Horizontal Scroll) */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.heroScroll}>
           {/* Card 1: Revenue & Growth */}
           <LinearGradient colors={['#3b82f6', '#2563eb']} style={styles.heroCard} start={[0,0]} end={[1,1]}>
              <View>
                 <Text style={styles.heroLabel}>Total Revenue</Text>
                 <Text style={styles.heroValue}>{renderValue((dashboardData.period.totalSales/1000).toFixed(1), '₹', true)}</Text>
                 {dashboardData.period.prevTotal > 0 && (
                   <View style={[styles.badge, {backgroundColor: isUp ? 'rgba(255,255,255,0.2)' : 'rgba(239, 68, 68, 0.3)'}]}>
                      <Text style={{color:'white', fontWeight:'bold', fontSize:10}}>
                        {isUp ? '▲' : '▼'} {Math.abs(growth).toFixed(1)}% vs prev
                      </Text>
                   </View>
                 )}
              </View>
              <View style={styles.iconCircle}><Text style={{fontSize:20}}>💰</Text></View>
           </LinearGradient>

           {/* Card 2: Sales Forecast (If Active) */}
           {forecast ? (
             <LinearGradient colors={['#f59e0b', '#d97706']} style={styles.heroCard} start={[0,0]} end={[1,1]}>
                <View>
                   <Text style={styles.heroLabel}>Target of Month</Text>
                   <Text style={styles.heroValue}>{renderValue((forecast/1000).toFixed(1), '₹', true)}</Text>
                   <Text style={styles.heroSub}>Predicted Closing</Text>
                </View>
                <View style={styles.iconCircle}><Text style={{fontSize:20}}>🎯</Text></View>
             </LinearGradient>
           ) : (
             <LinearGradient colors={['#10b981', '#059669']} style={styles.heroCard} start={[0,0]} end={[1,1]}>
                <View>
                   <Text style={styles.heroLabel}>Avg Order Value</Text>
                   <Text style={styles.heroValue}>{renderValue(dashboardData.period.aov.toFixed(0))}</Text>
                   <Text style={styles.heroSub}>Per Customer</Text>
                </View>
                <View style={styles.iconCircle}><Text style={{fontSize:20}}>🛒</Text></View>
             </LinearGradient>
           )}

           {/* Card 3: Total Discounts (New) */}
           <LinearGradient colors={['#ef4444', '#b91c1c']} style={styles.heroCard} start={[0,0]} end={[1,1]}>
              <View>
                 <Text style={styles.heroLabel}>Total Discounts</Text>
                 <Text style={styles.heroValue}>{renderValue(dashboardData.period.totalDiscount?.toFixed(0) || '0')}</Text>
                 <Text style={styles.heroSub}>Negotiated</Text>
              </View>
              <View style={styles.iconCircle}><Text style={{fontSize:20}}>🏷️</Text></View>
           </LinearGradient>

           {/* Card 4: Yearly Stats */}
           <LinearGradient colors={['#8b5cf6', '#7c3aed']} style={styles.heroCard} start={[0,0]} end={[1,1]}>
              <View>
                 <Text style={styles.heroLabel}>Yearly Volume</Text>
                 <Text style={styles.heroValue}>
                    {dashboardData.yearlyStats.qty > 1000 
                      ? (dashboardData.yearlyStats.qty/1000).toFixed(1) + 'k' 
                      : dashboardData.yearlyStats.qty.toFixed(0)
                    } units
                 </Text>
                 <Text style={styles.heroSub}>Total 2025 Volume</Text>
              </View>
              <View style={styles.iconCircle}><Text style={{fontSize:20}}>🏆</Text></View>
           </LinearGradient>
        </ScrollView>

        {/* 3. Peak Shopping Hours (New Widget) */}
        {dashboardData.peakHours && dashboardData.peakHours.length > 0 && (
           <View style={{marginHorizontal:16, marginBottom:16}}>
             <Text style={styles.sectionHeader}>🕒 Peak Shopping Hours</Text>
             <View style={styles.peakContainer}>
                {dashboardData.peakHours.map((ph, i) => (
                   <View key={i} style={styles.peakCard}>
                      <Text style={styles.peakTime}>{ph.hour > 12 ? ph.hour - 12 : ph.hour} {ph.hour >= 12 ? 'PM' : 'AM'}</Text>
                      <Text style={styles.peakCount}>{ph.count} Bills</Text>
                   </View>
                ))}
            </View>
           </View>
        )}

        {/* 4. Sales Trend Chart */}
        <AppCard style={[styles.card, { marginHorizontal: 16 }]}>
           <Text style={styles.cardTitle}>📈 Sales Trend (Daily)</Text>
           {trendValues.length > 1 ? (
             <LineChart
               data={{
                 labels: trendLabels.length > 7 ? trendLabels.filter((_,i) => i%3===0) : trendLabels, 
                 datasets: [{ data: trendValues }]
               }}
               width={screenWidth - 48}
               height={220}
               chartConfig={lineChartConfig}
               bezier
               style={styles.chart}
               fromZero
               yAxisLabel="₹"
               yAxisSuffix=""
               formatYLabel={(val) => hideFinancials === 'yes' ? '***' : val}
             />
           ) : <Text style={styles.noData}>Need more data for trend</Text>}
        </AppCard>

        {/* 5. Customer Insights Row */}
        <View style={styles.row}>
           {/* Loyalty */}
           <AppCard style={[styles.card, {flex: 1, marginRight: 8}]}>
               <Text style={[styles.cardTitle, {fontSize: 14}]}>🤝 Return Customer</Text>
               {loyaltyData.length > 0 ? (
                 <PieChart
                   data={loyaltyData}
                   width={screenWidth/2 - 40}
                   height={120}
                   chartConfig={pieChartConfig}
                   accessor={"population"}
                   backgroundColor={"transparent"}
                   paddingLeft={"0"}
                   absolute={false}
                   hasLegend={false}
                   center={[screenWidth/4 - 40, 0]}
                 />
               ) : <Text style={styles.noDataSmall}>No Data</Text>}
               <View style={{marginTop: 10}}>
                   {loyaltyData.map((l, i) => (
                       <Text key={i} style={{fontSize:12, color: COLORS.text}}>{l.population} {l.name}</Text>
                   ))}
               </View>
           </AppCard>

           {/* Ticket Size */}
           <AppCard style={[styles.card, {flex: 1, marginLeft: 8}]}>
               <Text style={[styles.cardTitle, {fontSize: 14}]}>🏷️ Ticket Size</Text>
               {ticketData.length > 0 ? (
                 <PieChart
                   data={ticketData}
                   width={screenWidth/2 - 40}
                   height={120}
                   chartConfig={pieChartConfig}
                   accessor={"population"}
                   backgroundColor={"transparent"}
                   paddingLeft={"0"}
                   absolute={false}
                   hasLegend={false}
                   center={[screenWidth/4 - 40, 0]}
                 />
               ) : <Text style={styles.noDataSmall}>No Data</Text>}
                <View style={{marginTop: 10}}>
                   {ticketData.length > 0 && <Text style={{fontSize:12, color: COLORS.text}}>Most: {ticketData.sort((a,b)=>b.population-a.population)[0].name}</Text>}
               </View>
           </AppCard>
        </View>

        {/* 6. Weekly Pattern */}
        <View style={styles.row}>
           <AppCard style={[styles.card, {flex: 1}]}>
              <Text style={styles.cardTitle}>📅 Weekly Pattern</Text>
              <BarChart
                data={{
                  labels: dayLabels,
                  datasets: [{ data: dayValues }]
                }}
                width={screenWidth - 48}
                height={200}
                yAxisLabel=""
                chartConfig={barChartConfig}
                style={styles.chart}
                showValuesOnTopOfBars={false} // Clean look
                fromZero
              />
           </AppCard>
        </View>

        {/* Worker/Bhai Performance */}
        {dashboardData.workerPerformance && dashboardData.workerPerformance.length > 0 && (
          <AppCard style={[styles.card, { marginHorizontal: 16 }]}>
              <Text style={styles.cardTitle}>🧑‍💼 Worker Performance</Text>
              <View style={styles.tableHead}>
                 <Text style={[styles.th, {flex: 1.5}]}>Name</Text>
                 <Text style={[styles.th, {flex: 1, textAlign: 'center'}]}>Bills</Text>
                 <Text style={[styles.th, {flex: 1.5, textAlign: 'right'}]}>Sales</Text>
              </View>
              
              {dashboardData.workerPerformance.map((worker, i) => {
                 const maxSales = dashboardData.workerPerformance[0].sales;
                 const widthPercent = maxSales > 0 ? (worker.sales / maxSales) * 100 : 0;
                 
                 return (
                   <View key={i} style={styles.tableRow}>
                      <View style={{flex: 1.5}}>
                         <Text style={{fontWeight: '700', color: COLORS.text}}>{worker.name || 'Unknown'}</Text>
                      </View>
                      <Text style={[styles.td, {flex: 1, textAlign: 'center'}]}>{worker.count}</Text>
                      <View style={{flex: 1.5, alignItems: 'flex-end'}}>
                         <Text style={{fontWeight: 'bold', color: COLORS.success}}>{renderValue(worker.sales.toFixed(2))}</Text>
                         <View style={{width: `${widthPercent}%`, height: 4, backgroundColor: COLORS.success, borderRadius: 2, marginTop: 4}}/>
                      </View>
                   </View>
                 )
              })}
          </AppCard>
        )}

        {/* 7. Product Strategy Table */}
        <AppCard style={[styles.card, { marginHorizontal: 16 }]}>
            <Text style={styles.cardTitle}>💎 Top Products (by Revenue)</Text>
            <View style={styles.tableHead}>
               <Text style={[styles.th, {flex:1}]}>Price Point</Text>
               <Text style={[styles.th, {flex:1, textAlign:'center'}]}>Vol (Qty)</Text>
               <Text style={[styles.th, {flex:1, textAlign:'right'}]}>Revenue</Text>
            </View>
            
            {dashboardData.pricePerformance.map((item, i) => {
               const maxRev = dashboardData.pricePerformance[0].revenue;
               const widthPercent = (item.revenue / maxRev) * 100;
               return (
                 <View key={i} style={styles.tableRow}>
                    <View style={{flex:1}}>
                       <Text style={styles.tdPrice}>{renderValue(item.price)}</Text>
                       <View style={{width: `${widthPercent}%`, height:4, backgroundColor:COLORS.primary, borderRadius:2, marginTop:4}}/>
                    </View>
                    <Text style={[styles.td, {flex:1, textAlign:'center'}]}>{Math.round(item.qty)}</Text>
                    <Text style={[styles.td, {flex:1, textAlign:'right', fontWeight:'bold'}]}>{renderValue(item.revenue.toFixed(0))}</Text>
                 </View>
               )
            })}
        </AppCard>

         {/* 8. Top Categories Table */}
         {dashboardData.categoryPerformance && dashboardData.categoryPerformance.length > 0 && (
           <AppCard style={[styles.card, { marginHorizontal: 16 }]}>
               <Text style={styles.cardTitle}>📦 Top Categories</Text>
               <View style={styles.tableHead}>
                  <Text style={[styles.th, {flex: 1.5}]}>Category Name</Text>
                  <Text style={[styles.th, {flex: 1, textAlign: 'center'}]}>Vol (Qty)</Text>
                  <Text style={[styles.th, {flex: 1.5, textAlign: 'right'}]}>Revenue</Text>
               </View>
               
               {dashboardData.categoryPerformance.map((cat, i) => {
                  const maxRev = dashboardData.categoryPerformance[0].revenue;
                  const widthPercent = maxRev > 0 ? (cat.revenue / maxRev) * 100 : 0;
                  return (
                    <View key={i} style={styles.tableRow}>
                       <View style={{flex: 1.5, paddingRight: 8}}>
                          <Text style={{fontWeight: '700', color: COLORS.text, fontSize: 13}} numberOfLines={1}>{cat.category}</Text>
                          <View style={{width: `${widthPercent}%`, height:4, backgroundColor:'#10b981', borderRadius:2, marginTop:4}}/>
                       </View>
                       <Text style={[styles.td, {flex: 1, textAlign: 'center'}]}>{Math.round(cat.qty)}</Text>
                       <Text style={[styles.td, {flex: 1.5, textAlign: 'right', fontWeight: 'bold', color: '#10b981'}]}>{renderValue(cat.revenue.toFixed(0))}</Text>
                    </View>
                  )
               })}
           </AppCard>
         )}

         <View style={{height: 100}} /> 
      </>
      ) : (
        <Text style={styles.loadingText}>Tap Refresh to load data...</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  row: { flexDirection: 'row', paddingHorizontal: 16 }, // Added for side-by-side
  
  // Controls
  controlsSection: { padding: 16, backgroundColor: '#fff', borderBottomLeftRadius: 20, borderBottomRightRadius: 20, marginBottom: 16, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 10, elevation: 3 },
  yearSelector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  yearTitle: { fontSize: 22, fontWeight: '800', marginHorizontal: 20, color: COLORS.text },
  arrow: { fontSize: 24, padding: 8, color: COLORS.primary },
  monthPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f1f5f9', marginRight: 8, borderWidth: 1, borderColor: 'transparent' },
  monthPillActive: { backgroundColor: COLORS.primary, shadowColor: COLORS.primary, shadowOpacity: 0.3, elevation: 5 },
  monthText: { color: COLORS.textSecondary, fontWeight: '600' },
  monthTextActive: { color: '#fff', fontWeight: '800' },
  updateBtn: { marginTop: 12, alignItems: 'center', padding: 10 },
  updateBtnText: { color: COLORS.primary, fontWeight: '700' },

  // Hero Cards
  heroScroll: { paddingHorizontal: 16, paddingBottom: 16 },
  heroCard: { width: 170, height: 120, borderRadius: 16, padding: 16, marginRight: 12, justifyContent: 'space-between', flexDirection: 'row' },
  heroLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600' },
  heroValue: { color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 4 },
  heroSub: { color: 'rgba(255,255,255,0.9)', fontSize: 10, marginTop: 4 },
  iconCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  badge: { marginTop: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, alignSelf: 'flex-start' },

  // Peak Hours
  sectionHeader: { fontSize: 14, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 8 },
  peakContainer: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  peakCard: { flex: 1, backgroundColor: COLORS.surface, padding: 12, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  peakTime: { fontSize: 16, fontWeight: '800', color: COLORS.primary },
  peakCount: { fontSize: 12, color: COLORS.textSecondary },

  // General Card
  card: { marginBottom: 16, padding: 16, borderRadius: 16 }, // Removed marginHorizontal 16 from basic card to handle flex rows manually
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text, marginBottom: 16 },
  chart: { borderRadius: 16, marginVertical: 8, paddingRight: 0 },
  noData: { textAlign: 'center', color: '#94a3b8', padding: 20 },
  noDataSmall: { textAlign: 'center', color: '#94a3b8', padding: 10, fontSize: 12 },
  
  // Table
  tableHead: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#e2e8f0', paddingBottom: 8, marginBottom: 8 },
  th: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  tableRow: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', alignItems: 'center' },
  tdPrice: { fontWeight: '700', color: COLORS.text },
  td: { fontSize: 13, color: COLORS.text },
  
  loadingText: { textAlign: 'center', marginTop: 40, color: COLORS.textSecondary }
});
