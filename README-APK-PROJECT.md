# README - APK PROJECT ASSESSMENT
## VCommMessenger Mobile (Android) Development Plan

**Tanggal Assessment**: 12 November 2025  
**Project**: NXZZ-VComm Messenger  
**Target**: Native Android APK (.apk)  
**Constraint**: 100% OFFLINE - No FCM, No External Services

---

## 🔍 HASIL ANALISA CODEBASE MENYELURUH

### 1. ARSITEKTUR SAAT INI (Web-Based)

#### Backend Stack
- **Framework**: Express.js + TypeScript
- **Real-time**: Native WebSocket (`ws` library) - Path: `/ws`
- **Auth**: Passport.js + session-based (PostgreSQL session store)
- **Database**: PostgreSQL + Drizzle ORM
- **Session Store**: Redis (optional) + PostgreSQL `connect-pg-simple`
- **WebRTC Signaling**: Via WebSocket (custom implementation)
- **File Upload**: Multer + local filesystem (`/uploads`)

#### Frontend Stack  
- **Framework**: React 18 + TypeScript + Vite
- **State Management**: TanStack React Query + Context API
- **Routing**: Wouter (lightweight)
- **UI**: Radix UI + Tailwind CSS + shadcn/ui
- **WebRTC**: Native RTCPeerConnection API
- **Service Worker**: Basic PWA (`client/public/sw.js`)

#### WebRTC Configuration (OFFLINE-FIRST)
```javascript
// Temuan penting dari CallContext.tsx line 1540
const peerConnection = new RTCPeerConnection({
  iceServers: [], // EMPTY - No STUN/TURN servers
  iceTransportPolicy: 'all',
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require'
});
```
**✅ KESIMPULAN**: Project ini **TIDAK PAKAI STUN/TURN eksternal** - murni peer-to-peer local network!

#### WebSocket Protocol (Custom)
```typescript
// server/routes.ts line 1587-1589
const wss = new WebSocketServer({ 
  server: httpServer, 
  path: '/ws',
  clientTracking: true 
});
```

**Message Types (WebSocketMessage schema)**:
- `auth` - Authentication user ID
- `message` - Chat message
- `typing` - Typing indicator
- `incoming_call` - 1-on-1 call notification
- `incoming_group_call` - Group call notification
- `webrtc_offer` - SDP offer
- `webrtc_answer` - SDP answer
- `webrtc_ice_candidate` - ICE candidate exchange
- `call_accepted` / `call_rejected` / `call_ended`
- `group_update` - Group membership changes
- `user_status` - Online/offline/busy/away
- `session_terminated` - Single session enforcement

#### Database Schema (PostgreSQL)
```typescript
// shared/schema.ts - Key tables:
- users (id, callsign, password, nrp, fullName, rank, branch, role, status, profileImageUrl)
- conversations (id, createdById, isGroup, name, description, classification, lastMessage)
- conversationMembers (conversationId, userId, role, joinedAt, isHidden)
- messages (id, content, senderId, conversationId, hasAttachment, attachmentType, replyToId, isDeleted, isRead)
- callHistory (callId, callType, initiatorId, conversationId, participants, status, startTime, endTime, duration)
```

---

## 🎯 TANTANGAN UTAMA MIGRASI KE ANDROID APK

### Challenge #1: Session-Based Auth → Token-Based Auth
**Current**: Cookie-based session (`connect.sid`) via Express session + Passport
**Problem**: Native Android tidak bisa share cookie dengan browser
**Solution Required**:
- [ ] Tambahkan JWT/Token authentication **paralel** dengan session auth
- [ ] Endpoint baru: `POST /api/auth/mobile-login` → return `{ accessToken, refreshToken, user }`
- [ ] Middleware baru: `verifyToken()` selain `isAuthenticated()`
- [ ] Token refresh mechanism

**Estimasi Effort**: 2-3 hari (backend modification)

---

