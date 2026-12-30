const calcBtn = document.getElementById('calcBtn');
const clearBtn = document.getElementById('clearBtn');
const resultDiv = document.getElementById('result');
const addr1Input = document.getElementById('addr1');
const addr2Input = document.getElementById('addr2');
const historySection = document.getElementById('historySection');
const historyList = document.getElementById('historyList');

let history = JSON.parse(localStorage.getItem('distHistory') || '[]');
renderHistory();

calcBtn.addEventListener('click', async () => {
  const a1 = addr1Input.value.trim();
  const a2 = addr2Input.value.trim();

  if (!a1 || !a2) {
    showResult('Enter both addresses.', 'error');
    return;
  }

  showLoading();
  calcBtn.disabled = true;

  try {
    const [coord1, coord2] = await Promise.all([
      geocode(a1),
      geocode(a2)
    ]);

    const routeUrl = `https://router.project-osrm.org/route/v1/driving/${coord1.lon},${coord1.lat};${coord2.lon},${coord2.lat}?overview=false`;
    const routeRes = await fetch(routeUrl);
    const routeData = await routeRes.json();

    if (!routeData.routes || routeData.routes.length === 0) {
      showResult('No driving route found between those addresses.', 'error');
      return;
    }

    const meters = routeData.routes[0].distance;
    const seconds = routeData.routes[0].duration;
    const miles = (meters / 1609.344).toFixed(1);
    const km = (meters / 1000).toFixed(1);
    const mins = Math.round(seconds / 60);

    const driveTime = mins >= 60
      ? `${Math.floor(mins / 60)}h ${mins % 60}m`
      : `${mins} min`;

    resultDiv.style.display = 'block';
    resultDiv.className = 'success';
    resultDiv.innerHTML = `
      <div>
        <div class="distance-big">${miles} miles</div>
        <div class="distance-detail">${km} km &nbsp;·&nbsp; ~${driveTime} drive</div>
      </div>
    `;

    addHistory(a1, a2, miles, driveTime);

  } catch (err) {
    showResult(err.message || 'Something went wrong.', 'error');
  } finally {
    calcBtn.disabled = false;
  }
});

clearBtn.addEventListener('click', () => {
  addr1Input.value = '';
  addr2Input.value = '';
  resultDiv.style.display = 'none';
  addr1Input.focus();
});

addr2Input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') calcBtn.click();
});
addr1Input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addr2Input.focus();
});

// Geocode with fallback: US Census Bureau (best for US) -> Nominatim
async function geocode(address) {
  // Try US Census Bureau first (best for US addresses)
  try {
    const result = await geocodeCensus(address);
    if (result) return result;
  } catch (e) {
    console.log('Census failed:', e);
  }

  // Fallback: Nominatim (OpenStreetMap)
  try {
    const result = await geocodeNominatim(address);
    if (result) return result;
  } catch (e) {
    console.log('Nominatim failed:', e);
  }

  throw new Error(`Could not find: "${shorten(address, 40)}"`);
}

async function geocodeNominatim(address) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1&countrycodes=us`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'DistanceCheckerExtension/1.2' }
  });
  const data = await res.json();
  if (!data || data.length === 0) return null;
  return { lat: data[0].lat, lon: data[0].lon };
}

async function geocodeCensus(address) {
  const url = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(address)}&benchmark=Public_AR_Current&format=json`;
  const res = await fetch(url);
  const data = await res.json();
  const matches = data?.result?.addressMatches;
  if (!matches || matches.length === 0) return null;
  const coords = matches[0].coordinates;
  return { lat: coords.y, lon: coords.x };
}

function showLoading() {
  resultDiv.style.display = 'flex';
  resultDiv.className = '';
  resultDiv.innerHTML = '<div class="spinner"></div>';
}

function showResult(msg, type) {
  resultDiv.style.display = 'block';
  resultDiv.className = type;
  resultDiv.textContent = msg;
}

function shorten(str, max) {
  return str.length > max ? str.substring(0, max) + '...' : str;
}

function addHistory(a1, a2, miles, driveTime) {
  history.unshift({ a1, a2, miles, driveTime });
  if (history.length > 5) history.pop();
  localStorage.setItem('distHistory', JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  if (history.length === 0) {
    historySection.style.display = 'none';
    return;
  }
  historySection.style.display = 'block';
  historyList.innerHTML = history.map(h => `
    <div class="history-item">
      <div class="dist">${h.miles} mi · ~${h.driveTime}</div>
      <div class="addrs">${shorten(h.a1, 35)} → ${shorten(h.a2, 35)}</div>
    </div>
  `).join('');
}
