import 'react-native-gesture-handler';
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { StatusBar } from 'react-native';
import CalculatorScreen from './screens/CalculatorScreen';
import ReportsScreen from './screens/ReportsScreen';
import PreOrderScreen from './screens/PreOrderScreen';

import { initDatabase } from './utils/database';
import { registerBackgroundNotifications } from './utils/notifications';
import { RootSiblingParent } from 'react-native-root-siblings';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const Stack = createStackNavigator();

export default function App() {
  React.useEffect(() => {
    initDatabase().then(() => {
      // Setup daily background notifications (e.g., 8:30 PM limit)
      registerBackgroundNotifications();
    });
  }, []);

  return (
    <SafeAreaProvider>
      <RootSiblingParent>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <NavigationContainer>
          <Stack.Navigator
            screenOptions={{
              headerShown: false,
            }}
          >
            <Stack.Screen name="Calculator" component={CalculatorScreen} />
            <Stack.Screen name="Reports" component={ReportsScreen} />
            <Stack.Screen name="PreOrder" component={PreOrderScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </RootSiblingParent>
    </SafeAreaProvider>
  );
}
