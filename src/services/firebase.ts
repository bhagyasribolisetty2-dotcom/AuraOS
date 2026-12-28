
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getStorage } from "firebase/storage";
const firebaseConfig = {
  apiKey: "AIzaSyDgap62-dGRfb-dLA_pgSLKKE0i1U_NKK0",
  authDomain: "auraos-db80d.firebaseapp.com",
  projectId: "auraos-db80d",
  storageBucket: "auraos-db80d.firebasestorage.app",
  messagingSenderId: "721505672504",
  appId: "1:721505672504:web:6297a38fe748ca187c35cd",
  measurementId: "G-H1F9B1JF4X"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Authentication
export const auth = getAuth(app);

// Google Authentication
export const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({
  prompt: "select_account"
});

// Firestore Database
export const db = getFirestore(app);
export const storage = getStorage(app);

// Google Analytics
export const analytics = isSupported()
  .then((supported) => supported ? getAnalytics(app) : null)
  .catch(() => null);

export default app;
