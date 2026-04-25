
/* ── DOM REFS ── */
const locationSelect = document.getElementById('locationSelect');
const searchBtn      = document.getElementById('searchBtn');
const geoBtn         = document.getElementById('geoBtn');
const errorBox       = document.getElementById('errorBox');
const loadingBox     = document.getElementById('loadingBox');
const locationLabel  = document.getElementById('locationLabel');

// Today
const todayDate      = document.getElementById('todayDate');
const todayCity      = document.getElementById('todayCity');
const todaySunrise   = document.getElementById('today_sunrise');
const todaySunset    = document.getElementById('today_sunset');
const todayDawn      = document.getElementById('today_dawn');
const todayDusk      = document.getElementById('today_dusk');
const todayNoon      = document.getElementById('today_solar_noon');
const todayLength    = document.getElementById('today_day_length');
const todayTZ        = document.getElementById('today_timezone');
const todayFill      = document.getElementById('todayFill');
const todayKnob      = document.getElementById('todayKnob');

// Tomorrow
const tomorrowDate   = document.getElementById('tomorrowDate');
const tomorrowCity   = document.getElementById('tomorrowCity');
const tomorrowSunrise= document.getElementById('tomorrow_sunrise');
const tomorrowSunset = document.getElementById('tomorrow_sunset');
const tomorrowDawn   = document.getElementById('tomorrow_dawn');
const tomorrowDusk   = document.getElementById('tomorrow_dusk');
const tomorrowNoon   = document.getElementById('tomorrow_solar_noon');
const tomorrowLength = document.getElementById('tomorrow_day_length');
const tomorrowTZ     = document.getElementById('tomorrow_timezone');
const tomorrowFill   = document.getElementById('tomorrowFill');
const tomorrowKnob   = document.getElementById('tomorrowKnob');

/*UI HELPERS*/
function showError(msg) {
  errorBox.textContent = msg;
  errorBox.hidden = false;
}
function clearError() {
  errorBox.textContent = '';
  errorBox.hidden = true;
}
function showLoading() { loadingBox.hidden = false; }
function hideLoading()  { loadingBox.hidden = true;  }
function setLabel(text) {
  locationLabel.textContent = text;
  locationLabel.hidden = !text;
}

/* 
   DATE HELPERS
 */
function getTodayISO() {
  return new Date().toISOString().split('T')[0];
}
function getTomorrowISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}
function prettyDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  const months = ['January','February','March','April','May','June',
                  'July','August','September','October','November','December'];
  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const dateObj = new Date(`${iso}T12:00:00`);
  return `${days[dateObj.getDay()]}, ${months[parseInt(m,10)-1]} ${parseInt(d,10)}`;
}

/* 
   FILL ONE ELEMENT
 */
function fill(el, val) {
  if (!el) return;
  el.textContent = (val && val !== 'N/A') ? val : '—';
}

/* 
   TIMELINE BAR — shows current day progress
   or for tomorrow shows daylight fraction
 */
function parseTime(timeStr) {
  // e.g. "5:56:33 AM" → minutes since midnight
  if (!timeStr || timeStr === '—') return null;
  const match = timeStr.match(/(\d+):(\d+):\d+\s*(AM|PM)/i);
  if (!match) return null;
  let [, h, m, period] = match;
  h = parseInt(h); m = parseInt(m);
  if (period.toUpperCase() === 'PM' && h !== 12) h += 12;
  if (period.toUpperCase() === 'AM' && h === 12) h = 0;
  return h * 60 + m;
}

function animateTimeline(fillEl, knobEl, sunriseStr, sunsetStr, isToday) {
  const rise = parseTime(sunriseStr);
  const set  = parseTime(sunsetStr);
  if (rise === null || set === null) return;

  const daylightMinutes = set - rise;
  let pct = 0;

  if (isToday) {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    if (nowMin < rise) {
      pct = 0;
    } else if (nowMin > set) {
      pct = 100;
    } else {
      pct = ((nowMin - rise) / daylightMinutes) * 100;
    }
  } else {
    // For tomorrow, show the total daylight proportion of a 24-hour day
    pct = Math.min((daylightMinutes / (24 * 60)) * 100 * 2.1, 100);
  }

  // Small delay so CSS transition fires after paint
  setTimeout(() => {
    fillEl.style.width = pct + '%';
    knobEl.style.left  = pct + '%';
  }, 120);
}