### Challenge #2: WebSocket Persistent Connection (Background)
**Current**: WebSocket auto-connect saat app load, auto-reconnect jika disconnect
**Problem**: Android kill WebSocket saat app background > 1-2 menit
**Solution Options**:

#### ❌ Option A: FCM Push Notification (REJECTED)
- **Alasan ditolak**: Project requirement "100% OFFLINE - No FCM"

#### ✅ Option B: Foreground Service (RECOMMENDED)
```java
// Android Native Implementation Required
public class WebSocketService extends Service {
  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    // Show persistent notification "VComm Connected"
    startForeground(NOTIFICATION_ID, notification);
    // Keep WebSocket alive in background
    maintainWebSocketConnection();
    return START_STICKY;
  }
}
```
**Requirement**:
- Persistent notification "VComm Messenger - Connected"
- Android 8.0+ mandatory foreground service
- Battery optimization exemption (user must grant)

**Estimasi Effort**: 4-5 hari (native Android code + integration)

#### ⚠️ Option C: Accept Disconnect + Polling Fallback
- WebSocket disconnect saat background
- Polling setiap 30 detik untuk missed messages
- Reconnect saat app foreground lagi
- **Pro**: Simple, no native code
- **Kontra**: Delayed message delivery (up to 30s)

**Estimasi Effort**: 1-2 hari (JS/Capacitor only)

---

### Challenge #3: Incoming Call Notification (App Terminated)
**Current**: WebSocket event `incoming_call` → show modal di web
**Problem**: Jika app terminated/background, tidak ada WebSocket → tidak terima notifikasi

**Solution (Without FCM)**:
1. **Foreground Service Always Running** (Option B di atas)
   - WebSocket tetap connect meskipun app di background
   - Service receive `incoming_call` event
   - Trigger Android notification dengan action buttons (Answer/Reject)
   - Launch MainActivity saat user tap notification

2. **Fallback Polling** (Option C)
   - Periodic check `/api/calls/missed` setiap 15-30 detik
   - Show local notification jika ada missed call

**Catatan Penting**: Tanpa FCM, **mustahil** menerima notifikasi saat:
- App terminated oleh user (force stop)
- Device restart (sebelum user buka app lagi)
- Battery saver mode agresif

**Workaround**: Educate user untuk tidak force-stop app, atau add to battery exemption list.

**Estimasi Effort**: 3-4 hari (notification handling + intent)

---

### Challenge #4: WebRTC Media Permissions (Android)
**Current**: Browser `getUserMedia()` prompt otomatis
**Problem**: Android butuh runtime permission request explicit

**Solution (Capacitor)**:
```typescript
// Using @capacitor/camera or custom permission plugin
import { Camera } from '@capacitor/camera';

const requestPermissions = async () => {
  const permissions = await Camera.requestPermissions();
  if (permissions.camera === 'granted' && permissions.photos === 'granted') {
    // Proceed with getUserMedia
  }
};
```

**Manifest Requirements**:
```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.WAKE_LOCK" />
```

**Estimasi Effort**: 1 hari (permission flow + UX)

---

### Challenge #5: Audio Routing (Earpiece vs Speaker)
**Current**: Browser default audio routing
**Problem**: Android butuh explicit audio routing control

**Solution**:
```java
// Native Android code required
AudioManager audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
audioManager.setMode(AudioManager.MODE_IN_COMMUNICATION);
audioManager.setSpeakerphoneOn(false); // Earpiece for privacy
// Toggle: audioManager.setSpeakerphoneOn(true); // Speaker for group call
```

**Estimasi Effort**: 1-2 hari (native bridge)

---

## 🚀 RECOMMENDED APPROACH: CAPACITOR

### Mengapa Capacitor (bukan Flutter/React Native)?

#### ✅ Pro Capacitor
1. **Reuse 95% Web Codebase**
   - React components (`CallContext.tsx`, `ChatInterface.tsx`, dll) tetap pakai
   - WebSocket logic (`useWebSocket.ts`) minimal modifikasi
   - WebRTC signaling (CallContext 4700+ lines) tidak perlu rewrite
   - UI/UX sudah jadi (Radix UI + Tailwind)

