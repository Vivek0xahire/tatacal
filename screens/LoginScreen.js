import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '../firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';
import { saveShopDataLocal } from '../utils/shopStorage';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter your email and password');
      return;
    }
    
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const user = userCredential.user;

      // Checking Role/isActive in Firestore
      const docRef = doc(db, 'shops', user.uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const userData = docSnap.data();
        console.log("🔥 FIRESTORE DATA FOR USER:", userData); // DETAILED LOG to see why it goes to Calculator
        
        if (userData.role === 'admin') {
          console.log("✅ USER IS ADMIN - GOING TO DASHBOARD");
          await saveShopDataLocal({ ...userData, uid: user.uid });
          // Don't auto-navigate here, let App.js auth listener handle it for a cleaner React lifecycle
        } else {
          console.log("⚠️ USER IS NOT ADMIN, ROLE IS:", userData.role);
          // It's a shop! check if active and subscription not expired
          if (!userData.isActive) {
            auth.signOut();
            Alert.alert('Access Denied', 'Your shop has been disabled by Admin.');
            return;
          }
          const [year, month, day] = userData.subscriptionExpiryDate.split('-');
          const expiryDate = new Date(year, month - 1, day);
          const today = new Date();
          if (expiryDate < today) {
            auth.signOut();
            Alert.alert('Subscription Expired', 'Please contact admin to renew.');
            return;
          }
          // Pass context to local cache for offline usage
          await saveShopDataLocal({ ...userData, uid: user.uid });
        }
      } else {
        // Automatically Sign out and tell user they are not registered yet
        auth.signOut();
        Alert.alert(
          'Not Found', 
          'This account is not registered. Please contact the Admin.'
        );
      }
    } catch (error) {
      console.log('Login Error:', error);
      Alert.alert('Login failed', 'Invalid Email or Password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
      style={styles.container}
    >
      <View style={styles.card}>
        <Text style={styles.title}>Login</Text>
        <Text style={styles.subtitle}>Enter your credentials to continue</Text>

        <TextInput
          style={styles.input}
          placeholder="Email address"
          placeholderTextColor="#999"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />
        
        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#999"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity 
          style={[styles.btn, loading && styles.btnDisabled]} 
          onPress={handleLogin} 
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Login</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#fff',
    padding: 25,
    borderRadius: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 25,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    marginBottom: 20,
    backgroundColor: '#fff',
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1f2937',
  },
  btn: {
    backgroundColor: '#4f46e5',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 5,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  btnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  }
});
