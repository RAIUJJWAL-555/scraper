// JobSpy Chrome Extension - Background Service Worker (Manifest V3)

const API_BASE = 'http://localhost:8000';

chrome.runtime.onInstalled.addListener(() => {
  console.log('[JobSpy Extension] Installed successfully.');
});

// Message router for forwarding API calls to localhost:8000
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'API_CALL') {
    handleApiCall(message)
      .then((res) => sendResponse(res))
      .catch((err) => {
        sendResponse({
          ok: false,
          status: 0,
          error: err?.message || 'Backend not running. Start the FastAPI server on localhost:8000.',
        });
      });
    return true; // Keep message channel open for asynchronous sendResponse
  }
});

async function handleApiCall(message) {
  const { endpoint, method = 'GET', body, headers = {} } = message;
  const url = `${API_BASE}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  const fetchOptions = {
    method,
    headers: {
      ...headers,
    },
  };

  if (body !== undefined && body !== null) {
    if (typeof body === 'object') {
      fetchOptions.body = JSON.stringify(body);
      fetchOptions.headers['Content-Type'] = 'application/json';
    } else {
      fetchOptions.body = String(body);
    }
  }

  try {
    const res = await fetch(url, fetchOptions);

    // Explicit binary/arrayBuffer handling for CSV export endpoint
    if (endpoint.includes('/export')) {
      if (!res.ok) {
        let errDetail = `Export failed with status ${res.status}`;
        try {
          const errJson = await res.json();
          if (errJson.detail) errDetail = errJson.detail;
        } catch {
          // ignore
        }
        return { ok: false, status: res.status, error: errDetail };
      }

      const buf = await res.arrayBuffer();
      return {
        ok: true,
        status: res.status,
        bytes: Array.from(new Uint8Array(buf)),
        contentType: 'text/csv',
      };
    }

    // JSON or general response
    const contentType = res.headers.get('content-type') || '';
    let data = null;

    if (contentType.includes('application/json')) {
      data = await res.json();
    } else {
      data = await res.text();
    }

    if (!res.ok) {
      let errorMsg = `Request failed with status ${res.status}`;
      if (data && typeof data === 'object' && data.detail) {
        if (typeof data.detail === 'string') {
          errorMsg = data.detail;
        } else if (Array.isArray(data.detail)) {
          errorMsg = data.detail.map((e) => e.msg || JSON.stringify(e)).join(', ');
        }
      } else if (typeof data === 'string' && data.trim()) {
        errorMsg = data;
      }
      return { ok: false, status: res.status, error: errorMsg, data };
    }

    return { ok: true, status: res.status, data };
  } catch (err) {
    console.error(`[JobSpy Extension] API call failed for ${url}:`, err);
    return {
      ok: false,
      status: 0,
      error: 'Backend not running. Start the FastAPI server on localhost:8000.',
    };
  }
}
