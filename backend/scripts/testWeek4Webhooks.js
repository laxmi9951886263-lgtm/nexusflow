// ═══════════════════════════════════════════════════════════════════════
// NexusFlow — Week 4 Real HTTP Webhook Delivery & Retry Test
// Verifies actual HTTP POST webhook dispatch, retry recovery on 500s,
// failure tracking, and the /api/alerts/webhook-receiver endpoint.
// ═══════════════════════════════════════════════════════════════════════

const assert = require('assert');
const http = require('http');
const { app, server, wss } = require('../src/index');
const {
  dispatchAlert,
  dispatchWithRetry,
  getDispatchStats,
  clearAlertHistory,
} = require('../src/services/actionDispatcher');

function httpJson(port, method, path, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: payload
          ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
          : {},
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => { raw += c; });
        res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(raw) }));
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function run() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║    NexusFlow — Week 4 HTTP Webhook & Retry Test          ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');

  clearAlertHistory();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  // Ephemeral flaky webhook server for retry verification
  let flakyCalls = 0;
  const flakyServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      flakyCalls++;
      if (flakyCalls === 1) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'transient failure' }));
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, received: JSON.parse(body) }));
      }
    });
  });
  await new Promise((resolve) => flakyServer.listen(0, '127.0.0.1', resolve));
  const flakyPort = flakyServer.address().port;

  try {
    // Test 1: Live HTTP POST to built-in /api/alerts/webhook-receiver
    const receiverUrl = `http://127.0.0.1:${port}/api/alerts/webhook-receiver`;
    const liveRec = await dispatchAlert({
      ruleName: 'Boiler Overpressure Hook',
      actionType: 'webhook',
      target: receiverUrl,
      templateMessage: 'ALERT: {{deviceId}} at {{value}} bar (limit {{threshold}})',
      context: { deviceId: 'BOIL-004', sensorType: 'pressure', value: 19.4, threshold: 16 },
    });

    assert.strictEqual(liveRec.status, 'DELIVERED');
    assert.strictEqual(liveRec.details.deliveryMode, 'LIVE_HTTP');
    assert.strictEqual(liveRec.details.httpStatus, 200);
    console.log(`✅ [Test 1] PASS: Live HTTP POST delivered to webhook-receiver (HTTP 200, ${liveRec.details.latencyMs}ms)`);

    // Test 2: Verify webhook-receiver stored the delivered payload
    const recvList = await httpJson(port, 'GET', '/api/alerts/webhook-receiver');
    assert.strictEqual(recvList.status, 200);
    assert(recvList.data.count >= 1, 'Expected stored webhook payload');
    assert.strictEqual(recvList.data.webhooks[0].payload.deviceId, 'BOIL-004');
    console.log('✅ [Test 2] PASS: Webhook receiver persisted delivered JSON payload');

    // Test 3: Retry recovery on transient HTTP 500
    const retryRec = await dispatchWithRetry(
      {
        ruleName: 'Flaky Endpoint Rule',
        actionType: 'webhook',
        target: `http://127.0.0.1:${flakyPort}/hook`,
        templateMessage: 'RETRY TEST {{deviceId}}',
        context: { deviceId: 'TURB-001', sensorType: 'temperature', value: 91, threshold: 85 },
      },
      2
    );
    assert.strictEqual(retryRec.status, 'DELIVERED');
    assert.strictEqual(retryRec.retryAttempts, 1);
    assert.strictEqual(flakyCalls, 2);
    console.log('✅ [Test 3] PASS: dispatchWithRetry recovered after transient HTTP 500');

    // Test 4: Simulated internal domain stays fast & deterministic
    const simRec = await dispatchAlert({
      ruleName: 'Internal Mock Hook',
      actionType: 'webhook',
      target: 'https://safety.factory.internal/webhook',
      templateMessage: 'SIM {{deviceId}}',
      context: { deviceId: 'PUMP-002', sensorType: 'pressure', value: 64, threshold: 60 },
    });
    assert.strictEqual(simRec.status, 'DELIVERED');
    assert.strictEqual(simRec.details.deliveryMode, 'SIMULATED_INTERNAL');
    console.log('✅ [Test 4] PASS: Simulated internal webhook target handled cleanly');

    // Test 5: POST /api/alerts/test-dispatch end-to-end live webhook
    const testDispatch = await httpJson(port, 'POST', '/api/alerts/test-dispatch', {
      actionType: 'webhook',
      target: receiverUrl,
      templateMessage: 'MANUAL {{deviceId}}: {{value}}',
      context: { deviceId: 'COMP-003', sensorType: 'current', value: 35, threshold: 30 },
    });
    assert.strictEqual(testDispatch.status, 201);
    assert.strictEqual(testDispatch.data.record.details.httpStatus, 200);
    const stats = getDispatchStats();
    assert(stats.retries >= 1, 'Expected retry counter incremented');
    console.log('✅ [Test 5] PASS: /api/alerts/test-dispatch delivered live webhook & tracked retry stats');

    console.log('\n==============================================');
    console.log('Summary: 5/5 Week 4 Webhook tests passed! ✅');
    console.log('==============================================');
  } finally {
    flakyServer.close();
    wss.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('❌ Week 4 webhook test failed:', err);
  process.exit(1);
});
