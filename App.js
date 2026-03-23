import 'react-native-gesture-handler';
import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { StatusBar, ActivityIndicator, View } from 'react-native';
import CalculatorScreen from './screens/CalculatorScreen';
import ReportsScreen from './screens/ReportsScreen';
import PreOrderScreen from './screens/PreOrderScreen';
import LoginScreen from './screens/LoginScreen';
import AdminDashboard from './screens/AdminDashboard';

import { initDatabase } from './utils/database';
import { registerBackgroundNotifications } from './utils/notifications';
import { RootSiblingParent } from 'react-native-root-siblings';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { auth, db } from './firebaseConfig';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { getShopDataLocal, checkLocalSubscriptionStatus, saveShopDataLocal, clearShopDataLocal } from './utils/shopStorage';

const Stack = createStackNavigator();

export default function App() {
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null); // 'admin' or 'shop'

  useEffect(() => {
    initDatabase().then(() => {
      registerBackgroundNotifications();
    });

    let unsubscribeRole;

    const unsubscribeAuth = onAuthStateChanged(auth, async (authenticatedUser) => {
      if (authenticatedUser) {
        setUser(authenticatedUser);
        
        // --- 100% Offline Capability Startup Check ---
        const localStatus = await checkLocalSubscriptionStatus();
        const localData = await getShopDataLocal();
        
        if (localStatus === 'EXPIRED' || localStatus === 'BANNED') {
           auth.signOut();
           setUser(null);
           setRole(null);
           setInitializing(false);
           return;
        }

        // Apply local cache first (instant load offline)
        if (localData && localData.role) {
          setRole(localData.role);
        }

        // --- Online Sync & Enforcement ---
        // Listen to role and status in realtime from Firestore (only works if internet is On)
        const docRef = doc(db, 'shops', authenticatedUser.uid);
        unsubscribeRole = onSnapshot(docRef, (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            saveShopDataLocal({ ...data, uid: authenticatedUser.uid }); // Cache with UID for per-shop settings

            if (data.role !== 'admin') {
               // Auto logout if disabled online
               const [year, month, day] = data.subscriptionExpiryDate.split('-');
               const expiryDate = new Date(year, month - 1, day);
               if (data.isActive === false || expiryDate < new Date()) {
                 clearShopDataLocal();
                 auth.signOut();
                 setUser(null);
                 setRole(null);
               } else {
                 setRole('shop');
               }
            } else {
               setRole('admin');
            }
          } else {
             // Fallback if document doesn't exist
             setRole(localData?.role || 'shop'); 
          }
          if (initializing) setInitializing(false);
        });

      } else {
        clearShopDataLocal();
        setUser(null);
        setRole(null);
        if (unsubscribeRole) unsubscribeRole();
        if (initializing) setInitializing(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeRole) unsubscribeRole();
    };
  }, []);

  if (initializing) {
    return (
      <View style={{flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff'}}>
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <RootSiblingParent>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <NavigationContainer>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            {!user ? (
              <Stack.Screen name="Login" component={LoginScreen} />
            ) : role === 'admin' ? (
              <Stack.Screen name="AdminDashboard" component={AdminDashboard} />
            ) : (
              <>
                <Stack.Screen name="Calculator" component={CalculatorScreen} />
                <Stack.Screen name="Reports" component={ReportsScreen} />
                <Stack.Screen name="PreOrder" component={PreOrderScreen} />
              </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </RootSiblingParent>
    </SafeAreaProvider>
  );
}
