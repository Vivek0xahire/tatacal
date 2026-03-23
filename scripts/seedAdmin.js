const { initializeApp } = require('firebase/app');
const { getAuth, createUserWithEmailAndPassword } = require('firebase/auth');
const { getFirestore, doc, setDoc } = require('firebase/firestore');

const firebaseConfig = {
    apiKey: "AIzaSyDRpcDNcV54pkirMUN1r-s4tZ27vPdG5C0",
    projectId: "smartbillcrm",
    storageBucket: "smartbillcrm.firebasestorage.app",
    messagingSenderId: "55106781769",
    appId: "1:55106781769:android:608915cdac3d43bfdb7598"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const seedAdmin = async () => {
  try {
    console.log("Creating Admin User...");
    const email = "admin@smartbill.com";
    const password = "adminpassword123";

    // 1. Create Auth User
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const userId = userCredential.user.uid;
    console.log("✅ Admin Auth User Created! ID:", userId);

    // 2. Add as Admin in Firestore roles
    await setDoc(doc(db, "shops", userId), {
      role: "admin",
      email: email,
      name: "Vivek Super Admin",
      createdAt: new Date().toISOString()
    });

    console.log("✅ Admin Data saved to Firestore successfully!");
    console.log("-----------------------------------------");
    console.log(`LOGIN EMAIL:    ${email}`);
    console.log(`LOGIN PASSWORD: ${password}`);
    console.log("-----------------------------------------");
    process.exit(0);

  } catch (error) {
    if (error.code === 'auth/email-already-in-use') {
       console.log("⚠️ Admin already exists! You can just log in.");
       console.log("Email: admin@smartbill.com | Password: adminpassword123");
    } else {
       console.error("❌ Error seeding Admin:", error.message);
    }
    process.exit(1);
  }
};

seedAdmin();
