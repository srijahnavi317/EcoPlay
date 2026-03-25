// ============================================
// EcoPlay - Core Application Logic
// CO2 Calculations, AI Engine, Gamification
// ============================================

// ─── CO₂ Emission Constants (Real-World Data) ────────────────────────────────
export const CO2_CONSTANTS = {
  // Per km CO₂ saved compared to car
  cycling_per_km: 0.21,           // kg CO₂ saved vs driving (avg car emits 0.21 kg/km)
  walking_per_km: 0.21,           // same as cycling
  bus_per_km: 0.09,               // bus saves ~0.09 kg vs car per km
  train_per_km: 0.12,             // train saves ~0.12 kg vs car per km
  metro_per_km: 0.15,             // metro saves ~0.15 kg vs car per km

  // Fixed values
  recycling_per_kg: 0.5,          // 0.5 kg CO₂ saved per kg waste recycled
  electricity_per_hour: 0.055,    // 0.055 kg CO₂ per hour of bulbs turned off (60W * grid factor)
  plant_tree: 21.0,               // A tree absorbs ~21 kg CO₂ per year
  meal_veg_vs_meat: 2.5,          // Eating veg vs meat saves ~2.5 kg CO₂

  // Speed thresholds for activity detection (km/h)
  WALKING_MIN: 2, WALKING_MAX: 7,
  CYCLING_MIN: 8, CYCLING_MAX: 28,
  BUS_MIN: 25, BUS_MAX: 70,
};

// ─── Green Points System ──────────────────────────────────────────────────────
export const POINTS_MULTIPLIER = {
  cycling: 21,          // 21 pts per km
  walking: 10,          // 10 pts per km
  public_transport: 12, // 12 pts per km
  recycling: 50,        // 50 pts per kg recycled
  electricity: 5,       // 5 pts per hour
  veg_meal: 25,         // 25 pts per meal
  challenge: 100,       // bonus for challenge completion
};

// ─── Activity Type Definitions ────────────────────────────────────────────────
export const ACTIVITY_TYPES = {
  cycling: {
    id: 'cycling',
    label: 'Cycling',
    emoji: '🚴',
    color: '#22c55e',
    unit: 'km',
    desc: 'Track a cycling trip',
    co2Key: 'cycling_per_km',
    pointsKey: 'cycling',
    needsGPS: true,
    category: 'transport'
  },
  walking: {
    id: 'walking',
    label: 'Walking',
    emoji: '🚶',
    color: '#86efac',
    unit: 'km',
    desc: 'Track a walking trip',
    co2Key: 'walking_per_km',
    pointsKey: 'walking',
    needsGPS: true,
    category: 'transport'
  },
  public_transport: {
    id: 'public_transport',
    label: 'Public Transport',
    emoji: '🚌',
    color: '#0ea5e9',
    unit: 'km',
    desc: 'Bus, metro, or train ride',
    co2Key: 'bus_per_km',
    pointsKey: 'public_transport',
    needsGPS: true,
    category: 'transport'
  },
  recycling: {
    id: 'recycling',
    label: 'Recycling',
    emoji: '♻️',
    color: '#f59e0b',
    unit: 'kg',
    desc: 'Log recycled waste',
    co2Key: 'recycling_per_kg',
    pointsKey: 'recycling',
    needsGPS: false,
    needsQR: true,
    category: 'waste'
  },
  electricity: {
    id: 'electricity',
    label: 'Energy Saving',
    emoji: '💡',
    color: '#a855f7',
    unit: 'hours',
    desc: 'Hours of lights/devices off',
    co2Key: 'electricity_per_hour',
    pointsKey: 'electricity',
    needsGPS: false,
    category: 'energy'
  },
  veg_meal: {
    id: 'veg_meal',
    label: 'Veg Meal',
    emoji: '🥗',
    color: '#22d3ee',
    unit: 'meals',
    desc: 'Vegetarian meal instead of meat',
    co2Key: 'meal_veg_vs_meat',
    pointsKey: 'veg_meal',
    needsGPS: false,
    category: 'food'
  }
};

// ─── CO₂ Calculator ───────────────────────────────────────────────────────────
export function calculateCO2(activityType, value) {
  const type = ACTIVITY_TYPES[activityType];
  if (!type) return 0;
  const co2Factor = CO2_CONSTANTS[type.co2Key] || 0;
  return parseFloat((value * co2Factor).toFixed(3));
}

