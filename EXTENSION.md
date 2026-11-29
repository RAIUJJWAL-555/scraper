# JobSpy Scraper Hub — Chrome Extension (Manifest V3)

A distributable Chrome extension that packages the **JobSpy Scraper Hub** dashboard into an unpacked extension with a background service worker proxy connected to your local FastAPI backend.

---

## 🚀 Overview

The extension provides:
1. **Quick Launcher Popup:** Click the extension icon in Chrome's toolbar to check real-time backend connectivity (`localhost:8000`) and launch the full dashboard in one click.
2. **Full-Tab Dashboard:** Opens as a dedicated browser tab with full screen real estate for multi-category selection, search freshness tuning, real-time streaming logs, and multi-column dataset tables.
3. **Background Service Worker Proxy:** All communication to `http://localhost:8000` is securely routed through `background.js` via `chrome.runtime.sendMessage`, complying with Chrome's Local Network Access policies.
4. **Offline Storage:** Scrape configuration and custom job roles are preserved via `chrome.storage.local`.

---

## ⚡ Prerequisites

The extension **requires** the JobSpy FastAPI backend service running locally on your computer.

### Start the Backend Server:
From the project root, start the backend using the automated script:
```bash
./run_backend.sh
```
Or start directly with Python 3.13 / virtual environment:
```bash
.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```
Verify the backend is live by opening [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health) in your browser.

---

## 📦 How to Install in Chrome

1. **Download & Extract:**
   - Download the packaged ZIP file (`scraper-extension.zip`).
   - Unzip it to a folder on your computer (e.g. `scraper-extension`).
2. **Open Extensions Page:**
   - In Google Chrome, navigate to: `chrome://extensions`
3. **Enable Developer Mode:**
   - Toggle the **"Developer mode"** switch in the top-right corner to **ON**.
4. **Load the Extension:**
   - Click the **"Load unpacked"** button in the top-left bar.
   - Select the unzipped folder (the folder containing `manifest.json`).
5. **Pin & Launch:**
   - Click Chrome's puzzle piece icon (Extensions) in the top right.
   - Click the pin icon next to **JobSpy Scraper Hub**.
   - Click the JobSpy icon anytime to view backend status and launch the dashboard!

---

## ⚠️ Notes & Known Limitations

- **Developer Mode Warning:** Because this extension is distributed outside the Chrome Web Store for direct portfolio / personal use, Chrome will display a standard warning banner indicating "Developer mode extensions". This is normal.
- **Local Backend Dependency:** The extension does not run scraping inside JavaScript; it connects strictly to `http://localhost:8000` where the Python `jobspy` engine runs.
- **Manual Updates:** When a new version is released, extract the new ZIP and click the **Reload (↻)** icon on `chrome://extensions`.

---

## 🛠️ Building & Packaging from Source

To rebuild the extension or make code changes:

### Build the unpacked extension:
```bash
npm run build:ext
# or: cd frontend && npm run build:ext
```
This builds the React app with relative asset paths into `frontend/dist/` and copies `manifest.json`, `background.js`, `popup.html`, `popup.js`, and `icons/` into `frontend/dist/`.

### Package into ZIP:
```bash
npm run package:ext
# or run the root helper:
./build_extension.sh
```
This generates `scraper-extension.zip` ready for distribution.

---

## 🧪 Testing

- **Backend API & Scraper Tests (52 tests):**
  ```bash
  .venv/bin/python -m pytest -v
  ```
- **Frontend & Storage Unit Tests (20 tests):**
  ```bash
  cd frontend && npm test
  ```
