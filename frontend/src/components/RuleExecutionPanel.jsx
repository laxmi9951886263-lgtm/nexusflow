import React, { useState } from 'react';
import { Play, Square, Zap, AlertTriangle, FolderOpen, X } from 'lucide-react';

// ═══════════════════════════════════════════════════════════════════════
// NexusFlow — Week 3 Live Rule Execution Panel
// Displays active compiled RxJS pipelines, saved rule switcher,
// live evaluation metrics, test event dispatch, and WebSocket alerts.
// ═══════════════════════════════════════════════════════════════════════

export default function RuleExecutionPanel({
  activePipelines = [],
  savedGraphs = [],
  selectedGraphId = '',
  liveAlerts = [],
  isRunning = false,
  onCompileAndRun,
  onStopPipeline,
  onDispatchTestEvent,
  onLoadSavedGraph,
}) {
  const [pickedId, setPickedId] = useState('');

  return (
    <aside style={styles.panel}>
      <div style={styles.header}>
        <span style={styles.title}>Live Rule Engine</span>
        <span
          style={{
            ...styles.statusBadge,
            color: isRunning ? '#34d399' : '#94a3b8',
            borderColor: isRunning ? 'rgba(52,211,153,0.35)' : '#1e293b',
            background: isRunning ? 'rgba(52,211,153,0.1)' : '#111827',
          }}
        >
          {isRunning ? 'ACTIVE' : 'IDLE'}
        </span>
      </div>

      <div style={styles.controls}>
        <button style={styles.runBtn} onClick={onCompileAndRun}>
          <Play size={13} /> Compile & Run
        </button>
        <button
          style={{ ...styles.stopBtn, opacity: isRunning ? 1 : 0.5 }}
          onClick={() => onStopPipeline?.()}
          disabled={!isRunning}
        >
          <Square size={12} /> Stop
        </button>
      </div>

      <button style={styles.testBtn} onClick={onDispatchTestEvent}>
        <Zap size={13} /> Send Test Spike Event
      </button>

      {/* Saved Rules Switcher */}
      <div style={styles.section}>
        <div style={styles.sectionLabel}>
          <FolderOpen size={12} /> Saved Rules ({savedGraphs.length})
        </div>
        {savedGraphs.length === 0 ? (
          <div style={styles.emptyText}>Save a flow graph to load it here.</div>
        ) : (
          <div style={styles.savedRow}>
            <select
              style={styles.select}
              value={pickedId || selectedGraphId || ''}
              onChange={(e) => setPickedId(e.target.value)}
            >
              <option value="" disabled>Select saved rule...</option>
              {savedGraphs.map((g) => {
                const id = g._id || g.id;
                return (
                  <option key={id} value={id}>
                    {g.name} ({g.nodes?.length || 0} nodes)
                  </option>
                );
              })}
            </select>
            <button
              style={styles.loadBtn}
              onClick={() => onLoadSavedGraph?.(pickedId || selectedGraphId)}
            >
              Load
            </button>
          </div>
        )}
      </div>

      {/* Active Pipelines List */}
      <div style={styles.section}>
        <div style={styles.sectionLabel}>Compiled Pipelines ({activePipelines.length})</div>
        {activePipelines.length === 0 ? (
          <div style={styles.emptyText}>No active RxJS pipelines running.</div>
        ) : (
          <div style={styles.list}>
            {activePipelines.map((pipe) => (
              <div key={pipe.graphId} style={styles.pipeCard}>
                <div style={styles.pipeTop}>
                  <div style={styles.pipeName}>{pipe.name}</div>
                  <button
                    style={styles.miniStopBtn}
                    title="Stop this pipeline"
                    onClick={() => onStopPipeline?.(pipe.graphId)}
                  >
                    <X size={11} />
                  </button>
                </div>
                <div style={styles.pipeStats}>
                  <span>Eval: <strong>{pipe.stats?.evaluatedCount ?? 0}</strong></span>
                  <span>Triggered: <strong style={{ color: '#f43f5e' }}>{pipe.stats?.triggeredCount ?? 0}</strong></span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Alerts Feed */}
      <div style={{ ...styles.section, flex: 1, minHeight: 0 }}>
        <div style={styles.sectionLabel}>
          <AlertTriangle size={12} color="#f43f5e" /> Live WebSocket Alerts ({liveAlerts.length})
        </div>
        <div style={styles.alertsScroll}>
          {liveAlerts.length === 0 ? (
            <div style={styles.emptyText}>Waiting for threshold triggers...</div>
          ) : (
            liveAlerts.slice(0, 12).map((a, idx) => (
              <div key={`${a.triggeredAt}-${idx}`} style={styles.alertCard}>
                <div style={styles.alertRow}>
                  <strong style={{ color: '#fca5a5' }}>{a.deviceId}</strong>
                  <span style={{ color: '#64748b', fontSize: 10 }}>
                    {a.triggeredAt ? new Date(a.triggeredAt).toLocaleTimeString() : ''}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: '#cbd5e1' }}>
                  {a.sensorType}: <strong style={{ color: '#f43f5e' }}>{a.value}</strong>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
}

const styles = {
  panel: {
    width: 270,
    background: '#0d1322',
    borderLeft: '1px solid #1e293b',
    padding: 14,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottom: '1px solid #1e293b',
  },
  title: { fontSize: 13, fontWeight: 700, color: '#f8fafc' },
  statusBadge: {
    fontSize: 10,
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: 10,
    border: '1px solid #1e293b',
  },
  controls: { display: 'flex', gap: 8 },
  runBtn: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    padding: '8px 10px',
    borderRadius: 7,
    border: 'none',
    background: '#10b981',
    color: '#06281e',
    fontSize: 12,
    fontWeight: 700,
    cursor: 'pointer',
  },
  stopBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: '8px 10px',
    borderRadius: 7,
    border: '1px solid #334155',
    background: '#1e293b',
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  testBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '7px 10px',
    borderRadius: 7,
    border: '1px solid rgba(245, 158, 11, 0.35)',
    background: 'rgba(245, 158, 11, 0.1)',
    color: '#fbbf24',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    marginTop: 4,
  },
  sectionLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 10,
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  emptyText: { fontSize: 11, color: '#64748b' },
  savedRow: { display: 'flex', gap: 6, alignItems: 'center' },
  select: {
    flex: 1,
    minWidth: 0,
    padding: '5px 7px',
    borderRadius: 6,
    background: '#111827',
    border: '1px solid #1e293b',
    color: '#e2e8f0',
    fontSize: 11,
    outline: 'none',
  },
  loadBtn: {
    padding: '5px 9px',
    borderRadius: 6,
    border: '1px solid #334155',
    background: '#1e293b',
    color: '#93c5fd',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
  },
  list: { display: 'flex', flexDirection: 'column', gap: 6 },
  pipeCard: {
    padding: '8px 10px',
    borderRadius: 8,
    background: '#111827',
    border: '1px solid #1e293b',
  },
  pipeTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  pipeName: { fontSize: 11, fontWeight: 700, color: '#e2e8f0' },
  miniStopBtn: {
    background: 'transparent',
    border: 'none',
    color: '#64748b',
    cursor: 'pointer',
    padding: 2,
    display: 'flex',
  },
  pipeStats: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 11,
    color: '#94a3b8',
  },
  alertsScroll: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    overflowY: 'auto',
    flex: 1,
  },
  alertCard: {
    padding: '7px 9px',
    borderRadius: 7,
    background: '#111827',
    border: '1px solid rgba(244, 63, 94, 0.25)',
  },
  alertRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: 11,
    marginBottom: 2,
  },
};
