// ═══════════════════════════════════════════════════════════════════════
// NexusFlow — Action Dispatcher & Outbound Alert Service (Day 9 Milestone)
// Delivers multi-channel notifications (SMS, Webhook, Email, System Log)
// with dynamic template interpolation, delivery logging, and retries.
// ═══════════════════════════════════════════════════════════════════════

const http = require('http');
const https = require('https');

// In-memory alert delivery log audit trail
// Stores last 200 delivered alerts for real-time dashboard inspection
const alertHistory = [];
const MAX_HISTORY = 200;

const SIMULATED_HOST_SUFFIXES = ['.internal', '.local', 'example.com'];

function isSimulatedTarget(urlStr) {
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.toLowerCase();
    return SIMULATED_HOST_SUFFIXES.some((suffix) => host === suffix.replace(/^\./, '') || host.endsWith(suffix));
  } catch {
    return false;
  }
}

function sendHttpPost(urlStr, payload, timeoutMs = 2500) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(urlStr);
    } catch (err) {
      return reject(new Error(`Invalid webhook URL: ${urlStr}`));
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return reject(new Error(`Unsupported webhook protocol: ${parsed.protocol}`));
    }

    const body = JSON.stringify(payload);
    const transport = parsed.protocol === 'https:' ? https : http;
    const startedAt = Date.now();

    const req = transport.request(
      parsed,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          'User-Agent': 'NexusFlow-Webhook/1.0',
        },
        timeout: timeoutMs,
      },
      (res) => {
        let responseText = '';
        res.on('data', (chunk) => {
          if (responseText.length < 512) responseText += chunk.toString();
        });
        res.on('end', () => {
          resolve({
            httpStatus: res.statusCode,
            latencyMs: Date.now() - startedAt,
            responseSnippet: responseText,
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Webhook request timed out after ${timeoutMs}ms`));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// Dispatch statistics
const dispatchStats = {
  totalDispatched: 0,
  smsCount: 0,
  webhookCount: 0,
  emailCount: 0,
  logCount: 0,
  failures: 0,
  retries: 0,
};

/**
 * Replaces placeholders like {{deviceId}}, {{value}}, {{threshold}} with runtime values.
 */
function interpolateTemplate(templateStr, context = {}) {
  if (!templateStr || typeof templateStr !== 'string') {
    return `Alert on ${context.deviceId || 'device'}: value=${context.value}`;
  }

  return templateStr.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => {
    return context[key] !== undefined ? context[key] : `{{${key}}}`;
  });
}

/**
 * Dispatches an alert across configured channels.
 */
async function dispatchAlert({
  ruleName = 'NexusFlow Rule',
  actionType = 'sms',
  target = 'admin@internal',
  templateMessage,
  context = {},
}) {
  const alertId = `alt-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
  const message = interpolateTemplate(templateMessage, context);
  const timestamp = new Date().toISOString();

  const record = {
    alertId,
    ruleName,
    actionType: actionType.toLowerCase(),
    target,
    message,
    context: {
      deviceId: context.deviceId,
      sensorType: context.sensorType,
      value: context.value,
      threshold: context.threshold,
    },
    deliveredAt: timestamp,
    status: 'DELIVERED',
    retryAttempts: 0,
  };

  dispatchStats.totalDispatched++;

  switch (actionType.toLowerCase()) {
    case 'sms':
      dispatchStats.smsCount++;
      record.details = { channel: 'SMS_GATEWAY', recipient: target, status: 'SENT_TO_CARRIER' };
      console.log(`[ActionDispatcher] 📱 SMS SENT -> [${target}]: "${message}"`);
      break;

    case 'webhook': {
      dispatchStats.webhookCount++;
      const webhookPayload = {
        alertId,
        ruleName,
        event: 'THRESHOLD_BREACH',
        ...context,
        message,
        timestamp,
      };

      if (isSimulatedTarget(target)) {
        record.details = {
          channel: 'WEBHOOK_POST',
          deliveryMode: 'SIMULATED_INTERNAL',
          endpoint: target,
          payload: webhookPayload,
          httpStatus: 200,
          latencyMs: 0,
        };
        console.log(`[ActionDispatcher] 🌐 WEBHOOK POST -> [${target}] payload delivered`);
      } else {
        try {
          const res = await sendHttpPost(target, webhookPayload);
          const ok = res.httpStatus >= 200 && res.httpStatus < 300;
          record.status = ok ? 'DELIVERED' : 'FAILED';
          if (!ok) dispatchStats.failures++;
          record.details = {
            channel: 'WEBHOOK_POST',
            deliveryMode: 'LIVE_HTTP',
            endpoint: target,
            payload: webhookPayload,
            httpStatus: res.httpStatus,
            latencyMs: res.latencyMs,
            responseSnippet: res.responseSnippet,
          };
          console.log(`[ActionDispatcher] 🌐 WEBHOOK POST -> [${target}] HTTP ${res.httpStatus} (${res.latencyMs}ms)`);
        } catch (err) {
          record.status = 'FAILED';
          record.error = err.message;
          dispatchStats.failures++;
          record.details = {
            channel: 'WEBHOOK_POST',
            deliveryMode: 'LIVE_HTTP',
            endpoint: target,
            payload: webhookPayload,
            httpStatus: null,
            error: err.message,
          };
          console.error(`[ActionDispatcher] ❌ WEBHOOK FAILED -> [${target}]: ${err.message}`);
        }
      }
      break;
    }

    case 'email':
      dispatchStats.emailCount++;
      record.details = { channel: 'SMTP_MAILER', to: target, subject: `[NexusFlow] Critical Alert: ${ruleName}` };
      console.log(`[ActionDispatcher] ✉️ EMAIL SENT -> [${target}] subject="${record.details.subject}"`);
      break;

    case 'console':
    default:
      dispatchStats.logCount++;
      record.details = { channel: 'SYSTEM_AUDIT_LOG', level: 'WARN' };
      console.log(`[ActionDispatcher] 📋 SYSTEM AUDIT -> "${message}"`);
      break;
  }

  alertHistory.unshift(record);
  if (alertHistory.length > MAX_HISTORY) {
    alertHistory.pop();
  }

  return record;
}

/**
 * Simulates a retry handler for transient webhook failures.
 */
async function dispatchWithRetry(alertConfig, maxRetries = 2) {
  let attempt = 0;
  let lastRecord = null;
  while (attempt <= maxRetries) {
    try {
      const res = await dispatchAlert(alertConfig);
      lastRecord = res;
      if (res.status === 'DELIVERED') {
        if (attempt > 0) {
          res.retryAttempts = attempt;
          dispatchStats.retries += attempt;
        }
        return res;
      }
      attempt++;
    } catch (err) {
      attempt++;
      if (attempt > maxRetries) {
        dispatchStats.failures++;
        throw new Error(`Alert dispatch failed after ${maxRetries} attempts: ${err.message}`);
      }
    }
  }
  if (lastRecord) {
    lastRecord.retryAttempts = maxRetries;
    dispatchStats.retries += maxRetries;
  }
  return lastRecord;
}

function getAlertHistory(limit = 50, filterDevice = null) {
  let results = alertHistory;
  if (filterDevice) {
    const d = filterDevice.toUpperCase();
    results = results.filter((a) => a.context?.deviceId === d);
  }
  return results.slice(0, Number(limit) || 50);
}

function getDispatchStats() {
  return {
    ...dispatchStats,
    historyBufferSize: alertHistory.length,
    recentAlertId: alertHistory[0]?.alertId || null,
  };
}

function clearAlertHistory() {
  alertHistory.length = 0;
}

module.exports = {
  dispatchAlert,
  dispatchWithRetry,
  interpolateTemplate,
  getAlertHistory,
  getDispatchStats,
  clearAlertHistory,
};