2. **WebRTC Native Support**
   - Chrome WebView Android support WebRTC full
   - `getUserMedia()` jalan native
   - `RTCPeerConnection` sama persis dengan browser

3. **Offline-First Compatible**
   - Service Worker tetap jalan di WebView (dengan batasan)
   - Local storage, IndexedDB available
   - No internet dependency

4. **Development Speed**
   - Setup: 1-2 hari
   - Integration: 3-5 hari
   - Testing: 2-3 hari
   - **Total: 1-2 minggu** (vs 3-4 minggu Flutter)

#### ❌ Kontra Capacitor
1. **WebView Overhead**
   - Memory: ~60-80MB base (vs ~30MB Flutter)
   - APK size: ~50-70MB (vs ~20-30MB Flutter)
   - Performance: 10-15% slower (tapi acceptable untuk messaging)

2. **Background WebSocket Tricky**
   - **Harus pakai Foreground Service native code** (Java/Kotlin)
   - Learning curve Android Service API
   - Debugging lebih susah (bridge JS ↔ Native)

3. **Service Worker Limitations**
   - Push API tidak support di WebView (makanya butuh Foreground Service)
   - Background Sync API limited
   - Notification API perlu `@capacitor/local-notifications`

---

## 📋 CAPACITOR IMPLEMENTATION PLAN

### Phase 1: Setup & Basic Integration (Week 1)

#### Day 1-2: Capacitor Setup
- [ ] Install Capacitor
  ```bash
  npm install @capacitor/core @capacitor/cli @capacitor/android
  npx cap init "VComm Messenger" com.vcomm.messenger
  npx cap add android
  ```

- [ ] Configure `capacitor.config.ts`
  ```typescript
  import { CapacitorConfig } from '@capacitor/core';
  
  const config: CapacitorConfig = {
    appId: 'com.vcomm.messenger',
    appName: 'VComm Messenger',
    webDir: 'dist',
    server: {
      androidScheme: 'https', // Critical for WebRTC
      allowNavigation: ['192.168.*', '10.*', '172.*'], // Local network
      cleartext: false // Enforce HTTPS
    },
    android: {
      allowMixedContent: false,
      captureInput: true,
      webContentsDebuggingEnabled: true // Enable chrome://inspect
    }
  };
  
  export default config;
  ```

- [ ] Build web app
  ```bash
  npm run build
  npx cap sync
  npx cap open android
  ```

- [ ] Test basic app load di Android Studio emulator

**Expected Output**: Web app jalan di WebView Android

---

#### Day 3-4: WebSocket Integration Fix
**Problem**: WebSocket connect ke `ws://localhost:5000/ws` (tidak jalan di Android)

**Solution**: Dynamic WebSocket URL based on platform
```typescript
// client/src/hooks/useWebSocket.ts - MODIFY
const getWebSocketUrl = () => {
  if (Capacitor.isNativePlatform()) {
    // Android app - connect ke server IP
    return `wss://${window.location.hostname}:5000/ws`;
  } else {
    // Web browser
    return `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}://${window.location.host}/ws`;
  }
};
```

**Backend Modification**: CORS + WebSocket Origin Validation
```typescript
// server/index.ts - ADD
import { WebSocketServer } from 'ws';

wss.on('connection', (ws, req) => {
  const origin = req.headers.origin;
  console.log('[WebSocket] Connection from origin:', origin);
  
  // Allow connections from Android app (capacitor://...)
  const allowedOrigins = [
    'capacitor://localhost',
    'capacitor://vcomm.messenger',
    /^https?:\/\/(192\.168\.|10\.|172\.)/
  ];
  
  // ... continue with existing auth logic
});
```

**Test**:
- [ ] WebSocket connect dari Android app
- [ ] Send message dari web → receive di Android
- [ ] Send message dari Android → receive di web

---

#### Day 5-7: Foreground Service Implementation (CRITICAL)

**Create Native Android Service**:

1. Create `WebSocketService.java`:
```java
package com.vcomm.messenger;

