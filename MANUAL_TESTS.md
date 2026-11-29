# Manual Extension Test Plan (Chrome Manifest V3)

Follow these 6 steps to manually verify the JobSpy Chrome Extension.

---

## 📋 Step 1: Load Unpacked Extension

1. Ensure the extension is built:
   ```bash
   ./build_extension.sh
   ```
2. Open Google Chrome and navigate to:
   ```text
   chrome://extensions
   ```
3. Enable **Developer mode** toggle in the top-right corner.
4. Click **Load unpacked** in the top-left corner.
5. Select the folder:
   ```text
   /Users/ujjwalrai/Desktop/speed/jobweb/frontend/dist
   ```
   *(Or unzip `scraper-extension.zip` to a folder and select that folder).*

**Expected Result:**
- The card **"JobSpy Scraper Hub"** appears in `chrome://extensions` with version `1.0.0`.
- The extension icon (indigo rounded square) appears with **no red errors button** on the extension card or in the service worker inspector.

---

## 🟢 Step 2: Popup Backend Status Check

1. Pin the **JobSpy Scraper Hub** extension icon to Chrome's toolbar.
2. Ensure the local backend is running:
   ```bash
   ./run_backend.sh
   ```
3. Click the JobSpy extension icon in your Chrome toolbar.
4. Test offline state: Stop the backend (`Ctrl+C` in the backend terminal) and click the icon again.

**Expected Result:**
- **When backend is running:** Popup opens with dimensions `350px × ~280px` (within 340–380px, max-height 600px). Status card displays a green dot: **"Backend Online"** with text `FastAPI v1.0.0 • Active Scrapes: 0`.
- **When backend is stopped:** Status card displays a red dot: **"Backend Offline"** with helpful text: `"Backend not running. Start via ./run_backend.sh"`.

---

## 🚀 Step 3: Open Dashboard from Popup

1. Restart the backend if stopped (`./run_backend.sh`).
2. Click the JobSpy extension icon in the toolbar.
3. Click the primary button: **"Open Full Dashboard ↗"**.

**Expected Result:**
- The popup closes automatically.
- A new full-width Chrome tab opens pointing to `chrome-extension://<id>/index.html`.
- The storage loading gate briefly displays *"Initializing JobSpy Storage..."* and smoothly renders the full dark glassmorphic JobSpy dashboard without any blank flash.
- The top navbar displays a green pill: **"Backend v1.0.0 Online"**.

---

## ⚡ Step 4: Run a Full Scrape & Live Monitor

1. In the open dashboard tab, leave **SAP FICO** selected (or select any category).
2. Set **Target Jobs Per Category** to `1` (Fast Test).
3. Select **India** and check only **Indeed** or **Google** for quick scraping.
4. Click **"Launch Scrape Job"**.

**Expected Result:**
- The dashboard immediately navigates to the **Live Monitor** tab.
- The job status transitions to `running` with stage badges.
- Terminal logs stream in real-time without CORS or CSP errors in Chrome DevTools (`F12`).
- Upon reaching terminal state (`completed`), the screen presents a summary card with total jobs and a **"View Job Results"** button.
- Clicking **"Job Results"** switches to the results viewer with table pagination and the **"Download CSV Export"** button.
- Clicking **"Download CSV Export"** downloads the `.csv` file via the background service worker arrayBuffer proxy.

---

## 🔄 Step 5: Mid-Scrape Resume (Tab Closure / Refresh Persistence)

1. Return to the **"New Scrape"** tab and start another scrape with 2+ categories or 10 jobs per category so it runs for 15–30 seconds.
2. While the status is `running` and terminal logs are actively streaming:
   - **Hard refresh the tab** (`Cmd + Shift + R`), OR
   - **Close the tab completely**, click the extension popup icon, and click **"Open Full Dashboard ↗"**.

**Expected Result:**
- Because of the `StorageProvider` hydration gate and synchronous cache, the application immediately resumes on the **Live Monitor** tab with the running `activeScrapeId`.
- No reset to the "New Scrape" form occurs.
- Polling resumes immediately and continues streaming logs for the active scrape until completion.

---

## 🏷️ Step 6: Custom Role Registration & Persistence

1. In the **"Target Modules & Categories"** panel, expand the **"+ Add Custom Role / Module"** section.
2. Enter a custom role name: `DevOps Architect` and click **"Add Role"**.
3. Verify it is added and selected in the category pills.
4. Close the browser tab or close Chrome entirely.
5. Reopen Chrome and open the JobSpy dashboard tab.

**Expected Result:**
- `DevOps Architect` is preserved in `chrome.storage.local` and appears immediately in the categories list upon hydration.
- Deleting the role removes it synchronously from the UI and updates `chrome.storage.local`.