export function calculatePoints(activityType, value) {
  const factor = POINTS_MULTIPLIER[activityType] || 10;
  return Math.round(value * factor);
}

// CO₂ equivalents for real-world context
export function getCO2Equivalents(co2kg) {
  return {
    trees: parseFloat((co2kg / CO2_CONSTANTS.plant_tree).toFixed(3)),
    drivingKm: parseFloat((co2kg / 0.21).toFixed(1)),
    phoneCharges: Math.round(co2kg / 0.005),
    lightbulbHours: Math.round(co2kg / CO2_CONSTANTS.electricity_per_hour),
    flightMinutes: parseFloat((co2kg / 0.255 * 60).toFixed(1)) // avg 0.255 kg/km short flight
  };
}

export function formatCO2Display(co2kg) {
  const eq = getCO2Equivalents(co2kg);
  const parts = [];
  if (eq.trees >= 0.01) parts.push(`${eq.trees} trees 🌳`);
  if (eq.drivingKm >= 0.5) parts.push(`${eq.drivingKm} km car-free 🚗`);
  return parts.join(' = ');
}

// ─── Speed-Based Activity Validator ──────────────────────────────────────────
export function validateActivityBySpeed(speedKmh, activityType) {
  const { WALKING_MIN, WALKING_MAX, CYCLING_MIN, CYCLING_MAX, BUS_MIN, BUS_MAX } = CO2_CONSTANTS;

  const validRanges = {
    walking: [WALKING_MIN, WALKING_MAX],
    cycling: [CYCLING_MIN, CYCLING_MAX],
    public_transport: [BUS_MIN, BUS_MAX],
  };

  const range = validRanges[activityType];
  if (!range) return { valid: true, reason: '' };

  if (speedKmh < range[0]) {
    return { valid: false, reason: `Speed too slow (${speedKmh.toFixed(1)} km/h). Expected ≥${range[0]} km/h.` };
  }
  if (speedKmh > range[1]) {
    return { valid: false, reason: `Speed too fast (${speedKmh.toFixed(1)} km/h). Expected ≤${range[1]} km/h for ${activityType}.` };
  }
  return { valid: true, reason: `Valid ${activityType} speed: ${speedKmh.toFixed(1)} km/h ✓` };
}

// Detect activity from speed
export function detectActivityFromSpeed(speedKmh) {
  if (speedKmh < 2) return null;
  if (speedKmh <= CO2_CONSTANTS.WALKING_MAX) return 'walking';
  if (speedKmh <= CO2_CONSTANTS.CYCLING_MAX) return 'cycling';
  if (speedKmh <= CO2_CONSTANTS.BUS_MAX) return 'public_transport';
  return 'car'; // too fast
}

// ─── GPS Distance Calculator (Haversine) ─────────────────────────────────────
export function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; // km
}

// ─── GPS Tracker ──────────────────────────────────────────────────────────────
export class GPSTracker {
  constructor(onUpdate) {
    this.onUpdate = onUpdate;
    this.watchId = null;
    this.positions = [];
    this.startTime = null;
    this.totalDistance = 0;
    this.isTracking = false;
    this.lastPosition = null;
  }

  start() {
    if (!navigator.geolocation) {
      throw new Error("Geolocation not supported by your browser");
    }
    this.isTracking = true;
    this.startTime = Date.now();
    this.positions = [];
    this.totalDistance = 0;

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => this._onPosition(pos),
      (err) => this._onError(err),
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );
  }

  _onPosition(pos) {
    const { latitude, longitude, speed, accuracy } = pos.coords;
    const timestamp = pos.timestamp;

    // Calculate speed in km/h if GPS speed not available
    let speedKmh = speed ? speed * 3.6 : 0;

    if (this.lastPosition && !speed) {
      const dist = haversineDistance(
        this.lastPosition.lat, this.lastPosition.lon,
        latitude, longitude
      );
      const timeDiff = (timestamp - this.lastPosition.timestamp) / 3600000; // hours
      if (timeDiff > 0) speedKmh = dist / timeDiff;
    }

    if (this.lastPosition) {
      const segDist = haversineDistance(
        this.lastPosition.lat, this.lastPosition.lon,
        latitude, longitude
      );
      // Filter out GPS noise (< 5m jumps in quick succession)
      if (segDist > 0.005 || (timestamp - this.lastPosition.timestamp) > 5000) {
        this.totalDistance += segDist;
      }
    }

    this.lastPosition = { lat: latitude, lon: longitude, timestamp };
    this.positions.push({ lat: latitude, lon: longitude, timestamp, speedKmh });

    const elapsed = (Date.now() - this.startTime) / 1000; // seconds
    const detectedType = detectActivityFromSpeed(speedKmh);

    this.onUpdate({
      distance: parseFloat(this.totalDistance.toFixed(3)),
      speed: parseFloat(speedKmh.toFixed(1)),
      elapsed: Math.round(elapsed),
      detectedType,
      accuracy: Math.round(accuracy),
      lat: latitude,
      lon: longitude
    });
  }

  _onError(err) {
    console.error("GPS Error:", err.message);
    this.onUpdate({ error: err.message });
  }

  stop() {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.isTracking = false;

    const elapsed = (Date.now() - this.startTime) / 1000;
    const avgSpeedKmh = this.totalDistance / (elapsed / 3600);

    return {
      distance: parseFloat(this.totalDistance.toFixed(3)),
      elapsed: Math.round(elapsed),
      avgSpeed: parseFloat(avgSpeedKmh.toFixed(1)),
      positions: this.positions
    };
  }
}

