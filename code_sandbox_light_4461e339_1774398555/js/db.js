// ============================================
// EcoPlay - Real Database Layer
// Uses the RESTful Table API for ALL data.
// NO dummy/hardcoded values anywhere.
// ============================================

const API_BASE = 'tables';

// ─── Generic API helpers ──────────────────────────────────────────────────────

async function apiGet(table, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const url = `${API_BASE}/${table}${qs ? '?' + qs : ''}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} failed: ${res.status}`);
  return res.json();
}

async function apiGetOne(table, id) {
  const res = await fetch(`${API_BASE}/${table}/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET ${table}/${id} failed: ${res.status}`);
  return res.json();
}

async function apiPost(table, data) {
  const res = await fetch(`${API_BASE}/${table}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error(`POST ${table} failed: ${res.status}`);
  return res.json();
}

async function apiPatch(table, id, data) {
  const res = await fetch(`${API_BASE}/${table}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error(`PATCH ${table}/${id} failed: ${res.status}`);
  return res.json();
}

async function apiPut(table, id, data) {
  const res = await fetch(`${API_BASE}/${table}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error(`PUT ${table}/${id} failed: ${res.status}`);
  return res.json();
}

async function apiDelete(table, id) {
  const res = await fetch(`${API_BASE}/${table}/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`DELETE ${table}/${id} failed: ${res.status}`);
}

// ─── Session helpers (auth stored in localStorage) ────────────────────────────

const SESSION_KEY = 'ecoplay_session';

export function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
}
export function setSession(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}
export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

/**
 * Register new user. Stores in eco_users table, session in localStorage.
 */
export async function signUpUser(name, email, password) {
  // Check if email already registered
  const existing = await apiGet('eco_users', { search: email, limit: 5 });
  const dup = (existing.data || []).find(u => u.email === email);
  if (dup) throw new Error('An account with this email already exists.');

  // Hash password client-side (simple but sufficient for this platform)
  const pwHash = await hashPassword(password);

  const now = new Date().toISOString();
  const newUser = await apiPost('eco_users', {
    name,
    email,
    pwHash,
    greenPoints: 0,
    totalCO2Saved: 0,
    streak: 0,
    longestStreak: 0,
    lastActivityDate: '',
    badges: [],
    activitiesCount: 0,
    level: 1,
    joinedAt: now
  });

  // Update global user count
  await incrementGlobalStat('totalUsers', 1);

  const sessionUser = { uid: newUser.id, name, email, displayName: name };
  setSession(sessionUser);
  return { success: true, user: sessionUser };
}

/**
 * Sign in existing user.
 */
export async function signInUser(email, password) {
  const result = await apiGet('eco_users', { search: email, limit: 20 });
  const users = (result.data || []).filter(u => u.email === email);
  if (!users.length) throw new Error('No account found with this email.');

  const user = users[0];
  const pwHash = await hashPassword(password);
  if (user.pwHash !== pwHash) throw new Error('Incorrect password. Please try again.');

  const sessionUser = { uid: user.id, name: user.name, email: user.email, displayName: user.name };
  setSession(sessionUser);
  return { success: true, user: sessionUser };
}

/**
 * Sign out.
 */
export function signOutUser() {
  clearSession();
  window.location.href = 'index.html';
}

/**
 * Listen to auth state (immediate callback with current session).
 */
export function onAuthChange(callback) {
  const user = getSession();
  setTimeout(() => callback(user), 50);
  return () => {};
}

/**
 * Simple password hashing using SubtleCrypto.
 */
