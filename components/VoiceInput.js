import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, PermissionsAndroid, Platform } from 'react-native';
import Voice from '@react-native-voice/voice';

export default function VoiceInput({ onItemsParsed, disabled = false }) {
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    // Setup voice listeners
    Voice.onSpeechStart = () => setIsListening(true);
    Voice.onSpeechEnd = () => setIsListening(false);
    Voice.onSpeechError = (e) => {
      console.error('Speech error:', e);
      setIsListening(false);
      // Don't show alert for "No speech detected" (code 7) to avoid annoyance
      if (e.error?.code !== '7') {
         Alert.alert('Error', e.error?.message || 'Voice recognition failed');
      }
    };
    Voice.onSpeechResults = onSpeechResults;

    return () => {
      Voice.destroy().then(Voice.removeAllListeners);
    };
  }, []);

  const requestPermission = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: "Microphone Permission",
            message: "App needs access to your microphone to determine what you are saying.",
            buttonNeutral: "Ask Me Later",
            buttonNegative: "Cancel",
            buttonPositive: "OK"
          }
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.warn(err);
        return false;
      }
    }
    return true; // iOS handles permissions automatically
  };

  const startListening = async () => {
    if (disabled || isProcessing) return;

    const hasPermission = await requestPermission();
    if (!hasPermission) {
      Alert.alert("Permission Denied", "Please enable microphone access in settings.");
      return;
    }

    try {
      setIsListening(true);
      // 'en-IN' is best for mixed Hinglish/Gujarati input
      await Voice.start('en-IN');
    } catch (e) {
      console.error(e);
      setIsListening(false);
    }
  };

  const stopListening = async () => {
    try {
      await Voice.stop();
      setIsListening(false);
    } catch (e) {
      console.error(e);
    }
  };

  const onSpeechResults = async (e) => {
    if (e.value && e.value.length > 0) {
      const spokenText = e.value[0];
      await stopListening(); // Stop listening immediately
      processVoiceInput(spokenText);
    }
  };

  const processVoiceInput = async (text) => {
    setIsProcessing(true);
    try {
      const { parseVoiceInput } = require('../utils/voiceParser');
      const result = await parseVoiceInput(text);

      if (result.success && result.items.length > 0) {
        onItemsParsed(result.items);
        Alert.alert('Success', `Added ${result.items.length} items from input:\n"${text}"`);
      } else {
        Alert.alert('Not Found', result.error || 'Could not understand. Please try again.');
      }
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to process voice input');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[
          styles.button,
          isListening && styles.listening,
          isProcessing && styles.processing,
          disabled && styles.disabled
        ]}
        onPress={isListening ? stopListening : startListening}
        disabled={disabled || isProcessing}
      >
        {isProcessing ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Text style={styles.icon}>{isListening ? '🛑' : '🎤'}</Text>
        )}
        <Text style={styles.label}>
          {isProcessing ? 'Processing...' : isListening ? 'Listening... Tap to Stop' : 'Tap to Speak'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
    marginHorizontal: 4,
  },
  button: {
    backgroundColor: '#3b82f6', // Standard Blue
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  listening: {
    backgroundColor: '#ef4444', // Red when recording
  },
  processing: {
    backgroundColor: '#f59e0b', // Orange when AI is thinking
  },
  disabled: {
    opacity: 0.6,
  },
  icon: {
    fontSize: 24,
    marginRight: 10,
    color: '#fff',
  },
  label: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