// ─── Anti-Cheat System ────────────────────────────────────────────────────────
const COOLDOWNS = {};

export function checkCooldown(uid, activityType) {
  const key = `${uid}_${activityType}`;
  const cooldownMs = { cycling: 300000, walking: 120000, recycling: 60000, electricity: 60000 }; // ms
  const last = COOLDOWNS[key] || 0;
  const elapsed = Date.now() - last;
  const required = cooldownMs[activityType] || 60000;

  if (elapsed < required) {
    const remaining = Math.ceil((required - elapsed) / 60000);
    return { ok: false, message: `Activity cooldown active. Please wait ${remaining} min(s).` };
  }
  return { ok: true };
}

export function setCooldown(uid, activityType) {
  COOLDOWNS[`${uid}_${activityType}`] = Date.now();
}

export function validateMinimumDistance(distance, activityType) {
  const minimums = { cycling: 0.5, walking: 0.2, public_transport: 1.0 };
  const min = minimums[activityType] || 0;
  if (distance < min) {
    return { valid: false, message: `Minimum distance for ${activityType} is ${min} km. Tracked: ${distance} km.` };
  }
  return { valid: true };
}

// ─── QR Code Database ─────────────────────────────────────────────────────────
// Simulated recyclable product QR database
export const QR_PRODUCTS = {
  "ECO001": { name: "Plastic Bottle (500ml)", type: "plastic", weight: 0.025, points: 5 },
  "ECO002": { name: "Aluminium Can", type: "metal", weight: 0.015, points: 8 },
  "ECO003": { name: "Glass Bottle (750ml)", type: "glass", weight: 0.35, points: 12 },
  "ECO004": { name: "Cardboard Box (1kg)", type: "cardboard", weight: 1.0, points: 20 },
  "ECO005": { name: "Newspaper Bundle (1kg)", type: "paper", weight: 1.0, points: 15 },
  "PLASTIC-1": { name: "Plastic Container", type: "plastic", weight: 0.1, points: 10 },
  "METAL-1": { name: "Metal Can", type: "metal", weight: 0.05, points: 12 },
  "PAPER-1": { name: "Paper Stack (500g)", type: "paper", weight: 0.5, points: 10 },
  "DEMO_QR": { name: "Demo Recyclable Item", type: "plastic", weight: 0.5, points: 25 },
};

export function verifyQRCode(code) {
  const product = QR_PRODUCTS[code];
  if (product) {
    return {
      valid: true,
      product,
      co2Saved: calculateCO2('recycling', product.weight),
      points: product.points
    };
  }
  return { valid: false, message: "QR code not in recyclable database. Only verified items qualify." };
}

// ─── AI Eco Assistant Engine ──────────────────────────────────────────────────
const AI_KNOWLEDGE_BASE = {
  greetings: ["hello", "hi", "hey", "howdy"],
  co2: ["co2", "carbon", "emission", "footprint"],
  cycling: ["cycling", "bike", "bicycle", "ride"],
  transport: ["transport", "bus", "metro", "train", "commute"],
  recycling: ["recycle", "recycling", "waste", "trash", "garbage"],
  electricity: ["electricity", "power", "energy", "lights", "bulb"],
  tips: ["tips", "suggestions", "advice", "how", "improve", "reduce"],
  streak: ["streak", "daily", "habit", "routine"],
  points: ["points", "score", "reward", "redeem"],
  food: ["food", "vegan", "vegetarian", "meat", "diet"],
};

