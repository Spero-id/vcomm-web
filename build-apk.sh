#!/bin/bash

# VComm Messenger - Build APK Script
# Quick build script for generating Android APK

set -e  # Exit on error

echo "🚀 VComm Messenger - APK Build Script"
echo "======================================"
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Step 1: Check dependencies
echo -e "${BLUE}[1/6]${NC} Checking dependencies..."
if ! command -v npm &> /dev/null; then
    echo -e "${RED}❌ npm not found. Please install Node.js${NC}"
    exit 1
fi

if ! command -v npx &> /dev/null; then
    echo -e "${RED}❌ npx not found. Please install Node.js${NC}"
    exit 1
fi

echo -e "${GREEN}✓${NC} Dependencies OK"
echo ""

# Step 2: Install npm packages (if needed)
if [ ! -d "node_modules" ]; then
    echo -e "${BLUE}[2/6]${NC} Installing npm packages..."
    npm install
else
    echo -e "${BLUE}[2/6]${NC} Skipping npm install (node_modules exists)"
fi
echo ""

# Step 3: Build web application
echo -e "${BLUE}[3/6]${NC} Building web application..."
npm run build
echo -e "${GREEN}✓${NC} Web build complete"
echo ""

# Step 4: Sync to Capacitor
echo -e "${BLUE}[4/5]${NC} Syncing to Android..."
npx cap sync
echo -e "${GREEN}✓${NC} Sync complete"
echo ""

# Step 4.5: Fix background-runner dependency
echo -e "${BLUE}[4.5/6]${NC} Fixing background-runner dependencies..."
./fix-background-runner.sh
echo ""

# Step 5: Build APK
echo -e "${BLUE}[5/6]${NC} Building Android APK..."
cd android

# Check if gradlew exists
if [ ! -f "./gradlew" ]; then
    echo -e "${RED}❌ gradlew not found. Run 'npx cap add android' first${NC}"
    exit 1
fi

# Make gradlew executable
chmod +x ./gradlew

# Build debug APK
./gradlew assembleDebug

cd ..
echo -e "${GREEN}✓${NC} APK build complete"
echo ""

# Find APK location
APK_PATH="android/app/build/outputs/apk/debug/app-debug.apk"

if [ -f "$APK_PATH" ]; then
    APK_SIZE=$(du -h "$APK_PATH" | cut -f1)
    echo "======================================"
    echo -e "${GREEN}✅ SUCCESS!${NC}"
    echo "======================================"
    echo ""
    echo "📦 APK Location:"
    echo "   $APK_PATH"
    echo ""
    echo "📊 APK Size: $APK_SIZE"
    echo ""
    echo "📲 Install on device:"
    echo "   adb install $APK_PATH"
    echo ""
    echo "📤 Or transfer to device and install manually"
    echo ""
else
    echo -e "${RED}❌ APK not found at expected location${NC}"
    echo "Check android/app/build/outputs/apk/ directory"
    exit 1
fi
