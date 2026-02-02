import 'react-native-gesture-handler';
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { StatusBar } from 'react-native';
import CalculatorScreen from './screens/CalculatorScreen';
import ReportsScreen from './screens/ReportsScreen';
import PreOrderScreen from './screens/PreOrderScreen';
import GalleryScreen from './screens/GalleryScreen';
import GalleryItemsScreen from './screens/GalleryItemsScreen';
import GalleryDetailScreen from './screens/GalleryDetailScreen';

import { initDatabase } from './utils/database';
import { initGalleryTables } from './utils/galleryDatabase';

const Stack = createStackNavigator();

export default function App() {
  React.useEffect(() => {
    initDatabase();
    initGalleryTables();
  }, []);

  return (
    <>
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
          <Stack.Screen name="Gallery" component={GalleryScreen} />
          <Stack.Screen name="GalleryItems" component={GalleryItemsScreen} />
          <Stack.Screen name="GalleryDetail" component={GalleryDetailScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
}
