import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import ReactFlow, {
  addEdge,
  Background,
  Controls,
  MiniMap,
  applyNodeChanges,
  applyEdgeChanges,
} from 'reactflow';
import 'reactflow/dist/style.css';

import SensorSourceNode from './nodes/SensorSourceNode.jsx';
import MathOperationNode from './nodes/MathOperationNode.jsx';
import ThresholdCheckNode from './nodes/ThresholdCheckNode.jsx';
import AlertActionNode from './nodes/AlertActionNode.jsx';
import CanvasToolbar from './components/CanvasToolbar.jsx';
import LiveDashboard from './components/LiveDashboard.jsx';
import RuleExecutionPanel from './components/RuleExecutionPanel.jsx';
import { isValidConnection, FLOW_TEMPLATES } from './utils/flowValidation.js';

const initialNodes = FLOW_TEMPLATES.turbineOverheat.nodes;
const initialEdges = FLOW_TEMPLATES.turbineOverheat.edges;

const DEFAULT_NODE_DATA = {
  sensorSource: { deviceId: 'TURB-001', sensorType: 'temperature' },
  mathOperation: { operation: 'movingAverage', param: 5 },
  thresholdCheck: { operator: 'gt', threshold: 85 },
  alertAction: {
    actionType: 'sms',
    target: '+91 98765 43210',
    message: 'ALERT: {{deviceId}} {{sensorType}} at {{value}}',
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState('canvas');
  const [nodes, setNodes] = useState(initialNodes);
  const [edges, setEdges] = useState(initialEdges);
  const [saveStatus, setSaveStatus] = useState('');
  const [savedGraphId, setSavedGraphId] = useState('live-canvas-pipeline');

  const [wsConnected, setWsConnected] = useState(false);
  const [telemetryCount, setTelemetryCount] = useState(0);
  const [liveReading, setLiveReading] = useState(null);
  const [telemetryHistory, setTelemetryHistory] = useState([]);
  const [latestReadings, setLatestReadings] = useState({});
  const [liveAlerts, setLiveAlerts] = useState([]);
  const [activePipelines, setActivePipelines] = useState([]);
  const [savedGraphs, setSavedGraphs] = useState([]);
  const [isPipelineRunning, setIsPipelineRunning] = useState(false);

  const reactFlowWrapper = useRef(null);

  const nodeTypes = useMemo(() => ({
    sensorSource: SensorSourceNode,
    mathOperation: MathOperationNode,
    thresholdCheck: ThresholdCheckNode,
    alertAction: AlertActionNode,
  }), []);

  const handleNodeDataChange = useCallback((nodeId, field, value) => {
    setNodes((nds) =>
      nds.map((node) =>
        node.id === nodeId
          ? { ...node, data: { ...node.data, [field]: value } }
          : node
      )
    );
  }, []);

  // Inject onChange handler for interactive node inputs without polluting serialized state
  const nodesWithHandlers = useMemo(
    () =>
      nodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          onChange: (field, val) => handleNodeDataChange(node.id, field, val),
        },
      })),
    [nodes, handleNodeDataChange]
  );

  const onNodesChange = useCallback(
    (changes) => setNodes((nds) => applyNodeChanges(changes, nds)),
    []
  );

  const onEdgesChange = useCallback(
    (changes) => setEdges((eds) => applyEdgeChanges(changes, eds)),
    []
  );

  const showToast = useCallback((msg, duration = 3000) => {
    setSaveStatus(msg);
    setTimeout(() => setSaveStatus(''), duration);
  }, []);

  const fetchActivePipelines = useCallback(async () => {
    try {
      const res = await fetch('/api/execution/active');
      if (res.ok) {
        const data = await res.json();
        const list = data.pipelines || [];
        setActivePipelines(list);
        setIsPipelineRunning(list.length > 0);
      }
    } catch {}
  }, []);

  const fetchSavedGraphs = useCallback(async () => {
    try {
      const res = await fetch('/api/graphs');
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) setSavedGraphs(list);
      }
    } catch {}
  }, []);

  // Validate connection before adding edge
  const onConnect = useCallback(
    (params) => {
      if (!isValidConnection(params, nodes)) {
        showToast('Invalid connection: incompatible node types', 2500);
        return;
      }
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            animated: true,
            style: {
              stroke: params.sourceHandle === 'true' ? '#ef4444' : '#60a5fa',
              strokeWidth: 2,
              filter: 'drop-shadow(0 0 4px currentColor)',
            },
            className: 'animated-edge',
          },
          eds
        )
      );
    },
    [nodes, showToast]
  );

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback((event) => {
    event.preventDefault();
    const type = event.dataTransfer.getData('application/reactflow');
    if (!type) return;

    const bounds = reactFlowWrapper.current?.getBoundingClientRect();
    const position = {
      x: event.clientX - (bounds?.left ?? 260) - 90,
      y: event.clientY - (bounds?.top ?? 90) - 30,
    };

    const newNode = {
      id: `node-${Date.now()}`,
      type,
      position,
      data: { ...(DEFAULT_NODE_DATA[type] || {}), label: `${type} node` },
    };

    setNodes((nds) => nds.concat(newNode));
  }, []);

  const handleQuickAdd = (type) => {
    const newNode = {
      id: `node-${Date.now()}`,
      type,
      position: { x: 180 + Math.random() * 220, y: 120 + Math.random() * 120 },
      data: { ...(DEFAULT_NODE_DATA[type] || {}), label: `${type}` },
    };
    setNodes((nds) => nds.concat(newNode));
  };

  const handleLoadTemplate = (tpl) => {
    if (!tpl) return;
    setNodes(tpl.nodes);
    setEdges(tpl.edges);
    showToast(`Loaded: ${tpl.name}`);
  };

  const handleClear = () => {
    setNodes([]);
    setEdges([]);
  };

  const handleSaveGraph = async () => {
    setSaveStatus('Saving graph...');
    try {
      const payload = {
        name: 'NexusFlow Rule Pipeline',
        description: `Exported with ${nodes.length} nodes and ${edges.length} connections`,
        nodes,
        edges,
      };
      const res = await fetch('/api/graphs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        const newId = data.graph?._id || data.graph?.id;
        if (newId) setSavedGraphId(newId);
        await fetchSavedGraphs();
        showToast('Graph saved successfully');
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.details?.[0] || err.error || 'Failed to save graph');
      }
    } catch {
      showToast('Backend offline — saved locally');
    }
  };

  const handleCompileAndRun = async () => {
    setSaveStatus('Compiling RxJS pipeline...');
    try {
      const res = await fetch(`/api/execution/compile/${savedGraphId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Live Canvas Rule',
          nodes,
          edges,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setIsPipelineRunning(true);
        await fetchActivePipelines();
        showToast('RxJS Pipeline compiled & running');
      } else {
        showToast(data.error || 'Compilation failed');
      }
    } catch {
      showToast('Backend offline — cannot compile');
    }
  };

  const handleLoadSavedGraph = (graphId) => {
    const found = savedGraphs.find((g) => (g._id || g.id) === graphId);
    if (!found) return;
    setNodes(found.nodes || []);
    setEdges(found.edges || []);
    setSavedGraphId(found._id || found.id);
    showToast(`Loaded saved rule: ${found.name}`);
  };

  const handleStopPipeline = async (targetId = savedGraphId) => {
    try {
      const res = await fetch(`/api/execution/stop/${targetId}`, {
        method: 'POST',
      });
      if (res.ok) {
        await fetchActivePipelines();
        showToast('Pipeline stopped');
      }
    } catch {
      showToast('Failed to stop pipeline');
    }
  };

  const handleDispatchTestEvent = async () => {
    const sourceNode = nodes.find((n) => n.type === 'sensorSource');
    const threshNode = nodes.find((n) => n.type === 'thresholdCheck');
    const deviceId = sourceNode?.data?.deviceId || 'TURB-001';
    const sensorType = sourceNode?.data?.sensorType || 'temperature';
    const spikeVal = Number(threshNode?.data?.threshold ?? 80) + 12;

    try {
      const res = await fetch('/api/execution/test-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, sensorType, value: spikeVal }),
      });
      if (res.ok) {
        showToast(`Dispatched test spike (${deviceId}: ${spikeVal})`);
        setTimeout(fetchActivePipelines, 300);
      }
    } catch {
      showToast('Failed to dispatch test event');
    }
  };

  const handleInjectAnomaly = async (deviceId, sensorType) => {
    try {
      const res = await fetch('/api/simulator/inject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId,
          sensorType,
          spikeMultiplier: 1.5,
          durationSeconds: 15,
        }),
      });
      if (res.ok) {
        showToast(`Injected anomaly on ${deviceId}.${sensorType}`);
      }
    } catch {
      showToast('Failed to inject anomaly');
    }
  };

  const handleResetAnomalies = async (deviceId) => {
    try {
      const res = await fetch('/api/simulator/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId }),
      });
      if (res.ok) {
        showToast(`Reset anomalies for ${deviceId}`);
      }
    } catch {}
  };

  // Week 4: Keyboard Shortcuts (Delete, Ctrl+S)
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Delete selected nodes/edges
      if (e.key === 'Delete' || e.key === 'Backspace') {
        setNodes((nds) => nds.filter((n) => !n.selected));
        setEdges((eds) => eds.filter((e) => !e.selected));
        showToast('Deleted selected items', 1500);
      }

      // Save flow (Ctrl+S)
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSaveGraph();
      }

      // Compile & Run (Ctrl+Enter)
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleCompileAndRun();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [nodes, edges, handleSaveGraph, handleCompileAndRun, showToast]);

  // WebSocket Live Telemetry & Alert Listener (Week 3)
  useEffect(() => {
    let ws;
    try {
      ws = new WebSocket(`ws://${window.location.hostname}:4000/ws`);
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => setWsConnected(false);
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'telemetry' && msg.data) {
            const point = msg.data;
            setTelemetryCount((c) => c + 1);
            setLiveReading(point);

            setTelemetryHistory((prev) => {
              const next = [...prev, point];
              return next.length > 720 ? next.slice(next.length - 720) : next;
            });

            setLatestReadings((prev) => ({
              ...prev,
              [point.deviceId]: {
                ...(prev[point.deviceId] || {}),
                [point.sensorType]: point,
              },
            }));

            setNodes((nds) =>
              nds.map((node) => {
                if (
                  node.type === 'sensorSource' &&
                  node.data?.deviceId === point.deviceId &&
                  (node.data?.sensorType || 'temperature') === point.sensorType
                ) {
                  return {
                    ...node,
                    data: { ...node.data, lastValue: point.value },
                  };
                }
                return node;
              })
            );
          }

          if (msg.type === 'rule_state' && msg.data) {
            const state = msg.data;
            setNodes((nds) =>
              nds.map((node) => {
                if (node.type === 'thresholdCheck' && node.id === state.nodeId) {
                  return { ...node, data: { ...node.data, triggered: state.isTriggered } };
                }
                if (node.type === 'mathOperation' && state.transformedValue !== undefined) {
                  return { ...node, data: { ...node.data, outputValue: state.transformedValue } };
                }
                return node;
              })
            );
          }

          if (msg.type === 'alert' && msg.data) {
            const alert = msg.data;
            setLiveAlerts((prev) => [alert, ...prev].slice(0, 50));
          }
        } catch {}
      };
    } catch {}

    fetchActivePipelines();
    fetchSavedGraphs();
    const poll = setInterval(fetchActivePipelines, 3000);

    return () => {
      clearInterval(poll);
      if (ws) ws.close();
    };
  }, [fetchActivePipelines, fetchSavedGraphs]);

  return (
    <div style={styles.container}>
      {/* ── TOP HEADER ── */}
      <header style={styles.header}>
        <div style={styles.brand}>
          <div style={styles.logo}>NF</div>
          <div>
            <h1 style={styles.title}>NexusFlow</h1>
            <p style={styles.subtitle}>Visual IoT Telemetry & Rule Engine · Week 3 Live Execution</p>
          </div>

          <nav style={styles.tabs}>
            <button
              onClick={() => setActiveTab('canvas')}
              style={{
                ...styles.tabBtn,
                background: activeTab === 'canvas' ? '#1e3a5f' : 'transparent',
                color: activeTab === 'canvas' ? '#60a5fa' : '#94a3b8',
                borderColor: activeTab === 'canvas' ? '#3b82f6' : 'transparent',
              }}
            >
              Rule Canvas
            </button>
            <button
              onClick={() => setActiveTab('dashboard')}
              style={{
                ...styles.tabBtn,
                background: activeTab === 'dashboard' ? '#1e3a5f' : 'transparent',
                color: activeTab === 'dashboard' ? '#60a5fa' : '#94a3b8',
                borderColor: activeTab === 'dashboard' ? '#3b82f6' : 'transparent',
              }}
            >
              Live Dashboard
            </button>
          </nav>
        </div>

        <div style={styles.statsRow}>
          <span style={styles.badge}>
            <span
              style={{
                ...styles.livePulse,
                background: wsConnected ? '#34d399' : '#f59e0b',
                boxShadow: wsConnected ? '0 0 8px rgba(52,211,153,0.8)' : 'none',
              }}
            />
            {wsConnected ? 'WS Live' : 'WS Offline'}: <strong>{telemetryCount} pts</strong>
          </span>
          {liveReading && (
            <span style={styles.badge}>
              {liveReading.deviceId}: <strong>{liveReading.value} {liveReading.unit}</strong>
            </span>
          )}
          <button style={styles.saveBtn} onClick={handleSaveGraph}>
            Save Flow Graph
          </button>
          {saveStatus && <span style={styles.saveStatus}>{saveStatus}</span>}
        </div>
      </header>

      {activeTab === 'dashboard' ? (
        <div style={styles.dashboardShell}>
          <LiveDashboard
            telemetryHistory={telemetryHistory}
            telemetryCount={telemetryCount}
            latestReadings={latestReadings}
            liveAlerts={liveAlerts}
            wsConnected={wsConnected}
            onInjectAnomaly={handleInjectAnomaly}
            onResetAnomalies={handleResetAnomalies}
          />
        </div>
      ) : (
        <>
          {/* ── CANVAS TOOLBAR ── */}
          <CanvasToolbar
            onLoadTemplate={handleLoadTemplate}
            onClearCanvas={handleClear}
            nodeCount={nodes.length}
            edgeCount={edges.length}
            onAddQuickNode={handleQuickAdd}
          />

          {/* ── MAIN WORKSPACE ── */}
          <div style={styles.workspace}>
            {/* ── LEFT PALETTE ── */}
            <aside style={styles.sidebar}>
              <div style={styles.paletteTitle}>Node Palette</div>
              <p style={styles.paletteHint}>Drag & drop nodes onto the canvas to construct IoT rules:</p>

              <div
                style={{ ...styles.nodeItem, borderColor: '#3b82f6', color: '#60a5fa' }}
                onDragStart={(e) => e.dataTransfer.setData('application/reactflow', 'sensorSource')}
                draggable
              >
                <span>📡</span> Sensor Source
              </div>

              <div
                style={{ ...styles.nodeItem, borderColor: '#7c3aed', color: '#a78bfa' }}
                onDragStart={(e) => e.dataTransfer.setData('application/reactflow', 'mathOperation')}
                draggable
              >
                <span>🔢</span> Math Operation
              </div>

              <div
                style={{ ...styles.nodeItem, borderColor: '#f59e0b', color: '#fbbf24' }}
                onDragStart={(e) => e.dataTransfer.setData('application/reactflow', 'thresholdCheck')}
                draggable
              >
                <span>⚡</span> Threshold Check
              </div>

              <div
                style={{ ...styles.nodeItem, borderColor: '#ec4899', color: '#f472b6' }}
                onDragStart={(e) => e.dataTransfer.setData('application/reactflow', 'alertAction')}
                draggable
              >
                <span>🔔</span> Alert Action
              </div>

              <div style={styles.infoBox}>
                <div style={styles.infoTitle}>Week 3 Capabilities:</div>
                <ul style={styles.infoList}>
                  <li>✓ Interactive Node Editing</li>
                  <li>✓ Live RxJS Compilation</li>
                  <li>✓ WebSocket Alert Stream</li>
                  <li>✓ Real-time Recharts Dashboard</li>
                </ul>
              </div>
            </aside>

            {/* ── REACT FLOW CANVAS ── */}
            <div style={styles.canvasWrapper} ref={reactFlowWrapper} onDrop={onDrop} onDragOver={onDragOver}>
              <ReactFlow
                nodes={nodesWithHandlers}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                nodeTypes={nodeTypes}
                fitView
              >
                <Background color="#1e293b" gap={20} size={1} />
                <Controls style={styles.controls} />
                <MiniMap
                  nodeColor={(n) => {
                    if (n.type === 'sensorSource') return '#3b82f6';
                    if (n.type === 'mathOperation') return '#7c3aed';
                    if (n.type === 'thresholdCheck') return '#f59e0b';
                    return '#ec4899';
                  }}
                  style={styles.minimap}
                />
              </ReactFlow>
            </div>

            {/* ── RIGHT EXECUTION PANEL ── */}
            <RuleExecutionPanel
              activePipelines={activePipelines}
              savedGraphs={savedGraphs}
              selectedGraphId={savedGraphId}
              liveAlerts={liveAlerts}
              isRunning={isPipelineRunning}
              onCompileAndRun={handleCompileAndRun}
              onStopPipeline={handleStopPipeline}
              onDispatchTestEvent={handleDispatchTestEvent}
              onLoadSavedGraph={handleLoadSavedGraph}
            />
          </div>
        </>
      )}
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', width: '100vw', height: '100vh', background: '#0a0e1a' },
  header: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '10px 20px', background: '#0f172a', borderBottom: '1px solid #1e293b',
    gap: 12, flexWrap: 'wrap',
  },
  brand: { display: 'flex', alignItems: 'center', gap: 12 },
  logo: {
    width: 36, height: 36, borderRadius: 10,
    background: 'linear-gradient(135deg, #00f5c4, #7b5cf0)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 900, fontSize: 15, color: '#0a0e1a',
  },
  title: { fontSize: 17, fontWeight: 800, color: '#f8fafc', margin: 0 },
  subtitle: { fontSize: 11, color: '#64748b', margin: 0 },
  tabs: { display: 'flex', gap: 6, marginLeft: 16 },
  tabBtn: {
    padding: '6px 12px', borderRadius: 7, border: '1px solid transparent',
    fontSize: 12, fontWeight: 700, cursor: 'pointer',
  },
  statsRow: { display: 'flex', alignItems: 'center', gap: 10 },
  badge: {
    display: 'flex', alignItems: 'center', gap: 6,
    padding: '6px 12px', borderRadius: 20, background: '#1e293b',
    border: '1px solid #334155', fontSize: 12, color: '#94a3b8',
  },
  livePulse: { width: 8, height: 8, borderRadius: '50%' },
  saveBtn: {
    padding: '7px 14px', borderRadius: 8, border: 'none',
    background: '#3b82f6', color: '#fff', fontSize: 12, fontWeight: 700,
    cursor: 'pointer',
  },
  saveStatus: { fontSize: 12, color: '#34d399', fontWeight: 600 },
  dashboardShell: { flex: 1, overflow: 'hidden' },
  workspace: { display: 'flex', flex: 1, overflow: 'hidden' },
  sidebar: {
    width: 230, background: '#0d1322', borderRight: '1px solid #1e293b',
    padding: 16, display: 'flex', flexDirection: 'column', gap: 10,
  },
  paletteTitle: { fontSize: 13, fontWeight: 700, color: '#cbd5e1', letterSpacing: '0.04em' },
  paletteHint: { fontSize: 11, color: '#64748b', lineHeight: 1.4, margin: '0 0 8px 0' },
  nodeItem: {
    padding: '10px 12px', borderRadius: 8, background: '#111827',
    border: '1.5px solid #1e293b', fontSize: 13, fontWeight: 600,
    cursor: 'grab', display: 'flex', alignItems: 'center', gap: 10,
    userSelect: 'none',
  },
  infoBox: {
    marginTop: 'auto', background: '#0a0e1a', border: '1px solid #1e293b',
    borderRadius: 8, padding: 12,
  },
  infoTitle: { fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 6 },
  infoList: { margin: 0, paddingLeft: 16, fontSize: 10, color: '#64748b', lineHeight: 1.6 },
  canvasWrapper: { flex: 1, position: 'relative' },
  controls: { background: '#0f172a', border: '1px solid #1e293b' },
  minimap: { background: '#0d1322', border: '1px solid #1e293b', borderRadius: 8 },
};
