/**
 * One-time cleanup script: Delete ALL preorders from Firebase + Local SQLite
 * Run via: node scripts/clearPreorders.js
 * 
 * Uses Firebase Web SDK (same as app)
 */

const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, deleteDoc, doc, initializeFirestore } = require('firebase/firestore');

const firebaseConfig = {
  apiKey: "AIzaSyDFU4Fn3MvEfgI2ix7kA5ZQ_Cz4IdG7XUw",
  authDomain: "smartcal-3c66a.firebaseapp.com",
  projectId: "smartcal-3c66a",
  storageBucket: "smartcal-3c66a.firebasestorage.app",
  messagingSenderId: "428650630216",
  appId: "1:428650630216:web:9951220adebc3f89e01c7d",
};

const app = initializeApp(firebaseConfig);
const db = initializeFirestore(app, {});

async function clearAllPreorders() {
  console.log('🔥 Fetching all preorders from Firebase...');
  
  const querySnapshot = await getDocs(collection(db, 'user_preorders'));
  console.log(`Found ${querySnapshot.size} preorders in Firebase`);

  if (querySnapshot.size === 0) {
    console.log('✅ No preorders to delete in Firebase');
    return;
  }

  let deleted = 0;
  for (const docSnap of querySnapshot.docs) {
    try {
      await deleteDoc(doc(db, 'user_preorders', docSnap.id));
      deleted++;
      const data = docSnap.data();
      console.log(`  ❌ Deleted: ${data.clientName || 'Unknown'} (${docSnap.id})`);
    } catch (e) {
      console.error(`  Error deleting ${docSnap.id}:`, e.message);
    }
  }

  console.log(`\n✅ Deleted ${deleted}/${querySnapshot.size} preorders from Firebase`);
  console.log('\n📱 Local SQLite preorders will be cleared when you run the app.');
  console.log('   The app has a "clearAllLocalPreorders()" function integrated.');
}

clearAllPreorders()
  .then(() => {
    console.log('\n🎉 Done! Firebase preorders cleared.');
    process.exit(0);
  })
  .catch(e => {
    console.error('Fatal error:', e);
    process.exit(1);
  });
