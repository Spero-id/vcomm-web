# Building APK for Different Servers

## Overview
VComm Messenger APK is configured at **build time** to connect to a specific server. The server URL is set via the `VITE_API_URL` environment variable in the `.env` file.

## Default Configuration
The default server is configured in `.env`:
```bash
VITE_API_URL=http://31.97.50.227:5000
```

## Building APK for Different Servers

### Option 1: Edit .env File (Recommended)
1. Open `.env` file in the project root
2. Change `VITE_API_URL` to your server IP:
   ```bash
   VITE_API_URL=http://192.168.1.100:5000
   ```
3. Build the APK:
   ```bash
   npm run build
   npx cap sync android
   cd android && ./gradlew assembleDebug
   ```
4. The APK will be at: `android/app/build/outputs/apk/debug/app-debug.apk`

### Option 2: Create Multiple .env Files
For managing multiple server configurations, create separate env files:

**`.env.server1`** (VPS Production):
```bash
VITE_API_URL=http://31.97.50.227:5000
```

**`.env.server2`** (Local Network):
```bash
VITE_API_URL=http://192.168.1.100:5000
```

**`.env.server3`** (Field Deployment):
```bash
VITE_API_URL=http://10.171.51.102:5000
```

### Building with Specific .env File
```bash
# Build for server 1 (VPS)
cp .env.server1 .env
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug

# Build for server 2 (Local)
cp .env.server2 .env
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

## Quick Build Script
Create `build-apk.sh` for quick builds:
```bash
#!/bin/bash
# Usage: ./build-apk.sh <server-ip> [port]

SERVER_IP=${1:-31.97.50.227}
SERVER_PORT=${2:-5000}

echo "Building APK for server: http://${SERVER_IP}:${SERVER_PORT}"

# Update .env
sed -i "s|VITE_API_URL=.*|VITE_API_URL=http://${SERVER_IP}:${SERVER_PORT}|" .env

# Build
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug

echo "✅ APK built: android/app/build/outputs/apk/debug/app-debug.apk"
echo "Server URL: http://${SERVER_IP}:${SERVER_PORT}"
```

Make executable:
```bash
chmod +x build-apk.sh
```

Usage:
```bash
./build-apk.sh 192.168.1.100        # Build for 192.168.1.100:5000
./build-apk.sh 10.171.51.102 8080  # Build for 10.171.51.102:8080
```

## Network Security
The APK is configured to allow HTTP connections to the following IP ranges (see `android/app/src/main/res/xml/network_security_config.xml`):
- `localhost` / `127.0.0.1`
- `10.0.0.0/8` (Private network)
- `172.16.0.0/12` (Private network)
- `192.168.0.0/16` (Private network - includes all 192.168.*.* addresses)
- `31.97.50.227` (VPS server)
- Specific IPs: `192.168.200.105`, `192.168.201.105`, etc.

## Important Notes
1. **No Runtime Server Selection**: Server URL is fixed at build time. To change servers, rebuild the APK.
2. **Subnet Support**: All `192.168.*.*` addresses are already whitelisted via `192.168.0.0/16`.
3. **Production Builds**: For release builds, use `./gradlew assembleRelease` and sign the APK.
4. **Version Management**: Tag each build with server info (e.g., `vcomm-1.0-server1.apk`).

## Troubleshooting
- **Connection Refused**: Verify server IP is correct and server is running
- **Network Error**: Check if IP is whitelisted in `network_security_config.xml`
- **Build Fails**: Run `npm install` and `npx cap sync android` first