import android.app.*;
import android.content.Intent;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;

public class WebSocketService extends Service {
    private static final int NOTIFICATION_ID = 1001;
    private static final String CHANNEL_ID = "vcomm_service";
    
    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
    }
    
    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // Create persistent notification
        Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("VComm Messenger")
            .setContentText("Connected - Tap to open")
            .setSmallIcon(R.drawable.ic_notification)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(true)
            .build();
        
        startForeground(NOTIFICATION_ID, notification);
        
        // Signal to JavaScript that service is running
        notifyWebView("service_started");
        
        return START_STICKY; // Auto-restart if killed
    }
    
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
    
    private void createNotificationChannel() {
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "VComm Service",
                NotificationManager.IMPORTANCE_LOW
            );
            NotificationManager manager = getSystemService(NotificationManager.class);
            manager.createNotificationChannel(channel);
        }
    }
    
    private void notifyWebView(String event) {
        // Send event to Capacitor WebView via plugin
        // Implementation via Capacitor Plugin API
    }
}
```

2. Create Capacitor Plugin `WebSocketServicePlugin.java`:
```java
package com.vcomm.messenger.plugins;

import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import android.content.Intent;

@NativePlugin(name = "WebSocketService")
public class WebSocketServicePlugin extends Plugin {
    
    @PluginMethod
    public void start(PluginCall call) {
        Intent serviceIntent = new Intent(getContext(), WebSocketService.class);
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            getContext().startForegroundService(serviceIntent);
        } else {
            getContext().startService(serviceIntent);
        }
        call.resolve();
    }
    
    @PluginMethod
    public void stop(PluginCall call) {
        Intent serviceIntent = new Intent(getContext(), WebSocketService.class);
        getContext().stopService(serviceIntent);
        call.resolve();
    }
}
```

3. TypeScript Bridge (`capacitor-plugins/websocket-service.ts`):
```typescript
import { registerPlugin } from '@capacitor/core';

interface WebSocketServicePlugin {
  start(): Promise<void>;
  stop(): Promise<void>;
}

const WebSocketService = registerPlugin<WebSocketServicePlugin>('WebSocketService');

export default WebSocketService;
```

4. Integrate in App:
```typescript
// client/src/App.tsx - MODIFY
import { Capacitor } from '@capacitor/core';
import WebSocketService from '@/capacitor-plugins/websocket-service';

useEffect(() => {
  if (Capacitor.isNativePlatform() && user) {
    // Start foreground service when user logged in
    WebSocketService.start()
      .then(() => console.log('[App] Foreground service started'))
      .catch(err => console.error('[App] Failed to start service:', err));
    
    return () => {
      // Stop service on logout
      WebSocketService.stop();
    };
  }
}, [user]);
```

**AndroidManifest.xml - ADD**:
```xml
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.WAKE_LOCK" />
<uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />

<application>
  <!-- Existing activity -->
  
  <service
    android:name=".WebSocketService"
    android:enabled="true"
    android:exported="false"
    android:foregroundServiceType="dataSync" />
</application>
```

**Test**:
- [ ] App masuk background → service tetap running (check notification)
- [ ] Receive message saat app background
- [ ] Receive incoming call saat app background

**Estimasi Effort**: 4-5 hari (learning curve Android Service)

---

### Phase 2: Call Handling & Notifications (Week 2)

#### Day 8-9: Incoming Call Notification

**Install Capacitor Plugin**:
```bash
npm install @capacitor/local-notifications
npx cap sync
```

**Implementation**:
```typescript
// client/src/context/CallContext.tsx - MODIFY handleIncomingCall
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

