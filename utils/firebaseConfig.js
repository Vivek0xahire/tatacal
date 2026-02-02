import { initializeApp } from "firebase/app";
import { getFirestore, initializeFirestore, collection, getDocs, addDoc, query, where, writeBatch, doc, deleteDoc, updateDoc, setDoc, getDoc } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDFU4Fn3MvEfgI2ix7kA5ZQ_Cz4IdG7XUw",
  authDomain: "smartcal-3c66a.firebaseapp.com",
  projectId: "smartcal-3c66a",
  storageBucket: "smartcal-3c66a.firebasestorage.app",
  messagingSenderId: "428650630216",
  appId: "1:428650630216:web:9951220adebc3f89e01c7d",
  measurementId: "G-VEB444GLYX"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore with long polling for better compatibility
let db;
try {
  db = initializeFirestore(app, {
    experimentalForceLongPolling: true,
  });
} catch (e) {
  // If already initialized, get the existing instance
  db = getFirestore(app);
}

const storage = getStorage(app);

// We export these for use in other files
export { db, storage, collection, getDocs, addDoc, query, where, writeBatch, doc, deleteDoc, updateDoc, setDoc, getDoc, ref, uploadBytes, getDownloadURL, deleteObject };
