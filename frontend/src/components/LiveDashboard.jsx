import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine,
} from 'recharts';
import { Activity, AlertTriangle, Radio, RefreshCw, RotateCcw, Zap } from 'lucide-react';

// ═══════════════════════════════════════════════════════════════════════
// NexusFlow — Week 3 Live Telemetry Dashboard (Recharts + WebSocket)
// Subscribes to live WebSocket telemetry and alert streams to visualize
// real-time machine metrics, rolling averages, and triggered rule alerts.
// ═══════════════════════════════════════════════════════════════════════

const DEVICE_CONFIGS = {
  'TURB-001': {
    name: 'Main Turbine A',
    location: 'Floor 1 · Powerhouse',
    color: '#38bdf8',
    sensors: [
      { key: 'temperature', name: 'Temperature', unit: '°C', threshold: 85, color: '#f43f5e' },
      { key: 'rpm', name: 'Speed', unit: 'RPM', threshold: 3800, color: '#fbbf24' },
      { key: 'vibration', name: 'Vibration', unit: 'mm/s', threshold: 4.5, color: '#a855f7' },
    ],
  },
  'PUMP-002': {
    name: 'Coolant Pump B',
    location: 'Floor 1 · Cooling Bay',
    color: '#06b6d4',
    sensors: [
      { key: 'pressure', name: 'Pressure', unit: 'PSI', threshold: 60, color: '#06b6d4' },
      { key: 'flow_rate', name: 'Flow Rate', unit: 'L/min', threshold: 150, color: '#34d399' },
      { key: 'temperature', name: 'Temperature', unit: '°C', threshold: 50, color: '#f97316' },
    ],
  },
  'COMP-003': {
    name: 'Air Compressor C',
    location: 'Floor 2 · Pneumatics',
    color: '#a78bfa',
    sensors: [
      { key: 'pressure', name: 'Pressure', unit: 'bar', threshold: 11, color: '#a78bfa' },
      { key: 'current', name: 'Current', unit: 'A', threshold: 30, color: '#eab308' },
      { key: 'temperature', name: 'Temperature', unit: '°C', threshold: 70, color: '#ef4444' },
    ],
  },
  'BOIL-004': {
    name: 'Steam Boiler D',
    location: 'Basement · Thermal Plant',
    color: '#f97316',
    sensors: [
      { key: 'temperature', name: 'Temperature', unit: '°C', threshold: 210, color: '#ef4444' },
      { key: 'pressure', name: 'Pressure', unit: 'bar', threshold: 16, color: '#f59e0b' },
      { key: 'gas_level', name: 'Gas Level', unit: 'ppm', threshold: 30, color: '#ec4899' },
    ],
  },
};