const AI_RESPONSES = {
  greetings: [
    "🌱 Hey there, eco-warrior! I'm **EcoBot**, your AI sustainability assistant. How can I help you save the planet today?",
    "👋 Hi! I'm here to help you maximize your eco-impact. What would you like to know?",
    "🌍 Hello! Ready to make a difference? Ask me anything about sustainability, CO₂, or your eco-journey!"
  ],
  co2: [
    "🌍 **CO₂ Facts:**\n• Cycling 1km saves **0.21 kg CO₂** vs driving\n• Recycling 1kg saves **0.5 kg CO₂**\n• 1 tree absorbs **21 kg CO₂/year**\n\nYour activities are making a real difference! 💪",
    "📊 **Your CO₂ Impact:** Every eco-action you log is calculated using real-world emission factors. Cycling instead of driving is one of the biggest individual contributions you can make!",
    "🔬 CO₂ reduction is crucial — the average person emits 7-10 tonnes/year. Even small daily changes compound significantly over time!"
  ],
  cycling: [
    "🚴 **Cycling is AMAZING for the planet!**\n• Saves **0.21 kg CO₂ per km** vs car\n• 10km ride = saving 2.1 kg CO₂ = 🌳 0.1 trees!\n• Also: zero noise, zero air pollution\n\n💡 Tip: Try to bike to work at least 3x/week for massive impact!",
    "🚴 Cycling tips:\n• Use our GPS tracker to log your rides automatically\n• Average adult cyclist covers 15-25 km/h\n• Even a 2km bike to the grocery store saves CO₂!\n\nYou're earning **21 pts/km** for every verified ride! 🏆"
  ],
  transport: [
    "🚌 **Public Transport Impact:**\n• Bus: saves ~0.09 kg CO₂/km vs car\n• Metro/Train: saves ~0.12-0.15 kg CO₂/km\n• Using bus for 20km = saving 1.8 kg CO₂!\n\n💡 Switching from car to bus 3x/week could save **540 kg CO₂/year**!",
    "🚌 Smart commuting = big impact! Try combining walking + metro for maximum points. You earn **12 pts/km** for public transport rides verified via GPS! 🗺️"
  ],
  recycling: [
    "♻️ **Recycling Impact:**\n• 1 kg recycled = **0.5 kg CO₂** saved\n• Aluminum recycling saves 95% energy vs new production\n• Glass recycling cuts emissions by 20%\n\n💡 Use our QR scanner to verify recycling and earn **50 pts/kg**!",
    "♻️ Top items to recycle:\n🥤 Plastic bottles | 🥫 Cans | 📦 Cardboard | 📰 Paper | 🍾 Glass\n\nScan the item QR codes in our app to get verified points!"
  ],
  electricity: [
    "💡 **Energy Saving Tips:**\n• 1 hour of lights off = **0.055 kg CO₂** saved\n• Switch to LED bulbs: 75% less energy\n• Unplug chargers when not in use\n• Use natural light when possible\n\nLog your energy-saving hours for **5 pts/hour**! ⚡",
    "💡 Quick wins:\n• Turn off lights when leaving rooms\n• Use cold water for laundry\n• Set AC to 24°C instead of 20°C (saves 20% energy)\n• Air-dry clothes instead of using dryer"
  ],
  tips: [
    "🌱 **Top 5 High-Impact Daily Actions:**\n1. 🚴 Bike/walk instead of drive (+21 pts/km)\n2. 🚌 Take public transport (+12 pts/km)\n3. ♻️ Recycle everything (+50 pts/kg)\n4. 🥗 Eat one veg meal (+25 pts)\n5. 💡 Turn off unused devices (+5 pts/hr)\n\nStart with #1 for maximum CO₂ savings! 🚀",
    "💡 **Personalized Recommendations:**\nBased on typical usage:\n• Replace 1 car trip/day = save **76 kg CO₂/month**\n• Recycle 2 kg/week = save **4.3 kg CO₂/month**\n• Reduce electricity 1hr/day = save **1.6 kg CO₂/month**\n\nStack all three = **82 kg CO₂ saved monthly**! 🎯"
  ],
  streak: [
    "🔥 **Streaks are POWERFUL!**\nDaily eco-habits compound — a 30-day streak means:\n• ~630 km car-free (at avg 21km/day)\n• ~132 kg CO₂ saved 🌳\n• 6+ trees worth of absorption!\n\nKeep logging daily to maintain your streak! 💪",
    "🔥 **Streak Science:**\nHabits take ~21 days to form. Your streak shows you're building real, lasting change. Don't break the chain! Even small actions like turning off lights keep your streak alive."
  ],
  points: [
    "🏆 **Green Points System:**\n• 🚴 Cycling: **21 pts/km**\n• 🚌 Public Transport: **12 pts/km**\n• ♻️ Recycling: **50 pts/kg**\n• 💡 Energy Saving: **5 pts/hr**\n• 🥗 Veg Meal: **25 pts**\n\nAccumulate points to climb the leaderboard and unlock exclusive badges! 🎖️",
    "💎 **Upcoming Rewards System:**\nGreen points will soon be redeemable for:\n🌱 Plant real trees | 🎁 Eco-product discounts | 🏅 Exclusive badges | 🌍 Community recognition\n\nKeep earning — your impact is REAL!"
  ],
  food: [
    "🥗 **Food & CO₂:**\n• Beef: **27 kg CO₂/kg** 🐄\n• Chicken: **6.9 kg CO₂/kg** 🐔\n• Tofu: **2 kg CO₂/kg** 🌱\n• Vegetables: **0.5-2 kg CO₂/kg**\n\nJust ONE veg meal instead of beef/week saves ~**52 kg CO₂/year**! Huge impact, small change. 🌍",
    "🥗 **Diet Impact Tips:**\n• Meatless Monday is just the start\n• Local & seasonal food = lower transport emissions\n• Food waste = wasted CO₂ too — plan meals ahead\n\nLog your veg meals for **25 green points** each! 🎯"
  ],
  default: [
    "🤔 Great question! I'm still learning. But here's a universal truth: **every eco-action counts**. Track your activities, earn points, and let's reduce that carbon footprint together! 🌍",
    "🌱 I'm not sure about that specific topic, but I can tell you this: the best eco-action is the one you actually take today. Start with one small thing and build from there! 💚",
    "🧠 Interesting! For personalized advice, try logging your recent activities and I'll analyze your patterns. The dashboard has more detailed insights too! 📊"
  ]
};

