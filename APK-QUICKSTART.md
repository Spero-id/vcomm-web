# VComm Messenger - Android APK Quick Start

## 📱 APK Installation & Setup

### Prerequisites
- Android device (Android 8.0+)
- VComm Server running on local network
- Server IP address (e.g., 192.168.1.100)

---

## 🚀 Installation Steps

### 1. Install APK
```bash
# Transfer APK to Android device
adb install app-debug.apk

# Or manually:
# - Copy app-debug.apk to device
# - Open file and tap "Install"
# - Allow "Install from Unknown Sources" if prompted
```

### 2. First Launch - Server Setup
When you first open the app, you'll see a Server Setup screen:

1. **Server IP Address**: Enter your VComm server IP
   - Example: `192.168.1.100`
   - Must be on the same network as server

2. **Port**: Default is `5000`
   - Change only if server uses different port

3. Tap **"Connect to Server"**

### 3. Login
After connecting to server:
1. Enter your **Callsign** (username)
2. Enter **Password**
3. Tap **"Login"**

---

## 🔧 Troubleshooting

### WebSocket Connection Failed
**Symptoms**: Messages not sending, "Not connected" warning

**Solutions**:
1. Check server is running:
   ```bash
   docker-compose ps
   # vcomm-messenger should be "Up"
   ```

2. Verify server IP:
   - Tap server info badge (bottom-right)
   - Tap "Change Server"
   - Re-enter correct IP

3. Check network:
   - Phone and server on same WiFi/LAN
   - Ping server from phone (use Termux or network tools)

4. Check firewall:
   ```bash
   # On server machine
   sudo ufw allow 5000/tcp
   # Or disable firewall temporarily for testing
   ```

### Audio/Video Call Not Working
**Symptoms**: Black screen, no audio, camera permission error

**Solutions**:
1. **Grant Permissions**:
   - Go to: **Settings → Apps → VComm Messenger → Permissions**
   - Enable: **Camera**, **Microphone**, **Storage**

2. **Check WebRTC**:
   - Calls only work on **local network** (no internet needed)
   - Both devices must be connected to same network
   - Ensure no VPN or proxy active

3. **Camera Access**:
   - Close other apps using camera
   - Restart app if camera stuck

### Server IP Changed
If server IP changes (e.g., router DHCP):

1. Tap server info badge (bottom-right)
2. Tap "Change Server"
3. Enter new IP
4. App will reload automatically

---

## 🔐 Permissions Required

The app requests these permissions:

| Permission | Purpose |
|------------|---------|
| **Internet** | Connect to VComm server |
| **Network State** | Check connection status |
| **Camera** | Video calls |
| **Microphone** | Audio & video calls |
| **Audio Settings** | Speaker/earpiece control |
| **Wake Lock** | Keep screen on during calls |
| **Storage** | Save/send images, files |

All permissions are **optional** except Internet and Network State.

---

## 📊 Features Working

### ✅ Fully Working
- [x] Text messaging (1-on-1 and groups)
- [x] Send images, files, voice notes
- [x] Audio calls (1-on-1)
- [x] Video calls (1-on-1)
- [x] Group calls (audio/video)
- [x] Online status
- [x] Typing indicators
- [x] Message history
- [x] User profiles

### ⚠️ Limitations (No FCM)
- [ ] **Incoming call notifications when app terminated**
  - Solution: Keep app running in background
  - Add app to battery exemption list

- [ ] **Background message sync**
  - Messages delivered when app is open
  - Check app periodically for new messages

---

## 🛠️ Developer Notes

### Build from Source
```bash
# 1. Install dependencies
npm install

# 2. Build web app
npm run build

# 3. Sync to Android
npx cap sync

# 4. Build APK
cd android
./gradlew assembleDebug

# APK location:
# android/app/build/outputs/apk/debug/app-debug.apk
```

### Release APK (Signed)
```bash
# 1. Generate keystore (one-time)
keytool -genkey -v -keystore vcomm-release.keystore \
  -alias vcomm -keyalg RSA -keysize 2048 -validity 10000

# 2. Build release APK
cd android
./gradlew assembleRelease

# 3. Sign APK (if needed)
# Or configure signing in android/app/build.gradle
```

### Remote Debugging
```bash
# 1. Enable USB debugging on Android device
# 2. Connect via USB
# 3. Open Chrome on PC:
chrome://inspect

# 4. Click "inspect" on VComm Messenger
# You'll see console logs, network, etc.
```

---

## 📞 Server Configuration

Ensure server is configured for mobile access:

### docker-compose.yml
```yaml
services:
  vcomm-app:
    ports:
      - "5000:5000"  # Accessible on LAN
    environment:
      - HTTPS_ENABLED=true
      - NODE_ENV=production
```

### Network Access
```bash
# Get server IP
ip addr show | grep inet

# Test from phone browser
# Open: https://192.168.1.100:5000
# Should see VComm login page
```

### SSL Certificate
For HTTPS (recommended):
```bash
# Generate self-signed cert
openssl req -x509 -newkey rsa:4096 -keyout server.key \
  -out server.crt -days 365 -nodes

# Place in certs/ directory
mkdir -p certs
mv server.key server.crt certs/

# Restart server
docker-compose restart
```

**Note**: Android will show "Not secure" warning for self-signed certs.
- Tap "Advanced" → "Proceed anyway"
- Or install cert in Android trusted certificates

---

## 🔄 Updates

To update the app:

1. **Rebuild APK** with new changes
2. **Uninstall** old version or **install over** (if same signing key)
3. Server config is preserved (no need to re-enter IP)

---

## 🆘 Support

**Issue**: App crashes on startup
**Solution**: 
1. Clear app data: Settings → Apps → VComm → Storage → Clear Data
2. Reinstall APK
3. Check Android version (need 8.0+)

**Issue**: Slow performance
**Solution**:
1. Close other apps
2. Restart device
3. Check server load (CPU/RAM)

**Issue**: Can't send large files
**Solution**:
1. Server upload limit: 100MB (default)
2. Check storage space on device
3. Use WiFi (not mobile data)

---

## 📜 License
VComm Messenger - MIT License

---

## 🎯 Next Steps

After successful installation:

1. **Test messaging** - Send text to another user
2. **Test calls** - Make audio/video call
3. **Join groups** - Or create new group chat
4. **Customize profile** - Add photo, update status

For production deployment:
- Use release APK (signed)
- Configure static server IP or DNS
- Setup HTTPS with valid certificate
- Add app to MDM for enterprise distribution

---

**Build Date**: November 12, 2025  
**Version**: 1.0.0-capacitor  
**Platform**: Android 8.0+