/* 
   FETCH ONE DAY
 */
async function fetchDay(lat, lng, date) {
  const url  = `https://api.sunrisesunset.io/json?lat=${lat}&lng=${lng}&date=${date}`;
  const res  = await fetch(url);
  if (!res.ok) throw new Error(`Network error (HTTP ${res.status})`);
  const json = await res.json();
  if (json.status !== 'OK') throw new Error(`API error: ${json.status}`);
  return json.results;
}

/* 
   POPULATE DASHBOARD
 */
function populate(td, tm, todayISO, tomorrowISO, cityName) {
  // ── TODAY ──
  todayDate.textContent = prettyDate(todayISO);
  todayCity.textContent = cityName;
  fill(todaySunrise, td.sunrise);
  fill(todaySunset,  td.sunset);
  fill(todayDawn,    td.dawn);
  fill(todayDusk,    td.dusk);
  fill(todayNoon,    td.solar_noon);
  fill(todayLength,  td.day_length);
  fill(todayTZ,      td.tzid || td.timezone);
  animateTimeline(todayFill, todayKnob, td.sunrise, td.sunset, true);

  // ── TOMORROW ──
  tomorrowDate.textContent = prettyDate(tomorrowISO);
  tomorrowCity.textContent = cityName;
  fill(tomorrowSunrise, tm.sunrise);
  fill(tomorrowSunset,  tm.sunset);
  fill(tomorrowDawn,    tm.dawn);
  fill(tomorrowDusk,    tm.dusk);
  fill(tomorrowNoon,    tm.solar_noon);
  fill(tomorrowLength,  tm.day_length);
  fill(tomorrowTZ,      tm.tzid || tm.timezone);
  animateTimeline(tomorrowFill, tomorrowKnob, tm.sunrise, tm.sunset, false);

  // Animate panels in
  document.querySelectorAll('.panel').forEach(p => {
    p.classList.remove('reveal');
    void p.offsetWidth;
    p.classList.add('reveal');
  });
}

/* 
   MAIN LOADER
*/
async function loadData(lat, lng, cityName) {
  clearError();
  showLoading();
  setLabel('');

  const todayISO    = getTodayISO();
  const tomorrowISO = getTomorrowISO();

  try {
    const [td, tm] = await Promise.all([
      fetchDay(lat, lng, todayISO),
      fetchDay(lat, lng, tomorrowISO)
    ]);
    populate(td, tm, todayISO, tomorrowISO, cityName);
    setLabel('📍 ' + cityName);
  } catch (err) {
    console.error('SolarWatch error:', err);
    showError('Could not fetch solar data — ' + err.message + '. Please try again.');
  } finally {
    hideLoading();
  }
}

/* 
   EVENT LISTENERS
 */

searchBtn.addEventListener('click', () => {
  const val = locationSelect.value;
  if (!val) { showError('Please choose a city from the list.'); return; }
  clearError();
  const [lat, lng] = val.split(',').map(Number);
  const city = locationSelect.options[locationSelect.selectedIndex].text.replace(/^.{1,4}\s+/, '');
  loadData(lat, lng, city);
});

locationSelect.addEventListener('keydown', e => {
  if (e.key === 'Enter') searchBtn.click();
});

geoBtn.addEventListener('click', () => {
  clearError();
  if (!('geolocation' in navigator)) {
    showError('Geolocation is not supported by your browser.');
    return;
  }
  showLoading();
  setLabel('Detecting location…');

  navigator.geolocation.getCurrentPosition(
    pos => {
      const lat  = pos.coords.latitude.toFixed(5);
      const lng  = pos.coords.longitude.toFixed(5);
      loadData(lat, lng, `Your Location (${lat}, ${lng})`);
    },
    err => {
      hideLoading();
      setLabel('');
      const msgs = {
        1: 'Location access denied. Please allow it in your browser settings.',
        2: 'Location unavailable. Try again.',
        3: 'Location request timed out. Try again.'
      };
      showError(msgs[err.code] || 'Could not determine your location.');
    },
    { timeout: 10000, maximumAge: 60000 }
  );
});
