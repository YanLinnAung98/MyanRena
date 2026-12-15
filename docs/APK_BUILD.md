# MyanRena Android APK — build guide (Stage 4)

App identity: **MyanRena**, package id **`com.yan.myanrena`**
(`vanguard-arena/capacitor.config.json`). The APK bundles the web build
(`webDir: dist`) — solo games work fully offline, no `server.url` remote
loading. Online features (rooms, leaderboard) still need internet.

## How the APK is built

GitHub Actions workflow **`.github/workflows/build-game-apk.yml`**
("Build MyanRena Android APK"):

- Runs automatically on every push to `main` that touches `vanguard-arena/**`,
  and manually via **Actions → Build MyanRena Android APK → Run workflow**
  (inputs: `version_name` default `1.1.0`, `version_code` default `2` —
  increase `version_code` for every release you install over an older APK).
- Steps: install deps → lint → tests → `npm run build` → `npx cap add android`
  → `npx cap sync android` → apply owl icon/splash branding → Gradle
  `assembleDebug` → upload artifact **`MyanRena-Android-Debug`**
  (`MyanRena-debug.apk`, kept 14 days). Download it from the workflow run page
  and install on the phone (allow "install unknown apps" for your browser /
  file manager).
- A signed **release** APK is also built on manual runs when these repository
  secrets exist (Settings → Secrets and variables → Actions):
  `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
  `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. See
  `ANDROID_RELEASE_SIGNING.md` at the repo root. Without the secrets the
  release step is skipped and only the debug APK is produced.

## Icon & splash

`vanguard-arena/resources/icon.png.b64.txt` (1024×1024 owl icon) and
`splash.png.b64.txt` (2732×2732) are base64 text because snapshot pushes are
UTF-8 only. CI decodes them (`scripts/extract-android-resources.mjs`) and
`scripts/apply-android-branding.py` (Pillow) writes launcher icons for all
densities, the adaptive-icon foreground/background, and splash drawables into
the generated `android/` project. The `android/` folder itself is generated
in CI and is **not** committed (`npx cap add android` fails if it already
exists).

## Build locally (optional)

Needs Node 24, Java 17 and the Android SDK:

```bash
cd vanguard-arena
npm install --legacy-peer-deps
npm run build
npx cap add android        # first time only
npx cap sync android
node scripts/extract-android-resources.mjs
pip install pillow && python3 scripts/apply-android-branding.py
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

## PWA alternative (no APK needed)

Open https://yanlinnaung98.github.io/MyanRena/ in Chrome on Android →
menu → **Install app** (or Settings → အက်ပ် ထည့်သွင်းမည် inside the game).
The installed PWA runs standalone and solo games work offline.

## Exact workflow file

If `.github/workflows/build-game-apk.yml` ever needs to be recreated or
updated in the GitHub web UI (the Muse GitHub App cannot push workflow
files): open the repo → **Actions** tab → **New workflow** → **set up a
workflow yourself**, name it `build-game-apk.yml`, paste the content below,
and commit to `main`. To update the existing file instead: open
`.github/workflows/build-game-apk.yml` → pencil (Edit) → select all → paste
→ **Commit changes**.

```yaml
name: Build MyanRena Android APK

on:
  push:
    branches: ["main", "feat/android-foundation-phase1"]
    paths:
      - "vanguard-arena/**"
      - ".github/workflows/build-game-apk.yml"
  workflow_dispatch:
    inputs:
      version_name:
        description: Android versionName (for example 1.0.0)
        required: true
        default: "1.1.0"
        type: string
      version_code:
        description: Android versionCode (must increase for every APK release)
        required: true
        default: "2"
        type: string

permissions:
  contents: read

concurrency:
  group: myanrena-android-apk
  cancel-in-progress: false

