import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDRpcDNcV54pkirMUN1r-s4tZ27vPdG5C0",
  projectId: "smartbillcrm",
  storageBucket: "smartbillcrm.firebasestorage.app",
  messagingSenderId: "55106781769",
  appId: "1:55106781769:android:608915cdac3d43bfdb7598",
  databaseURL: "https://smartbillcrm.firebaseio.com"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { auth, db, app, firebaseConfig };
