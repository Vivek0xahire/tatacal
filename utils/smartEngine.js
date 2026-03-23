import * as SQLite from 'expo-sqlite';
import { getCurrentShopId } from './database';

// Use the same database instance
let db;
try {
  db = SQLite.openDatabaseSync('smartbill_saas.db');
} catch (e) {
  console.log('SmartEngine: DB open error', e);
}

// ==========================================
// Helper: Get today's date string (YYYY-MM-DD)
// ==========================================
function getTodayString() {
  const now = new Date();
  const offsetDiff = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetDiff).toISOString().split('T')[0];
}

// ==========================================
// Helper: Get date N days ago
// ==========================================
function getDateDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const offsetDiff = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetDiff).toISOString().split('T')[0];
}

// ==========================================
// Helper: Day name from Date
// ==========================================
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_NAMES_HI = ['Ravivaar', 'Somvaar', 'Mangalvaar', 'Budhvaar', 'Guruvaar', 'Shukravaar', 'Shanivaar'];

// ==========================================
// 1. Revenue Prediction (AI-powered)
// ==========================================
export const getRevenuePrediction = async () => {
  try {
    if (!db) return { success: false, error: 'DB not available' };

    const today = getTodayString();
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0=Sun, 6=Sat
    const dayName = DAY_NAMES[dayOfWeek];
    const shopId = await getCurrentShopId();

    // Get today's sales so far
    const todayBills = await db.getAllAsync(
      `SELECT totalAmount FROM bills WHERE shopId = ? AND date LIKE ?`,
      [shopId, `${today}%`]
    );
    const todaySoFar = todayBills.reduce((sum, b) => sum + (b.totalAmount || 0), 0);

    // Get last 8 weeks of same day data for prediction
    const sameDayData = [];
    for (let w = 1; w <= 8; w++) {
      const pastDate = new Date(now);
      pastDate.setDate(pastDate.getDate() - (w * 7));
      const offsetDiff = pastDate.getTimezoneOffset() * 60000;
      const pastStr = new Date(pastDate.getTime() - offsetDiff).toISOString().split('T')[0];
      
      const dayBills = await db.getAllAsync(
        `SELECT SUM(totalAmount) as total FROM bills WHERE shopId = ? AND date LIKE ?`,
        [shopId, `${pastStr}%`]
      );
      if (dayBills[0] && dayBills[0].total) {
        sameDayData.push(dayBills[0].total);
      }
    }

    // Calculate expected sale (weighted average — recent weeks matter more)
    let expectedSale = 0;
    let confidence = 'low';
    
    if (sameDayData.length >= 4) {
      // Weighted average: most recent week gets highest weight
      let weightedSum = 0;
      let totalWeight = 0;
      sameDayData.forEach((val, i) => {
        const weight = sameDayData.length - i; // newest = highest
        weightedSum += val * weight;
        totalWeight += weight;
      });
      expectedSale = Math.round(weightedSum / totalWeight);
      confidence = sameDayData.length >= 6 ? 'high' : 'medium';
    } else if (sameDayData.length > 0) {
      expectedSale = Math.round(sameDayData.reduce((a, b) => a + b, 0) / sameDayData.length);
      confidence = 'low';
    } else {
      // Fallback: last 30 days average
      const last30 = await db.getAllAsync(
        `SELECT SUM(totalAmount) as total, COUNT(DISTINCT substr(date, 1, 10)) as days FROM bills WHERE shopId = ? AND date >= ?`,
        [shopId, getDateDaysAgo(30)]
      );
      if (last30[0] && last30[0].total && last30[0].days) {
        expectedSale = Math.round(last30[0].total / last30[0].days);
      }
      confidence = 'low';
    }

    const progressPct = expectedSale > 0 ? Math.round((todaySoFar / expectedSale) * 100) : 0;
    const gap = Math.max(0, expectedSale - todaySoFar);

    // Best and worst day calculation (last 60 days)
    const dayStats = {};
    for (let d = 1; d <= 60; d++) {
      const pastDate = new Date(now);
      pastDate.setDate(pastDate.getDate() - d);
      const dayIdx = pastDate.getDay();
      const offsetDiff = pastDate.getTimezoneOffset() * 60000;
      const pastStr = new Date(pastDate.getTime() - offsetDiff).toISOString().split('T')[0];
      
      const res = await db.getAllAsync(
        `SELECT SUM(totalAmount) as total FROM bills WHERE shopId = ? AND date LIKE ?`,
        [shopId, `${pastStr}%`]
      );
      const total = res[0]?.total || 0;
      
      if (!dayStats[dayIdx]) dayStats[dayIdx] = { total: 0, count: 0 };
      dayStats[dayIdx].total += total;
      dayStats[dayIdx].count += 1;
    }

    let bestDay = null;
    let worstDay = null;
    let bestAvg = -1;
    let worstAvg = Infinity;

    Object.entries(dayStats).forEach(([dayIdx, stat]) => {
      if (stat.count === 0) return;
      const avg = stat.total / stat.count;
      if (avg > bestAvg) {
        bestAvg = avg;
        bestDay = { day: DAY_NAMES[parseInt(dayIdx)], avg };
      }
      if (avg < worstAvg) {
        worstAvg = avg;
        worstDay = { day: DAY_NAMES[parseInt(dayIdx)], avg };
      }
    });

    return {
      success: true,
      data: {
        todaySoFar,
        dayName,
        expectedSale,
        progressPct,
        gap,
        bestDay,
        worstDay,
        confidence,
      },
    };
  } catch (error) {
    console.error('Revenue Prediction Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 2. New vs Returning Customers Today
// ==========================================
export const getNewVsReturningToday = async () => {
  try {
    if (!db) return { success: false };

    const shopId = await getCurrentShopId();
    const today = getTodayString();

    // Get today's unique clients
    const todayClients = await db.getAllAsync(
      `SELECT DISTINCT clientName FROM bills WHERE shopId = ? AND date LIKE ? AND clientName IS NOT NULL AND clientName != ''`,
      [shopId, `${today}%`]
    );

    // Get all historical clients (before today)
    const historicalClients = await db.getAllAsync(
      `SELECT DISTINCT clientName FROM bills WHERE shopId = ? AND date < ? AND clientName IS NOT NULL AND clientName != ''`,
      [shopId, today]
    );
    const historicalSet = new Set(historicalClients.map(c => (c.clientName || '').toLowerCase().trim()));

    let newCount = 0;
    let returningCount = 0;
    const newNames = [];

    todayClients.forEach(c => {
      const name = (c.clientName || '').trim();
      if (!name || name.toLowerCase() === 'walk-in customer' || name.toLowerCase() === 'guest') return;
      
      if (historicalSet.has(name.toLowerCase())) {
        returningCount++;
      } else {
        newCount++;
        newNames.push(name);
      }
    });

    return { success: true, newCount, returningCount, newNames };
  } catch (error) {
    console.error('New vs Returning Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 3. Pre-Order Alerts
// ==========================================
export const getPreOrderAlerts = async () => {
  try {
    if (!db) return { success: false };

    const today = getTodayString();
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const offsetDiff = tomorrow.getTimezoneOffset() * 60000;
    const tomorrowStr = new Date(tomorrow.getTime() - offsetDiff).toISOString().split('T')[0];

    const shopId = await getCurrentShopId();
    const pendingOrders = await db.getAllAsync(
      `SELECT * FROM preorders WHERE shopId = ? AND status = 'Pending' ORDER BY dueDate ASC`,
      [shopId]
    );

    const overdue = [];
    const dueToday = [];
    const dueTomorrow = [];

    pendingOrders.forEach(order => {
      if (!order.dueDate) return;
      
      const dueDate = order.dueDate.split('T')[0];
      
      if (dueDate < today) {
        // Overdue
        const diffMs = new Date(today).getTime() - new Date(dueDate).getTime();
        const daysOverdue = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        overdue.push({
          clientName: order.clientName || 'Unknown',
          mobileNumber: order.mobileNumber || null,
          totalAmount: order.totalAmount || '?',
          daysOverdue,
        });
      } else if (dueDate === today) {
        dueToday.push({
          clientName: order.clientName || 'Unknown',
          totalAmount: order.totalAmount || '?',
        });
      } else if (dueDate === tomorrowStr) {
        dueTomorrow.push({
          clientName: order.clientName || 'Unknown',
          totalAmount: order.totalAmount || '?',
        });
      }
    });

    return { success: true, data: { overdue, dueToday, dueTomorrow } };
  } catch (error) {
    console.error('PreOrder Alerts Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 4. Customer Churn Alerts
// ==========================================
export const getChurnAlerts = async () => {
  try {
    if (!db) return { success: false };

    const shopId = await getCurrentShopId();
    // Get all customers who bought at least 3 times
    const customers = await db.getAllAsync(`
      SELECT 
        clientName,
        mobileNumber,
        COUNT(*) as visitCount,
        SUM(totalAmount) as lifetimeValue,
        MAX(date) as lastVisit,
        MIN(date) as firstVisit
      FROM bills
      WHERE shopId = ? 
        AND clientName IS NOT NULL 
        AND clientName != '' 
        AND LOWER(clientName) != 'walk-in customer'
        AND LOWER(clientName) != 'guest'
      GROUP BY LOWER(TRIM(clientName))
      HAVING visitCount >= 3
      ORDER BY lastVisit ASC
    `, [shopId]);

    const today = new Date();
    const alerts = [];

    customers.forEach(c => {
      const lastVisitDate = new Date(c.lastVisit);
      const firstVisitDate = new Date(c.firstVisit);
      
      const daysSinceLastVisit = Math.floor((today - lastVisitDate) / (1000 * 60 * 60 * 24));
      const totalSpanDays = Math.floor((lastVisitDate - firstVisitDate) / (1000 * 60 * 60 * 24));
      const avgGapDays = totalSpanDays > 0 ? Math.round(totalSpanDays / (c.visitCount - 1)) : 30;

      // Customer is at risk if they haven't visited in 1.5x their average gap
      const threshold = Math.max(avgGapDays * 1.5, 14); // min 14 days

      if (daysSinceLastVisit > threshold) {
        let riskLevel = 'LOW';
        if (daysSinceLastVisit > avgGapDays * 3) {
          riskLevel = 'HIGH';
        } else if (daysSinceLastVisit > avgGapDays * 2) {
          riskLevel = 'MEDIUM';
        }

        alerts.push({
          clientName: c.clientName,
          mobileNumber: c.mobileNumber || null,
          daysSinceLastVisit,
          avgGapDays,
          lifetimeValue: c.lifetimeValue || 0,
          visitCount: c.visitCount,
          riskLevel,
        });
      }
    });

    // Sort by risk level (HIGH first), then by lifetime value
    const riskOrder = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    alerts.sort((a, b) => {
      if (riskOrder[a.riskLevel] !== riskOrder[b.riskLevel]) {
        return riskOrder[a.riskLevel] - riskOrder[b.riskLevel];
      }
      return b.lifetimeValue - a.lifetimeValue;
    });

    return { success: true, alerts };
  } catch (error) {
    console.error('Churn Alerts Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 5. Busy Hours Pattern
// ==========================================
export const getBusyHoursPattern = async (days = 30) => {
  try {
    if (!db) return { success: false };

    const sinceDate = getDateDaysAgo(days);

    const shopId = await getCurrentShopId();
    const bills = await db.getAllAsync(
      `SELECT date FROM bills WHERE shopId = ? AND date >= ?`,
      [shopId, sinceDate]
    );

    // Count bills per hour slot
    const hourCounts = {};
    for (let h = 8; h <= 22; h++) {
      hourCounts[h] = 0;
    }

    bills.forEach(b => {
      try {
        const d = new Date(b.date);
        const hour = d.getHours();
        if (hour >= 8 && hour <= 22) {
          hourCounts[hour] = (hourCounts[hour] || 0) + 1;
        }
      } catch (e) { /* skip bad dates */ }
    });

    const maxCount = Math.max(...Object.values(hourCounts), 1);

    // Build pattern array
    const pattern = Object.entries(hourCounts).map(([hour, count]) => {
      const h = parseInt(hour);
      const ampm = h >= 12 ? 'PM' : 'AM';
      const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h;
      return {
        hour: h,
        label: `${h12}${ampm}`,
        billCount: count,
        intensity: Math.round((count / maxCount) * 100),
      };
    }).filter(p => p.billCount > 0 || p.hour >= 9 && p.hour <= 20);

    // Find peak and slow hours
    const sorted = [...pattern].sort((a, b) => b.billCount - a.billCount);
    const peakHours = sorted.slice(0, 3).filter(h => h.billCount > 0);
    const slowHours = sorted.slice(-3).filter(h => h.billCount >= 0).reverse();

    // Count unique days analyzed
    const uniqueDays = new Set(bills.map(b => {
      try { return new Date(b.date).toISOString().split('T')[0]; } catch (e) { return null; }
    }).filter(Boolean));

    return {
      success: true,
      data: {
        pattern,
        analyzedDays: uniqueDays.size,
        peakHours,
        slowHours,
      },
    };
  } catch (error) {
    console.error('Busy Hours Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 6. Price Trend Analysis
// ==========================================
export const getPriceTrends = async () => {
  try {
    if (!db) return { success: false };

    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonth = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;

    const shopId = await getCurrentShopId();
    // Get current month bills
    const currentBills = await db.getAllAsync(
      `SELECT items, totalAmount FROM bills WHERE shopId = ? AND date LIKE ?`,
      [shopId, `${currentMonth}%`]
    );

    // Get last month bills
    const lastBills = await db.getAllAsync(
      `SELECT items, totalAmount FROM bills WHERE shopId = ? AND date LIKE ?`,
      [shopId, `${lastMonth}%`]
    );

    // Define price ranges
    const ranges = [
      { min: 0, max: 500, label: '₹0-500' },
      { min: 500, max: 1000, label: '₹500-1K' },
      { min: 1000, max: 2000, label: '₹1K-2K' },
      { min: 2000, max: 5000, label: '₹2K-5K' },
      { min: 5000, max: 10000, label: '₹5K-10K' },
      { min: 10000, max: Infinity, label: '₹10K+' },
    ];

    // Count bills per range
    const countByRange = (bills) => {
      const counts = {};
      const revenue = {};
      ranges.forEach(r => { counts[r.label] = 0; revenue[r.label] = 0; });
      
      bills.forEach(b => {
        const amt = b.totalAmount || 0;
        const range = ranges.find(r => amt >= r.min && amt < r.max);
        if (range) {
          counts[range.label]++;
          revenue[range.label] += amt;
        }
      });
      return { counts, revenue };
    };

    const current = countByRange(currentBills);
    const last = countByRange(lastBills);

    // Build trends
    const trends = [];
    const hotTrends = [];
    const coldTrends = [];

    ranges.forEach(r => {
      const currentCount = current.counts[r.label] || 0;
      const lastCount = last.counts[r.label] || 0;
      const currentRevenue = current.revenue[r.label] || 0;

      let changePercent = 0;
      if (lastCount > 0) {
        changePercent = Math.round(((currentCount - lastCount) / lastCount) * 100);
      } else if (currentCount > 0) {
        changePercent = 100;
      }

      const trend = {
        range: r.label,
        currentCount,
        lastCount,
        currentRevenue,
        changePercent: Math.abs(changePercent),
      };

      trends.push(trend);

      if (changePercent > 20 && currentCount >= 2) {
        hotTrends.push(trend);
      } else if (changePercent < -20 && lastCount >= 2) {
        coldTrends.push(trend);
      }
    });

    // Find top range by revenue
    let topRange = null;
    let maxRevenue = 0;
    trends.forEach(t => {
      if (t.currentRevenue > maxRevenue) {
        maxRevenue = t.currentRevenue;
        topRange = { range: t.range, currentRevenue: t.currentRevenue };
      }
    });

    return {
      success: true,
      data: {
        trends,
        hotTrends,
        coldTrends,
        summary: { topRange },
      },
    };
  } catch (error) {
    console.error('Price Trends Error:', error);
    return { success: false, error: error.message };
  }
};

// ==========================================
// 7. Build Daily Notification (Smart)
// ==========================================
export const buildDailyNotification = async () => {
  try {
    if (!db) return null;

    const today = getTodayString();
    
    const shopId = await getCurrentShopId();
    // Get today's data
    const todayBills = await db.getAllAsync(
      `SELECT clientName, totalAmount FROM bills WHERE shopId = ? AND date LIKE ?`,
      [shopId, `${today}%`]
    );

    if (todayBills.length === 0) return null;

    const totalSales = todayBills.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
    const billCount = todayBills.length;

    // Top buyer
    const buyerMap = {};
    todayBills.forEach(b => {
      const name = b.clientName || 'Guest';
      buyerMap[name] = (buyerMap[name] || 0) + b.totalAmount;
    });

    let topBuyer = 'Koi Nahi';
    let topAmt = 0;
    Object.entries(buyerMap).forEach(([name, amt]) => {
      if (amt > topAmt) { topBuyer = name; topAmt = amt; }
    });

    // Get yesterday's sales for comparison
    const yesterday = getDateDaysAgo(1);
    const yesterdayBills = await db.getAllAsync(
      `SELECT SUM(totalAmount) as total FROM bills WHERE shopId = ? AND date LIKE ?`,
      [shopId, `${yesterday}%`]
    );
    const yesterdaySales = yesterdayBills[0]?.total || 0;

    let compareText = '';
    if (yesterdaySales > 0) {
      const diff = totalSales - yesterdaySales;
      const pct = Math.round((diff / yesterdaySales) * 100);
      if (diff > 0) {
        compareText = ` 📈 Kal se ${pct}% zyada!`;
      } else if (diff < 0) {
        compareText = ` 📉 Kal se ${Math.abs(pct)}% kam.`;
      }
    }

    // Check pre-order alerts
    const overdueOrders = await db.getAllAsync(
      `SELECT COUNT(*) as cnt FROM preorders WHERE shopId = ? AND status = 'Pending' AND dueDate < ?`,
      [shopId, today]
    );
    const overdueCount = overdueOrders[0]?.cnt || 0;
    const overdueText = overdueCount > 0 ? ` ⚠️ ${overdueCount} overdue order${overdueCount > 1 ? 's' : ''}!` : '';

    const title = `📊 Aaj ka Hisab! 💰 ₹${Math.round(totalSales).toLocaleString()}`;
    const body = `${billCount} bill${billCount > 1 ? 's' : ''}, Top: ${topBuyer} (₹${Math.round(topAmt).toLocaleString()})${compareText}${overdueText}`;

    return { title, body };
  } catch (error) {
    console.error('Build Daily Notification Error:', error);
    return null;
  }
};

// ==========================================
// 8. Build Weekly Notification
// ==========================================
export const buildWeeklyNotification = async () => {
  try {
    if (!db) return null;

    const shopId = await getCurrentShopId();
    // Get last 7 days sales
    const weekAgo = getDateDaysAgo(7);
    const weekBills = await db.getAllAsync(
      `SELECT SUM(totalAmount) as total, COUNT(*) as cnt FROM bills WHERE shopId = ? AND date >= ?`,
      [shopId, weekAgo]
    );

    const weekTotal = weekBills[0]?.total || 0;
    const weekCount = weekBills[0]?.cnt || 0;

    if (weekTotal === 0) return null;

    // Compare with previous week
    const twoWeeksAgo = getDateDaysAgo(14);
    const prevWeekBills = await db.getAllAsync(
      `SELECT SUM(totalAmount) as total FROM bills WHERE shopId = ? AND date >= ? AND date < ?`,
      [shopId, twoWeeksAgo, weekAgo]
    );
    const prevWeekTotal = prevWeekBills[0]?.total || 0;

    let trend = '';
    if (prevWeekTotal > 0) {
      const pct = Math.round(((weekTotal - prevWeekTotal) / prevWeekTotal) * 100);
      trend = pct >= 0 ? `📈 +${pct}% pichle hafte se` : `📉 ${pct}% pichle hafte se`;
    }

    // Daily average
    const dailyAvg = Math.round(weekTotal / 7);

    const title = '📅 Hafta Khatam — Weekly Report!';
    const body = `Total: ₹${Math.round(weekTotal).toLocaleString()} (${weekCount} bills). Daily avg: ₹${dailyAvg.toLocaleString()}. ${trend}`;

    return { title, body };
  } catch (error) {
    console.error('Build Weekly Notification Error:', error);
    return null;
  }
};

// ==========================================
// 9. Build Morning Notification
// ==========================================
export const buildMorningNotification = async () => {
  try {
    if (!db) return null;

    const now = new Date();
    const dayName = DAY_NAMES_HI[now.getDay()];

    const shopId = await getCurrentShopId();
    const today = getTodayString();
    const dueTodayOrders = await db.getAllAsync(
      `SELECT COUNT(*) as cnt FROM preorders WHERE shopId = ? AND status = 'Pending' AND dueDate LIKE ?`,
      [shopId, `${today}%`]
    );
    const dueCount = dueTodayOrders[0]?.cnt || 0;

    // Yesterday's summary
    const yesterday = getDateDaysAgo(1);
    const yesterdayResult = await db.getAllAsync(
      `SELECT SUM(totalAmount) as total, COUNT(*) as cnt FROM bills WHERE shopId = ? AND date LIKE ?`,
      [shopId, `${yesterday}%`]
    );
    const yesterdaySales = yesterdayResult[0]?.total || 0;
    const yesterdayBills = yesterdayResult[0]?.cnt || 0;

    const orderAlert = dueCount > 0 ? ` 📦 ${dueCount} order aaj deliver karna hai!` : '';
    const yesterdayText = yesterdaySales > 0 
      ? `Kal: ₹${Math.round(yesterdaySales).toLocaleString()} (${yesterdayBills} bills).` 
      : 'Kal koi sale nahi hui.';

    const title = `🌅 Good Morning! ${dayName}`;
    const body = `${yesterdayText}${orderAlert} Aaj ka din shandar ho! 💪`;

    return { title, body };
  } catch (error) {
    console.error('Build Morning Notification Error:', error);
    return null;
  }
};

// ==========================================
// 10. Build Mid-day Notification
// ==========================================
export const buildMiddayNotification = async () => {
  try {
    if (!db) return null;

    const today = getTodayString();

    const shopId = await getCurrentShopId();
    // Today's progress so far
    const todayResult = await db.getAllAsync(
      `SELECT SUM(totalAmount) as total, COUNT(*) as cnt FROM bills WHERE shopId = ? AND date LIKE ?`,
      [shopId, `${today}%`]
    );
    const todaySales = todayResult[0]?.total || 0;
    const todayBills = todayResult[0]?.cnt || 0;

    // Get expected daily target (last 30 days avg)
    const last30 = await db.getAllAsync(
      `SELECT SUM(totalAmount) as total, COUNT(DISTINCT substr(date, 1, 10)) as days FROM bills WHERE shopId = ? AND date >= ?`,
      [shopId, getDateDaysAgo(30)]
    );
    const avgDaily = (last30[0]?.total && last30[0]?.days) 
      ? Math.round(last30[0].total / last30[0].days) 
      : 0;

    if (todaySales === 0 && avgDaily === 0) return null;

    let statusEmoji = '⏳';
    let statusText = '';
    if (avgDaily > 0) {
      const pct = Math.round((todaySales / avgDaily) * 100);
      if (pct >= 80) {
        statusEmoji = '🔥';
        statusText = `Target ka ${pct}% ho gaya!`;
      } else if (pct >= 50) {
        statusEmoji = '💪';
        statusText = `Halfway done — ${pct}% target.`;
      } else {
        statusEmoji = '⚡';
        statusText = `Abhi ${pct}% — push karo!`;
      }
    }

    const title = `${statusEmoji} Dopahar Update`;
    const body = `Abhi tak: ₹${Math.round(todaySales).toLocaleString()} (${todayBills} bills). ${statusText}`;

    return { title, body };
  } catch (error) {
    console.error('Build Midday Notification Error:', error);
    return null;
  }
};