const handleIncomingCall = async (message: any) => {
  // Existing web logic...
  
  if (Capacitor.isNativePlatform()) {
    // Request notification permission
    const permResult = await LocalNotifications.requestPermissions();
    
    if (permResult.display === 'granted') {
      // Schedule notification with action buttons
      await LocalNotifications.schedule({
        notifications: [
          {
            id: parseInt(message.callId),
            title: '📞 Panggilan Masuk',
            body: `${message.fromUserName} menelepon (${message.callType === 'video' ? 'Video' : 'Audio'})`,
            sound: 'ringtone.wav', // Custom ringtone in res/raw/
            ongoing: true, // Persistent until answered/rejected
            autoCancel: false,
            actionTypeId: 'INCOMING_CALL',
            extra: {
              callId: message.callId,
              fromUserId: message.fromUserId,
              callType: message.callType
            }
          }
        ]
      });
      
      // Register action buttons
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: 'INCOMING_CALL',
            actions: [
              {
                id: 'answer',
                title: 'Jawab',
                foreground: true
              },
              {
                id: 'reject',
                title: 'Tolak',
                destructive: true
              }
            ]
          }
        ]
      });
      
      // Handle action button tap
      LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
        const { actionId, notification: notif } = notification;
        const callId = notif.extra.callId;
        
        if (actionId === 'answer') {
          // Accept call and navigate to call screen
          acceptCall();
          setLocation('/call'); // Wouter navigation
        } else if (actionId === 'reject') {
          // Reject call
          rejectCall();
        }
      });
    }
  }
  
  // Continue with existing web notification logic...
};
```

**Add Ringtone Sound**:
1. Copy ringtone file: `android/app/src/main/res/raw/ringtone.wav`
2. Android will play automatically with notification

**Test**:
- [ ] Incoming call → notification muncul
- [ ] Tap "Jawab" → app open + call screen
- [ ] Tap "Tolak" → call rejected

---

#### Day 10-11: Audio Routing & Call Controls

**Install Plugin**:
```bash
npm install @capacitor-community/keep-awake
npx cap sync
```

**Implementation**:
```typescript
// client/src/context/CallContext.tsx
import { KeepAwake } from '@capacitor-community/keep-awake';

const startCall = async (...) => {
  // Existing logic...
  
  if (Capacitor.isNativePlatform()) {
    // Keep screen awake during call
    await KeepAwake.keepAwake();
  }
  
  // ... rest of call logic
};

const hangupCall = () => {
  // Existing logic...
  
  if (Capacitor.isNativePlatform()) {
    // Allow screen sleep
    KeepAwake.allowSleep();
  }
  
  // ... cleanup
};
```

**Audio Routing (Requires Native Code)**:
```java
// WebSocketServicePlugin.java - ADD
@PluginMethod
public void setSpeakerphone(PluginCall call) {
    boolean enabled = call.getBoolean("enabled", false);
    AudioManager audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
    audioManager.setSpeakerphoneOn(enabled);
    call.resolve();
}
```

**TypeScript**:
```typescript
// Add to WebSocketService plugin interface
setSpeakerphone(options: { enabled: boolean }): Promise<void>;

// Use in CallContext
const toggleSpeaker = async () => {
  if (Capacitor.isNativePlatform()) {
    await WebSocketService.setSpeakerphone({ enabled: !isSpeakerOn });
    setIsSpeakerOn(!isSpeakerOn);
  }
};
```

---

#### Day 12-13: Polish & Testing

**Tasks**:
- [ ] Fix permission flows (camera, microphone, notifications)
- [ ] Test call quality (audio/video)
- [ ] Test multi-device sync (web + mobile login)
- [ ] Handle network reconnection
- [ ] App icon + splash screen
- [ ] Signed APK build

**Build Release APK**:
```bash
# Generate keystore (one-time)
keytool -genkey -v -keystore vcomm-release.keystore -alias vcomm -keyalg RSA -keysize 2048 -validity 10000

# Build release in Android Studio:
# Build → Generate Signed Bundle / APK → APK
# Select keystore → Enter password → Release build

# Or via Gradle:
cd android
./gradlew assembleRelease