export default function LiveDashboard({
  telemetryHistory = [],
  telemetryCount = 0,
  latestReadings = {},
  liveAlerts = [],
  wsConnected = false,
  onInjectAnomaly,
  onResetAnomalies,
}) {
  const [selectedDevice, setSelectedDevice] = useState('TURB-001');
  const [selectedSensor, setSelectedSensor] = useState('temperature');
  const [pointWindow, setPointWindow] = useState(30);
  const [smaWindow, setSmaWindow] = useState(5);
  const [timeRangeSummary, setTimeRangeSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  const activeDevice = DEVICE_CONFIGS[selectedDevice] || DEVICE_CONFIGS['TURB-001'];
  const activeSensorConfig =
    activeDevice.sensors.find((s) => s.key === selectedSensor) || activeDevice.sensors[0];

  const fetchTimeRangeSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const res = await fetch(
        `/api/ingest/time-range?deviceId=${encodeURIComponent(selectedDevice)}&sensorType=${encodeURIComponent(selectedSensor)}&minutes=30`
      );
      if (res.ok) {
        const data = await res.json();
        setTimeRangeSummary(data.sensors?.[0] || null);
      }
    } catch {}
    setLoadingSummary(false);
  }, [selectedDevice, selectedSensor]);

  useEffect(() => {
    fetchTimeRangeSummary();
  }, [fetchTimeRangeSummary]);

  const chartData = useMemo(() => {
    const filtered = telemetryHistory
      .filter((pt) => pt.deviceId === selectedDevice && pt.sensorType === selectedSensor)
      .slice(-pointWindow);

    return filtered.map((pt, idx) => {
      const windowSlice = filtered.slice(Math.max(0, idx - (smaWindow - 1)), idx + 1);
      const sma =
        windowSlice.reduce((sum, item) => sum + Number(item.value || 0), 0) / windowSlice.length;

      return {
        time: pt.timestamp ? new Date(pt.timestamp).toLocaleTimeString() : `#${idx + 1}`,
        value: Number(pt.value),
        sma: parseFloat(sma.toFixed(2)),
      };
    });
  }, [telemetryHistory, selectedDevice, selectedSensor, pointWindow, smaWindow]);

  const stats = useMemo(() => {
    if (chartData.length === 0) {
      return { current: '--', min: '--', max: '--', avg: '--' };
    }
    const values = chartData.map((d) => d.value);
    const total = values.reduce((acc, v) => acc + v, 0);
    return {
      current: values[values.length - 1],
      min: Math.min(...values).toFixed(2),
      max: Math.max(...values).toFixed(2),
      avg: (total / values.length).toFixed(2),
    };
  }, [chartData]);

  const isOverThreshold =
    typeof stats.current === 'number' && stats.current > activeSensorConfig.threshold;

  return (
    <div style={styles.container}>
      {/* ── DEVICE OVERVIEW CARDS ── */}
      <div style={styles.deviceGrid}>
        {Object.entries(DEVICE_CONFIGS).map(([devId, dev]) => {
          const isSelected = selectedDevice === devId;
          return (
            <div
              key={devId}
              onClick={() => {
                setSelectedDevice(devId);
                setSelectedSensor(dev.sensors[0].key);
              }}
              style={{
                ...styles.deviceCard,
                borderColor: isSelected ? dev.color : '#1e293b',
                background: isSelected ? 'rgba(30, 41, 59, 0.75)' : '#0f172a',
              }}
            >
              <div style={styles.cardHeader}>
                <Activity size={16} color={dev.color} />
                <div>
                  <div style={styles.deviceName}>{dev.name}</div>
                  <div style={styles.deviceSub}>{devId} · {dev.location}</div>
                </div>
                <span style={styles.onlinePill}>
                  <span style={{ ...styles.pulseDot, background: wsConnected ? '#34d399' : '#f59e0b' }} />
                  {wsConnected ? 'LIVE' : 'WAITING'}
                </span>
              </div>

              <div style={styles.sensorList}>
                {dev.sensors.map((s) => {
                  const reading = latestReadings[devId]?.[s.key];
                  const val = reading?.value ?? '--';
                  const high = typeof val === 'number' && val > s.threshold;
                  return (
                    <div key={s.key} style={styles.sensorRow}>
                      <span style={{ color: '#94a3b8' }}>{s.name}</span>
                      <strong style={{ color: high ? '#f43f5e' : '#e2e8f0' }}>
                        {val} {s.unit}
                      </strong>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── MAIN STREAM + ALERTS SPLIT ── */}
      <div style={styles.mainSplit}>
        {/* Recharts Stream Panel */}
        <div style={styles.chartCard}>
          <div style={styles.chartTop}>
            <div>
              <h2 style={styles.chartTitle}>
                {activeDevice.name} — {activeSensorConfig.name} Stream
              </h2>
              <p style={styles.chartSub}>
                Real-time WebSocket stream ({selectedDevice}.{selectedSensor}) · Last {pointWindow} pts · {smaWindow}-pt SMA
              </p>
            </div>

            <div style={styles.controlsCluster}>
              <div style={styles.sensorTabs}>
                {activeDevice.sensors.map((s) => (
                  <button
                    key={s.key}
                    onClick={() => setSelectedSensor(s.key)}
                    style={{
                      ...styles.sensorBtn,
                      background: selectedSensor === s.key ? '#1e3a5f' : '#111827',
                      color: selectedSensor === s.key ? '#60a5fa' : '#94a3b8',
                      borderColor: selectedSensor === s.key ? '#3b82f6' : '#1e293b',
                    }}
                  >
                    {s.name} ({s.unit})
                  </button>
                ))}
              </div>

              <div style={styles.windowSelectors}>
                <span style={styles.windowLabel}>Window:</span>
                {[15, 30, 60].map((w) => (
                  <button
                    key={w}
                    onClick={() => setPointWindow(w)}
                    style={{
                      ...styles.windowBtn,
                      background: pointWindow === w ? '#0f766e' : '#111827',
                      color: pointWindow === w ? '#ccfbf1' : '#94a3b8',
                      borderColor: pointWindow === w ? '#14b8a6' : '#1e293b',
                    }}
                  >
                    {w}p
                  </button>
                ))}
                <span style={{ ...styles.windowLabel, marginLeft: 6 }}>SMA:</span>
                {[3, 5, 10].map((s) => (
                  <button
                    key={s}
                    onClick={() => setSmaWindow(s)}
                    style={{
                      ...styles.windowBtn,
                      background: smaWindow === s ? '#4c1d95' : '#111827',
                      color: smaWindow === s ? '#ede9fe' : '#94a3b8',
                      borderColor: smaWindow === s ? '#8b5cf6' : '#1e293b',
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={styles.metricsRow}>
            <div style={styles.metricItem}>
              <span style={styles.metricLabel}>Current</span>
              <span style={{ ...styles.metricValue, color: isOverThreshold ? '#f43f5e' : '#38bdf8' }}>
                {stats.current} {activeSensorConfig.unit}
              </span>
            </div>
            <div style={styles.metricItem}>
              <span style={styles.metricLabel}>Threshold</span>
              <span style={{ ...styles.metricValue, color: '#fbbf24' }}>
                {activeSensorConfig.threshold} {activeSensorConfig.unit}
              </span>
            </div>
            <div style={styles.metricItem}>
              <span style={styles.metricLabel}>Min</span>
              <span style={styles.metricValue}>{stats.min}</span>
            </div>
            <div style={styles.metricItem}>
              <span style={styles.metricLabel}>Max</span>
              <span style={styles.metricValue}>{stats.max}</span>
            </div>
            <div style={styles.metricItem}>
              <span style={styles.metricLabel}>Avg</span>
              <span style={styles.metricValue}>{stats.avg}</span>
            </div>
            <div style={styles.metricItem}>
              <span style={styles.metricLabel}>Stream Points</span>
              <span style={{ ...styles.metricValue, color: '#34d399' }}>
                {telemetryCount.toLocaleString()}
              </span>
            </div>

            <div style={styles.actionGroup}>
              <button
                style={styles.injectBtn}
                onClick={() => onInjectAnomaly?.(selectedDevice, selectedSensor)}
              >
                <Zap size={13} /> Inject Spike
              </button>
              <button
                style={styles.resetBtn}
                onClick={() => onResetAnomalies?.(selectedDevice)}
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>
          </div>

          <div style={styles.chartArea}>
            {chartData.length === 0 ? (
              <div style={styles.emptyChart}>
                <Radio size={18} color="#64748b" />
                <span>Waiting for live WebSocket telemetry for {selectedDevice}.{selectedSensor}...</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData} margin={{ top: 12, right: 24, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11 }} domain={['auto', 'auto']} />
                  <Tooltip
                    contentStyle={{
                      background: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: 8,
                      color: '#f8fafc',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine
                    y={activeSensorConfig.threshold}
                    stroke="#f43f5e"
                    strokeDasharray="4 4"
                    strokeWidth={2}
                    label={{
                      value: `Limit: ${activeSensorConfig.threshold} ${activeSensorConfig.unit}`,
                      fill: '#f43f5e',
                      fontSize: 11,
                      position: 'top',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    name={`Raw (${activeSensorConfig.unit})`}
                    stroke={activeSensorConfig.color}
                    strokeWidth={2.5}
                    dot={{ r: 2.5 }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="sma"
                    name={`${smaWindow}-Pt Moving Avg`}
                    stroke="#34d399"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          <div style={styles.rollupBar}>
            <span style={styles.rollupTitle}>30m Backend Rollup ({selectedDevice}.{selectedSensor}):</span>
            {timeRangeSummary ? (
              <div style={styles.rollupStats}>
                <span>Samples: <strong>{timeRangeSummary.sampleCount}</strong></span>
                <span>Avg: <strong>{Number(timeRangeSummary.avgValue).toFixed(2)} {activeSensorConfig.unit}</strong></span>
                <span>Min: <strong>{timeRangeSummary.minValue}</strong></span>
                <span>Max: <strong>{timeRangeSummary.maxValue}</strong></span>
              </div>
            ) : (
              <span style={styles.rollupEmpty}>No backend samples recorded in the last 30m yet.</span>
            )}
            <button style={styles.refreshBtn} onClick={fetchTimeRangeSummary} disabled={loadingSummary}>
              <RefreshCw size={12} /> {loadingSummary ? 'Loading...' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Live Rule Alerts Panel */}
        <div style={styles.alertsCard}>
          <div style={styles.alertsHeader}>
            <AlertTriangle size={15} color="#f43f5e" />
            <span style={styles.alertsTitle}>Live RxJS Rule Alerts</span>
            <span style={styles.alertCount}>{liveAlerts.length}</span>
          </div>

          <div style={styles.alertsList}>
            {liveAlerts.length === 0 ? (
              <div style={styles.emptyAlerts}>
                No alerts triggered yet. Compile a rule pipeline on the canvas and click &ldquo;Inject Spike&rdquo; to test live evaluation.
              </div>
            ) : (
              liveAlerts.map((alert, idx) => (
                <div key={`${alert.triggeredAt}-${idx}`} style={styles.alertItem}>
                  <div style={styles.alertTop}>
                    <span style={styles.alertRule}>{alert.ruleName || 'Compiled Rule'}</span>
                    <span style={styles.alertTime}>
                      {alert.triggeredAt ? new Date(alert.triggeredAt).toLocaleTimeString() : 'now'}
                    </span>
                  </div>
                  <div style={styles.alertBody}>
                    <strong>{alert.deviceId}</strong> · {alert.sensorType}:{' '}
                    <span style={{ color: '#f43f5e', fontWeight: 700 }}>{alert.value}</span>
                    {alert.threshold !== undefined && (
                      <span style={{ color: '#64748b' }}> (limit {alert.threshold})</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    padding: 20,
    background: '#0a0e1a',
    height: '100%',
    overflowY: 'auto',
  },
  deviceGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: 12,
  },
  deviceCard: {
    padding: 14,
    borderRadius: 10,
    border: '1px solid #1e293b',
    cursor: 'pointer',
    transition: 'border-color 0.15s ease',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  deviceName: { fontSize: 13, fontWeight: 700, color: '#f8fafc' },
  deviceSub: { fontSize: 10, color: '#64748b' },
  onlinePill: {
    marginLeft: 'auto',
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 9,
    fontWeight: 700,
    color: '#94a3b8',
    background: '#111827',
    padding: '3px 8px',
    borderRadius: 12,
    border: '1px solid #1e293b',
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
  },
  sensorList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    fontSize: 11,
    borderTop: '1px solid #1e293b',
    paddingTop: 8,
  },
  sensorRow: {
    display: 'flex',
    justifyContent: 'space-between',
  },
  mainSplit: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 2.3fr) minmax(260px, 1fr)',
    gap: 14,
    alignItems: 'stretch',
  },
  chartCard: {
    background: '#0d1322',
    border: '1px solid #1e293b',
    borderRadius: 12,
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  chartTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  chartTitle: { fontSize: 15, fontWeight: 700, color: '#f8fafc', margin: 0 },
  chartSub: { fontSize: 11, color: '#64748b', margin: '2px 0 0 0' },
  sensorTabs: { display: 'flex', gap: 6, flexWrap: 'wrap' },
  controlsCluster: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 },
  windowSelectors: { display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  windowLabel: { fontSize: 10, color: '#64748b', fontWeight: 600, textTransform: 'uppercase' },
  windowBtn: {
    padding: '3px 8px',
    borderRadius: 5,
    border: '1px solid #1e293b',
    fontSize: 10,
    fontWeight: 700,
    cursor: 'pointer',
  },
  sensorBtn: {
    padding: '5px 10px',
    borderRadius: 6,
    border: '1px solid #1e293b',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
  },
  metricsRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    flexWrap: 'wrap',
    padding: '10px 12px',
    background: '#080d1a',
    border: '1px solid #1e293b',
    borderRadius: 8,
  },
  metricItem: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 72 },
  metricLabel: { fontSize: 10, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 },
  metricValue: { fontSize: 14, fontWeight: 700, color: '#f8fafc' },
  actionGroup: { marginLeft: 'auto', display: 'flex', gap: 8 },
  injectBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    padding: '7px 12px',
    borderRadius: 6,
    border: 'none',
    background: '#ef4444',
    color: '#fff',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
  },
  resetBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    padding: '7px 10px',
    borderRadius: 6,
    border: '1px solid #334155',
    background: '#1e293b',
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
  },
  chartArea: { width: '100%', minHeight: 300 },
  rollupBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
    padding: '8px 12px',
    borderRadius: 8,
    background: '#080d1a',
    border: '1px solid #1e293b',
    fontSize: 11,
  },
  rollupTitle: { color: '#94a3b8', fontWeight: 700 },
  rollupStats: { display: 'flex', gap: 14, color: '#cbd5e1', flexWrap: 'wrap' },
  rollupEmpty: { color: '#64748b' },
  refreshBtn: {
    marginLeft: 'auto',
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    padding: '4px 10px',
    borderRadius: 6,
    border: '1px solid #334155',
    background: '#111827',
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
  },
  emptyChart: {
    height: 290,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    color: '#64748b',
    fontSize: 12,
  },
  alertsCard: {
    background: '#0d1322',
    border: '1px solid #1e293b',
    borderRadius: 12,
    padding: 14,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    maxHeight: 455,
  },
  alertsHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 8,
    borderBottom: '1px solid #1e293b',
  },
  alertsTitle: { fontSize: 13, fontWeight: 700, color: '#f8fafc' },
  alertCount: {
    marginLeft: 'auto',
    fontSize: 11,
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: 10,
    background: 'rgba(244, 63, 94, 0.15)',
    color: '#f43f5e',
  },
  alertsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    overflowY: 'auto',
    flex: 1,
  },
  emptyAlerts: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 1.5,
    padding: '16px 4px',
  },
  alertItem: {
    padding: '9px 10px',
    borderRadius: 8,
    background: '#111827',
    border: '1px solid rgba(244, 63, 94, 0.3)',
  },
  alertTop: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 11,
    marginBottom: 4,
  },
  alertRule: { fontWeight: 700, color: '#fca5a5' },
  alertTime: { color: '#64748b', fontSize: 10 },
  alertBody: { fontSize: 12, color: '#cbd5e1' },
};
