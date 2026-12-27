require('dotenv').config();
const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('path');

let mainWindow = null;
let sdk = null;
let lastBlinkDetected = false;
let lastTalkingDetected = false;

function hasConfiguredApiKey() {
  const key = (process.env.PRESAGE_API_KEY || '').trim();
  return Boolean(key && key !== 'your_api_key_from_physiology_presagetech_com');
}

function normalizeConfidence(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(1, value / 100));
}

function extractVaultMetrics(decoded) {
  if (!decoded || typeof decoded !== 'object') return null;

  const pulseSample = decoded.cardio?.pulseRate?.at(-1);
  const breathSample = decoded.breathing?.rate?.at(-1);
  const blinkSample = decoded.face?.blinking?.at(-1);
  const talkSample = decoded.face?.talking?.at(-1);

  const out = {};

  if (pulseSample && typeof pulseSample.value === 'number' && Number.isFinite(pulseSample.value)) {
    out.pulseRate = pulseSample.value;
    const pulseConf = normalizeConfidence(pulseSample.confidence);
    if (pulseConf !== null) out.confidence = pulseConf;
  }

  if (breathSample && typeof breathSample.value === 'number' && Number.isFinite(breathSample.value)) {
    out.breathingRate = breathSample.value;
    if (typeof out.confidence !== 'number') {
      const breathConf = normalizeConfidence(breathSample.confidence);
      if (breathConf !== null) out.confidence = breathConf;
    }
  }

  // Rising-edge detection so one held blink doesn't fire as a double-blink
  if (blinkSample && typeof blinkSample.detected === 'boolean') {
    out.blinking = blinkSample.detected && !lastBlinkDetected;
    lastBlinkDetected = blinkSample.detected;
  }

  if (talkSample && typeof talkSample.detected === 'boolean') {
    out.talking = talkSample.detected && !lastTalkingDetected;
    lastTalkingDetected = talkSample.detected;
  }

  return Object.keys(out).length > 0 ? out : null;
}

function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

async function stopSmartSpectraSession() {
  lastBlinkDetected = false;
  lastTalkingDetected = false;
  if (!sdk) return;
  const active = sdk;
  sdk = null;
  try {
    await active.stopAsync();
  } catch (err) {
    console.warn('SmartSpectra stopAsync warning:', err.message);
  }
  try {
    await active.destroy();
  } catch (err) {
    console.warn('SmartSpectra destroy warning:', err.message);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 760,
    backgroundColor: '#05080f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../src/index.html'));

  mainWindow.on('closed', () => {
    void stopSmartSpectraSession();
    mainWindow = null;
  });
}

// Expose API key presence safely without leaking the raw key to the renderer
ipcMain.handle('vault:check-config', () => {
  return { hasApiKey: hasConfiguredApiKey() };
});

ipcMain.handle('vault:start-session', async () => {
  if (!hasConfiguredApiKey()) {
    return { mode: 'simulation', reason: 'missing_api_key' };
  }

  await stopSmartSpectraSession();

  try {
    const {
      SmartSpectraSDK,
      CameraSelection,
      MetricType,
      decodeMetrics
    } = require('@smartspectra/node-sdk');

    sdk = new SmartSpectraSDK({
      apiKey: process.env.PRESAGE_API_KEY.trim(),
      requestedMetrics: [
        MetricType.PULSE_RATE,
        MetricType.BREATHING_RATE,
        MetricType.BLINKING,
        MetricType.TALKING
      ]
    });

    sdk.on('metrics', (buf) => {
      try {
        const decoded = decodeMetrics(buf);
        const payload = extractVaultMetrics(decoded);
        if (payload) {
          sendToRenderer('vault:metrics', payload);
        }
      } catch (err) {
        console.warn('Failed to decode SmartSpectra metrics:', err.message);
      }
    });

    sdk.on('validationStatus', (code, _ts, hint) => {
      sendToRenderer('vault:status', { type: 'validation', code, hint });
    });

    sdk.on('error', (code, message, retryable) => {
      console.error(`SmartSpectra error (${code}): ${message} [retryable=${retryable}]`);
      sendToRenderer('vault:status', { type: 'error', code, message, retryable });
    });

    sdk.useCamera(CameraSelection.default);
    sdk.start();

    return { mode: 'live' };
  } catch (err) {
    console.error('Failed to start SmartSpectra SDK:', err);
    await stopSmartSpectraSession();
    return { mode: 'simulation', reason: 'sdk_error', message: err.message };
  }
});

ipcMain.handle('vault:stop-session', async () => {
  await stopSmartSpectraSession();
  return { ok: true };
});

app.whenReady().then(() => {
  // Grant camera access only to local bundled pages
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => {
    const url = (details && details.requestingUrl) || (wc && wc.getURL()) || '';
    callback(permission === 'media' && url.startsWith('file://'));
  });

  createWindow();
});

app.on('window-all-closed', () => {
  void stopSmartSpectraSession().finally(() => {
    if (process.platform !== 'darwin') app.quit();
  });
});