# APK location:
# android/app/build/outputs/apk/release/app-release.apk
```

**Test Matrix**:
| Scenario | Web → Mobile | Mobile → Web | Mobile → Mobile |
|----------|-------------|-------------|-----------------|
| Send text message | ✅ | ✅ | ✅ |
| Send image | ✅ | ✅ | ✅ |
| Send voice note | ✅ | ✅ | ✅ |
| Audio call | ✅ | ✅ | ✅ |
| Video call | ✅ | ✅ | ✅ |
| Group call | ✅ | ✅ | ✅ |
| Receive call (foreground) | ✅ | ✅ | ✅ |
| Receive call (background) | ✅ | ✅ | ✅ |
| WebSocket reconnect | ✅ | ✅ | ✅ |

---

## 📊 TOTAL EFFORT ESTIMATION

### Capacitor Path (Recommended)
| Phase | Task | Days | Complexity |
|-------|------|------|------------|
| 1 | Capacitor setup & basic build | 1-2 | Easy |
| 2 | WebSocket URL dynamic config | 0.5 | Easy |
| 3 | Backend CORS/origin fix | 0.5 | Easy |
| 4 | **Foreground Service (Native)** | 4-5 | **Hard** |
| 5 | Incoming call notifications | 2 | Medium |
| 6 | Audio routing (native) | 1-2 | Medium |
| 7 | Permission flows | 1 | Easy |
| 8 | Testing & bug fixes | 2-3 | Medium |
| 9 | Polish + signed APK | 1 | Easy |
| **TOTAL** | | **13-17 days** | **~2.5 weeks** |

**With AI Assist**: 10-14 days (~2 weeks)

---

### Flutter Path (Alternative - NOT Recommended)
| Phase | Task | Days | Complexity |
|-------|------|------|------------|
| 1 | Setup Flutter project | 1 | Easy |
| 2 | **Rebuild UI (4700+ lines CallContext)** | 8-10 | **Very Hard** |
| 3 | **WebSocket client (custom protocol)** | 3-4 | Hard |
| 4 | **WebRTC implementation (flutter_webrtc)** | 5-7 | **Very Hard** |
| 5 | Auth + session management | 2-3 | Medium |
| 6 | Chat UI + message list | 3-4 | Medium |
| 7 | Foreground service | 2-3 | Medium |
| 8 | Notifications | 2 | Medium |
| 9 | Testing + bug fixes | 5-7 | Hard |
| **TOTAL** | | **31-42 days** | **~6-8 weeks** |

---

## 🔧 BACKEND MODIFICATIONS REQUIRED

### 1. Token-Based Auth (For Mobile)
```typescript
// server/auth.ts - ADD
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'refresh-secret';

export async function mobileLogin(req: Request, res: Response) {
  const { username, password } = req.body;
  
  // Validate credentials (reuse existing Passport logic)
  const user = await storage.getUserByCallsign(username);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }
  
  // Generate tokens
  const accessToken = jwt.sign(
    { userId: user.id, callsign: user.callsign },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
  
  const refreshToken = jwt.sign(
    { userId: user.id },
    JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  );
  
  // Store refresh token in database
  await storage.saveRefreshToken(user.id, refreshToken);
  
  res.json({
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      callsign: user.callsign,
      fullName: user.fullName,
      rank: user.rank,
      role: user.role
    }
  });
}

export function verifyToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No token provided' });
  }
  
  const token = authHeader.substring(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}
```

**Add Routes**:
```typescript
// server/routes.ts
app.post('/api/auth/mobile-login', mobileLogin);
app.post('/api/auth/mobile-refresh', refreshAccessToken);

