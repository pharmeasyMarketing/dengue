#!/usr/bin/env node
/**
 * Fetch the last 14 days of daily rainfall (mm) for Bengaluru from OpenWeatherMap.
 *
 * Uses the One Call 3.0 "Day Summary" (daily aggregation) endpoint, which returns
 * a precipitation total per calendar day. Requires a One Call by Call subscription
 * (the free tier covers the first 1,000 calls/day).
 *
 * Usage:
 *   OWM_API_KEY=<your_key> node fetch-rainfall.js
 *   node fetch-rainfall.js <your_key>
 *
 * Docs: https://openweathermap.org/api/one-call-3#history_daily_aggregation
 */

const API_KEY = process.env.OWM_API_KEY || process.argv[2];

// Bengaluru, India
const CITY = "Bengaluru";
const LAT = 12.9716;
const LON = 77.5946;

if (!API_KEY) {
  console.error("Missing API key. Set OWM_API_KEY or pass it as the first argument.");
  process.exit(1);
}

/** Returns the last `n` dates (excluding today) as YYYY-MM-DD strings, oldest first. */
function lastNDates(n) {
  const out = [];
  for (let i = n; i >= 1; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

async function fetchDay(date) {
  const url =
    `https://api.openweathermap.org/data/3.0/onecall/day_summary` +
    `?lat=${LAT}&lon=${LON}&date=${date}&units=metric&appid=${API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`${date}: HTTP ${res.status} ${res.statusText} — ${await res.text()}`);
  }
  const data = await res.json();
  // precipitation.total is the daily accumulated precipitation in mm
  return data?.precipitation?.total ?? 0;
}

(async () => {
  const dates = lastNDates(14);
  const rows = [];
  let total = 0;

  for (const date of dates) {
    try {
      const mm = await fetchDay(date);
      total += mm;
      rows.push({ date, rainfall_mm: mm });
    } catch (err) {
      rows.push({ date, rainfall_mm: null, error: err.message });
    }
  }

  console.log(`\n14-day daily rainfall for ${CITY} (lat ${LAT}, lon ${LON})\n`);
  console.log("Date         Rainfall (mm)");
  console.log("----------   -------------");
  for (const r of rows) {
    const val = r.rainfall_mm === null ? `ERROR (${r.error})` : r.rainfall_mm.toFixed(2);
    console.log(`${r.date}   ${val}`);
  }
  console.log("----------   -------------");
  console.log(`TOTAL        ${total.toFixed(2)} mm over 14 days\n`);

  // Machine-readable output
  console.log(JSON.stringify({ city: CITY, lat: LAT, lon: LON, total_mm: Number(total.toFixed(2)), days: rows }, null, 2));
})();
