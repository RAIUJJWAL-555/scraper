# 🚀 JobSpy Hub — Quick User Guide

Welcome! This guide walks you through setting up and using the **JobSpy Scraper Hub** Chrome Extension and its backend scraper service in just a few minutes.

---

## 📋 1. Prerequisites

Before starting, ensure you have these two free tools installed on your computer:

1. **Python 3.10 or higher**: [Download from python.org](https://www.python.org/downloads/)  
   *(Windows users: Remember to check the box **"Add Python to PATH"** during installation).*
2. **Git**: [Download from git-scm.com](https://git-scm.com/downloads)

---

## ⚡ 2. Backend Setup (Only 2 Steps!)

The extension connects to a fast local Python scraping engine. You only need to run **one startup command** — the script automatically handles virtual environments, dependencies, and configuration for you.

### On macOS / Linux:
Open your Terminal and run:
```bash
# Step 1: Clone the repository
git clone https://github.com/RAIUJJWAL-555/scraper.git
cd scraper

# Step 2: Run the automated startup script
chmod +x run_backend.sh
./run_backend.sh
```

### On Windows:
Open Command Prompt (cmd) or PowerShell and run:
```cmd
# Step 1: Clone the repository
git clone https://github.com/RAIUJJWAL-555/scraper.git
cd scraper

# Step 2: Run the automated startup script
.\run_backend.bat
```

> ⚠️ **Important:** **Keep this terminal window open** while you are using the Chrome extension. Minimizing it is fine, but do not close it.

---

## 🧩 3. Install the Chrome Extension

1. **Download & Extract:**
   - Download `scraper-extension.zip` from the portfolio site.
   - Extract/unzip the file to a folder on your computer.
2. **Open Extensions Page in Chrome:**
   - In Google Chrome, go to: `chrome://extensions`
3. **Turn ON Developer Mode:**
   - In the top-right corner of the page, toggle **"Developer mode"** to **ON**.
4. **Load Unpacked:**
   - Click the **"Load unpacked"** button in the top-left corner.
   - Select the extracted extension folder (the folder containing `manifest.json`).
5. **Pin to Toolbar:**
   - Click the puzzle piece icon (Extensions) in Chrome's top-right toolbar.
   - Click the Pin icon next to **JobSpy Scraper Hub**.

---

## 🎯 4. How to Use

1. Click the **JobSpy** icon in your Chrome toolbar.
2. The popup will show a green dot: **"Backend Online"**.
3. Click **"Open Full Dashboard ↗"**.
4. In the full dashboard tab:
   - Select your target job categories (e.g. *Python Developer*, *SAP FICO*, *MERN*, or add your own custom roles).
   - Choose your target country and job boards (LinkedIn, Indeed, Naukri, Glassdoor, Google, etc.).
   - Click **"Launch Scrape Job"**.
5. Watch real-time logs stream in the **Live Monitor** tab, view structured job listings, and click **"Download CSV Export"** when completed!

---

## 🔧 Troubleshooting

- **"Chrome says Backend Offline":** Check that your terminal window running `./run_backend.sh` (or `.\run_backend.bat`) is still open and displaying `Uvicorn running on http://127.0.0.1:8000`.
- **"Port 8000 in use":** Re-running `./run_backend.sh` or `.\run_backend.bat` will automatically find and terminate any lingering background process on port 8000.
- **"Missing dependencies":** If you ever need to force a fresh install of Python dependencies, delete the `.venv/.installed` file and re-run the script.
