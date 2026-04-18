/**
 * main.js — Electron main process.
 *
 * Responsibilities:
 *  1. Spawn the Python Flask backend as a child process
 *  2. Wait for the API to be ready (health-check poll)
 *  3. Create the BrowserWindow pointing at renderer/index.html
 *  4. Kill the Flask process cleanly on window close
 *  5. Handle IPC messages from the renderer via preload.js
 */

"use strict";

const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const http = require("http");
const { spawn } = require("child_process");

// ─── Constants ────────────────────────────────────────────────────────────────
const FLASK_PORT = 5000;
const FLASK_HEALTH = `http://127.0.0.1:${FLASK_PORT}/api/health`;
const RENDERER_INDEX = path.join(__dirname, "..", "renderer", "index.html");
const BACKEND_DIR = path.join(__dirname, "..", "backend");
const POLL_INTERVAL = 500;   // ms between health-check attempts
const POLL_MAX = 60;    // max attempts before giving up (30s)
const IS_DEV = process.argv.includes("--dev");

/** @type {import('child_process').ChildProcessWithoutNullStreams | null} */
let flaskProcess = null;

/** @type {BrowserWindow | null} */
let mainWindow = null;


// ─── Flask spawn ──────────────────────────────────────────────────────────────

/**
 * Detect the Python interpreter: venv inside project → system python3 → python
 */
function getPythonExecutable() {
  const candidates = [
    path.join(BACKEND_DIR, ".venv", "Scripts", "python.exe"),   // Windows venv
    path.join(BACKEND_DIR, ".venv", "bin", "python3"),      // Unix venv
    "python3",
    "python",
  ];
  for (const candidate of candidates) {
    if (!candidate.includes(path.sep) || fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return "python";
}

function startFlask() {
  const python = getPythonExecutable();
  console.log(`[main] Spawning Flask with: ${python} app.py`);

  flaskProcess = spawn(python, ["app.py"], {
    cwd: BACKEND_DIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PYTHONUNBUFFERED: "1" },
  });

  flaskProcess.stdout.on("data", (data) =>
    console.log(`[flask] ${data.toString().trim()}`)
  );
  flaskProcess.stderr.on("data", (data) =>
    console.error(`[flask:err] ${data.toString().trim()}`)
  );
  flaskProcess.on("error", (err) =>
    console.error("[main] Failed to start Flask:", err.message)
  );
  flaskProcess.on("close", (code) =>
    console.log(`[main] Flask exited with code ${code}`)
  );
}

function killFlask() {
  if (flaskProcess) {
    console.log("[main] Killing Flask process...");
    flaskProcess.kill("SIGTERM");
    // On Windows SIGTERM may not work; try taskkill as fallback
    if (process.platform === "win32" && flaskProcess.pid) {
      spawn("taskkill", ["/pid", String(flaskProcess.pid), "/f", "/t"], {
        stdio: "ignore",
      });
    }
    flaskProcess = null;
  }
}


// ─── Health-check poll ────────────────────────────────────────────────────────

/**
 * Poll /api/health until Flask responds or max attempts exhausted.
 * @returns {Promise<void>}
 */
function waitForFlask() {
  return new Promise((resolve, reject) => {
    let attempts = 0;

    function poll() {
      attempts++;
      http
        .get(FLASK_HEALTH, (res) => {
          if (res.statusCode === 200) {
            console.log("[main] Flask API is ready.");
            resolve();
          } else {
            retry();
          }
        })
        .on("error", retry);
    }

    function retry() {
      if (attempts >= POLL_MAX) {
        reject(new Error("Flask did not start in time."));
      } else {
        setTimeout(poll, POLL_INTERVAL);
      }
    }

    poll();
  });
}


// ─── BrowserWindow ────────────────────────────────────────────────────────────

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#f8faf8",
    titleBarStyle: "hiddenInset",
    frame: true,
    show: false,   // shown after ready-to-show
    icon: path.join(__dirname, "..", "renderer", "assets", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,   // needed for preload module resolution
    },
  });

  mainWindow.loadFile(RENDERER_INDEX);

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
    if (IS_DEV) mainWindow.webContents.openDevTools({ mode: "detach" });
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}


// ─── IPC handlers ─────────────────────────────────────────────────────────────

ipcMain.handle("get-app-version", () => app.getVersion());

ipcMain.handle("open-external", (_event, url) => {
  if (typeof url === "string" && url.startsWith("https://")) {
    shell.openExternal(url);
  }
});


// ─── App lifecycle ────────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  startFlask();

  try {
    await waitForFlask();
  } catch (err) {
    console.error("[main] Flask startup timeout:", err.message);
    // Still open the window — Flask may catch up; app shows error state
  }

  createWindow();

  app.on("activate", () => {
    // macOS: re-create window when dock icon clicked and no windows open
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  killFlask();
  // On macOS apps conventionally stay active until Cmd+Q
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  killFlask();
});