export function getAIResponse(message) {
  const lower = message.toLowerCase();

  // Find matching category
  for (const [category, keywords] of Object.entries(AI_KNOWLEDGE_BASE)) {
    if (keywords.some(kw => lower.includes(kw))) {
      const responses = AI_RESPONSES[category];
      if (responses) {
        return responses[Math.floor(Math.random() * responses.length)];
      }
    }
  }

  // Default response
  const defaults = AI_RESPONSES.default;
  return defaults[Math.floor(Math.random() * defaults.length)];
}

export function getPersonalizedInsight(profile) {
  const insights = [];
  const co2 = profile?.totalCO2Saved || 0;
  const streak = profile?.streak || 0;
  const points = profile?.greenPoints || 0;

  if (co2 > 0) {
    const eq = getCO2Equivalents(co2);
    insights.push(`🌍 You've saved **${co2.toFixed(1)} kg CO₂** = equivalent to planting **${eq.trees} trees**!`);
  }
  if (streak >= 7) {
    insights.push(`🔥 Amazing **${streak}-day streak**! You're in the top 10% of eco-warriors!`);
  } else if (streak > 0) {
    insights.push(`🔥 ${streak}-day streak! Keep going — 7 days unlocks the **Week Streak** badge!`);
  }
  if (points > 1000) {
    insights.push(`🏆 Over **${points} green points**! You're making a measurable difference.`);
  }

  return insights.length ? insights[Math.floor(Math.random() * insights.length)] :
    "🌱 Start your first activity today to begin tracking your eco-impact!";
}

