// ============================================
// EcoPlay - Firebase Configuration & Helpers
// ============================================
// IMPORTANT: Replace these with your own Firebase project credentials
// Get them from: https://console.firebase.google.com/
// ============================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  addDoc,
  updateDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  increment,
  serverTimestamp,
  where
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// ─── Firebase Config ─────────────────────────────────────────────────────────
// 🔑 Replace with YOUR Firebase config from Firebase Console
const firebaseConfig = {
  apiKey: "AIzaSyDemoEcoPlayKey123456789",
  authDomain: "ecoplay-demo.firebaseapp.com",
  projectId: "ecoplay-demo",
  storageBucket: "ecoplay-demo.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef1234567890"
};

// ─── Initialize Firebase ──────────────────────────────────────────────────────
let app, auth, db;
// Set to false to use demo mode (localStorage). Set to true only when Firebase is properly configured.
let firebaseReady = false;

// Check if config uses demo/placeholder values
const isRealConfig = firebaseConfig.apiKey && 
  !firebaseConfig.apiKey.includes('Demo') && 
  !firebaseConfig.projectId.includes('demo');

if (isRealConfig) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    firebaseReady = true;
    console.log("✅ Firebase initialized with real config");
  } catch (err) {
    console.warn("⚠️ Firebase init failed (demo mode active):", err.message);
    firebaseReady = false;
  }
} else {
  console.log("ℹ️ Demo mode active — replace Firebase config in js/firebase.js to enable real backend");
}

export { auth, db, firebaseReady };

// ─── Demo Mode Fallback ───────────────────────────────────────────────────────
// When Firebase is not configured, use localStorage as demo storage
const DEMO_KEY = 'ecoplay_demo_session';

function getDemoUser() {
  try { return JSON.parse(localStorage.getItem(DEMO_KEY)); } catch { return null; }
}
function setDemoUser(user) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(user));
}
function clearDemoUser() {
  localStorage.removeItem(DEMO_KEY);
}

// ─── Auth Functions ───────────────────────────────────────────────────────────

/**
 * Sign up new user
 * @param {string} name - Display name
 * @param {string} email
 * @param {string} password
 */
export async function signUpUser(name, email, password) {
  if (firebaseReady) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    // Create user profile in Firestore
    await setDoc(doc(db, "users", cred.user.uid), {
      uid: cred.user.uid,
      name,
      email,
      greenPoints: 0,
      totalCO2Saved: 0,
      streak: 0,
      longestStreak: 0,
      lastActivityDate: null,
      badges: [],
      activitiesCount: 0,
      joinedAt: serverTimestamp(),
      level: 1
    });
    return { success: true, user: cred.user };
  } else {
    // Demo fallback
    const users = JSON.parse(localStorage.getItem('ecoplay_users') || '{}');
    if (users[email]) throw new Error("Email already in use");
    const uid = 'demo_' + Date.now();
    const user = { uid, name, email, displayName: name };
    users[email] = { ...user, password };
    localStorage.setItem('ecoplay_users', JSON.stringify(users));
    setDemoUser(user);
    return { success: true, user };
  }
}

/**
 * Sign in existing user
 */
export async function signInUser(email, password) {
  if (firebaseReady) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return { success: true, user: cred.user };
  } else {
    // Demo fallback
    const users = JSON.parse(localStorage.getItem('ecoplay_users') || '{}');
    const found = users[email];
    if (!found || found.password !== password) throw new Error("Invalid email or password");
    setDemoUser({ uid: found.uid, name: found.name, email: found.email, displayName: found.name });
    return { success: true, user: found };
  }
}

/**
 * Sign out current user
 */
export async function signOutUser() {
  if (firebaseReady) {
    await signOut(auth);
  } else {
    clearDemoUser();
  }
  window.location.href = 'index.html';
}

/**
 * Get current authenticated user
 */
