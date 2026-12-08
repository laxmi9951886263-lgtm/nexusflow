// ═══════════════════════════════════════════════════════════════════════
// NexusFlow — Week 3 Live Rule Execution & WebSocket Integration Test
// Verifies incoming WebSocket telemetry -> RxJS pipeline evaluation ->
// real-time WebSocket alert broadcast + in-memory graph compilation.
// ═══════════════════════════════════════════════════════════════════════

const assert = require('assert');
const http = require('http');
const { WebSocket } = require('ws');
const { app, server, wss } = require('../src/index');

function httpRequest(port, method, path, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload),
            }
          : {},
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, data: raw });
          }
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function run() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║    NexusFlow — Week 3 Live WebSocket Execution Test      ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const receivedMessages = [];
  let ws;

  try {
    // 1. Connect WebSocket client (attach message listener before open)
    ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const waitForMessage = (predicate, timeoutMs = 2000) =>
      new Promise((resolve, reject) => {
        const existing = receivedMessages.find(predicate);
        if (existing) return resolve(existing);

        const timer = setTimeout(() => {
          reject(new Error(`Timed out waiting for WebSocket message after ${timeoutMs}ms`));
        }, timeoutMs);

        const onMsg = (raw) => {
          try {
            const parsed = JSON.parse(raw.toString());
            if (predicate(parsed)) {
              clearTimeout(timer);
              ws.off('message', onMsg);
              resolve(parsed);
            }
          } catch {}
        };
        ws.on('message', onMsg);
      });

    ws.on('message', (raw) => {
      try {
        receivedMessages.push(JSON.parse(raw.toString()));
      } catch {}
    });

    await new Promise((resolve, reject) => {
      ws.on('open', resolve);
      ws.on('error', reject);
    });

    await waitForMessage((m) => m.type === 'welcome');
    console.log('✅ [Test 1] PASS: WebSocket client connected and received welcome frame');

    // 2. Save visual graph via POST /api/graphs
    const graphPayload = {
      name: 'Week 3 Live WS Turbine Rule',
      nodes: [
        { id: 'w3-1', type: 'sensorSource', data: { deviceId: 'TURB-001', sensorType: 'temperature' } },
        { id: 'w3-2', type: 'mathOperation', data: { operation: 'movingAverage', param: 2 } },
        { id: 'w3-3', type: 'thresholdCheck', data: { operator: 'gt', threshold: 85, hysteresisDelta: 2 } },
        { id: 'w3-4', type: 'alertAction', data: { actionType: 'webhook', target: 'https://ops.local/hook', message: 'OVERHEAT {{deviceId}}: {{value}}' } },
      ],
      edges: [
        { id: 'e1', source: 'w3-1', target: 'w3-2' },
        { id: 'e2', source: 'w3-2', target: 'w3-3' },
        { id: 'e3', source: 'w3-3', sourceHandle: 'true', target: 'w3-4' },
      ],
    };

    const saveRes = await httpRequest(port, 'POST', '/api/graphs', graphPayload);
    assert.strictEqual(saveRes.status, 201, `Expected 201 from POST /api/graphs, got ${saveRes.status}`);
    const graphId = saveRes.data.graph._id || saveRes.data.graph.id;
    assert(graphId, 'Expected saved graph ID');
    console.log(`✅ [Test 2] PASS: Visual graph saved with ID ${graphId}`);

    // 3. Compile & activate graph by ID (no body, testing memory/DB lookup)
    const compileRes = await httpRequest(port, 'POST', `/api/execution/compile/${graphId}`);
    assert.strictEqual(compileRes.status, 200, `Expected 200 from compile, got ${compileRes.status}`);
    assert.strictEqual(compileRes.data.status, 'active');
    console.log('✅ [Test 3] PASS: Graph compiled into active RxJS pipeline via ID');

    // 4. Send normal telemetry over WebSocket -> should ack & broadcast, NO alert
    ws.send(JSON.stringify({
      type: 'telemetry',
      data: { deviceId: 'TURB-001', sensorType: 'temperature', value: 72.0, unit: '°C' },
    }));
    await waitForMessage((m) => m.type === 'ingest_ack' && m.value === 72);
    await new Promise((r) => setTimeout(r, 80));

    assert(
      !receivedMessages.some((m) => m.type === 'alert'),
      'Did not expect alert for normal 72°C reading'
    );
    console.log('✅ [Test 4] PASS: Normal WebSocket telemetry evaluated without false alert');

    // 5. Send overheat telemetry over WebSocket -> SMA(72, 102) = 87 > 85 -> triggers alert broadcast
    ws.send(JSON.stringify({
      type: 'telemetry',
      data: { deviceId: 'TURB-001', sensorType: 'temperature', value: 102.0, unit: '°C' },
    }));

    const alertMsg = await waitForMessage((m) => m.type === 'alert');
    assert(alertMsg, 'Expected real-time alert broadcast over WebSocket');
    assert.strictEqual(alertMsg.data.deviceId, 'TURB-001');
    assert.strictEqual(alertMsg.data.threshold, 85);
    assert(alertMsg.data.value > 85, `Expected SMA value > 85, got ${alertMsg.data.value}`);
    console.log(`✅ [Test 5] PASS: WebSocket spike triggered live alert broadcast (SMA=${alertMsg.data.value})`);

    // 6. Check /api/execution/active counters
    const activeRes = await httpRequest(port, 'GET', '/api/execution/active');
    assert.strictEqual(activeRes.status, 200);
    const pipe = activeRes.data.pipelines.find((p) => p.graphId === String(graphId));
    assert(pipe, 'Expected compiled pipeline in /api/execution/active');
    assert(pipe.stats.evaluatedCount >= 2, 'Expected evaluatedCount >= 2');
    assert(pipe.stats.triggeredCount >= 1, 'Expected triggeredCount >= 1');
    console.log('✅ [Test 6] PASS: Active pipeline stats tracked evaluations and triggers');

    // 7. Check /api/ingest/time-range rollup
    const rangeRes = await httpRequest(port, 'GET', '/api/ingest/time-range?deviceId=TURB-001&sensorType=temperature&minutes=30');
    assert.strictEqual(rangeRes.status, 200);
    assert(rangeRes.data.sensors.length === 1, 'Expected temperature rollup summary');
    assert.strictEqual(rangeRes.data.sensors[0].sampleCount, 2);
    assert.strictEqual(rangeRes.data.sensors[0].avgValue, 87);
    console.log('✅ [Test 7] PASS: Time-range rollup returned accurate avg/min/max stats');

    // 8. Verify GET /api/graphs returns saved graph and rule_state resets when temp recovers
    const graphsRes = await httpRequest(port, 'GET', '/api/graphs');
    assert.strictEqual(graphsRes.status, 200);
    assert(graphsRes.data.some((g) => (g._id || g.id) === String(graphId)), 'Expected saved graph in GET /api/graphs');

    ws.send(JSON.stringify({
      type: 'telemetry',
      data: { deviceId: 'TURB-001', sensorType: 'temperature', value: 50.0, unit: '°C' },
    }));
    const resetStateMsg = await waitForMessage((m) => m.type === 'rule_state' && m.data?.isTriggered === false && m.data?.transformedValue === 76);
    assert.strictEqual(resetStateMsg.data.nodeId, 'w3-3');
    console.log('✅ [Test 8] PASS: GET /api/graphs & rule_state recovery reset (SMA=76, isTriggered=false)');

    // 9. Stop pipeline
    const stopRes = await httpRequest(port, 'POST', `/api/execution/stop/${graphId}`);
    assert.strictEqual(stopRes.status, 200);
    assert.strictEqual(stopRes.data.status, 'stopped');
    console.log('✅ [Test 9] PASS: Pipeline stopped cleanly');

    console.log('\n==============================================');
    console.log('Summary: 9/9 Week 3 Live Execution tests passed! ✅');
    console.log('==============================================');
  } finally {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.close();
    }
    wss.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('❌ Week 3 test failed:', err);
  process.exit(1);
});