// ─── Daily Challenges ─────────────────────────────────────────────────────────
export function getDailyChallenges() {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const challenges = [
    [
      { id: 'c1', emoji: '🚴', title: 'Cycle 5km Today', desc: 'Use GPS tracking for verification', reward: 150, type: 'cycling', target: 5, unit: 'km' },
      { id: 'c2', emoji: '♻️', title: 'Recycle 2 Items', desc: 'Scan QR codes of recyclables', reward: 100, type: 'recycling', target: 2, unit: 'items' },
      { id: 'c3', emoji: '💡', title: 'Save 2hr Energy', desc: 'Turn off unused devices for 2 hours', reward: 50, type: 'electricity', target: 2, unit: 'hours' }
    ],
    [
      { id: 'c4', emoji: '🚌', title: 'Go Car-Free', desc: 'Use only public transport today', reward: 120, type: 'public_transport', target: 5, unit: 'km' },
      { id: 'c5', emoji: '🥗', title: 'Eat Veg Today', desc: 'Choose a vegetarian meal', reward: 75, type: 'veg_meal', target: 1, unit: 'meal' },
      { id: 'c6', emoji: '🚶', title: 'Walk 3km', desc: 'Take a walk instead of driving', reward: 80, type: 'walking', target: 3, unit: 'km' }
    ],
    [
      { id: 'c7', emoji: '🌱', title: 'Triple Eco Day', desc: 'Complete 3 different eco-activities', reward: 200, type: 'mixed', target: 3, unit: 'activities' },
      { id: 'c8', emoji: '🔋', title: 'Zero Waste Hour', desc: 'One hour with all electronics off', reward: 60, type: 'electricity', target: 1, unit: 'hour' },
      { id: 'c9', emoji: '🚴', title: '10km Bike Ride', desc: 'Complete a 10km cycling session', reward: 250, type: 'cycling', target: 10, unit: 'km' }
    ],
  ];
  return challenges[dayOfWeek % 3];
}

// ─── Weekly Personalized Plan ─────────────────────────────────────────────────
export function getWeeklyPlan(profile) {
  const co2Target = 5.0; // kg per week goal
  const activitiesPerDay = 2;

  return {
    weeklyGoal: co2Target,
    dailyActivities: activitiesPerDay,
    plan: [
      { day: 'Mon', activities: ['🚴 Cycle to work (3km)', '♻️ Recycle plastic bottles'] },
      { day: 'Tue', activities: ['🚌 Take bus instead of car', '💡 Turn off lights 2hrs'] },
      { day: 'Wed', activities: ['🥗 Eat vegetarian meal', '🚶 Walk 2km during lunch'] },
      { day: 'Thu', activities: ['🚴 Evening bike ride (5km)', '♻️ Recycle cans & paper'] },
      { day: 'Fri', activities: ['🚌 Public transport commute', '💡 Device-free evening'] },
      { day: 'Sat', activities: ['🚴 Long bike ride (10km)', '🥗 Vegan meal challenge'] },
      { day: 'Sun', activities: ['🌳 Community cleanup', '♻️ Sort all weekly waste'] }
    ],
    projectedCO2: co2Target,
    projectedPoints: 450
  };
}

// ─── Formatting Utilities ─────────────────────────────────────────────────────
export function formatTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

export function formatRelativeTime(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 2) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

export function formatNumber(n) {
  if (n >= 1000000) return (n/1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n/1000).toFixed(1) + 'K';
  return n.toString();
}

export function getLevelInfo(points) {
  const levels = [
    { level: 1, name: 'Seedling', minPts: 0, maxPts: 500, emoji: '🌱' },
    { level: 2, name: 'Sprout', minPts: 500, maxPts: 1000, emoji: '🌿' },
    { level: 3, name: 'Sapling', minPts: 1000, maxPts: 2000, emoji: '🌳' },
    { level: 4, name: 'Eco Warrior', minPts: 2000, maxPts: 3500, emoji: '⚡' },
    { level: 5, name: 'Green Guardian', minPts: 3500, maxPts: 5000, emoji: '🛡️' },
    { level: 6, name: 'Planet Protector', minPts: 5000, maxPts: 7000, emoji: '🌍' },
    { level: 7, name: 'Climate Hero', minPts: 7000, maxPts: 10000, emoji: '🦸' },
    { level: 8, name: 'Eco Legend', minPts: 10000, maxPts: Infinity, emoji: '👑' }
  ];
  const info = levels.find(l => points >= l.minPts && points < l.maxPts) || levels[levels.length-1];
  const progress = info.maxPts === Infinity ? 100 :
    Math.round(((points - info.minPts) / (info.maxPts - info.minPts)) * 100);
  return { ...info, progress };
}

