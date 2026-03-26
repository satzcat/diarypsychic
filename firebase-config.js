import { initializeApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyALR16mW12MKjvdVQmmVFFcRR51ZpnNHz4",
  authDomain: "diarywhatnow.firebaseapp.com",
  projectId: "diarywhatnow",
  storageBucket: "diarywhatnow.firebasestorage.app",
  messagingSenderId: "319188883780",
  appId: "1:319188883780:web:ee56d627b72a7529969f11",
  measurementId: "G-N8L299Q7C0"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app)