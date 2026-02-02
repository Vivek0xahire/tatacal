import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function App() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>✅ App Working!</Text>
      <Text style={styles.subtitle}>Expo + Tunnel Mode</Text>
      <Text style={styles.text}>If you see this, the app is loading correctly!</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f9ff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#0369a1',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 18,
    color: '#0284c7',
    marginBottom: 20,
  },
  text: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
  },
});
