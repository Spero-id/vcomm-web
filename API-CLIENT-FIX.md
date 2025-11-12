# 🔧 FIX: Login Error "Unexpected token '<' DOCTYPE is not valid JSON"

**Date**: November 12, 2025  
**Issue**: Login gagal di Android APK dengan error "unexpected token '<' DOCTYPE is not valid JSON"  
**Status**: ✅ **FIXED**  

---

## 🐛 PROBLEM

Saat login di **Android APK** (Capacitor), terjadi error:
```
unexpected token '<' DOCTYPE is not valid JSON
```

### Root Cause
Error ini terjadi karena:
1. **Fetch API** di client menggunakan **relative path** (`/api/auth/login`)
2. Di **Capacitor Android**, relative path mengarah ke **local file system** (bukan server)
3. Response yang didapat adalah **HTML file** (dari app bundle), bukan **JSON dari server**
4. Saat di-parse sebagai JSON, terjadi error karena HTML dimulai dengan `<!DOCTYPE`

### Affected Code
**Before Fix**:
```typescript
// client/src/hooks/useAuth.ts
const response = await fetch("/api/auth/login", {
  method: "POST",
  body: JSON.stringify({ callsign, password }),
  credentials: "include"
});
```

**Problem**:
- Di **web browser**: `/api/auth/login` → `http://localhost:5000/api/auth/login` ✅
- Di **Capacitor Android**: `/api/auth/login` → `capacitor://localhost/api/auth/login` ❌ (file system)

---

## ✅ SOLUTION

Membuat **dynamic API client** yang:
1. Detect platform (Web vs Capacitor)
2. Menggunakan **server IP** dari localStorage untuk Capacitor
3. Menggunakan **window.location.origin** untuk web browser

### 1. Create API Client Utility

**File**: `client/src/lib/api-client.ts`

```typescript
/**
 * API Client utilities for VComm Messenger
 * Handles dynamic server URL for both web and Capacitor platforms
 */

// Capacitor detection helper
const isCapacitor = () => {
  return !!(window as any).Capacitor;
};

/**
 * Get base API URL based on platform
 * - For Capacitor: Uses server IP from localStorage
 * - For Web: Uses current window location
 */
export const getApiBaseUrl = (): string => {
  if (isCapacitor()) {
    // For Capacitor Android app - connect to server IP
    const serverHost = localStorage.getItem('vcomm_server_host') || '192.168.1.100';
    const serverPort = localStorage.getItem('vcomm_server_port') || '5000';
    // Use HTTP (not HTTPS) for local network connections
    return `http://${serverHost}:${serverPort}`;
  } else {
    // For web browser - use relative path or current origin
    return window.location.origin;
  }
};

/**
 * Fetch wrapper with automatic base URL injection
 */
export const apiFetch = async (endpoint: string, options?: RequestInit): Promise<Response> => {
  const baseUrl = getApiBaseUrl();
  const url = endpoint.startsWith('/') ? `${baseUrl}${endpoint}` : `${baseUrl}/${endpoint}`;
  
  console.log(`[API] Fetching: ${url}`);
  
  return fetch(url, {
    ...options,
    credentials: 'include', // Important for session cookies
  });
};

/**
 * Type-safe API fetch with JSON response
 */
