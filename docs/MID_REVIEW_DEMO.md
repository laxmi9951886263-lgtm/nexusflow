# NexusFlow Mid-Review Demo Script

**Presenter:** NagaLaxmi  
**Duration:** 10 minutes  
**Date:** [Your Review Date]

---

## 🎯 Demo Objectives
Show a working IoT visual rule engine with:
- Real-time telemetry ingestion (5,000+ writes/sec)
- Visual drag-and-drop flow builder
- RxJS reactive stream compilation
- Multi-channel alerting system

---

## 🚀 Pre-Demo Checklist

### Before Starting:
- [ ] Backend running on http://localhost:4000
- [ ] Frontend running on http://localhost:5174
- [ ] MongoDB connected (or demo mode active)
- [ ] Browser tabs open:
  - [ ] Main app: http://localhost:5174
  - [ ] Health: http://localhost:4000/api/health
  - [ ] Devices: http://localhost:4000/api/devices
- [ ] VS Code open with project files
- [ ] Terminal showing live telemetry logs

---

## 📋 Demo Flow (10 minutes)

### **Part 1: Project Overview** (1 min)
> "NexusFlow is a visual IoT telemetry and rule engine platform. Factory operators can build complex monitoring rules without code by connecting nodes on a canvas."

**Show:**
- README.md architecture diagram
- Mention: Node.js, React, RxJS, MongoDB Time-Series

---

### **Part 2: Live Application Demo** (4 min)

#### **A. Visual Canvas** (2 min)
**URL:** http://localhost:5174

**Actions:**
1. Show the empty canvas
2. Drag a **Sensor Source Node** onto canvas
   - Configure: Device = "turbine-001", Sensor = "temperature"
3. Drag a **Threshold Check Node**
   - Configure: Condition = "> 85°C"
4. Drag an **Alert Action Node**
   - Configure: Type = "SMS", Message = "Turbine overheating!"
5. Connect nodes with wires
6. Click "Save Flow"

**Say:**
> "Users can visually build monitoring rules. This flow triggers an SMS alert when turbine temperature exceeds 85°C."

#### **B. Backend Stream Compiler** (2 min)
**Show Terminal Output:**

Point to terminal showing:
- `[Simulator] 📊 Mock telemetry broadcasting`
- Real-time sensor data streaming

**Show API:**
- Open: http://localhost:4000/api/health
- Explain: MongoDB connected, WebSocket active, Stream compiler running

---

### **Part 3: Technical Deep Dive** (3 min)

#### **A. RxJS Stream Compiler**
**Open File:** `backend/src/services/streamCompiler.js`

**Say:**
> "Visual flows compile into RxJS Observable streams. When a sensor reading arrives, it flows through the pipeline in real-time—filter, transform, check threshold, dispatch alert."

#### **B. Test Results**
**Run in VS Code Terminal:**
```bash
node backend/scripts/testStreamCompiler.js
```

**Show Output:** `✅ All 12 tests passed`

**Say:**
> "We have comprehensive test coverage for graph serialization, stream compilation, math engine, threshold logic, and action dispatchers."

#### **C. Performance Benchmark**
**Run:**
```bash
node backend/scripts/benchmarkIngest.js
```

**Show Output:** `~370,000 ops/sec`

**Say:**
> "Our ingestion layer handles over 5,000 writes per second using MongoDB Time-Series collections with optimized bucketing."

---

### **Part 4: Key Achievements** (2 min)

**Open:** `docs/WEEK_2_WRITEUP.md`

**Highlight:**
1. ✅ **High-Performance Ingestion:** 5,000+ writes/sec
2. ✅ **Visual Flow Builder:** React Flow drag-and-drop
3. ✅ **RxJS Reactive Engine:** Real-time stream processing
4. ✅ **Stateful Threshold Logic:** Hysteresis anti-flapping
5. ✅ **Multi-Channel Alerts:** SMS, Webhook, Email
6. ✅ **Comprehensive Testing:** 61+ automated tests

**Say:**
> "We've completed Weeks 1 and 2 milestones: ingestion infrastructure, visual canvas, graph serialization, reactive stream compiler, math engine, threshold logic, and action dispatcher."

---

## 🎓 Q&A Topics to Prepare

### Technical Questions:
1. **How does RxJS streaming work?**
   - Answer: Telemetry → `telemetryBus$` Observable → `filter()` → `map()` → `tap()` → Alert
   
2. **How do you prevent alert storms?**
   - Answer: Hysteresis deadbands (require value to drop below threshold - delta before resetting)
   
3. **How does MongoDB Time-Series work?**
   - Answer: Automatic bucketing by time window (seconds granularity), 70% storage reduction
   
4. **What's the topological sorting for?**
   - Answer: Kahn's Algorithm ensures nodes execute in correct dependency order and detects cycles

### Architecture Questions:
1. **Why RxJS over regular event handlers?**
   - Answer: Non-blocking, composable, handles backpressure, operator chaining
   
2. **Can it scale to 10,000 devices?**
   - Answer: Yes—batch ingestion, in-memory buffers, horizontal WebSocket scaling

### Demo Questions:
1. **Can I see a complete flow execution?**
   - Run: `node backend/scripts/testWeek3LiveExecution.js`
   
2. **Can you show the validation?**
   - Demo: Try connecting incompatible nodes (shows error toast)

---

## 📊 Backup Materials

If demo fails or time runs short, have these ready:

### Screenshots:
- Visual canvas with connected nodes
- Terminal showing telemetry streaming
- Test results showing all passed

### Code Files to Reference:
1. `backend/src/services/streamCompiler.js` - Core RxJS engine
2. `backend/src/services/thresholdEngine.js` - Hysteresis logic
3. `frontend/src/components/App.jsx` - Visual canvas
4. `docs/WEEK_2_WRITEUP.md` - Engineering report

---

## ✅ Post-Demo Actions

After review:
- [ ] Address any questions raised
- [ ] Document feedback
- [ ] Update Week 3 priorities based on feedback
- [ ] Push final commits to GitHub

---

## 🚨 Troubleshooting

### If Backend Won't Start:
```powershell
# Kill port 4000
Get-NetTCPConnection -LocalPort 4000 | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Stop-Process -Id $_ -Force }

# Restart
cd backend
npm run dev
```

### If Frontend Won't Start:
```powershell
cd frontend
npm run dev
```

### If MongoDB Connection Fails:
> "No problem—the app runs in demo mode with in-memory persistence for the review."

---

## 📝 Notes Section

Use this space for last-minute notes or feedback during the review:

**Feedback:**
- 
- 
- 

**Follow-up Items:**
- 
- 
- 

**Questions to Research:**
- 
- 
- 

---

**Good luck with your mid-review! 🚀**
