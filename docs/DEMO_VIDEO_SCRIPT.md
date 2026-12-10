# NexusFlow Demo Video Script

**Duration:** 5-7 minutes  
**Format:** Screen recording + voiceover  
**Resolution:** 1920x1080 (Full HD)

---

## 🎬 Scene-by-Scene Script

### **SCENE 1: Title & Introduction (30 seconds)**

**Visual:**
- Show: Project folder in VS Code
- Display: README.md with project title

**Script:**
> "Hello! I'm presenting **NexusFlow**, a visual IoT telemetry and rule engine platform. NexusFlow allows factory operators to build complex monitoring rules without writing code, using an intuitive drag-and-drop interface."

**On-Screen Text:**
```
NexusFlow
Visual IoT Telemetry & Rule Engine
By: NagaLaxmi
```

---

### **SCENE 2: Architecture Overview (45 seconds)**

**Visual:**
- Open: `README.md`
- Scroll to Architecture section

**Script:**
> "The architecture uses Node.js and Express on the backend, with MongoDB Time-Series collections for high-performance data storage. The frontend is built with React and React Flow for the visual canvas. The core engine uses RxJS for reactive stream processing, handling over 5,000 telemetry writes per second."

**Highlight:**
- Backend: Node.js, Express, RxJS, WebSocket
- Frontend: React, React Flow, Vite
- Database: MongoDB Time-Series
- Performance: 5,000+ writes/sec

---

### **SCENE 3: Starting the Application (30 seconds)**

**Visual:**
- Show VS Code terminal
- Run: `Ctrl+Shift+P` → Tasks: Run Task → "Start Both Servers"

**Script:**
> "Let me start the application. I'm using VS Code tasks to launch both the backend API server and the frontend development server simultaneously."

**Show Terminal Output:**
```
Backend: http://localhost:4000/api
Frontend: http://localhost:5174
✅ Connected to MongoDB
📊 Mock telemetry broadcasting
```

---

### **SCENE 4: Visual Canvas Demo (2 minutes)**

**Visual:**
- Open browser: http://localhost:5174
- Show empty canvas

**Script:**
> "Here's the main interface. Factory operators can drag nodes from the toolbar to build monitoring rules."

#### **Action A: Add Sensor Source Node**
**Do:**
1. Click "Add Sensor Source" button
2. Node appears on canvas

**Script:**
> "First, I'll add a sensor source node. This represents a physical IoT device—let's say a turbine temperature sensor on device turbine-001."

**Configure:**
- Device ID: `turbine-001`
- Sensor Type: `temperature`

#### **Action B: Add Math Operation Node**
**Do:**
1. Drag Math Operation node onto canvas
2. Position it to the right of sensor

**Script:**
> "Next, I'll add a math operation node to calculate a moving average. This smooths out transient sensor spikes using a 5-second sliding window."

**Configure:**
- Operation: `Simple Moving Average (SMA)`
- Window Size: `5`

#### **Action C: Add Threshold Check Node**
**Do:**
1. Drag Threshold Check node
2. Position after math node

**Script:**
> "Now I'll add a threshold check. This node monitors if the smoothed temperature exceeds 85 degrees Celsius—the critical threshold for this turbine."

**Configure:**
- Condition: `Greater Than (>)`
- Threshold: `85`
- Hysteresis Delta: `2`

#### **Action D: Add Alert Action Node**
**Do:**
1. Drag Alert Action node
2. Position as final node

**Script:**
> "Finally, an alert action node. When the threshold is breached, this sends an SMS notification to the maintenance team with device details."

**Configure:**
- Action Type: `SMS`
- Phone: `+1-555-0199`
- Message: `🚨 ALERT: Device {{deviceId}} temperature exceeded {{value}}°C!`

#### **Action E: Connect Nodes**
**Do:**
1. Connect sensor → math operation
2. Connect math → threshold
3. Connect threshold (true port) → alert

**Script:**
> "Now I connect the nodes. Data flows from left to right: sensor reading → moving average calculation → threshold check → SMS alert if condition is true."

**Show:**
- Green connection wires
- Validation checkmarks

#### **Action F: Save Flow**
**Do:**
1. Click "Save Flow" button
2. Enter name: `Turbine Overheat Monitor`
3. Show success toast

**Script:**
> "I'll save this flow. Behind the scenes, the system serializes the visual graph, validates it using topological sorting, and compiles it into an RxJS Observable stream."

---

### **SCENE 5: Backend Real-Time Processing (1 minute)**

**Visual:**
- Switch to VS Code terminal showing backend logs

**Script:**
> "Let's look at what's happening on the backend. The simulator is broadcasting mock telemetry every second from multiple industrial devices."

**Show Terminal:**
```
[Simulator] 📊 Mock telemetry broadcasting
{deviceId: "turbine-001", sensorType: "temperature", value: 82.4}
{deviceId: "turbine-001", sensorType: "temperature", value: 86.7}
🚨 ALERT TRIGGERED: Temperature exceeded threshold
```

**Script:**
> "Here you can see live sensor readings. When the temperature crosses 85 degrees, the alert is triggered instantly through the reactive stream pipeline."

**Switch to Browser:**
- Show: http://localhost:4000/api/alerts/history

**Script:**
> "And here's the alert history API showing all triggered alerts with timestamps, device IDs, and delivery status."

---

### **SCENE 6: Test Suite Demonstration (1 minute)**

