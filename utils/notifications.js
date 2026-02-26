import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundFetch from 'expo-background-fetch';
import { getDailyReport, getAppSetting, saveAppSetting } from './database';
import { 
  buildDailyNotification, 
  buildWeeklyNotification,
  buildMorningNotification,
  buildMiddayNotification 
} from './smartEngine';

const BACKGROUND_NOTIFICATION_TASK = 'BACKGROUND_NOTIFICATION_TASK';

// Default behavior for foreground/background handling
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// ==========================================
// Smart Notification Trigger (Enhanced)
// ==========================================
export async function triggerDailyReportNotification(forceTest = false) {
  try {
    const now = new Date();
    const offsetDiff = now.getTimezoneOffset() * 60000;
    const localIsoStr = new Date(now.getTime() - offsetDiff).toISOString();
    const todayString = localIsoStr.split('T')[0];
    
    // Check if already sent today (unless forcing a test)
    if (!forceTest) {
      const lastSentDate = await getAppSetting('last_daily_notification_date', '');
      if (lastSentDate === todayString) {
        return false;
      }
    }
    
    // Try Smart Engine first
    const smartNotif = await buildDailyNotification();
    
    if (smartNotif) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: smartNotif.title,
          body: smartNotif.body,
          sound: true,
        },
        trigger: null,
      });

      if (!forceTest) {
        await saveAppSetting('last_daily_notification_date', todayString);
      }
      return true;
    }
    
    // Fallback to basic notification if smart engine fails
    const report = await getDailyReport(todayString);
    
    if (report && report.success && report.summary) {
      const totalSales = report.summary.totalSales || 0;
      const totalQty = report.summary.totalQuantity || 0;
      
      if (totalSales > 0 || forceTest) {
        const buyerMap = {};
        if (report.bills && report.bills.length > 0) {
          report.bills.forEach(b => {
            const name = b.clientName || 'Guest';
            if (!buyerMap[name]) buyerMap[name] = 0;
            buyerMap[name] += b.totalAmount;
          });
        }
        
        let topBuyer = 'Koi Nahi';
        let maxAmt = 0;
        Object.entries(buyerMap).forEach(([name, amt]) => {
          if (amt > maxAmt) {
            topBuyer = name;
            maxAmt = amt;
          }
        });

        const bodyMsg = `Aapne aaj Rs. ${totalSales.toFixed(0)} ka sale kiya (${totalQty} items). Sabse bada buyer: ${topBuyer} (Rs. ${maxAmt.toFixed(0)})`;

        await Notifications.scheduleNotificationAsync({
          content: {
            title: '📊 Tata Matching: Aaj ka Hisab! 💰',
            body: bodyMsg,
            sound: true,
          },
          trigger: null,
        });
        
        if (!forceTest) {
          await saveAppSetting('last_daily_notification_date', todayString);
        }
        return true;
      }
    }
    return false;
  } catch (error) {
    console.error('Trigger Notification Error:', error);
    return false;
  }
}

// ==========================================
// Weekly Notification Trigger
// ==========================================
export async function triggerWeeklyNotification(forceTest = false) {
  try {
    if (!forceTest) {
      const now = new Date();
      if (now.getDay() !== 0) return false; // Only Sunday

      const weekKey = `weekly_sent_${now.getFullYear()}_${Math.ceil((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / (7 * 86400000))}`;
      const alreadySent = await getAppSetting(weekKey, '');
      if (alreadySent === 'yes') return false;
    }

    const weeklyNotif = await buildWeeklyNotification();
    
    if (weeklyNotif || forceTest) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: weeklyNotif?.title || '📊 Weekly Report',
          body: weeklyNotif?.body || 'Hafta ka summary dekhne ke liye app kholein.',
          sound: true,
        },
        trigger: null,
      });

      if (!forceTest) {
        const now = new Date();
        const weekKey = `weekly_sent_${now.getFullYear()}_${Math.ceil((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / (7 * 86400000))}`;
        await saveAppSetting(weekKey, 'yes');
      }
      return true;
    }
    return false;
  } catch (error) {
    console.error('Weekly Notification Error:', error);
    return false;
  }
}