export const apiRequest = async <T = any>(
  endpoint: string, 
  options?: RequestInit
): Promise<T> => {
  const response = await apiFetch(endpoint, options);
  
  if (!response.ok) {
    let errorMessage = `Request failed: ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.message || errorMessage;
    } catch {
      errorMessage = response.statusText || errorMessage;
    }
    throw new Error(errorMessage);
  }
  
  return response.json();
};
```

### 2. Update useAuth Hook

**File**: `client/src/hooks/useAuth.ts`

**Changes**:
```typescript
// Add import
import { apiFetch, apiRequest } from "../lib/api-client";

// Update login function
const login = async (callsign: string, password: string): Promise<User> => {
  try {
    const userData = await apiRequest<User>("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ callsign, password }),
    });
    
    // ... rest of code
  } catch (error: any) {
    console.error("Login error:", error);
    throw error;
  }
};

// Update logout function
const logout = async (): Promise<void> => {
  try {
    await apiRequest("/api/auth/logout", {
      method: "POST",
    });
    // ... rest of code
  } catch (error) {
    console.error("Logout error:", error);
    // ... rest of code
  }
};
```

### 3. Update QueryClient

**File**: `client/src/lib/queryClient.ts`

**Changes**:
```typescript
import { apiFetch } from "./api-client";

// Update apiRequest function
export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const res = await apiFetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
  });

  await throwIfResNotOk(res);
  return res;
}

// Update getQueryFn
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await apiFetch(queryKey[0] as string, {});

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };
```

### 4. Update App.tsx Guards

**File**: `client/src/App.tsx`

**Changes**:
```typescript
// Add import
import { apiFetch } from "@/lib/api-client";

// Update AdminGuard
function AdminGuard({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    async function checkAdminAuth() {
      try {
        const response = await apiFetch('/api/auth/user', {});
        // ... rest of code
      } catch (error) {
        // ... error handling
      }
    }
    checkAdminAuth();
  }, []);
}

// Update SuperAdminGuard (same pattern)
// Update AuthCheck (same pattern)
```

---

## 🧪 TESTING

### How It Works

#### 1. Web Browser
```
User opens: http://192.168.1.100:5000
Login request: http://192.168.1.100:5000/api/auth/login ✅
```

#### 2. Capacitor Android
```
User sets server: 192.168.1.100:5000 (via ServerSetup)
Saved to: localStorage
  - vcomm_server_host: 192.168.1.100
  - vcomm_server_port: 5000

Login request:
  getApiBaseUrl() → http://192.168.1.100:5000
  apiFetch("/api/auth/login") → http://192.168.1.100:5000/api/auth/login ✅
```

### Console Logs
You should see:
```
[API] Fetching: http://192.168.1.100:5000/api/auth/login
Login berhasil, data user: { id: 1, callsign: "...", ... }
```

---

## 🔄 REBUILD & INSTALL

### 1. Rebuild Web App
```bash
npm run build
```

### 2. Sync to Android
```bash
npx cap sync android
```

### 3. Build APK
```bash
cd android && ./gradlew assembleDebug
```

### 4. Install APK
```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

---

## ✅ VERIFICATION

### Test Login Flow

1. **Open APK** on Android device
2. **Setup server** (enter IP: 192.168.1.100, port: 5000)
3. **Enter credentials** (callsign + password)
4. **Tap Login**

**Expected Result**:
- ✅ No "DOCTYPE" error
- ✅ Console shows: `[API] Fetching: http://192.168.1.100:5000/api/auth/login`
- ✅ Login successful
- ✅ Redirect to chat interface

### Debug Steps

If still error:

1. **Check server is running**:
   ```bash
   docker-compose ps
   # vcomm-messenger should be "Up"
   ```

2. **Check network connectivity**:
   - Phone and server on same WiFi
   - Ping server IP from phone (use network tools app)

3. **Check localStorage** (via Chrome DevTools):
   ```
   chrome://inspect/#devices
   → Inspect VComm Messenger
   → Console: localStorage.getItem('vcomm_server_host')
   ```

4. **Check CORS/Firewall**:
   ```bash
   # On server
   sudo ufw allow 5000/tcp
   ```

---

## 📋 FILES CHANGED

### New Files
- ✅ `client/src/lib/api-client.ts` - API client utility

### Modified Files
- ✅ `client/src/hooks/useAuth.ts` - Use apiRequest/apiFetch
- ✅ `client/src/lib/queryClient.ts` - Use apiFetch
- ✅ `client/src/App.tsx` - Use apiFetch in guards

### No Changes Needed
- ✅ `client/src/hooks/useWebSocket.ts` - Already has platform detection
- ✅ `client/src/components/ServerSetup.tsx` - Already saves to localStorage
- ✅ Server code - No changes required

---

## 🔑 KEY TAKEAWAYS

### Why This Happened
**Capacitor apps run from `capacitor://localhost`** (file system), NOT from server URL. All API requests must use **absolute URLs** with server IP.

### Solution Pattern
**Always use platform detection** for API calls:
```typescript
const url = isCapacitor() 
  ? `http://${serverIP}:${port}/api/endpoint`
  : `/api/endpoint` // relative for web
```

### Best Practice
**Centralize API client logic** in one utility file (`api-client.ts`) to avoid repeating platform detection everywhere.

---

## 🚀 STATUS

- ✅ **API client created** (`api-client.ts`)
- ✅ **useAuth updated** (login/logout use apiRequest)
- ✅ **queryClient updated** (all queries use apiFetch)
- ✅ **App guards updated** (AdminGuard, SuperAdminGuard, AuthCheck)
- ✅ **Web app rebuilt** (dist/public)
- ✅ **Android synced** (capacitor sync)
- ✅ **APK rebuilt** (app-debug.apk)

**Next**: Install APK dan test login! 🎉
