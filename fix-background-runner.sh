#!/bin/bash

# Script untuk fix background-runner .aar dependency issue
# Jalankan script ini setelah npx cap sync

echo "🔧 Fixing background-runner .aar dependency..."

# Lokasi file .aar source
AAR_SOURCE="node_modules/@capacitor/background-runner/android/src/main/libs/android-js-engine-release.aar"

# Lokasi target
TARGET_DIR1="android/capacitor-cordova-android-plugins/src/main/libs"
TARGET_DIR2="android/app/libs"

# Buat direktori jika belum ada
mkdir -p "$TARGET_DIR1"
mkdir -p "$TARGET_DIR2"

# Copy file .aar ke kedua lokasi
if [ -f "$AAR_SOURCE" ]; then
    echo "📦 Copying android-js-engine-release.aar..."
    cp "$AAR_SOURCE" "$TARGET_DIR1/"
    cp "$AAR_SOURCE" "$TARGET_DIR2/"
    echo "✅ File .aar successfully copied to:"
    echo "   - $TARGET_DIR1/"
    echo "   - $TARGET_DIR2/"
else
    echo "❌ Error: $AAR_SOURCE not found!"
    echo "   Make sure you have run 'npm install' first."
    exit 1
fi

echo "✅ Background-runner fix complete!"
echo ""
echo "Now you can run: cd android && ./gradlew assembleDebug --no-daemon"