async function hashPassword(password) {
  const msgBuffer = new TextEncoder().encode(password + '_ecoplay_salt');
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// ─── User Profile ─────────────────────────────────────────────────────────────

/**
 * Get user profile by ID from real DB.
 */
export async function getUserProfile(uid) {
  const row = await apiGetOne('eco_users', uid);
  if (!row) return null;
  return { ...row, uid: row.id };
}

/**
 * Update user profile fields.
 */
export async function updateUserProfile(uid, data) {
  return apiPatch('eco_users', uid, data);
}

// ─── Activities ───────────────────────────────────────────────────────────────

/**
 * Log a new eco activity to the real DB and update user stats.
 */
export async function logActivity(uid, activity) {
  const now = new Date().toISOString();

  // 1. Write activity record
  const record = await apiPost('eco_activities', {
    userId: uid,
    userName: activity.userName || '',
    type: activity.type || '',
    label: activity.label || '',
    emoji: activity.emoji || '🌱',
    distance: activity.distance || 0,
    weight: activity.weight || 0,
    hours: activity.hours || 0,
    meals: activity.meals || 0,
    co2Saved: activity.co2Saved || 0,
    points: activity.points || 0,
    verified: activity.verified || 'manual',
    avgSpeed: activity.avgSpeed || 0,
    duration: activity.duration || 0,
    product: activity.product || '',
    notes: activity.notes || '',
    loggedAt: now
  });

  // 2. Fetch current user profile to update totals
  const profile = await getUserProfile(uid);
  if (profile) {
    const newPoints = (profile.greenPoints || 0) + (activity.points || 0);
    const newCO2 = parseFloat(((profile.totalCO2Saved || 0) + (activity.co2Saved || 0)).toFixed(3));
    const newCount = (profile.activitiesCount || 0) + 1;
    const newLevel = computeLevel(newPoints);
    await updateUserProfile(uid, {
      greenPoints: newPoints,
      totalCO2Saved: newCO2,
      activitiesCount: newCount,
      level: newLevel
    });
  }

  // 3. Update global stats
  await incrementGlobalStat('totalCO2Saved', activity.co2Saved || 0);
  await incrementGlobalStat('totalActivities', 1);
  if (activity.distance) await incrementGlobalStat('totalKmsCarFree', activity.distance);

  return record;
}

/**
 * Get activities for a specific user, newest first.
 */
export async function getUserActivities(uid, limitCount = 20) {
  // Fetch all activities for this user
  const result = await apiGet('eco_activities', { limit: 100, sort: 'created_at' });
  const all = (result.data || []).filter(a => a.userId === uid);
  // Sort newest first by loggedAt
  all.sort((a, b) => new Date(b.loggedAt || b.created_at) - new Date(a.loggedAt || a.created_at));
  return all.slice(0, limitCount);
}

// ─── Leaderboard ──────────────────────────────────────────────────────────────

/**
 * Get top users sorted by greenPoints — REAL data from DB.
 */
export async function getLeaderboard(limitCount = 20) {
  const result = await apiGet('eco_users', { limit: 100, sort: 'greenPoints' });
  const users = (result.data || [])
    .filter(u => !u.pwHash || u.greenPoints >= 0) // all real users
    .map(u => ({ ...u, uid: u.id }))
    .sort((a, b) => (b.greenPoints || 0) - (a.greenPoints || 0));
  return users.slice(0, limitCount);
}

/**
 * Poll leaderboard every 15 seconds for near-real-time updates.
 */
export function listenLeaderboard(callback) {
  let active = true;

  async function poll() {
    if (!active) return;
    try {
      const data = await getLeaderboard(20);
      callback(data);
    } catch (e) {
      console.warn('Leaderboard poll error:', e.message);
    }
    if (active) setTimeout(poll, 15000);
  }

  poll(); // immediate first call
  return () => { active = false; };
}

// ─── Global Stats ─────────────────────────────────────────────────────────────

let _globalStatsId = null; // cached record ID of the global stats row

async function getGlobalStatsRecord() {
  if (_globalStatsId) {
    const row = await apiGetOne('eco_global_stats', _globalStatsId);
    if (row) return row;
  }
  // Find the stats row
  const result = await apiGet('eco_global_stats', { limit: 5 });
  const rows = result.data || [];
  if (rows.length > 0) {
    _globalStatsId = rows[0].id;
    return rows[0];
  }
  // Create it if missing
  const created = await apiPost('eco_global_stats', {
    id: 'global',
    totalCO2Saved: 0,
    treesEquivalent: 0,
    totalUsers: 0,
    totalActivities: 0,
    totalKmsCarFree: 0,
    lastUpdated: new Date().toISOString()
  });
  _globalStatsId = created.id;
  return created;
}

/**
 * Get live global stats from real DB.
 */
export async function getGlobalStats() {
  const row = await getGlobalStatsRecord();
  return {
    totalCO2Saved: row.totalCO2Saved || 0,
    treesEquivalent: parseFloat(((row.totalCO2Saved || 0) / 21).toFixed(2)),
    totalUsers: row.totalUsers || 0,
    totalActivities: row.totalActivities || 0,
    totalKmsCarFree: row.totalKmsCarFree || 0
  };
}

/**
 * Increment a global stat field by delta value.
 */
async function incrementGlobalStat(field, delta) {
  const row = await getGlobalStatsRecord();
  const current = row[field] || 0;
  const updates = {
    [field]: parseFloat((current + delta).toFixed(3)),
    lastUpdated: new Date().toISOString()
  };
  // Keep treesEquivalent in sync
  if (field === 'totalCO2Saved') {
    updates.treesEquivalent = parseFloat(((current + delta) / 21).toFixed(2));
  }
  await apiPatch('eco_global_stats', row.id, updates);
}

export async function updateGlobalStats(delta) {
  if (delta.co2Saved) await incrementGlobalStat('totalCO2Saved', delta.co2Saved);
  if (delta.kms) await incrementGlobalStat('totalKmsCarFree', delta.kms);
  await incrementGlobalStat('totalActivities', 1);
}

// ─── Streak ───────────────────────────────────────────────────────────────────

export async function updateStreak(uid) {
  const profile = await getUserProfile(uid);
  if (!profile) return { streak: 1, isNew: true };

  const today = new Date().toDateString();
  const lastDate = profile.lastActivityDate;

  if (lastDate === today) {
    return { streak: profile.streak || 1, isNew: false };
  }

  const yesterday = new Date(Date.now() - 86400000).toDateString();
  let newStreak = lastDate === yesterday ? (profile.streak || 0) + 1 : 1;
  let longestStreak = Math.max(profile.longestStreak || 0, newStreak);

  await updateUserProfile(uid, {
    streak: newStreak,
    longestStreak,
    lastActivityDate: today
  });

  return { streak: newStreak, isNew: true, longestStreak };
}

// ─── Badges ───────────────────────────────────────────────────────────────────

export const BADGES = {
  first_ride:    { name: 'First Ride',     emoji: '🚴', desc: 'Complete your first cycling activity',  threshold: 1,    type: 'cycling_count' },
  recycler:      { name: 'Recycler',       emoji: '♻️', desc: 'Recycle for the first time',            threshold: 1,    type: 'recycling_count' },
  green_thumb:   { name: 'Green Thumb',    emoji: '🌱', desc: 'Save 10 kg CO₂',                        threshold: 10,   type: 'totalCO2Saved' },
  week_streak:   { name: 'Week Streak',    emoji: '🔥', desc: '7-day activity streak',                 threshold: 7,    type: 'streak' },
  eco_champion:  { name: 'Eco Champion',   emoji: '🏆', desc: 'Earn 1,000 green points',               threshold: 1000, type: 'greenPoints' },
  planet_hero:   { name: 'Planet Hero',    emoji: '🌍', desc: 'Save 50 kg CO₂',                        threshold: 50,   type: 'totalCO2Saved' },
  commuter:      { name: 'Green Commuter', emoji: '🚌', desc: 'Use public transport 5 times',          threshold: 5,    type: 'transport_count' },
  month_streak:  { name: 'Month Streak',   emoji: '🌟', desc: '30-day activity streak',                threshold: 30,   type: 'streak' }
};

export async function checkAndAwardBadges(uid, profile) {
  const newBadges = [];
  const earned = Array.isArray(profile?.badges) ? [...profile.badges] : [];

  for (const [id, badge] of Object.entries(BADGES)) {
    if (earned.includes(id)) continue;
    let qualifies = false;
    if (badge.type === 'totalCO2Saved') qualifies = (profile?.totalCO2Saved || 0) >= badge.threshold;
    if (badge.type === 'streak')        qualifies = (profile?.streak || 0) >= badge.threshold;
    if (badge.type === 'greenPoints')   qualifies = (profile?.greenPoints || 0) >= badge.threshold;
    if (qualifies) { newBadges.push(id); earned.push(id); }
  }

  if (newBadges.length > 0) {
    await updateUserProfile(uid, { badges: earned });
  }
  return newBadges;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function computeLevel(points) {
  if (points < 500)   return 1;
  if (points < 1000)  return 2;
  if (points < 2000)  return 3;
  if (points < 3500)  return 4;
  if (points < 5000)  return 5;
  if (points < 7000)  return 6;
  if (points < 10000) return 7;
  return 8;
}

export function updateNavbarAuth(user) {
  const loginBtn  = document.querySelector('#navbar-login');
  const userBadge = document.querySelector('#navbar-user');
  const logoutBtn = document.querySelector('#navbar-logout');
  if (user) {
    loginBtn?.classList.add('hidden');
    logoutBtn?.classList.remove('hidden');
    if (userBadge) {
      userBadge.classList.remove('hidden');
      const name = user.displayName || user.name || user.email?.split('@')[0] || 'User';
      userBadge.innerHTML = `
        <div class="avatar">${name.charAt(0).toUpperCase()}</div>
        <span>${name.split(' ')[0]}</span>`;
    }
  } else {
    loginBtn?.classList.remove('hidden');
    userBadge?.classList.add('hidden');
    logoutBtn?.classList.add('hidden');
  }
}