// ==========================================
// Morning Notification Trigger
// ==========================================
export async function triggerMorningNotification(forceTest = false) {
  try {
    const now = new Date();
    const offsetDiff = now.getTimezoneOffset() * 60000;
    const todayString = new Date(now.getTime() - offsetDiff).toISOString().split('T')[0];

    if (!forceTest) {
      const lastMorning = await getAppSetting('last_morning_notification', '');
      if (lastMorning === todayString) return false;
    }

    const morningNotif = await buildMorningNotification();
    
    if (morningNotif) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: morningNotif.title,
          body: morningNotif.body,
          sound: true,
        },
        trigger: null,
      });

      if (!forceTest) {
        await saveAppSetting('last_morning_notification', todayString);
      }
      return true;
    }
    return false;
  } catch (error) {
    console.error('Morning Notification Error:', error);
    return false;
  }
}

// ==========================================
// Mid-day Notification Trigger
// ==========================================
export async function triggerMiddayNotification(forceTest = false) {
  try {
    const now = new Date();
    const offsetDiff = now.getTimezoneOffset() * 60000;
    const todayString = new Date(now.getTime() - offsetDiff).toISOString().split('T')[0];

    if (!forceTest) {
      const lastMidday = await getAppSetting('last_midday_notification', '');
      if (lastMidday === todayString) return false;
    }

    const middayNotif = await buildMiddayNotification();
    
    if (middayNotif) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: middayNotif.title,
          body: middayNotif.body,
          sound: true,
        },
        trigger: null,
      });

      if (!forceTest) {
        await saveAppSetting('last_midday_notification', todayString);
      }
      return true;
    }
    return false;
  } catch (error) {
    console.error('Midday Notification Error:', error);
    return false;
  }
}

// ==========================================
// Background Task (Enhanced)
// ==========================================
TaskManager.defineTask(BACKGROUND_NOTIFICATION_TASK, async () => {
  try {
    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();

    let sent = false;

    // Morning notification (9:00 AM)
    const morningTimeStr = await getAppSetting('notification_morning', '09:00');
    const [morningH, morningM] = morningTimeStr.split(':').map(Number);
    if (hours === morningH && minutes >= morningM && minutes < morningM + 15) {
      sent = await triggerMorningNotification(false);
      if (sent) return BackgroundFetch.BackgroundFetchResult.NewData;
    }

    // Mid-day check (3:00 PM)
    const middayTimeStr = await getAppSetting('notification_midday', '15:00');
    const [middayH, middayM] = middayTimeStr.split(':').map(Number);
    if (hours === middayH && minutes >= middayM && minutes < middayM + 15) {
      sent = await triggerMiddayNotification(false);
      if (sent) return BackgroundFetch.BackgroundFetchResult.NewData;
    }

    // Evening smart summary (8:30 PM — default)
    const eveningTimeStr = await getAppSetting('notification_time', '20:30');
    const [eveningH, eveningM] = eveningTimeStr.split(':').map(Number);
    if (hours > eveningH || (hours === eveningH && minutes >= eveningM)) {
      sent = await triggerDailyReportNotification(false);
      if (sent) {
        // Also check weekly (Sunday)
        await triggerWeeklyNotification(false);
        return BackgroundFetch.BackgroundFetchResult.NewData;
      }
    }
    
    return BackgroundFetch.BackgroundFetchResult.NoData;
  } catch (err) {
    console.error('Background Task Error:', err);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

// ==========================================
// Register Background Notifications
// ==========================================
export async function registerBackgroundNotifications() {
  try {
    // 1. Request Permissions
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') {
      console.log('Notification permissions not granted');
      return;
    }

    // 2. Register Background Fetch
    await BackgroundFetch.registerTaskAsync(BACKGROUND_NOTIFICATION_TASK, {
      minimumInterval: 15 * 60, // 15 minutes minimum check
      stopOnTerminate: false,
      startOnBoot: true,
    });
    
    console.log('Background notifications registered successfully!');
  } catch (error) {
    console.log('Failed to register background task:', error);
  }
}