// ─── Notification System ──────────────────────────────────────────────────────
export function showToast(title, message, type = 'success', duration = 4000) {
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️', achievement: '🎉' };
  const container = document.getElementById('toast-container') ||
    (() => {
      const el = document.createElement('div');
      el.id = 'toast-container';
      el.className = 'toast-container';
      document.body.appendChild(el);
      return el;
    })();

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || '✅'}</span>
    <div class="toast-body">
      <div class="toast-title">${title}</div>
      ${message ? `<div class="toast-msg">${message}</div>` : ''}
    </div>
    <button onclick="this.parentElement.remove()" style="background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:1.1rem;margin-left:8px;padding:2px">×</button>
  `;

  container.appendChild(toast);
  setTimeout(() => toast.style.animation = 'none', 100);

  if (duration > 0) {
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }
}

// ─── Re-export DB Stats helpers for convenience ───────────────────────────────
// (so pages can import from a single file — all data from real Table API, NO firebase)
export { getGlobalStats, updateGlobalStats } from './db.js';

// ─── Counter Animation ────────────────────────────────────────────────────────
export function animateCounter(el, from, to, duration = 2000, decimals = 0) {
  const start = performance.now();
  const range = to - from;

  function update(timestamp) {
    const elapsed = timestamp - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
    const value = from + range * eased;
    el.textContent = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toLocaleString();
    if (progress < 1) requestAnimationFrame(update);
  }

  requestAnimationFrame(update);
}

// ─── Scroll Reveal ────────────────────────────────────────────────────────────
export function initScrollReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -60px 0px' });

  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}

// ─── Dark/Light Mode ──────────────────────────────────────────────────────────
export function initTheme() {
  const saved = localStorage.getItem('ecoplay_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
  return saved;
}

export function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('ecoplay_theme', next);
  return next;
}

// ─── Floating Leaves ──────────────────────────────────────────────────────────
export function initFloatingLeaves() {
  const leaves = ['🍃', '🌿', '🍀', '🌱', '🍂', '🌾'];
  const container = document.createElement('div');
  container.className = 'leaves-container';
  document.body.appendChild(container);

  function createLeaf() {
    const leaf = document.createElement('span');
    leaf.className = 'leaf';
    leaf.textContent = leaves[Math.floor(Math.random() * leaves.length)];
    leaf.style.left = Math.random() * 100 + 'vw';
    leaf.style.animationDuration = (10 + Math.random() * 20) + 's';
    leaf.style.animationDelay = (Math.random() * 5) + 's';
    leaf.style.fontSize = (0.8 + Math.random() * 1.2) + 'rem';
    container.appendChild(leaf);
    setTimeout(() => leaf.remove(), 35000);
  }

  // Create initial batch
  for (let i = 0; i < 8; i++) setTimeout(createLeaf, i * 500);
  // Continue creating
  setInterval(createLeaf, 3000);
}

// ─── Navbar Auth State ────────────────────────────────────────────────────────
export function updateNavbarAuth(user) {
  const loginBtn = document.querySelector('#navbar-login');
  const userBadge = document.querySelector('#navbar-user');
  const logoutBtn = document.querySelector('#navbar-logout');

  if (user) {
    if (loginBtn) loginBtn.classList.add('hidden');
    if (userBadge) {
      userBadge.classList.remove('hidden');
      const name = user.displayName || user.name || user.email?.split('@')[0] || 'User';
      userBadge.innerHTML = `
        <div class="avatar">${name.charAt(0).toUpperCase()}</div>
        <span>${name.split(' ')[0]}</span>
      `;
    }
    if (logoutBtn) logoutBtn.classList.remove('hidden');
  } else {
    if (loginBtn) loginBtn.classList.remove('hidden');
    if (userBadge) userBadge.classList.add('hidden');
    if (logoutBtn) logoutBtn.classList.add('hidden');
  }
}

// ─── Chart Helpers ────────────────────────────────────────────────────────────
export function generateWeeklyData(activities) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const co2Data = new Array(7).fill(0);
  const pointsData = new Array(7).fill(0);

  if (!activities || !activities.length) {
    // Demo data
    return {
      labels: days,
      co2: [0.8, 1.2, 0.5, 2.1, 1.8, 3.2, 1.1],
      points: [80, 120, 50, 210, 180, 320, 110]
    };
  }

  activities.forEach(act => {
    const date = new Date(act.createdAt || act.timestamp);
    const dayIdx = (date.getDay() + 6) % 7; // Mon = 0
    co2Data[dayIdx] += act.co2Saved || 0;
    pointsData[dayIdx] += act.points || 0;
  });

  return { labels: days, co2: co2Data, points: pointsData };
}