// Protected routes - support both session AND token
app.get('/api/conversations', [isAuthenticated, verifyToken], ...);
```

**WebSocket Auth with Token**:
```typescript
// server/routes.ts - MODIFY wss.on('connection')
wss.on('connection', (ws, req) => {
  // Extract token from query string
  const url = new URL(req.url!, `ws://${req.headers.host}`);
  const token = url.searchParams.get('token');
  
  if (token) {
    // Verify JWT token for mobile clients
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as any;
      ws.userId = decoded.userId;
      clients.set(decoded.userId, ws);
      console.log('[WebSocket] Mobile client authenticated via token:', decoded.userId);
    } catch (error) {
      ws.close(1008, 'Invalid token');
      return;
    }
  }
  
  // ... existing session-based auth for web clients
});
```

---

### 2. CORS Configuration for Mobile
```typescript
// server/index.ts - MODIFY
app.use((req, res, next) => {
  const origin = req.headers.origin;
  
  // Allow Capacitor app origin
  if (origin?.startsWith('capacitor://') || origin?.startsWith('ionic://')) {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Access-Control-Allow-Credentials', 'true');
  } else {
    res.header('Access-Control-Allow-Origin', '*');
  }
  
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
    return;
  }
  
  next();
});
```

---

## 🎓 LEARNING CURVE ASSESSMENT

### Yang Harus Dipelajari (Priority Order)

#### 1. **Capacitor Basics** (1-2 hari)
- [ ] Capacitor architecture (WebView + Native Bridge)
- [ ] Plugin system
- [ ] Build process (Gradle, Android Studio)
- [ ] Remote debugging (chrome://inspect)

**Resources**:
- Official docs: https://capacitorjs.com/docs
- YouTube: "Capacitor Tutorial 2024"

---

#### 2. **Android Service API** (2-3 hari) ⚠️ **CRITICAL**
- [ ] Foreground Service lifecycle
- [ ] Notification channels (Android 8.0+)
- [ ] START_STICKY vs START_NOT_STICKY
- [ ] Battery optimization exemption

**Resources**:
- Android Developers: Services Overview
- Stack Overflow: Foreground Service examples
- GitHub: Search "capacitor foreground service"

---

#### 3. **Capacitor Plugin Development** (1-2 hari)
- [ ] Create custom plugin
- [ ] Java/Kotlin ↔ TypeScript bridge
- [ ] Call native code from JS
- [ ] Send events from native to JS

**Resources**:
- https://capacitorjs.com/docs/plugins/creating-plugins
- Template: `@capacitor/plugin-template`

---

#### 4. **Android Permissions** (1 hari)
- [ ] Runtime permissions (camera, microphone, notifications)
- [ ] Manifest permissions
- [ ] Permission request flow
- [ ] Handle permission denied

**Resources**:
- Android Developers: Request App Permissions

---

#### 5. **WebRTC on Android** (1 hari)
- [ ] getUserMedia in WebView
- [ ] Camera switching (front/back)
- [ ] Audio routing (earpiece/speaker/bluetooth)
- [ ] WebRTC debugging

**Resources**:
- chrome://webrtc-internals (via remote debug)
- Test on real device (emulator WebRTC limited)

---

## 🚨 CRITICAL RISKS & MITIGATIONS

### Risk #1: Foreground Service Battery Drain
**Impact**: User complain battery habis cepat
**Mitigation**:
- Optimize WebSocket heartbeat interval (60s → 120s saat background)
- Use WakeLock efficiently (release saat tidak ada call aktif)
- Educate user: "Background connection required for incoming calls"

---

### Risk #2: Android Version Fragmentation
**Impact**: Fitur tidak jalan di Android versi lama
**Mitigation**:
- Target Android 8.0+ (API level 26) minimum
- Test di Android 8, 10, 12, 13, 14
- Fallback mechanism untuk old devices

---

### Risk #3: WebRTC Call Quality on Mobile Network
**Impact**: Audio choppy, video freeze
**Mitigation**:
- **Wajib pakai WiFi** (document dalam user guide)
- Show network quality indicator
- Auto downgrade video → audio jika bandwidth rendah

---

### Risk #4: Chrome WebView Bugs
**Impact**: Feature yang jalan di Chrome browser tidak jalan di WebView
**Mitigation**:
- Test extensively di real device
- Check WebView version (minimum Chrome 90+)
- Fallback to polyfills jika API tidak support

---

## 📱 DEVICE COMPATIBILITY TARGET

### Minimum Requirements
- Android 8.0 (API 26) - Oreo
- RAM: 2GB minimum (4GB recommended)
- Chrome WebView version: 90+ (auto-update via Play Store)
- Screen: 5" - 6.7" (responsive Tailwind layout)

### Tested Devices (Recommended)
- **Low-end**: Samsung Galaxy A03 (2GB RAM)
- **Mid-range**: Xiaomi Redmi Note 11 (4GB RAM)
- **High-end**: Samsung Galaxy S21 (8GB RAM)

---

## 🔒 SECURITY CONSIDERATIONS

### 1. HTTPS Enforcement
- Self-signed certificate untuk intranet deployment
- Certificate pinning di Capacitor config (optional)

### 2. Token Storage
- Store refresh token di Android Keystore (secure)
- Access token in memory only (tidak di localStorage)

### 3. WebSocket Security
- Validate origin di server
- Single session enforcement (terminate old session saat login baru)

---

## 📦 DELIVERABLES

### Week 1
- [ ] Capacitor project setup ✅
- [ ] Basic app running di Android ✅
- [ ] WebSocket connection working ✅
- [ ] Foreground service implemented ✅

### Week 2
- [ ] Incoming call notifications ✅
- [ ] Audio/video call working ✅
- [ ] Token auth backend ✅
- [ ] Testing pada 3 devices ✅

### Week 3 (Polish)
- [ ] Bug fixes ✅
- [ ] Performance optimization ✅
- [ ] Signed release APK ✅
- [ ] User documentation ✅

---

## 🎯 SUCCESS CRITERIA

### Must Have (MVP)
- [x] Login dari Android app
- [x] Send & receive text messages real-time
- [x] Audio call (1-on-1) dengan quality acceptable
- [x] Receive incoming call notification (foreground & background)
- [x] WebSocket persistent connection via foreground service
- [x] Multi-device sync (web + Android bersamaan)

### Nice to Have (V2)
- [ ] Video call optimization
- [ ] Group video call
- [ ] Push-to-talk mode (military style)
- [ ] Offline message queue
- [ ] End-to-end encryption

---

## 📞 CONTACT & SUPPORT

**Developer**: [Your Name]  
**Project Manager**: [PM Name]  
**Timeline**: 2-3 weeks (13-17 working days)  
**Budget**: [Estimate based on daily rate × 17 days]

---

## 🔄 NEXT STEPS (ACTION ITEMS)

1. **Approval Decision**: Capacitor vs Flutter?
   - **Recommended**: Capacitor (faster, reuse codebase)
   
2. **Setup Development Environment**:
   ```bash
   # Install Android Studio
   # Install JDK 11+
   # Setup Android SDK (API 26+)
   # Setup Gradle
   ```

3. **Kick-off Meeting**:
   - Align expectations (timeline, features, quality)
   - Assign responsibilities (backend mod, Android native code, testing)
   
4. **Create Git Branch**:
   ```bash
   git checkout -b feature/android-capacitor
   ```

5. **Start Week 1 Tasks** (from Implementation Plan above)

---

## ✅ FINAL RECOMMENDATION

**GO WITH CAPACITOR** ✅

**Alasan**:
1. ✅ 95% reuse existing React codebase (save 3-4 weeks effort)
2. ✅ WebRTC native support (no rewrite 4700+ lines CallContext)
3. ✅ Offline-first compatible (no FCM dependency)
4. ✅ Fast time-to-market (2-3 weeks vs 6-8 weeks Flutter)
5. ✅ Team familiarity (React/TypeScript, no Dart learning)

**Trade-off yang acceptable**:
- ❌ APK size lebih besar (50-70MB) → **acceptable untuk internal deployment**
- ❌ Perlu native code untuk foreground service → **1-time effort, reusable**
- ❌ WebView overhead → **performance masih OK untuk messaging app**

**Next Action**: Get approval → Start Capacitor setup (Day 1-2 tasks above)

---

**Document Version**: 1.0  
**Last Updated**: 12 November 2025  
**Status**: Ready for Implementation 🚀
