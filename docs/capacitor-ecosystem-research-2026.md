# Capacitor Ecosystem Research — 2026

> Compiled: 2026 | Covers: Capacitor 6–8, React, WASM, SQLite, Web Workers, Android Foreground Services

---

## Table of Contents

1. [Capacitor Version Landscape](#1-capacitor-version-landscape)
2. [Capacitor + React Setup (Vite)](#2-capacitor--react-setup-vite)
3. [Background Audio & Foreground Services](#3-background-audio--foreground-services)
4. [Custom Native Capacitor Plugin (Android)](#4-custom-native-capacitor-plugin-android)
5. [Web Workers + WASM in Capacitor](#5-web-workers--wasm-in-capacitor)
6. [WASM in Android WebView — Full Analysis](#6-wasm-in-android-webview--full-analysis)
7. [SQLite in Capacitor](#7-sqlite-in-capacitor)
8. [Recommended Project Structure](#8-recommended-project-structure)
9. [Key Gotchas & Limitations](#9-key-gotchas--limitations)
10. [References](#10-references)

---

## 1. Capacitor Version Landscape

| Version | Status | Release | EOL |
|---------|--------|---------|-----|
| **Capacitor 8** | ✅ Current (active) | Dec 8, 2025 (8.0.0) → Feb 11, 2026 (8.1.0) | — |
| **Capacitor 7** | ⚠️ Maintenance | 2025 | Jun 8, 2026 (maintenance) / Dec 8, 2026 (extended) |
| **Capacitor 6** | 🔴 End of life | 2024 | Expired |

### Capacitor 8 Requirements

| Dependency | Minimum Version |
|------------|----------------|
| Node.js | 22+ |
| Android Studio | Otter 2025.2.1+ |
| Android Target SDK | API 24+ (Android 7.0) |
| Xcode | 26.0+ |
| iOS Deployment Target | 15+ |

### Capacitor 8 Key Changes
- **iOS**: Swift Package Manager (SPM) is now the default (CocoaPods still supported for legacy)
- **Android**: Built-in edge-to-edge display with `SystemBars` API for automatic status/navigation bar insets
- **CLI**: `npx cap migrate` tool for automated upgrades
- **Breaking**: Removal of some legacy plugin support, config property updates, Android layout XML changes

### Recommendation
**Start new projects on Capacitor 8.** If constraints require Capacitor 6, the plugin ecosystem still largely supports it, but you'll be on unsupported versions. Capacitor 7 buys time until Dec 2026.

---

## 2. Capacitor + React Setup (Vite)

### Build Tool: Vite is the Only Correct Choice

**Create React App is officially deprecated** (React team announcement, Feb 2025). Do not use CRA for new projects.

| | Vite | CRA (Deprecated) |
|---|---|---|
| Status | Active, recommended | **Deprecated**, unmaintained |
| Dev server startup | ~1–2 seconds | 10–30 seconds |
| HMR speed | Near-instant | Sluggish |
| Bundle size | Smaller (Rollup) | Larger (Webpack 4) |
| PWA support | Excellent (`vite-plugin-pwa`) | Manual |
| TypeScript | First-class | Bolted on |

### Setup Steps

```bash
# Create project
npm create vite@latest my-app -- --template react-ts
cd my-app

# Install Capacitor
npm install @capacitor/core @capacitor/cli

# Initialize Capacitor
npx cap init

# Set webDir to 'dist' (Vite output) in capacitor.config.ts
# Build the web app
npm run build

# Add Android platform
npm install @capacitor/android
npx cap add android

# Sync and open
npx cap sync
npx cap open android
```

### capacitor.config.ts

```typescript
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.myapp',
  appName: 'My App',
  webDir: 'dist',  // Vite outputs to 'dist', NOT 'build'
};

export default config;
```

### React ↔ Capacitor Plugin Communication

Capacitor plugins expose async JavaScript APIs that React code calls directly:

```typescript
// In any React component or hook
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType } from '@capacitor/camera';

function useNativeCamera() {
  const takePicture = async () => {
    if (Capacitor.isNativePlatform()) {
      const image = await Camera.getPhoto({
        resultType: CameraResultType.Uri,
        quality: 90,
      });
      return image.webPath;
    }
  };
  return { takePicture };
}
```

For **custom plugins**, use `registerPlugin`:

```typescript
import { registerPlugin } from '@capacitor/core';

interface MyPluginInterface {
  startService(options: { duration: number }): Promise<void>;
  stopService(): Promise<void>;
}

const MyPlugin = registerPlugin<MyPluginInterface>('MyPlugin');

// Usage in React
await MyPlugin.startService({ duration: 3600 });
```

### Live Reload During Development

```typescript
// capacitor.config.ts (dev only)
const config: CapacitorConfig = {
  // ...
  server: {
    url: 'http://192.168.1.100:5173', // your Vite dev server
    cleartext: true,
  },
};
```

---

## 3. Background Audio & Foreground Services

### Plugin Landscape

| Plugin | Purpose | Maintained | Cap 6+ | Cap 8 |
|--------|---------|-----------|--------|-------|
| **@capawesome-team/capacitor-android-foreground-service** | Android foreground service with notification | ✅ Active | ✅ | ✅ |
| **@capgo/capacitor-audio-recorder** | Audio recording (mic), background-aware | ✅ Active | ✅ | ✅ |
| **@capgo/native-audio** | Audio playback, background, HLS streaming | ✅ Active | ✅ | ✅ |
| **@mediagrid/capacitor-native-audio** | Audio playback with Media3 integration | ✅ Active | ✅ | ✅ |
| **@capacitor-community/native-audio** | Basic local audio playback | ⚠️ Limited | ✅ | ❓ |
| ~~@capacitor-community/background-mode~~ | **Deprecated/abandoned** — do not use | 🔴 | — | — |

### The Foreground Service Plugin

The **@capawesome-team/capacitor-android-foreground-service** plugin is the standard approach:

```bash
npm install @capawesome-team/capacitor-android-foreground-service
npx cap sync
```

**AndroidManifest.xml** additions:

```xml
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />
<uses-permission android:name="android.permission.WAKE_LOCK" />

<!-- Inside <application> -->
<receiver android:name="io.capawesome.capacitorjs.plugins.foregroundservice.NotificationActionBroadcastReceiver" />
<service
    android:name="io.capawesome.capacitorjs.plugins.foregroundservice.AndroidForegroundService"
    android:foregroundServiceType="microphone" />
```

**Usage:**

```typescript
import { ForegroundService } from '@capawesome-team/capacitor-android-foreground-service';

// Start foreground service
await ForegroundService.startForegroundService({
  id: 1,
  title: 'Recording Audio',
  body: 'Microphone is active',
  smallIcon: 'ic_stat_mic',
  notificationChannelId: 'audio_recording',
  silent: false,
});

// Stop when done
await ForegroundService.stopForegroundService();
```

### ⚠️ Android Foreground Service Type Requirements (Android 14+)

Android 14+ requires declaring the exact `foregroundServiceType`. For microphone access:
- Use `android:foregroundServiceType="microphone"`
- Requires `FOREGROUND_SERVICE_MICROPHONE` permission
- Runtime permission for `RECORD_AUDIO` must also be granted

---

## 4. Custom Native Capacitor Plugin (Android)

For a **persistent foreground service capturing microphone audio**, you'll likely need a custom plugin.

### Scaffold

```bash
npx @capacitor/create-plugin
# Follow prompts: name, package ID, etc.
```

### Plugin Structure

```
my-plugin/
├── android/
│   └── src/main/java/com/example/plugin/
│       ├── PersistentAudioPlugin.java      # Capacitor plugin bridge
│       └── AudioCaptureService.java        # Android foreground service
├── src/
│   ├── definitions.ts                      # TypeScript interface
│   ├── index.ts                            # registerPlugin
│   └── web.ts                              # Web fallback
├── package.json
└── tsconfig.json
```

### TypeScript Definitions (`src/definitions.ts`)

```typescript
export interface PersistentAudioPlugin {
  startCapture(options: {
    sampleRate?: number;
    channelConfig?: 'mono' | 'stereo';
    notificationTitle?: string;
  }): Promise<void>;

  stopCapture(): Promise<{ filePath: string; duration: number }>;

  addListener(
    eventName: 'audioBuffer',
    callback: (data: { buffer: string; timestamp: number }) => void,
  ): Promise<PluginListenerHandle>;
}
```

### Native Java Implementation (skeleton)

```java
@CapacitorPlugin(name = "PersistentAudio")
public class PersistentAudioPlugin extends Plugin {

    @PluginMethod
    public void startCapture(PluginCall call) {
        int sampleRate = call.getInt("sampleRate", 16000);
        String title = call.getString("notificationTitle", "Recording");

        Intent intent = new Intent(getContext(), AudioCaptureService.class);
        intent.putExtra("sampleRate", sampleRate);
        intent.putExtra("title", title);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getContext().startForegroundService(intent);
        }
        call.resolve();
    }

    @PluginMethod
    public void stopCapture(PluginCall call) {
        Intent intent = new Intent(getContext(), AudioCaptureService.class);
        getContext().stopService(intent);

        JSObject result = new JSObject();
        result.put("filePath", "/path/to/recording.pcm");
        result.put("duration", 120);
        call.resolve(result);
    }
}
```

### AudioCaptureService.java (skeleton)

```java
public class AudioCaptureService extends Service {
    private AudioRecord recorder;
    private boolean isRecording = false;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        createNotificationChannel();
        Notification notification = buildNotification(intent.getStringExtra("title"));
        startForeground(1, notification);

        int sampleRate = intent.getIntExtra("sampleRate", 16000);
        startRecording(sampleRate);

        return START_STICKY; // Restart if killed
    }

    private void startRecording(int sampleRate) {
        int bufferSize = AudioRecord.getMinBufferSize(
            sampleRate,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        );

        recorder = new AudioRecord(
            MediaRecorder.AudioSource.MIC,
            sampleRate,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            bufferSize
        );

        recorder.startRecording();
        isRecording = true;

        new Thread(() -> {
            byte[] buffer = new byte[bufferSize];
            while (isRecording) {
                int read = recorder.read(buffer, 0, bufferSize);
                // Process audio buffer: write to file, stream to WASM, etc.
            }
        }).start();
    }

    @Override
    public void onDestroy() {
        isRecording = false;
        if (recorder != null) {
            recorder.stop();
            recorder.release();
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) { return null; }
}
```

### Register in `MainActivity.java`

```java
public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PersistentAudioPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
```

---

## 5. Web Workers + WASM in Capacitor

### Can Web Workers Run WASM in a Capacitor App?

**Yes, with caveats.**

| Feature | Android WebView | iOS WKWebView | Chrome/Firefox |
|---------|----------------|---------------|----------------|
| Web Workers | ✅ Supported (API 24+) | ✅ Supported | ✅ |
| Basic WASM (`instantiate`) | ✅ Supported | ✅ Supported | ✅ |
| WASM in Web Worker | ✅ Works | ✅ Works | ✅ |
| `SharedArrayBuffer` | 🔴 **NOT supported** | ✅ (iOS 15.2+) | ✅ |
| WASM Threads (pthreads) | 🔴 **NOT supported** | ✅ | ✅ |
| Cross-Origin Isolation | 🔴 **NOT supported** | ✅ | ✅ |
| `instantiateStreaming` | ✅ Supported | ✅ Supported | ✅ |

### The SharedArrayBuffer Problem — CRITICAL

**Android WebView does NOT support cross-origin isolation (as of Q1 2026).**

This means:
- `SharedArrayBuffer` is **unavailable**
- WASM compiled with `-pthread` (threaded WASM) **will not work**
- `Atomics` exists but is useless without SAB
- There is a [Chromium feature request](https://issues.chromium.org/issues/404645676) tracking this, but no ETA for WebView

**Document Isolation Policy** (Chrome 137+, desktop) was planned for Android "later in 2025" but has **not shipped for WebView** as of early 2026.

### What DOES Work

A Web Worker can load and run a **single-threaded WASM module** inside Android WebView:

```typescript
// worker.ts
import init, { processAudio } from './my_wasm_module';

self.onmessage = async (e) => {
  await init();  // Initialize WASM module
  const result = processAudio(e.data.audioBuffer);
  self.postMessage({ result });
};
```

```typescript
// React component
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

worker.postMessage({ audioBuffer: pcmData });
worker.onmessage = (e) => {
  console.log('WASM result:', e.data.result);
};
```

### Architecture Implication

Since WASM threads don't work in Android WebView, your WASM module must be compiled as **single-threaded**. For CPU-heavy work, consider:

1. **Multiple Web Workers** each running a separate WASM instance (data parallelism via `postMessage`, no shared memory)
2. **Native plugin** for truly parallel work (Kotlin/Java threads with JNI to native C/Rust)
3. **Hybrid**: Light WASM processing in WebView, heavy processing offloaded to a native plugin

---

## 6. WASM in Android WebView — Full Analysis

### Support Status

| API | Android WebView | Notes |
|-----|----------------|-------|
| `WebAssembly.instantiate()` | ✅ | Core API, fully supported |
| `WebAssembly.instantiateStreaming()` | ✅ | Requires proper MIME type (`application/wasm`) |
| `WebAssembly.Memory` | ✅ | Non-shared only |
| `WebAssembly.Table` | ✅ | |
| Exception handling | ✅ | Chrome 95+ / WebView 95+ |
| SIMD | ✅ | Chrome 91+ |
| Tail calls | ✅ | Chrome 112+ |
| Bulk memory ops | ✅ | Chrome 75+ |
| Multi-value returns | ✅ | Chrome 85+ |
| **Threads (pthreads)** | 🔴 | Requires SAB → requires COI → not in WebView |
| **Shared Memory** | 🔴 | Same as above |

### Performance: WebView vs Chrome

Reports from the field (2025 Stack Overflow, Ionic forums):

- **Baseline WASM execution**: WebView performs at **~80–90% of Chrome** for computational workloads
- **Idle time spikes**: Some developers report excessive idle gaps during user interactions in React+Capacitor apps on Android WebView (not reproducible on iOS or Chrome)
- **JS ↔ native bridge overhead**: The Capacitor bridge adds latency per call — minimize back-and-forth
- **Memory**: WebView may have tighter memory limits than Chrome; large WASM heaps (>256 MB) may cause issues on low-end devices

### Optimization Strategies

1. **Sequential memory access** — optimize WASM for linear memory patterns
2. **Minimize JS-to-native bridge calls** — batch operations
3. **Keep WebView updated** — Android WebView updates via Play Store; test on various versions
4. **Compile with `-O3 -s SINGLE_THREADED=1`** for single-threaded WASM
5. **Use `instantiateStreaming`** for faster module loading

### Restrictions

- **No `SharedArrayBuffer`** — no shared memory between main thread and workers
- **No cross-origin isolation** — cannot set COOP/COEP headers effectively in WebView
- **File:// protocol quirks** — Capacitor serves from a custom scheme (`capacitor://`), which generally works but test WASM loading paths carefully
- **Device fragmentation** — WebView version varies across OEMs and Android versions

---

## 7. SQLite in Capacitor

### @capacitor-community/sqlite

**Status**: ✅ Actively maintained through 2026, supporting Capacitor 6–8.

```bash
npm install @capacitor-community/sqlite
npx cap sync
```

### Configuration

```typescript
// capacitor.config.ts
const config: CapacitorConfig = {
  plugins: {
    CapacitorSQLite: {
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      iosIsEncryption: false,
      androidIsEncryption: false,
    },
  },
};
```

### Platform Support

| Platform | Storage Backend | Encryption |
|----------|----------------|------------|
| Android | Native SQLite | ✅ SQLCipher |
| iOS | Native SQLite | ✅ SQLCipher |
| Electron | Native SQLite | ✅ SQLCipher |
| Web | IndexedDB (via `jeep-sqlite`) | ❌ |

### Usage for Event Queuing

```typescript
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';

const sqlite = new SQLiteConnection(CapacitorSQLite);

// Create/open database
const db: SQLiteDBConnection = await sqlite.createConnection(
  'events',    // database name
  false,       // encrypted
  'no-encryption',
  1,           // version
  false        // readonly
);
await db.open();

// Create queue table
await db.execute(`
  CREATE TABLE IF NOT EXISTS event_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    synced INTEGER DEFAULT 0,
    retry_count INTEGER DEFAULT 0
  );
`);

// Enqueue event
await db.run(
  `INSERT INTO event_queue (event_type, payload, created_at) VALUES (?, ?, ?)`,
  ['audio_segment', JSON.stringify({ file: 'rec_001.pcm', duration: 30 }), Date.now()]
);

// Dequeue for sync (get unsynced, ordered)
const result = await db.query(
  `SELECT * FROM event_queue WHERE synced = 0 ORDER BY created_at ASC LIMIT 10`
);

// Mark as synced
await db.run(
  `UPDATE event_queue SET synced = 1 WHERE id IN (?, ?, ?)`,
  [1, 2, 3]
);

// Clean up old synced events
await db.run(
  `DELETE FROM event_queue WHERE synced = 1 AND created_at < ?`,
  [Date.now() - 7 * 24 * 60 * 60 * 1000]
);
```

### Important Notes

- **No built-in queue mechanism** — you must implement serialization/mutex logic in your app code
- **Transactions** — use `db.executeTransaction()` or `BEGIN/COMMIT` for batch writes
- **Web fallback** — uses IndexedDB under the hood; limited by browser storage quotas
- **Connection management** — always close connections when done to avoid leaks
- **The lead maintainer stepped down** after Cap 6, but new contributors have continued maintenance

---

## 8. Recommended Project Structure

```
my-capacitor-app/
├── android/                          # Generated by `npx cap add android`
│   ├── app/
│   │   ├── src/main/
│   │   │   ├── java/com/example/app/
│   │   │   │   ├── MainActivity.java # Register custom plugins here
│   │   │   │   └── plugins/          # Custom native plugins
│   │   │   │       ├── PersistentAudioPlugin.java
│   │   │   │       └── AudioCaptureService.java
│   │   │   ├── AndroidManifest.xml
│   │   │   └── res/
│   │   └── build.gradle
│   └── build.gradle
├── ios/                              # Generated by `npx cap add ios`
├── src/                              # React + TypeScript source
│   ├── components/
│   ├── hooks/
│   │   └── useAudioCapture.ts        # Hook wrapping native plugin
│   ├── plugins/
│   │   └── persistent-audio.ts       # registerPlugin + TypeScript types
│   ├── services/
│   │   ├── event-queue.ts            # SQLite-backed event queue
│   │   └── sync-service.ts           # Sync queue to backend
│   ├── workers/
│   │   └── wasm-processor.worker.ts  # Web Worker for WASM processing
│   ├── wasm/
│   │   ├── my_module.wasm
│   │   └── my_module.js              # Generated JS glue
│   ├── App.tsx
│   ├── main.tsx
│   └── vite-env.d.ts
├── public/
├── dist/                             # Vite build output → Capacitor webDir
├── capacitor.config.ts
├── vite.config.ts
├── tsconfig.json
├── package.json
└── package-lock.json
```

### vite.config.ts for Capacitor + WASM + Workers

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    target: 'es2020',  // Needed for WASM + top-level await
  },
  worker: {
    format: 'es',      // ES module workers
  },
  optimizeDeps: {
    exclude: ['my-wasm-package'],  // Don't pre-bundle WASM packages
  },
  server: {
    headers: {
      // These headers enable SharedArrayBuffer in Chrome dev,
      // but WON'T help in Android WebView production
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
});
```

---

## 9. Key Gotchas & Limitations

### 🔴 Critical

| Issue | Impact | Workaround |
|-------|--------|------------|
| **No SharedArrayBuffer in Android WebView** | WASM threads don't work, no shared memory between workers | Compile WASM single-threaded; use multiple workers with `postMessage`; offload to native plugins |
| **No cross-origin isolation in Android WebView** | Blocks SAB, WASM threads, high-resolution timers | No workaround in WebView; must use native code for parallel processing |
| **CRA is deprecated** | No updates, security patches, or features | Use Vite for all new projects |

### 🟡 Important

| Issue | Impact | Workaround |
|-------|--------|------------|
| **WebView version fragmentation** | Different devices have different WebView versions with different feature support | Test on range of devices; set minimum Android API level appropriately |
| **Worker/ServiceWorker lifecycle** | Android may kill workers more aggressively than browsers; ServiceWorker persistence is unreliable | Use native foreground services for persistent tasks; handle worker restart gracefully |
| **JS ↔ native bridge latency** | Each Capacitor plugin call crosses the bridge; high-frequency calls are expensive | Batch operations; minimize bridge crossings; send larger payloads less frequently |
| **Android 14+ foreground service types** | Must declare exact service type in manifest; wrong type = crash | Always specify `foregroundServiceType` matching your permission (`microphone`, `mediaPlayback`, etc.) |
| **SQLite on web** | Uses IndexedDB emulation; different performance characteristics and storage limits | Use native platforms for production; web for development/testing only |
| **WASM MIME type** | `instantiateStreaming` requires `Content-Type: application/wasm` | Vite handles this correctly; verify if using custom server |

### 🟢 Good News

| Feature | Status |
|---------|--------|
| Basic WASM in Web Workers (single-threaded) | ✅ Works in Android WebView |
| WASM SIMD | ✅ Supported in modern WebView |
| Capacitor plugin ecosystem | ✅ Active and growing |
| SQLite plugin | ✅ Maintained through 2026 |
| Vite + React + TypeScript + Capacitor | ✅ Well-supported, fast, modern |
| Foreground service plugins | ✅ Multiple maintained options |

---

## 10. References

### Official Documentation
- [Capacitor Getting Started](https://capacitorjs.com/docs/getting-started)
- [Capacitor with React](https://capacitorjs.com/solution/react)
- [Updating to Capacitor 8](https://capacitorjs.com/docs/updating/8-0)
- [Capacitor Android Custom Code](https://capacitorjs.com/docs/android/custom-code)
- [Capacitor Plugin Development](https://capacitorjs.com/docs/plugins/android)
- [Capacitor WebView Docs](https://ionicframework.com/docs/core-concepts/webview)

### Plugins
- [@capawesome-team/capacitor-android-foreground-service](https://capawesome.io/plugins/android-foreground-service/) — Foreground service
- [@capgo/capacitor-audio-recorder](https://github.com/Cap-go/capacitor-audio-recorder) — Audio recording
- [@capacitor-community/sqlite](https://github.com/capacitor-community/sqlite) — SQLite database
- [@capgo/native-audio](https://github.com/Cap-go/capacitor-native-audio) — Audio playback

### WebView & WASM
- [Can I WebView: WASM](https://caniwebview.com/features/web-feature-wasm/)
- [Can I WebView: SharedArrayBuffer](https://caniwebview.com/features/web-feature-shared-memory/)
- [Chromium Issue: COI in WebView](https://issues.chromium.org/issues/404645676)
- [Chrome Document Isolation Policy](https://developer.chrome.com/blog/document-isolation-policy)
- [Android WebView Compatibility](https://chromium.googlesource.com/chromium/src/+/HEAD/android_webview/docs/web-platform-compatibility.md)
- [State of WebAssembly 2025–2026 (Uno Platform)](https://platform.uno/blog/the-state-of-webassembly-2025-2026/)

### Build Tooling
- [React Sunsetting CRA](https://react.dev/blog/2025/02/14/sunsetting-create-react-app)
- [Vite Documentation](https://vitejs.dev/)
