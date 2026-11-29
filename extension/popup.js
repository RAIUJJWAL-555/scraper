// JobSpy Extension Popup Controller
document.addEventListener('DOMContentLoaded', () => {
  const statusDot = document.getElementById('status-dot');
  const statusText = document.getElementById('status-text');
  const statusDetail = document.getElementById('status-detail');
  const btnOpen = document.getElementById('btn-open-dashboard');

  // Open Full Tab Dashboard
  btnOpen.addEventListener('click', () => {
    if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
    }
    window.close();
  });

  // Check Backend Status via Background Service Worker
  chrome.runtime.sendMessage(
    { type: 'API_CALL', endpoint: '/health', method: 'GET' },
    (response) => {
      if (chrome.runtime.lastError) {
        statusDot.className = 'dot offline';
        statusText.textContent = 'Service Worker Error';
        statusDetail.textContent = chrome.runtime.lastError.message;
        return;
      }

      if (response && response.ok && response.data && response.data.status === 'healthy') {
        statusDot.className = 'dot online';
        statusText.textContent = 'Backend Online';
        statusDetail.textContent = `FastAPI v${response.data.version} • Active Scrapes: ${response.data.active_scrapes}`;
      } else {
        statusDot.className = 'dot offline';
        statusText.textContent = 'Backend Offline';
        statusDetail.textContent = (response && response.error) || 'Backend not running. Start via ./run_backend.sh';
      }
    }
  );
});
