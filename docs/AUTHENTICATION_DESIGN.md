# NexusFlow - Authentication Design Document

## 🔐 Current Status

**Mid-Review Status:** No authentication implemented  
**Reason:** Focus on core IoT telemetry pipeline and RxJS stream compiler  
**Production Readiness:** Authentication design prepared for Week 4

---

## 🎯 Planned Authentication Architecture

### **1. JWT (JSON Web Token) Authentication**

#### **Flow:**
```
User Login → Backend Validates → Issues JWT → Frontend Stores Token
                                                    ↓
              Frontend Requests API → Sends Token in Header
                                                    ↓
              Backend Middleware → Verifies Token → Allows/Denies
```

#### **Implementation Stack:**
- **Library:** `jsonwebtoken` (npm package)
- **Storage:** HttpOnly cookie or LocalStorage
- **Expiration:** 24 hours (configurable)
- **Refresh:** Refresh token mechanism

---

### **2. Role-Based Access Control (RBAC)**

#### **User Roles:**

| Role | Permissions |
|------|-------------|
| **Admin** | Full access - create/edit/delete rules, manage users, configure devices |
| **Operator** | Create/edit rules, view dashboards, receive alerts, run simulations |
| **Viewer** | Read-only - view dashboards, historical data, alerts (no modifications) |
| **Device** | API key-based - send telemetry only (no dashboard access) |

---

### **3. API Key Authentication for IoT Devices**

#### **Device Authentication:**
```
IoT Device → WebSocket/HTTP with API Key → Middleware Validates
                                                    ↓
                                           Device Registry Lookup
                                                    ↓
                                           Allow/Deny Telemetry Ingestion
```

#### **Key Features:**
- Unique API key per device
- Key rotation capability
- Rate limiting per device
- Revocation on device decommission

---

## 📐 Proposed Database Schema

### **User Model:**
```javascript
{
  _id: ObjectId,
  email: String (unique, required),
  passwordHash: String (bcrypt hashed),
  role: String (enum: ['admin', 'operator', 'viewer']),
  name: String,
  createdAt: Date,
  lastLogin: Date,
  isActive: Boolean
}
```

### **Device API Keys:**
```javascript
{
  _id: ObjectId,
  deviceId: String (references Device),
  apiKey: String (unique, hashed),
  createdAt: Date,
  expiresAt: Date,
  isActive: Boolean,
  lastUsed: Date
}
```

---

## 🔧 Implementation Plan (Week 4)

### **Phase 1: Backend Authentication (2 hours)**
1. Install dependencies:
   ```bash
   npm install jsonwebtoken bcryptjs express-rate-limit
   ```

2. Create middleware:
   ```javascript
   // middleware/auth.js
   const jwt = require('jsonwebtoken');
   
   function authenticateToken(req, res, next) {
     const token = req.headers['authorization']?.split(' ')[1];
     if (!token) return res.status(401).json({ error: 'No token' });
     
     jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
       if (err) return res.status(403).json({ error: 'Invalid token' });
       req.user = user;
       next();
     });
   }
   
   function requireRole(role) {
     return (req, res, next) => {
       if (req.user.role !== role) {
         return res.status(403).json({ error: 'Insufficient permissions' });
       }
       next();
     };
   }
   ```

3. Create auth routes:
   ```javascript
   // routes/auth.js
   router.post('/login', async (req, res) => {
     const { email, password } = req.body;
     const user = await User.findOne({ email });
     
     if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
       return res.status(401).json({ error: 'Invalid credentials' });
     }
     
     const token = jwt.sign(
       { id: user._id, email: user.email, role: user.role },
       process.env.JWT_SECRET,
       { expiresIn: '24h' }
     );
     
     res.json({ token, user: { email, role: user.role, name: user.name } });
   });
   ```

4. Protect routes:
   ```javascript
   // Apply to routes requiring auth
   app.use('/api/graphs', authenticateToken, graphRoutes);
   app.use('/api/execution', authenticateToken, requireRole('operator'), executionRoutes);
   ```

### **Phase 2: Frontend Integration (1 hour)**
1. Store JWT in localStorage or cookie
2. Add Authorization header to all fetch calls
3. Create login page component
4. Handle token expiration (401 → redirect to login)
5. Display user role in UI header

### **Phase 3: Device API Keys (1 hour)**
1. Generate unique API keys for devices
2. Add middleware to validate device keys
3. Protect WebSocket telemetry endpoint
4. Add key management UI for admins

---

## 🔒 Security Best Practices

### **Password Security:**
- Hash with bcrypt (10+ rounds)
- Minimum length: 8 characters
- Require uppercase, lowercase, number
- Never store plaintext passwords

### **JWT Security:**
- Use strong secret (256-bit random)
- Store in HttpOnly cookie (XSS protection)
- Short expiration (1-24 hours)
- Implement refresh tokens for extended sessions
- Blacklist tokens on logout