jobs:
  build-android:
    name: Build MyanRena Android APK
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: vanguard-arena
    steps:
      - name: Checkout repository
        uses: actions/checkout@v5

      - name: Set up Node.js
        uses: actions/setup-node@v7
        with:
          node-version: 24.22.1

      - name: Set up Java
        uses: actions/setup-java@v6
        with:
          distribution: temurin
          java-version: "17"

      - name: Install web app dependencies
        run: npm install --legacy-peer-deps

      - name: TypeScript validation
        run: npm run lint

      - name: Run regression tests
        run: npm test

      - name: Build web assets
        run: npm run build

      - name: Install pinned Capacitor 6 toolchain
        run: npm install --no-save --legacy-peer-deps @capacitor/core@6.2.1 @capacitor/cli@6.2.1 @capacitor/android@6.2.1 @capacitor/splash-screen@6.0.3

      - name: Generate Android project from committed Capacitor configuration
        run: |
          npx cap add android
          npx cap sync android

      - name: Apply MyanRena owl icon and splash screens
        run: |
          node scripts/extract-android-resources.mjs
          pip install --quiet pillow
          python3 scripts/apply-android-branding.py

      - name: Apply Android app version
        env:
          APP_VERSION_NAME: ${{ github.event.inputs.version_name || '1.1.0' }}
          APP_VERSION_CODE: ${{ github.event.inputs.version_code || '2' }}
        run: |
          python3 - <<'PY'
          import os
          import re
          from pathlib import Path

          gradle_file = Path("android/app/build.gradle")
          text = gradle_file.read_text()
          version_name = os.environ["APP_VERSION_NAME"].strip()
          version_code = os.environ["APP_VERSION_CODE"].strip()
          if not re.fullmatch(r"[0-9]+", version_code) or int(version_code) < 1:
              raise SystemExit("version_code must be a positive integer")
          if not re.fullmatch(r"[0-9]+(?:\.[0-9]+){1,3}(?:[-+][A-Za-z0-9.-]+)?", version_name):
              raise SystemExit("version_name must be a valid numeric Android version string")
          text, code_count = re.subn(r"versionCode\s+\d+", f"versionCode {version_code}", text, count=1)
          text, name_count = re.subn(r"versionName\s+['\"][^'\"]+['\"]", f"versionName '{version_name}'", text, count=1)
          if code_count != 1 or name_count != 1:
              raise SystemExit("Could not safely locate versionCode/versionName in generated Gradle file")
          gradle_file.write_text(text)
          PY

      - name: Build Debug APK
        run: |
          cd android
          chmod +x gradlew
          ./gradlew --no-daemon assembleDebug
          mkdir -p ../apk-output
          cp app/build/outputs/apk/debug/app-debug.apk ../apk-output/MyanRena-debug.apk

      - name: Build signed Release APK when signing secrets are configured
        if: ${{ github.event_name == 'workflow_dispatch' }}
        env:
          ANDROID_KEYSTORE_BASE64: ${{ secrets.ANDROID_KEYSTORE_BASE64 }}
          ANDROID_KEYSTORE_PASSWORD: ${{ secrets.ANDROID_KEYSTORE_PASSWORD }}
          ANDROID_KEY_ALIAS: ${{ secrets.ANDROID_KEY_ALIAS }}
          ANDROID_KEY_PASSWORD: ${{ secrets.ANDROID_KEY_PASSWORD }}
        run: |
          if [ -z "$ANDROID_KEYSTORE_BASE64" ] || [ -z "$ANDROID_KEYSTORE_PASSWORD" ] || [ -z "$ANDROID_KEY_ALIAS" ] || [ -z "$ANDROID_KEY_PASSWORD" ]; then
            echo "Release signing secrets are not configured; skipping signed release APK."
            exit 0
          fi

          export ANDROID_KEYSTORE_PATH="$RUNNER_TEMP/myanrena-release.jks"
          printf '%s' "$ANDROID_KEYSTORE_BASE64" | base64 --decode > "$ANDROID_KEYSTORE_PATH"
          test -s "$ANDROID_KEYSTORE_PATH"

          cat >> android/app/build.gradle <<'GRADLE'

          // CI-only signing configuration. The keystore and credentials are supplied by GitHub Secrets.
          android {
              signingConfigs {
                  release {
                      storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
                      storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                      keyAlias System.getenv("ANDROID_KEY_ALIAS")
                      keyPassword System.getenv("ANDROID_KEY_PASSWORD")
                  }
              }
              buildTypes {
                  release {
                      signingConfig signingConfigs.release
                  }
              }
          }
          GRADLE

          cd android
          ./gradlew --no-daemon assembleRelease
          mkdir -p ../apk-output
          cp app/build/outputs/apk/release/app-release.apk ../apk-output/MyanRena-release.apk

      - name: Upload Debug APK
        uses: actions/upload-artifact@v7
        with:
          name: MyanRena-Android-Debug
          path: vanguard-arena/apk-output/MyanRena-debug.apk
          if-no-files-found: error
          retention-days: 14

      - name: Upload signed Release APK
        if: ${{ hashFiles('vanguard-arena/apk-output/MyanRena-release.apk') != '' }}
        uses: actions/upload-artifact@v7
        with:
          name: MyanRena-Android-Release
          path: vanguard-arena/apk-output/MyanRena-release.apk
          if-no-files-found: error
          retention-days: 30
```
