#!/bin/bash
# Unsigned simulator build. This does not enroll a device or distribute the app.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(uname -s)" != Darwin ]]; then
  echo 'Run this on a Mac with Xcode and an iOS Simulator runtime installed.' >&2
  exit 1
fi
npm run mobile:sync
plutil -lint ios/App/App/Info.plist ios/App/App/PrivacyInfo.xcprivacy
xcodebuild -project ios/App/App.xcodeproj -scheme App \
  -destination 'generic/platform=iOS Simulator' -configuration Debug \
  -derivedDataPath "$PWD/ios/DerivedData" CODE_SIGNING_ALLOWED=NO build