**Visual:**
- VS Code terminal
- Run: `node backend/scripts/testStreamCompiler.js`

**Script:**
> "Let me demonstrate the test coverage. I'll run the stream compiler test suite."

**Show Output:**
```
✅ Test 1: RxJS Stream Creation - Passed
✅ Test 2: Telemetry Filtering - Passed
✅ Test 3: Math Operations - Passed
...
✅ All 12 tests passed!
```

**Script:**
> "All 12 tests pass successfully. We have comprehensive test coverage for graph serialization, reactive streams, mathematical operations, threshold logic with hysteresis, and the action dispatcher."

**Run:**
```bash
node backend/scripts/benchmarkIngest.js
```

**Show Output:**
```
📊 Ingestion Benchmark Results:
- Records: 10,000
- Duration: 24ms
- Throughput: ~416,000 ops/sec
✅ Performance: EXCELLENT
```

**Script:**
> "The ingestion benchmark shows we're exceeding the 5,000 writes-per-second requirement by over 80 times, achieving around 416,000 operations per second."

---

### **SCENE 7: Technical Highlights (45 seconds)**

**Visual:**
- Open: `backend/src/services/streamCompiler.js`
- Scroll through code

**Script:**
> "Here's the core RxJS stream compiler. It transforms visual flows into executable Observable pipelines. Each node type maps to RxJS operators: filter for routing, map for transformations, and tap for side effects like alerting."

**Visual:**
- Open: `backend/src/services/thresholdEngine.js`
- Show hysteresis logic

**Script:**
> "This is the threshold engine with hysteresis anti-flapping. It prevents alert storms when sensor values oscillate near boundary conditions by requiring the value to drop below threshold minus delta before resetting."

---

### **SCENE 8: Key Achievements Summary (30 seconds)**

**Visual:**
- Open: `docs/WEEK_2_WRITEUP.md`
- Show achievements table

**Script:**
> "To summarize our mid-review achievements:"

**On-Screen Checklist:**
```
✅ High-Performance Ingestion: 5,000+ writes/sec
✅ Visual Flow Builder: React Flow canvas
✅ RxJS Reactive Engine: Real-time processing
✅ Graph Serialization: Topological DAG validation
✅ Math & Signal Processing: SMA, EMA, outlier filtering
✅ Stateful Threshold Logic: Hysteresis anti-flapping
✅ Multi-Channel Alerts: SMS, Webhook, Email
✅ Comprehensive Testing: 61+ automated tests
✅ MongoDB Time-Series: 70% storage optimization
```

**Script:**
> "We've successfully completed the Week 1 and Week 2 milestones, delivering a fully functional visual IoT rule engine with reactive stream processing."

---

### **SCENE 9: Closing (15 seconds)**

**Visual:**
- Return to browser showing the visual canvas with completed flow

**Script:**
> "NexusFlow empowers non-technical factory operators to build sophisticated monitoring rules through visual composition, backed by enterprise-grade reactive stream processing. Thank you for watching!"

**On-Screen Text:**
```
NexusFlow - Visual IoT Rule Engine
GitHub: github.com/laxmi9951886263-lgtm/nexusflow
Thank you!
```

---

## 🎤 Voiceover Tips

### **Tone:**
- Professional but friendly
- Clear and confident
- Moderate pace (not too fast)

### **Delivery:**
- Pause between sections
- Emphasize key numbers (5,000 writes/sec, 12 tests passed)
- Use natural inflection

### **Technical Terms:**
- Pronounce clearly: RxJS (R-X-J-S), Observable (Ob-SERV-able), Hysteresis (High-stuh-REE-sis)

---

## 📋 Pre-Recording Checklist

### **Before Recording:**
- [ ] Close unnecessary applications
- [ ] Clear desktop/browser tabs
- [ ] Set browser zoom to 100%
- [ ] Hide personal information
- [ ] Backend running on port 4000
- [ ] Frontend running on port 5174
- [ ] Test microphone audio
- [ ] Prepare sample data/flows
- [ ] Practice narration once

### **Recording Settings:**
- [ ] Resolution: 1920x1080 (Full HD)
- [ ] Frame Rate: 30 FPS
- [ ] Audio: Enable microphone
- [ ] No notifications/interruptions

---

## 🎞️ Post-Recording Checklist

### **After Recording:**
- [ ] Review video for clarity
- [ ] Check audio levels
- [ ] Trim beginning/end if needed
- [ ] Add title slide (optional)
- [ ] Export as MP4
- [ ] Upload to platform (YouTube, Drive, etc.)
- [ ] Test playback

---

## 📤 Video Export Settings

### **Recommended Settings:**
- **Format:** MP4 (H.264)
- **Resolution:** 1920x1080
- **Frame Rate:** 30 FPS
- **Bitrate:** 5-10 Mbps
- **Audio:** AAC, 128-192 kbps
- **File Size Target:** < 500 MB for 5-7 min video

---

## 🔗 Where to Upload

### **Options:**
1. **YouTube** (Unlisted) - Easy sharing via link
2. **Google Drive** - Direct file sharing
3. **Microsoft OneDrive** - Already using OneDrive
4. **University Portal** - If required by your program

---

## ⚡ Quick Recording Command

If you have OBS installed, start recording via command:
```powershell
Start-Process "obs64.exe" --startrecording
```

---

**Good luck with your demo video! 🎬🚀**
