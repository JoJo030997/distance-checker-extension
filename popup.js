const calcBtn = document.getElementById('calcBtn');
const resultDiv = document.getElementById('result');
const addr1Input = document.getElementById('addr1');
const addr2Input = document.getElementById('addr2');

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

    // Get driving distance from OSRM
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
  } catch (err) {
    showResult(err.message || 'Something went wrong.', 'error');
  } finally {
    calcBtn.disabled = false;
  }
});

// Enter key triggers calculation
addr2Input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') calcBtn.click();
});
addr1Input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addr2Input.focus();
});

async function geocode(address) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'DistanceCheckerExtension/1.0' }
  });
  const data = await res.json();

  if (!data || data.length === 0) {
    throw new Error(`Could not find: "${address}"`);
  }

  return { lat: data[0].lat, lon: data[0].lon };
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