### **API Key Security:**
- Generate cryptographically random keys
- Hash keys in database (like passwords)
- Transmit over HTTPS only
- Implement rate limiting per key
- Log all API key usage

### **WebSocket Security:**
- Require authentication for WS connections
- Validate token on connection upgrade
- Disconnect on token expiration
- Rate limit per connection

---

## 📊 Authentication Flow Diagrams

### **User Login Flow:**
```
User enters email/password
        ↓
Frontend sends POST /api/auth/login
        ↓
Backend validates credentials (bcrypt compare)
        ↓
Backend generates JWT token
        ↓
Frontend stores token (localStorage/cookie)
        ↓
Frontend includes token in all API requests (Authorization: Bearer <token>)
        ↓
Backend middleware verifies token
        ↓
Request proceeds to route handler
```

### **Device Telemetry Flow:**
```
IoT Device sends telemetry + API Key
        ↓
Backend middleware extracts API key from header
        ↓
Backend looks up key in Device API Keys collection
        ↓
Validates: key exists, not expired, device is active
        ↓
If valid: Accept telemetry and push to stream
If invalid: Reject with 401 Unauthorized
```

---

## 🎓 Why This Approach?

### **JWT Advantages:**
1. **Stateless** - No server-side session storage needed
2. **Scalable** - Works across multiple backend servers
3. **Industry Standard** - Widely adopted and tested
4. **Self-Contained** - Token carries user info (no DB lookup per request)

### **RBAC Advantages:**
1. **Separation of Duties** - Different users, different permissions
2. **Security** - Principle of least privilege
3. **Auditability** - Track who did what
4. **Compliance** - Meets regulatory requirements (SOC 2, ISO 27001)

### **API Key Advantages:**
1. **Device-Specific** - Each device has unique identity
2. **Revocable** - Can disable compromised devices
3. **Traceable** - Log all device activity
4. **Rate-Limitable** - Prevent device abuse

---

## 📝 Example Code Snippets

### **Backend Middleware:**
```javascript
// middleware/auth.js
const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'dev-secret-key', (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}` 
      });
    }
    next();
  };
}

module.exports = { authenticateToken, requireRole };
```

### **Protected Route Example:**
```javascript
// routes/graphs.js
const { authenticateToken, requireRole } = require('../middleware/auth');

// Anyone authenticated can view graphs
router.get('/', authenticateToken, async (req, res) => {
  const graphs = await FlowGraph.find();
  res.json(graphs);
});

// Only admins and operators can create graphs
router.post('/', authenticateToken, requireRole('admin', 'operator'), async (req, res) => {
  const graph = new FlowGraph({ ...req.body, createdBy: req.user.id });
  await graph.save();
  res.status(201).json({ graph });
});

// Only admins can delete graphs
router.delete('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  await FlowGraph.findByIdAndDelete(req.params.id);
  res.json({ message: 'Graph deleted' });
});
```

### **Frontend Token Storage:**
```javascript
// utils/auth.js
export function login(email, password) {
  return fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  })
  .then(res => res.json())
  .then(data => {
    if (data.token) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
    }
    return data;
  });
}

export function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/login';
}

export function getAuthHeaders() {
  const token = localStorage.getItem('token');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
}

// Use in API calls
fetch('/api/graphs', {
  headers: {
    'Content-Type': 'application/json',
    ...getAuthHeaders()
  }
});
```

---

## 🚀 For Production Deployment

### **Additional Security Measures:**
1. **HTTPS Only** - Encrypt all traffic
2. **CORS Configuration** - Whitelist allowed origins
3. **Rate Limiting** - Prevent brute force attacks
4. **Input Validation** - Sanitize all user inputs
5. **SQL Injection Prevention** - Use parameterized queries
6. **XSS Prevention** - Escape output, use Content Security Policy
7. **Audit Logging** - Log all authentication events
8. **Multi-Factor Authentication (MFA)** - Add 2FA for sensitive operations
9. **Password Reset Flow** - Email-based password recovery
10. **Account Lockout** - Disable after N failed login attempts

---

## 📚 References & Standards

- **JWT Specification:** RFC 7519
- **OAuth 2.0:** RFC 6749 (for external identity providers)
- **OWASP Top 10:** Web application security risks
- **NIST Guidelines:** Password and authentication best practices

---

## ✅ Recommendation for Mid-Review

**Answer Template:**

> "Authentication is **not implemented** in the current mid-review build. The focus was on demonstrating the core IoT telemetry pipeline, RxJS stream compiler, and real-time rule execution.
>
> However, I have designed the authentication architecture for production deployment:
>
> 1. **JWT-based authentication** for user login with role-based access control (admin, operator, viewer)
> 2. **API key authentication** for IoT device telemetry ingestion
> 3. **Middleware protection** on sensitive routes (create/edit/delete operations)
>
> This approach follows industry best practices and can be implemented in Week 4 as part of production hardening."

---

**Status:** Authentication design complete, implementation deferred to Week 4  
**Priority:** Medium (not required for core functionality demo)  
**Effort:** ~4 hours for full implementation