export function getCurrentUser() {
  if (firebaseReady) {
    return auth.currentUser;
  } else {
    return getDemoUser();
  }
}

/**
 * Listen to auth state changes
 * @param {Function} callback
 */
export function onAuthChange(callback) {
  if (firebaseReady) {
    return onAuthStateChanged(auth, callback);
  } else {
    const user = getDemoUser();
    setTimeout(() => callback(user), 100);
    return () => {};
  }
}

// ─── User Profile Functions ───────────────────────────────────────────────────

/**
 * Get user profile from Firestore
 */
export async function getUserProfile(uid) {
  if (firebaseReady) {
    const snap = await getDoc(doc(db, "users", uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } else {
    const key = `ecoplay_profile_${uid}`;
    const stored = localStorage.getItem(key);
    if (stored) return JSON.parse(stored);
    return getDefaultProfile(uid);
  }
}

function getDefaultProfile(uid) {
  return {
    uid,
    name: "Demo User",
    greenPoints: 1240,
    totalCO2Saved: 12.4,
    streak: 5,
    longestStreak: 12,
    lastActivityDate: new Date().toDateString(),
    badges: ["first_ride", "recycler", "week_streak"],
    activitiesCount: 23,
    level: 3
  };
}

/**
 * Update user profile field(s)
 */
export async function updateUserProfile(uid, data) {
  if (firebaseReady) {
    await updateDoc(doc(db, "users", uid), data);
  } else {
    const key = `ecoplay_profile_${uid}`;
    const current = JSON.parse(localStorage.getItem(key) || JSON.stringify(getDefaultProfile(uid)));
    localStorage.setItem(key, JSON.stringify({ ...current, ...data }));
  }
}

// ─── Activity Functions ───────────────────────────────────────────────────────

/**
 * Log a new eco activity
 * @param {string} uid - User ID
 * @param {Object} activity - Activity data
 */
export async function logActivity(uid, activity) {
  const activityData = {
    uid,
    ...activity,
    timestamp: serverTimestamp ? serverTimestamp() : new Date().toISOString(),
    createdAt: new Date().toISOString()
  };

  if (firebaseReady) {
    await addDoc(collection(db, "activities"), activityData);
    // Update user stats
    await updateDoc(doc(db, "users", uid), {
      greenPoints: increment(activity.points),
      totalCO2Saved: increment(activity.co2Saved),
      activitiesCount: increment(1)
    });
  } else {
    const key = `ecoplay_activities_${uid}`;
    const acts = JSON.parse(localStorage.getItem(key) || '[]');
    acts.unshift({ ...activityData, id: 'act_' + Date.now(), timestamp: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(acts.slice(0, 100))); // keep last 100

    // Update profile
    const profileKey = `ecoplay_profile_${uid}`;
    const profile = JSON.parse(localStorage.getItem(profileKey) || JSON.stringify(getDefaultProfile(uid)));
    profile.greenPoints = (profile.greenPoints || 0) + activity.points;
    profile.totalCO2Saved = parseFloat(((profile.totalCO2Saved || 0) + activity.co2Saved).toFixed(3));
    profile.activitiesCount = (profile.activitiesCount || 0) + 1;
    localStorage.setItem(profileKey, JSON.stringify(profile));
  }

  return true;
}

/**
 * Get user's activity history
 */
export async function getUserActivities(uid, limitCount = 20) {
  if (firebaseReady) {
    const q = query(
      collection(db, "activities"),
      where("uid", "==", uid),
      orderBy("timestamp", "desc"),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } else {
    const key = `ecoplay_activities_${uid}`;
    const acts = JSON.parse(localStorage.getItem(key) || '[]');
    return acts.length ? acts.slice(0, limitCount) : getDemoActivities();
  }
}

function getDemoActivities() {
  return [
    { id: 'a1', type: 'cycling', label: 'Cycling', emoji: '🚴', distance: 5.2, points: 109, co2Saved: 1.092, createdAt: new Date(Date.now() - 3600000).toISOString() },
    { id: 'a2', type: 'recycling', label: 'Recycling', emoji: '♻️', weight: 1.5, points: 75, co2Saved: 0.75, createdAt: new Date(Date.now() - 86400000).toISOString() },
    { id: 'a3', type: 'public_transport', label: 'Bus Ride', emoji: '🚌', distance: 8, points: 96, co2Saved: 0.96, createdAt: new Date(Date.now() - 172800000).toISOString() },
    { id: 'a4', type: 'electricity', label: 'Lights Off', emoji: '💡', hours: 3, points: 15, co2Saved: 0.15, createdAt: new Date(Date.now() - 259200000).toISOString() },
    { id: 'a5', type: 'cycling', label: 'Cycling', emoji: '🚴', distance: 3.1, points: 65, co2Saved: 0.651, createdAt: new Date(Date.now() - 345600000).toISOString() },
  ];
}

// ─── Leaderboard Functions ────────────────────────────────────────────────────

/**
 * Get top users for leaderboard
 */
export async function getLeaderboard(limitCount = 20) {
  if (firebaseReady) {
    const q = query(collection(db, "users"), orderBy("greenPoints", "desc"), limit(limitCount));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } else {
    return getDemoLeaderboard();
  }
}

function getDemoLeaderboard() {
  return [
    { uid: 'u1', name: 'Priya Sharma', greenPoints: 4280, totalCO2Saved: 42.8, streak: 21, level: 8 },
    { uid: 'u2', name: 'Arjun Mehta', greenPoints: 3760, totalCO2Saved: 37.6, streak: 14, level: 7 },
    { uid: 'u3', name: 'Sneha Reddy', greenPoints: 3120, totalCO2Saved: 31.2, streak: 18, level: 6 },
    { uid: 'u4', name: 'Rahul Kumar', greenPoints: 2840, totalCO2Saved: 28.4, streak: 9, level: 5 },
    { uid: 'u5', name: 'Ananya Singh', greenPoints: 2500, totalCO2Saved: 25.0, streak: 7, level: 5 },
    { uid: 'u6', name: 'Vikram Nair', greenPoints: 2100, totalCO2Saved: 21.0, streak: 5, level: 4 },
    { uid: 'u7', name: 'Pooja Iyer', greenPoints: 1890, totalCO2Saved: 18.9, streak: 12, level: 4 },
    { uid: 'u8', name: 'Aditya Gupta', greenPoints: 1560, totalCO2Saved: 15.6, streak: 3, level: 3 },
    { uid: 'u9', name: 'Meera Pillai', greenPoints: 1340, totalCO2Saved: 13.4, streak: 6, level: 3 },
    { uid: 'u10', name: 'Kiran Desai', greenPoints: 1240, totalCO2Saved: 12.4, streak: 5, level: 3 },
  ];
}

/**
 * Listen to leaderboard changes in real-time
 */
export function listenLeaderboard(callback) {
  if (firebaseReady) {
    const q = query(collection(db, "users"), orderBy("greenPoints", "desc"), limit(20));
    return onSnapshot(q, snap => {
      callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  } else {
    callback(getDemoLeaderboard());
    return () => {};
  }
}

// ─── Global Stats ─────────────────────────────────────────────────────────────

export async function getGlobalStats() {
  if (firebaseReady) {
    const snap = await getDoc(doc(db, "stats", "global"));
    return snap.exists() ? snap.data() : getDefaultGlobalStats();
  } else {
    const stored = localStorage.getItem('ecoplay_global_stats');
    return stored ? JSON.parse(stored) : getDefaultGlobalStats();
  }
}

function getDefaultGlobalStats() {
  return {
    totalCO2Saved: 2847.6,
    treesEquivalent: 135,
    totalUsers: 1482,
    totalActivities: 18340,
    kmsCarFree: 14238
  };
}

export async function updateGlobalStats(delta) {
  if (firebaseReady) {
    await updateDoc(doc(db, "stats", "global"), {
      totalCO2Saved: increment(delta.co2Saved || 0),
      treesEquivalent: increment(delta.trees || 0),
      totalActivities: increment(1)
    });
  } else {
    const current = await getGlobalStats();
    const updated = {
      totalCO2Saved: parseFloat((current.totalCO2Saved + (delta.co2Saved || 0)).toFixed(2)),
      treesEquivalent: Math.floor((current.totalCO2Saved + (delta.co2Saved || 0)) / 21),
      totalUsers: current.totalUsers,
      totalActivities: current.totalActivities + 1,
      kmsCarFree: current.kmsCarFree + (delta.kms || 0)
    };
    localStorage.setItem('ecoplay_global_stats', JSON.stringify(updated));
  }
}

// ─── Streak Functions ─────────────────────────────────────────────────────────

export async function updateStreak(uid) {
  const profile = await getUserProfile(uid);
  const today = new Date().toDateString();
  const lastDate = profile?.lastActivityDate;

  let newStreak = profile?.streak || 0;
  let longestStreak = profile?.longestStreak || 0;

  if (lastDate === today) {
    // Already logged today
    return { streak: newStreak, isNew: false };
  }

  const yesterday = new Date(Date.now() - 86400000).toDateString();
  if (lastDate === yesterday) {
    newStreak += 1;
  } else if (lastDate !== today) {
    newStreak = 1; // Reset
  }

  longestStreak = Math.max(longestStreak, newStreak);

  await updateUserProfile(uid, {
    streak: newStreak,
    longestStreak,
    lastActivityDate: today
  });

  return { streak: newStreak, isNew: true, longestStreak };
}

// ─── Badge Functions ──────────────────────────────────────────────────────────

export const BADGES = {
  first_ride: { name: "First Ride", emoji: "🚴", desc: "Complete your first cycling activity", threshold: 1, type: "cycling_count" },
  recycler: { name: "Recycler", emoji: "♻️", desc: "Recycle for the first time", threshold: 1, type: "recycling_count" },
  green_thumb: { name: "Green Thumb", emoji: "🌱", desc: "Save 10kg CO₂", threshold: 10, type: "totalCO2Saved" },
  week_streak: { name: "Week Streak", emoji: "🔥", desc: "7-day activity streak", threshold: 7, type: "streak" },
  eco_champion: { name: "Eco Champion", emoji: "🏆", desc: "Earn 1000 green points", threshold: 1000, type: "greenPoints" },
  planet_hero: { name: "Planet Hero", emoji: "🌍", desc: "Save 50kg CO₂", threshold: 50, type: "totalCO2Saved" },
  commuter: { name: "Green Commuter", emoji: "🚌", desc: "Use public transport 5 times", threshold: 5, type: "transport_count" },
  month_streak: { name: "Month Streak", emoji: "🌟", desc: "30-day activity streak", threshold: 30, type: "streak" }
};

export async function checkAndAwardBadges(uid, profile) {
  const newBadges = [];
  const earnedBadges = profile?.badges || [];

  for (const [badgeId, badge] of Object.entries(BADGES)) {
    if (earnedBadges.includes(badgeId)) continue;

    let qualifies = false;
    switch (badge.type) {
      case "totalCO2Saved": qualifies = (profile?.totalCO2Saved || 0) >= badge.threshold; break;
      case "streak": qualifies = (profile?.streak || 0) >= badge.threshold; break;
      case "greenPoints": qualifies = (profile?.greenPoints || 0) >= badge.threshold; break;
    }

    if (qualifies) {
      newBadges.push(badgeId);
      earnedBadges.push(badgeId);
    }
  }

  if (newBadges.length > 0) {
    await updateUserProfile(uid, { badges: earnedBadges });
  }

  return newBadges;
}
