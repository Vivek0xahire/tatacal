import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Linking, Alert, ActivityIndicator } from 'react-native';
import { COLORS } from '../../constants/theme';
import AppCard from '../AppCard';
import {
  getChurnAlerts,
  getPriceTrends,
  getBusyHoursPattern,
  getRevenuePrediction,
  getNewVsReturningToday,
  getPreOrderAlerts
} from '../../utils/smartEngine';

export default function SmartInsightsReport() {
  const [loading, setLoading] = useState(false);
  const [churnData, setChurnData] = useState(null);
  const [priceTrends, setPriceTrends] = useState(null);
  const [busyHours, setBusyHours] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [newVsReturn, setNewVsReturn] = useState(null);
  const [preorderAlerts, setPreorderAlerts] = useState(null);

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [churn, trends, hours, pred, nvr, preOrders] = await Promise.all([
        getChurnAlerts(),
        getPriceTrends(),
        getBusyHoursPattern(30),
        getRevenuePrediction(),
        getNewVsReturningToday(),
        getPreOrderAlerts()
      ]);
      if (churn.success) setChurnData(churn.alerts);
      if (trends.success) setPriceTrends(trends.data);
      if (hours.success) setBusyHours(hours.data);
      if (pred.success) setPrediction(pred.data);
      if (nvr.success) setNewVsReturn(nvr);
      if (preOrders.success) setPreorderAlerts(preOrders.data);
    } catch (e) {
      console.error('Smart Insights Load Error:', e);
    }
    setLoading(false);
  };

  const callCustomer = (mobile) => {
    if (mobile) Linking.openURL(`tel:${mobile}`);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={{ color: COLORS.textSecondary, marginTop: 12 }}>🧠 AI analyzing your data...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Refresh Button */}
      <TouchableOpacity style={styles.refreshBtn} onPress={loadAll}>
        <Text style={styles.refreshText}>🔄 Refresh Insights</Text>
      </TouchableOpacity>

      {/* 1. Today's Revenue Prediction */}
      {prediction && (
        <AppCard style={styles.card}>
          <Text style={styles.cardTitle}>🔮 Revenue Prediction</Text>
          <View style={styles.predictionRow}>
            <View style={styles.predCol}>
              <Text style={styles.predLabel}>Abhi Tak</Text>
              <Text style={styles.predValue}>₹{prediction.todaySoFar.toLocaleString()}</Text>
            </View>
            <View style={styles.predCol}>
              <Text style={styles.predLabel}>Expected ({prediction.dayName})</Text>
              <Text style={[styles.predValue, { color: COLORS.primary }]}>₹{prediction.expectedSale.toLocaleString()}</Text>
            </View>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, {
              width: `${Math.min(prediction.progressPct, 100)}%`,
              backgroundColor: prediction.progressPct >= 100 ? '#22c55e' : prediction.progressPct >= 50 ? '#f59e0b' : '#ef4444'
            }]} />
          </View>
          <Text style={styles.progressText}>
            {prediction.progressPct}% {prediction.gap > 0 ? `(₹${prediction.gap.toLocaleString()} baki)` : '✅ Target achieved!'}
          </Text>

          {prediction.bestDay && (
            <View style={styles.dayInfo}>
              <Text style={styles.dayText}>📈 Best: <Text style={{ fontWeight: '800' }}>{prediction.bestDay.day}</Text> (₹{Math.round(prediction.bestDay.avg).toLocaleString()} avg)</Text>
              <Text style={styles.dayText}>📉 Slow: <Text style={{ fontWeight: '800' }}>{prediction.worstDay.day}</Text> (₹{Math.round(prediction.worstDay.avg).toLocaleString()} avg)</Text>
            </View>
          )}

          <Text style={[styles.confidence, {
            color: prediction.confidence === 'high' ? '#22c55e' : prediction.confidence === 'medium' ? '#f59e0b' : '#94a3b8'
          }]}>
            Confidence: {prediction.confidence === 'high' ? '🟢 High' : prediction.confidence === 'medium' ? '🟡 Medium' : '⚪ Low'}
          </Text>
        </AppCard>
      )}

      {/* 2. New vs Returning Today */}
      {newVsReturn && (newVsReturn.newCount > 0 || newVsReturn.returningCount > 0) && (
        <AppCard style={styles.card}>
          <Text style={styles.cardTitle}>🆕 Aaj ke Customers</Text>
          <View style={styles.nvrRow}>
            <View style={[styles.nvrBox, { backgroundColor: '#dcfce7', borderColor: '#bbf7d0' }]}>
              <Text style={[styles.nvrCount, { color: '#15803d' }]}>{newVsReturn.newCount}</Text>
              <Text style={styles.nvrLabel}>🆕 Naye</Text>
            </View>
            <View style={[styles.nvrBox, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}>
              <Text style={[styles.nvrCount, { color: COLORS.primary }]}>{newVsReturn.returningCount}</Text>
              <Text style={styles.nvrLabel}>🔄 Returning</Text>
            </View>
          </View>
          {newVsReturn.newNames.length > 0 && (
            <Text style={styles.smallNote}>🆕 Naye: {newVsReturn.newNames.join(', ')}</Text>
          )}
        </AppCard>
      )}

      {/* 3. Pre-order Alerts */}
      {preorderAlerts && (preorderAlerts.overdue.length > 0 || preorderAlerts.dueToday.length > 0 || preorderAlerts.dueTomorrow.length > 0) && (
        <AppCard style={[styles.card, preorderAlerts.overdue.length > 0 && { borderLeftWidth: 4, borderLeftColor: '#ef4444' }]}>
          <Text style={styles.cardTitle}>📦 Pre-Order Alerts</Text>

          {preorderAlerts.overdue.length > 0 && (
            <View style={styles.alertSection}>
              <Text style={[styles.alertTitle, { color: '#ef4444' }]}>🚨 OVERDUE ({preorderAlerts.overdue.length})</Text>
              {preorderAlerts.overdue.map((o, i) => (
                <View key={i} style={styles.alertItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.alertName}>{o.clientName}</Text>
                    <Text style={styles.alertDetail}>{o.daysOverdue} din late | ₹{o.totalAmount || '?'}</Text>
                  </View>
                  {o.mobileNumber ? (
                    <TouchableOpacity onPress={() => callCustomer(o.mobileNumber)} style={styles.callBtn}>
                      <Text style={styles.callBtnText}>📞</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ))}
            </View>
          )}

          {preorderAlerts.dueToday.length > 0 && (
            <View style={styles.alertSection}>
              <Text style={[styles.alertTitle, { color: '#f59e0b' }]}>⚡ Aaj Deliver Karna Hai ({preorderAlerts.dueToday.length})</Text>
              {preorderAlerts.dueToday.map((o, i) => (
                <Text key={i} style={styles.alertDetail}>• {o.clientName} — ₹{o.totalAmount || '?'}</Text>
              ))}
            </View>
          )}

          {preorderAlerts.dueTomorrow.length > 0 && (
            <View style={styles.alertSection}>
              <Text style={[styles.alertTitle, { color: COLORS.primary }]}>📅 Kal ({preorderAlerts.dueTomorrow.length})</Text>
              {preorderAlerts.dueTomorrow.map((o, i) => (
                <Text key={i} style={styles.alertDetail}>• {o.clientName} — ₹{o.totalAmount || '?'}</Text>
              ))}
            </View>
          )}
        </AppCard>
      )}

      {/* 4. Customer Churn Alerts */}
      {churnData && churnData.length > 0 && (
        <AppCard style={[styles.card, { borderLeftWidth: 4, borderLeftColor: '#f59e0b' }]}>
          <Text style={styles.cardTitle}>⚠️ Customer Churn Alerts</Text>
          <Text style={styles.subtitle}>Regular customer gayab hain — follow-up karo!</Text>

          {churnData.slice(0, 5).map((alert, i) => (
            <View key={i} style={styles.churnRow}>
              <View style={[styles.riskBadge, {
                backgroundColor: alert.riskLevel === 'HIGH' ? '#fee2e2' : alert.riskLevel === 'MEDIUM' ? '#fef3c7' : '#e0f2fe'
              }]}>
                <Text style={[styles.riskText, {
                  color: alert.riskLevel === 'HIGH' ? '#ef4444' : alert.riskLevel === 'MEDIUM' ? '#d97706' : '#2563eb'
                }]}>{alert.riskLevel}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.churnName}>{alert.clientName}</Text>
                <Text style={styles.churnDetail}>
                  {alert.daysSinceLastVisit} din se nahi aaye (avg: har {alert.avgGapDays} din)
                </Text>
                <Text style={styles.churnValue}>💰 Lifetime: ₹{Math.round(alert.lifetimeValue).toLocaleString()}</Text>
              </View>
              {alert.mobileNumber ? (
                <TouchableOpacity onPress={() => callCustomer(alert.mobileNumber)} style={styles.callBtn}>
                  <Text style={styles.callBtnText}>📞</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ))}
        </AppCard>
      )}

      {/* 5. Busy Hours Pattern */}
      {busyHours && busyHours.pattern.length > 0 && (
        <AppCard style={styles.card}>
          <Text style={styles.cardTitle}>🕐 Busy Hours Pattern</Text>
          <Text style={styles.subtitle}>Last {busyHours.analyzedDays} din ka data</Text>

          {busyHours.pattern.map((h, i) => (
            <View key={i} style={styles.hourRow}>
              <Text style={styles.hourLabel}>{h.label}</Text>
              <View style={styles.barContainer}>
                <View style={[styles.bar, { width: `${h.intensity}%` }]} />
              </View>
              <Text style={styles.hourCount}>{h.billCount}</Text>
            </View>
          ))}

          <View style={styles.peakInfo}>
            <Text style={styles.peakText}>
              🔥 Peak: {busyHours.peakHours.map(p => p.label).join(', ')}
            </Text>
            <Text style={[styles.peakText, { color: '#94a3b8' }]}>
              💤 Slow: {busyHours.slowHours.map(p => p.label).join(', ')}
            </Text>
          </View>
        </AppCard>
      )}

      {/* 6. Price Trend Analysis */}
      {priceTrends && priceTrends.trends.length > 0 && (
        <AppCard style={styles.card}>
          <Text style={styles.cardTitle}>🏷️ Price Trend Analysis</Text>
          <Text style={styles.subtitle}>This month vs last month comparison</Text>

          {/* Hot Trends */}
          {priceTrends.hotTrends.length > 0 && (
            <View style={styles.trendSection}>
              <Text style={[styles.trendHeader, { color: '#ef4444' }]}>🔥 HOT (Badh raha hai)</Text>
              {priceTrends.hotTrends.map((t, i) => (
                <View key={i} style={styles.trendRow}>
                  <Text style={styles.trendRange}>{t.range}</Text>
                  <Text style={styles.trendCount}>{t.currentCount} bills</Text>
                  <Text style={[styles.trendChange, { color: '#22c55e' }]}>+{t.changePercent}% ↑</Text>
                </View>
              ))}
            </View>
          )}

          {/* Cold Trends */}
          {priceTrends.coldTrends.length > 0 && (
            <View style={styles.trendSection}>
              <Text style={[styles.trendHeader, { color: '#3b82f6' }]}>❄️ COLD (Kam ho raha hai)</Text>
              {priceTrends.coldTrends.map((t, i) => (
                <View key={i} style={styles.trendRow}>
                  <Text style={styles.trendRange}>{t.range}</Text>
                  <Text style={styles.trendCount}>{t.currentCount} bills</Text>
                  <Text style={[styles.trendChange, { color: '#ef4444' }]}>{t.changePercent}% ↓</Text>
                </View>
              ))}
            </View>
          )}

          {/* Top Range */}
          {priceTrends.summary.topRange && (
            <View style={styles.topRangeBox}>
              <Text style={styles.topRangeText}>
                💎 Top seller: <Text style={{ fontWeight: '800' }}>{priceTrends.summary.topRange.range}</Text> — ₹{priceTrends.summary.topRange.currentRevenue.toLocaleString()} revenue
              </Text>
            </View>
          )}
        </AppCard>
      )}

      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  refreshBtn: { alignItems: 'center', padding: 12, marginHorizontal: 16 },
  refreshText: { color: COLORS.primary, fontWeight: '700' },
  card: { marginHorizontal: 16, marginBottom: 16, padding: 16, borderRadius: 16 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  subtitle: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 12 },
  smallNote: { fontSize: 12, color: COLORS.textSecondary, marginTop: 8 },

  // Prediction
  predictionRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  predCol: { alignItems: 'center', flex: 1 },
  predLabel: { fontSize: 11, color: COLORS.textSecondary, marginBottom: 4 },
  predValue: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  progressBarBg: { height: 8, backgroundColor: '#f1f5f9', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: 8, borderRadius: 4 },
  progressText: { fontSize: 12, color: COLORS.textSecondary, textAlign: 'center', marginTop: 6 },
  confidence: { fontSize: 11, textAlign: 'right', marginTop: 8 },
  dayInfo: { marginTop: 12, gap: 4 },
  dayText: { fontSize: 13, color: COLORS.text },

  // New vs Return
  nvrRow: { flexDirection: 'row', gap: 12 },
  nvrBox: { flex: 1, alignItems: 'center', padding: 16, borderRadius: 12, borderWidth: 1 },
  nvrCount: { fontSize: 28, fontWeight: '800' },
  nvrLabel: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },

  // Pre-order alerts
  alertSection: { marginBottom: 12 },
  alertTitle: { fontWeight: '700', fontSize: 13, marginBottom: 6 },
  alertItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  alertName: { fontWeight: '700', color: COLORS.text, fontSize: 14 },
  alertDetail: { fontSize: 12, color: COLORS.textSecondary },
  callBtn: { padding: 8, backgroundColor: '#dcfce7', borderRadius: 8 },
  callBtnText: { fontSize: 18 },

  // Churn
  churnRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  riskBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, minWidth: 55, alignItems: 'center' },
  riskText: { fontSize: 10, fontWeight: '800' },
  churnName: { fontWeight: '700', color: COLORS.text, fontSize: 14 },
  churnDetail: { fontSize: 12, color: COLORS.textSecondary },
  churnValue: { fontSize: 11, color: COLORS.primary, marginTop: 2 },

  // Busy Hours
  hourRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  hourLabel: { width: 55, fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  barContainer: { flex: 1, height: 12, backgroundColor: '#f1f5f9', borderRadius: 6, overflow: 'hidden', marginHorizontal: 8 },
  bar: { height: 12, backgroundColor: COLORS.primary, borderRadius: 6 },
  hourCount: { width: 30, textAlign: 'right', fontSize: 12, fontWeight: '700', color: COLORS.text },
  peakInfo: { marginTop: 12, gap: 4 },
  peakText: { fontSize: 13, color: COLORS.text },

  // Price Trends
  trendSection: { marginBottom: 12 },
  trendHeader: { fontWeight: '700', fontSize: 13, marginBottom: 6 },
  trendRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f8fafc' },
  trendRange: { flex: 1, fontWeight: '700', color: COLORS.text, fontSize: 14 },
  trendCount: { fontSize: 12, color: COLORS.textSecondary, marginRight: 12 },
  trendChange: { fontWeight: '700', fontSize: 13, minWidth: 60, textAlign: 'right' },
  topRangeBox: { backgroundColor: '#fef3c7', padding: 10, borderRadius: 8, marginTop: 8 },
  topRangeText: { fontSize: 13, color: '#92400e' },
});
