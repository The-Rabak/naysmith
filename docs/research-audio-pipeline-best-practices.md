# Best Practices: Always-On Audio Processing Pipeline on Android (Web Technologies)

> **Research Date:** 2026 | **Sources:** Official docs, GitHub projects, academic papers, community benchmarks
> **Stack:** Capacitor + Web Workers + WASM + Android Foreground Service

---

## Table of Contents

1. [Whisper.cpp WASM for On-Device STT](#1-whispercpp-wasm-for-on-device-stt)
2. [Voice Activity Detection (VAD) in WASM](#2-voice-activity-detection-vad-in-wasm)
3. [Speaker Verification/Identification in WASM](#3-speaker-verificationidentification-in-wasm)
4. [Capacitor Foreground Service for Android](#4-capacitor-foreground-service-for-android)
5. [Audio Chunking & Processing Pipeline](#5-audio-chunking--processing-pipeline)
6. [Battery Optimization Strategies](#6-battery-optimization-strategies)
7. [Privacy-First Audio Processing](#7-privacy-first-audio-processing)
8. [Recommended Architecture](#8-recommended-architecture)

---

## 1. Whisper.cpp WASM for On-Device STT

### Current State (2026)

Whisper.cpp provides official WASM build targets via Emscripten with SIMD support. The project is actively maintained at [github.com/ggml-org/whisper.cpp](https://github.com/ggml-org/whisper.cpp) and includes a dedicated `examples/whisper.wasm/` directory with build scripts and a working browser demo.

**Key facts:**
- WASM builds support Web Workers for background processing
- SIMD acceleration is available in Chrome/Edge (not all Firefox versions)
- Quantized models (ggml Q4/Q5) dramatically reduce download and memory footprint
- Models are downloaded from [Hugging Face (ggerganov/whisper.cpp)](https://huggingface.co/ggerganov/whisper.cpp)

### Model Size Comparison for Mobile

| Model | Original | Q5_1 Download | Q4 Download | WASM RAM (Q5) | WASM RAM (Q4) |
|-------|----------|---------------|-------------|---------------|---------------|
| **tiny.en** | ~75 MB | **31 MB** | ~28 MB | 80–100 MB | ~75–90 MB |
| **base.en** | ~142 MB | **57 MB** | ~52 MB | 160–180 MB | ~150–170 MB |
| **small.en** | ~466 MB | ~180 MB | ~165 MB | 400+ MB | 380+ MB |

### Performance Benchmarks on Mobile

| Model | Device Context | Speed (vs real-time) | Viable? | Notes |
|-------|---------------|---------------------|---------|-------|
| tiny.en Q5_1 | Mobile Chrome | 0.3–0.7x RT | ⚠️ Marginal | Only for short utterances (<30s) |
| base.en Q5_1 | Mobile Chrome | 0.2–0.5x RT | ❌ Slow | Noticeable lag, heavy memory |
| small.en | Mobile Chrome | <0.2x RT | ❌ No | Not recommended for mobile |
| tiny.en Q5_1 | Desktop Chrome | 2–3x RT | ✅ Yes | Practical for all use cases |
| base.en Q5_1 | Desktop Chrome | 1–2x RT | ✅ Yes | Good accuracy/speed balance |

> **RT = Real-Time.** 1x means 60s of audio takes 60s to transcribe. Values >1x are faster than real-time.

### Recommendation for Mobile

**Use `tiny.en` with Q5_1 quantization.** It's the only model that approaches acceptable speed on mobile browsers via WASM. For your pipeline, this is fine because:

1. VAD pre-filters so Whisper only processes confirmed speech segments (short clips)
2. Keyword matching doesn't require perfect transcription — high recall on target phrases matters more
3. 31 MB download is acceptable for a one-time model cache

### Building Whisper.cpp for WASM

```bash
# Clone and build
git clone https://github.com/ggml-org/whisper.cpp
cd whisper.cpp

# Build WASM with SIMD and threading support
emcmake cmake -B build-wasm \
  -DWHISPER_WASM=ON \
  -DWHISPER_WASM_SINGLE_FILE=ON \
  -DCMAKE_BUILD_TYPE=Release
cmake --build build-wasm

# Output: whisper.wasm, whisper.js (glue code)
```

### Web Worker Integration Pattern

```typescript
// whisper-worker.ts — runs in a dedicated Web Worker
import { WhisperModule } from './whisper.js';

let whisperInstance: any = null;

self.onmessage = async (event) => {
  const { type, payload } = event.data;

  switch (type) {
    case 'init':
      // Load model (fetched and cached by main thread via Cache API)
      whisperInstance = await WhisperModule({
        locateFile: (path: string) => `/models/${path}`,
      });
      await whisperInstance.init(payload.modelPath);
      self.postMessage({ type: 'ready' });
      break;

    case 'transcribe':
      // payload.audio is Float32Array at 16kHz mono
      const result = whisperInstance.full_default(
        payload.audio,
        payload.language || 'en',
        false // translate = false
      );
      self.postMessage({
        type: 'transcription',
        text: result,
        timestamp: Date.now(),
      });
      break;
  }
};
```

---

## 2. Voice Activity Detection (VAD) in WASM

### Winner: Silero VAD via `@ricky0123/vad-web`

**Silero VAD** is the clear best choice for browser-based VAD in 2026. It dramatically outperforms classic approaches (WebRTC VAD, energy-based) and has a mature, production-ready JavaScript wrapper.

### Comparison

| VAD Solution | Model Size | Accuracy | Latency per Chunk | Noise Robustness | Browser Ready? |
|-------------|-----------|----------|-------------------|-------------------|---------------|
| **Silero VAD** | ~2 MB | ★★★★★ | <1 ms / 30ms chunk | Excellent | ✅ Yes (`@ricky0123/vad-web`) |
| WebRTC VAD | <100 KB | ★★★☆☆ | <0.1 ms | Poor in noise | ✅ Yes (but accuracy issues) |
| Cobra VAD (Picovoice) | ~1.5 MB | ★★★★☆ | <1 ms | Good | ⚠️ Proprietary SDK |

### Why Silero VAD Wins

- **<1 ms compute per 30 ms audio chunk** on a single CPU thread — negligible overhead even on mobile
- **~2 MB ONNX model** — trivial download, cached permanently via Service Worker
- **Runs via ONNX Runtime Web (WASM backend)** — no native dependencies
- **Battle-tested** — widely deployed in production voice apps
- **Supports 8 kHz and 16 kHz** sample rates

### Integration

```bash
npm install @ricky0123/vad-web onnxruntime-web
```

```typescript
import { MicVAD } from '@ricky0123/vad-web';

const vad = await MicVAD.new({
  // Called when speech segment ends — provides the isolated audio
  onSpeechEnd: (audio: Float32Array) => {
    // audio is 16kHz Float32Array of just the speech segment
    // Forward to speaker verification → then to Whisper
    processSpeechSegment(audio);
  },

  // Called when speech starts
  onSpeechStart: () => {
    console.log('Speech detected');
  },

  // Tuning parameters
  positiveSpeechThreshold: 0.8,  // Higher = fewer false positives
  negativeSpeechThreshold: 0.3,  // Lower = faster end-of-speech detection
  minSpeechFrames: 3,            // Minimum frames to count as speech
  preSpeechPadFrames: 5,         // Include N frames before speech onset
  redemptionFrames: 8,           // Frames of silence before declaring end

  // WASM paths
  onnxWASMBasePath: '/assets/onnx/',
  baseAssetPath: '/assets/vad/',
});

vad.start();
```

### Custom AudioWorklet Integration (for pipeline control)

For tighter control over the pipeline (rather than using `MicVAD` which manages its own mic), use the Silero ONNX model directly:

```typescript
// Load the Silero VAD ONNX model directly with onnxruntime-web
import * as ort from 'onnxruntime-web';

const session = await ort.InferenceSession.create('/models/silero_vad.onnx', {
  executionProviders: ['wasm'],
});

// Process a 30ms chunk (480 samples at 16kHz)
async function detectSpeech(audioChunk: Float32Array): Promise<number> {
  const tensor = new ort.Tensor('float32', audioChunk, [1, audioChunk.length]);
  const srTensor = new ort.Tensor('int64', BigInt64Array.from([16000n]), [1]);
  const results = await session.run({
    input: tensor,
    sr: srTensor,
    // h/c state tensors for RNN — maintain across calls
    h: hState,
    c: cState,
  });
  // Update RNN state for next call
  hState = results.hn;
  cState = results.cn;
  return results.output.data[0] as number; // 0.0–1.0 speech probability
}
```

---

## 3. Speaker Verification/Identification in WASM

### Best Option: sherpa-onnx (ECAPA-TDNN via ONNX Runtime Web)

**[sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)** is the most practical solution for browser-based speaker verification in 2026. It provides:

- Pre-compiled WASM + JS bundles
- Pre-trained ECAPA-TDNN and other speaker embedding models in ONNX format
- JavaScript APIs for speaker verification
- Active maintenance with regular updates

### Model Options

| Model | Size | Embedding Dim | Accuracy (EER on VoxCeleb1) | WASM Feasible? |
|-------|------|--------------|---------------------------|---------------|
| **ECAPA-TDNN (SpeechBrain)** | ~25 MB | 192 | ~0.8% EER | ✅ Yes, via sherpa-onnx |
| **SC-ECAPA-TDNN** (compact) | ~10 MB | 192 | ~1.2% EER | ✅ Yes, lighter variant |
| TitaNet-Large (NVIDIA) | ~90 MB | 192 | ~0.6% EER | ⚠️ Too large for mobile WASM |
| ResNet-based x-vectors | ~15 MB | 128–512 | ~1.5% EER | ✅ Yes |

### Recommendation

**Use ECAPA-TDNN via sherpa-onnx.** The ~25 MB model is practical for mobile browsers, provides excellent verification accuracy, and sherpa-onnx handles the entire WASM compilation and JS API surface.

### Integration Pattern

```typescript
// speaker-verification-worker.ts
import * as ort from 'onnxruntime-web';

interface SpeakerProfile {
  name: string;
  embedding: Float32Array;  // Pre-computed during enrollment
}

let session: ort.InferenceSession;
let enrolledProfiles: SpeakerProfile[] = [];

async function init() {
  session = await ort.InferenceSession.create(
    '/models/ecapa_tdnn.onnx',
    { executionProviders: ['wasm'] }
  );
}

async function extractEmbedding(audio: Float32Array): Promise<Float32Array> {
  // Audio should be 16kHz mono, at least 1–3 seconds
  const inputTensor = new ort.Tensor('float32', audio, [1, audio.length]);
  const results = await session.run({ audio: inputTensor });
  return results.embedding.data as Float32Array;
}

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function verifySpeaker(
  audio: Float32Array,
  threshold: number = 0.65
): Promise<{ matched: boolean; speaker: string | null; score: number }> {
  const embedding = await extractEmbedding(audio);

  let bestScore = -1;
  let bestSpeaker: string | null = null;

  for (const profile of enrolledProfiles) {
    const score = cosineSimilarity(embedding, profile.embedding);
    if (score > bestScore) {
      bestScore = score;
      bestSpeaker = profile.name;
    }
  }

  return {
    matched: bestScore >= threshold,
    speaker: bestScore >= threshold ? bestSpeaker : null,
    score: bestScore,
  };
}

// Enrollment: collect 3–5 speech samples, average the embeddings
async function enroll(name: string, audioSamples: Float32Array[]): Promise<void> {
  const embeddings = await Promise.all(
    audioSamples.map(audio => extractEmbedding(audio))
  );

  // Average embeddings for robustness
  const avgEmbedding = new Float32Array(embeddings[0].length);
  for (const emb of embeddings) {
    for (let i = 0; i < emb.length; i++) {
      avgEmbedding[i] += emb[i] / embeddings.length;
    }
  }

  enrolledProfiles.push({ name, embedding: avgEmbedding });
}
```

### Enrollment Best Practices

1. **Collect 3–5 diverse speech samples** (different phrases, slight environment variation)
2. **Each sample should be 3–10 seconds** of clear speech
3. **Average the embeddings** for a robust profile
4. **Store only the embedding vector** (192 floats = 768 bytes), never raw audio
5. **Re-enroll periodically** if voice characteristics change (illness, aging)

---

## 4. Capacitor Foreground Service for Android

### The Problem

Android kills background web views aggressively. For always-on audio capture, you **must** run a foreground service with a persistent notification. This is an Android OS requirement (not a Capacitor limitation).

### Best Plugin: `@capawesome-team/capacitor-android-foreground-service`

This is the most actively maintained, Capacitor 8+ compatible solution.

```bash
npm install @capawesome-team/capacitor-android-foreground-service
```

### Android Manifest Configuration

```xml
<!-- android/app/src/main/AndroidManifest.xml -->
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

  <!-- Required permissions -->
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />
  <uses-permission android:name="android.permission.RECORD_AUDIO" />
  <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
  <!-- Prevent battery optimization killing the service -->
  <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />

  <application>
    <!-- The foreground service -->
    <service
      android:name="io.capawesome.capacitorjs.plugins.foregroundservice.AndroidForegroundService"
      android:foregroundServiceType="microphone"
      android:exported="false" />

    <!-- Notification action receiver (for stop/pause buttons) -->
    <receiver
      android:name="io.capawesome.capacitorjs.plugins.foregroundservice.NotificationActionBroadcastReceiver"
      android:exported="false" />
  </application>
</manifest>
```

### Service Lifecycle Management

```typescript
import { ForegroundService } from '@capawesome-team/capacitor-android-foreground-service';
import { Capacitor } from '@capacitor/core';

class AudioServiceManager {
  private isRunning = false;

  async startListening(): Promise<void> {
    if (Capacitor.getPlatform() !== 'android') return;

    // Create notification channel (Android 8+)
    await ForegroundService.createNotificationChannel({
      id: 'audio_monitoring',
      name: 'Audio Monitoring',
      description: 'Keeps audio monitoring active',
      importance: 3, // IMPORTANCE_DEFAULT
    });

    // Start foreground service with persistent notification
    await ForegroundService.startForegroundService({
      id: 1,
      title: 'Listening for keywords',
      body: 'Tap to open • Audio is processed on-device only',
      smallIcon: 'ic_stat_mic',
      notificationChannelId: 'audio_monitoring',
      buttons: [
        {
          title: 'Stop',
          id: 0,
        },
      ],
    });

    this.isRunning = true;

    // Listen for notification button actions
    ForegroundService.addListener('buttonClicked', async (event) => {
      if (event.buttonId === 0) {
        await this.stopListening();
      }
    });
  }

  async stopListening(): Promise<void> {
    if (!this.isRunning) return;
    await ForegroundService.stopForegroundService();
    this.isRunning = false;
  }

  async updateNotification(body: string): Promise<void> {
    if (!this.isRunning) return;
    await ForegroundService.startForegroundService({
      id: 1,
      title: 'Listening for keywords',
      body,
      smallIcon: 'ic_stat_mic',
      notificationChannelId: 'audio_monitoring',
    });
  }
}
```

### Custom Plugin Pattern (for direct native audio access)

If the WebView audio capture is unreliable in background, write a custom Capacitor plugin that captures audio natively and forwards PCM buffers to the WebView:

```java
// android/app/src/main/java/com/example/AudioBridgePlugin.java
@CapacitorPlugin(name = "AudioBridge")
public class AudioBridgePlugin extends Plugin {

    private AudioRecord audioRecord;
    private boolean isRecording = false;
    private static final int SAMPLE_RATE = 16000;
    private static final int BUFFER_SIZE = AudioRecord.getMinBufferSize(
        SAMPLE_RATE,
        AudioFormat.CHANNEL_IN_MONO,
        AudioFormat.ENCODING_PCM_16BIT
    );

    @PluginMethod
    public void startCapture(PluginCall call) {
        audioRecord = new AudioRecord(
            MediaRecorder.AudioSource.MIC,
            SAMPLE_RATE,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            BUFFER_SIZE * 2
        );

        isRecording = true;
        audioRecord.startRecording();

        // Stream audio chunks to JavaScript
        new Thread(() -> {
            short[] buffer = new short[BUFFER_SIZE / 2];
            while (isRecording) {
                int read = audioRecord.read(buffer, 0, buffer.length);
                if (read > 0) {
                    // Convert to float and send to JS
                    JSObject result = new JSObject();
                    // Base64 encode or use typed arrays via bridge
                    result.put("samples", read);
                    result.put("timestamp", System.currentTimeMillis());
                    notifyListeners("audioChunk", result);
                }
            }
        }).start();

        call.resolve();
    }

    @PluginMethod
    public void stopCapture(PluginCall call) {
        isRecording = false;
        if (audioRecord != null) {
            audioRecord.stop();
            audioRecord.release();
            audioRecord = null;
        }
        call.resolve();
    }
}
```

### Key Android Requirements (2026)

| Android Version | Requirement |
|----------------|-------------|
| Android 9+ | Foreground service mandatory for background audio |
| Android 12+ | Exact foreground service type declaration in manifest |
| Android 13+ | `POST_NOTIFICATIONS` runtime permission required |
| Android 14+ | Foreground service type must match actual usage |
| Android 15+ | Stricter background limits; `FOREGROUND_SERVICE_MICROPHONE` specifically |

---

## 5. Audio Chunking & Processing Pipeline

### Recommended Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                     MAIN THREAD                              │
│  ┌─────────────┐    ┌──────────────┐    ┌────────────────┐  │
│  │ Capacitor    │    │ Pipeline     │    │ UI / Keyword   │  │
│  │ FG Service   │    │ Orchestrator │    │ Match Handler  │  │
│  └─────────────┘    └──────┬───────┘    └────────────────┘  │
│                            │                                 │
├────────────────────────────┼─────────────────────────────────┤
│                     AUDIO WORKLET THREAD                     │
│  ┌─────────────────────────┴───────────────────────────────┐ │
│  │ AudioWorkletProcessor                                    │ │
│  │ - Captures mic stream at 16kHz mono                     │ │
│  │ - Writes to SharedArrayBuffer ring buffer               │ │
│  │ - Signals Worker via Atomics.notify()                   │ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│                     WEB WORKER (Pipeline)                     │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │                                                          │ │
│  │  1. Read from SharedArrayBuffer ring buffer              │ │
│  │           │                                              │ │
│  │           ▼                                              │ │
│  │  2. ┌──────────┐  30ms chunks                           │ │
│  │     │ Silero   │──→ speech probability (0.0 – 1.0)      │ │
│  │     │ VAD      │     │                                   │ │
│  │     └──────────┘     │                                   │ │
│  │                      ▼                                   │ │
│  │     if prob < 0.5: DISCARD chunk (saves ~85% CPU)       │ │
│  │     if prob ≥ 0.8: ACCUMULATE speech segment             │ │
│  │                      │                                   │ │
│  │                      ▼  (on speech end)                  │ │
│  │  3. ┌──────────────┐                                     │ │
│  │     │ ECAPA-TDNN   │──→ speaker embedding (192-dim)      │ │
│  │     │ Speaker ID   │     │                               │ │
│  │     └──────────────┘     │                               │ │
│  │                          ▼                               │ │
│  │     cosine_sim(embedding, enrolled) ≥ 0.65?             │ │
│  │     NO → DISCARD (wrong speaker)                         │ │
│  │     YES → proceed                                        │ │
│  │                          │                               │ │
│  │                          ▼                               │ │
│  │  4. ┌──────────────┐                                     │ │
│  │     │ Whisper.cpp  │──→ transcript text                  │ │
│  │     │ tiny.en Q5_1 │     │                               │ │
│  │     └──────────────┘     │                               │ │
│  │                          ▼                               │ │
│  │  5. Keyword matching (fuzzy string match)                │ │
│  │     → postMessage() result to Main Thread                │ │
│  │                                                          │ │
│  │  6. ZERO all audio buffers (privacy)                     │ │
│  │                                                          │ │
│  └─────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

### Buffer Sizes and Timing

| Stage | Buffer Size | Duration at 16kHz | Why |
|-------|------------|-------------------|-----|
| AudioWorklet capture | 128 samples | 8 ms | Web Audio API default render quantum |
| Ring buffer (worklet→worker) | 32,768 samples | 2.05 s | Absorbs scheduling jitter |
| VAD input chunk | 480 samples | 30 ms | Silero VAD optimal input size |
| Speech accumulation | Variable | 1–30 s | Complete utterance buffer |
| Whisper input | ≤480,000 samples | ≤30 s | Whisper max context window |

### Ring Buffer Implementation (SharedArrayBuffer)

```typescript
// shared-ring-buffer.ts — used between AudioWorklet and Web Worker
export class SharedRingBuffer {
  private buffer: Float32Array;
  private state: Int32Array; // [writePos, readPos, length]

  constructor(sharedBuffer: SharedArrayBuffer, length: number) {
    // First 12 bytes for state (3 × Int32)
    this.state = new Int32Array(sharedBuffer, 0, 3);
    // Rest for audio data
    this.buffer = new Float32Array(sharedBuffer, 12, length);
    this.state[2] = length;
  }

  // Called from AudioWorklet (producer)
  write(data: Float32Array): void {
    const length = this.state[2];
    let writePos = Atomics.load(this.state, 0);

    for (let i = 0; i < data.length; i++) {
      this.buffer[writePos % length] = data[i];
      writePos++;
    }

    Atomics.store(this.state, 0, writePos);
    Atomics.notify(this.state, 0); // Wake up the worker
  }

  // Called from Web Worker (consumer)
  read(output: Float32Array): number {
    const length = this.state[2];
    const writePos = Atomics.load(this.state, 0);
    let readPos = Atomics.load(this.state, 1);
    const available = writePos - readPos;

    if (available <= 0) return 0;

    const toRead = Math.min(available, output.length);
    for (let i = 0; i < toRead; i++) {
      output[i] = this.buffer[readPos % length];
      readPos++;
    }

    Atomics.store(this.state, 1, readPos);
    return toRead;
  }

  availableSamples(): number {
    return Atomics.load(this.state, 0) - Atomics.load(this.state, 1);
  }
}
```

### AudioWorklet Processor

```typescript
// audio-capture-processor.ts — runs in AudioWorklet thread
class AudioCaptureProcessor extends AudioWorkletProcessor {
  private ringBuffer: SharedRingBuffer | null = null;

  constructor() {
    super();
    this.port.onmessage = (event) => {
      if (event.data.type === 'init') {
        this.ringBuffer = new SharedRingBuffer(
          event.data.sharedBuffer,
          event.data.bufferLength
        );
      }
    };
  }

  process(inputs: Float32Array[][]): boolean {
    const input = inputs[0]?.[0]; // Mono channel
    if (input && this.ringBuffer) {
      this.ringBuffer.write(input);
    }
    return true; // Keep processor alive
  }
}

registerProcessor('audio-capture-processor', AudioCaptureProcessor);
```

### Pipeline Worker (Orchestrator)

```typescript
// pipeline-worker.ts — the main processing brain
import { SharedRingBuffer } from './shared-ring-buffer';

// Initialize all models
let vadSession: any;       // Silero VAD ONNX session
let speakerSession: any;   // ECAPA-TDNN ONNX session
let whisperInstance: any;   // Whisper.cpp WASM instance

const VAD_CHUNK_SIZE = 480; // 30ms at 16kHz
const SPEECH_THRESHOLD = 0.8;
const SILENCE_THRESHOLD = 0.3;
const SPEAKER_THRESHOLD = 0.65;
const MAX_SPEECH_DURATION = 30 * 16000; // 30 seconds max

let speechBuffer: Float32Array[] = [];
let isSpeaking = false;
let silenceFrames = 0;
const REDEMPTION_FRAMES = 8; // ~240ms of silence to end

async function processLoop(ringBuffer: SharedRingBuffer) {
  const vadChunk = new Float32Array(VAD_CHUNK_SIZE);

  while (true) {
    // Wait for enough data
    if (ringBuffer.availableSamples() < VAD_CHUNK_SIZE) {
      // Use Atomics.wait or setTimeout to avoid busy-waiting
      await new Promise(r => setTimeout(r, 10));
      continue;
    }

    const read = ringBuffer.read(vadChunk);
    if (read < VAD_CHUNK_SIZE) continue;

    // ── Step 1: VAD ──────────────────────────────────────
    const speechProb = await runVAD(vadChunk);

    if (speechProb >= SPEECH_THRESHOLD) {
      silenceFrames = 0;
      if (!isSpeaking) {
        isSpeaking = true;
      }
      speechBuffer.push(new Float32Array(vadChunk));

      // Safety: cap at max duration
      const totalSamples = speechBuffer.reduce((a, b) => a + b.length, 0);
      if (totalSamples >= MAX_SPEECH_DURATION) {
        await processCompletedSpeech();
      }
    } else if (isSpeaking) {
      silenceFrames++;
      if (silenceFrames >= REDEMPTION_FRAMES) {
        await processCompletedSpeech();
      } else {
        // Include silence within speech
        speechBuffer.push(new Float32Array(vadChunk));
      }
    }
    // If not speaking and below threshold → discard (huge CPU savings)
  }
}

async function processCompletedSpeech() {
  if (speechBuffer.length === 0) return;

  // Concatenate speech chunks
  const totalLength = speechBuffer.reduce((a, b) => a + b.length, 0);
  const fullAudio = new Float32Array(totalLength);
  let offset = 0;
  for (const chunk of speechBuffer) {
    fullAudio.set(chunk, offset);
    offset += chunk.length;
  }

  // Reset state immediately
  speechBuffer = [];
  isSpeaking = false;
  silenceFrames = 0;

  // ── Step 2: Speaker Verification ──────────────────────
  // Only proceed if audio is long enough for reliable speaker ID (>1s)
  if (fullAudio.length >= 16000) {
    const speakerResult = await verifySpeaker(fullAudio);
    if (!speakerResult.matched) {
      // Wrong speaker — discard and zero the buffer
      fullAudio.fill(0);
      return;
    }
  }

  // ── Step 3: Transcription ──────────────────────────────
  const transcript = await transcribe(fullAudio);

  // ── Step 4: Keyword Matching ───────────────────────────
  const matches = matchKeywords(transcript);

  if (matches.length > 0) {
    self.postMessage({
      type: 'keyword_match',
      keywords: matches,
      transcript,
      timestamp: Date.now(),
    });
  }

  // ── Step 5: Privacy — zero all audio data ──────────────
  fullAudio.fill(0);
}
```

---

## 6. Battery Optimization Strategies

### Tiered Processing Modes

```typescript
type ProcessingMode = 'low' | 'balanced' | 'high';

interface ModeConfig {
  vadThreshold: number;         // Speech detection sensitivity
  speakerVerification: boolean; // Whether to run speaker ID
  whisperModel: string;         // Which Whisper model variant
  vadChunkMs: number;           // VAD processing interval
  maxConcurrentInference: number;
}

const MODES: Record<ProcessingMode, ModeConfig> = {
  // ── LOW POWER ─────────────────────────────────────
  // ~5–15 mW estimated draw (VAD only, nothing else)
  low: {
    vadThreshold: 0.95,          // Very high — only loud, clear speech
    speakerVerification: false,  // Skip speaker ID entirely
    whisperModel: 'tiny-q4',     // Smallest, fastest model
    vadChunkMs: 60,              // Process less frequently (every 60ms)
    maxConcurrentInference: 1,
  },

  // ── BALANCED ──────────────────────────────────────
  // ~50–100 mW during speech; ~5 mW idle (VAD only)
  balanced: {
    vadThreshold: 0.8,           // Standard sensitivity
    speakerVerification: true,   // Verify speaker identity
    whisperModel: 'tiny-q5',     // Good balance of speed and accuracy
    vadChunkMs: 30,              // Standard 30ms chunks
    maxConcurrentInference: 1,
  },

  // ── HIGH ACCURACY ─────────────────────────────────
  // ~200–400 mW during speech; ~5 mW idle
  high: {
    vadThreshold: 0.6,           // More sensitive — catches quieter speech
    speakerVerification: true,   // Full speaker verification
    whisperModel: 'base-q5',     // Larger model, better accuracy
    vadChunkMs: 30,              // Full resolution
    maxConcurrentInference: 1,
  },
};
```

### Adaptive Mode Switching

```typescript
class BatteryAdaptiveProcessor {
  private currentMode: ProcessingMode = 'balanced';
  private consecutiveIdleMinutes = 0;

  async monitorBattery(): Promise<void> {
    // @ts-ignore - Battery API
    const battery = await navigator.getBattery?.();
    if (!battery) return;

    battery.addEventListener('levelchange', () => {
      this.adaptMode(battery.level, battery.charging);
    });

    // Initial check
    this.adaptMode(battery.level, battery.charging);
  }

  private adaptMode(level: number, charging: boolean): void {
    if (charging) {
      this.setMode('high');
    } else if (level < 0.15) {
      this.setMode('low');
    } else if (level < 0.40) {
      this.setMode('balanced');
    } else {
      this.setMode('high');
    }
  }

  private setMode(mode: ProcessingMode): void {
    if (mode === this.currentMode) return;
    this.currentMode = mode;
    // Notify pipeline worker of config change
    pipelineWorker.postMessage({
      type: 'set_mode',
      config: MODES[mode],
    });
  }
}
```

### Key Battery Optimization Techniques

| Technique | Impact | Implementation |
|-----------|--------|---------------|
| **VAD gating** | **~85% CPU reduction** | Only run Whisper/Speaker-ID when speech detected |
| **Speaker ID gating** | ~30% further reduction | Skip transcription for non-target speakers |
| **Model quantization** | ~40% inference speedup | Use Q4/Q5 models instead of fp32 |
| **Adaptive sampling** | ~20% in quiet environments | Increase VAD chunk interval when idle |
| **Lazy model loading** | Reduces idle memory | Only load Whisper model on first speech event |
| **Worker sleep** | Near-zero idle CPU | `Atomics.wait()` when no audio available |
| **Batch processing** | ~15% efficiency gain | Accumulate 2–3s of speech before transcribing |
| **Screen-off throttling** | ~10% battery savings | Reduce processing frequency when screen off |

### Lazy Model Loading

Don't load all models at startup — load them on demand:

```typescript
class LazyModelLoader {
  private whisperLoaded = false;
  private speakerLoaded = false;

  // Silero VAD is always loaded (tiny, ~2MB, always needed)
  // Whisper loads on first speech detection
  // Speaker ID loads on first speech detection (or can be deferred)

  async ensureWhisperReady(): Promise<void> {
    if (this.whisperLoaded) return;
    // Load from Cache API (pre-downloaded) or network
    const modelData = await caches.match('/models/whisper-tiny-q5.bin')
      .then(r => r?.arrayBuffer());
    if (modelData) {
      await initWhisper(modelData);
      this.whisperLoaded = true;
    }
  }

  async ensureSpeakerReady(): Promise<void> {
    if (this.speakerLoaded) return;
    const modelData = await caches.match('/models/ecapa_tdnn.onnx')
      .then(r => r?.arrayBuffer());
    if (modelData) {
      await initSpeakerModel(modelData);
      this.speakerLoaded = true;
    }
  }
}
```

---

## 7. Privacy-First Audio Processing

### Core Principles

1. **Audio never touches disk** — all processing in RAM only
2. **Audio is zeroed immediately** after analysis — not just dereferenced, but overwritten
3. **Only derived data persists** — keyword match events, never transcripts or audio
4. **Speaker embeddings are the only biometric stored** — and they're not reversible to audio
5. **User controls everything** — clear enrollment data, pause/stop at any time

### Implementation Patterns

```typescript
class PrivacyGuard {

  // ── Pattern 1: Secure buffer zeroing ─────────────────
  static secureZero(buffer: Float32Array | Int16Array): void {
    // Don't rely on GC — explicitly zero memory
    buffer.fill(0);
    // For extra paranoia, write random values then zero again
    // to defeat potential memory forensics
    if (crypto.getRandomValues) {
      crypto.getRandomValues(new Uint8Array(buffer.buffer));
      buffer.fill(0);
    }
  }

  // ── Pattern 2: Scoped audio processing ───────────────
  static async processAndForget<T>(
    audio: Float32Array,
    processor: (audio: Float32Array) => Promise<T>
  ): Promise<T> {
    try {
      return await processor(audio);
    } finally {
      // ALWAYS zero, even if processor throws
      PrivacyGuard.secureZero(audio);
    }
  }

  // ── Pattern 3: No transcript persistence ─────────────
  static createEphemeralResult(transcript: string, keywords: string[]) {
    return {
      // Only store the match result, not the transcript
      matched: keywords.length > 0,
      keywords,
      timestamp: Date.now(),
      // transcript is used for matching then discarded
      // NOT included in the persisted result
    };
  }

  // ── Pattern 4: Enrollment data protection ────────────
  static async storeEnrollment(
    name: string,
    embedding: Float32Array
  ): Promise<void> {
    // Store embedding encrypted in IndexedDB
    const key = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false, // not extractable
      ['encrypt', 'decrypt']
    );

    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      embedding.buffer
    );

    // Store in IndexedDB (encrypted embedding + IV)
    // Key stays in non-extractable CryptoKey store
    await storeInIndexedDB('enrollments', {
      name,
      encrypted: new Uint8Array(encrypted),
      iv,
    });
  }

  // ── Pattern 5: Data retention policy ─────────────────
  static async enforceRetention(): Promise<void> {
    // Delete any keyword match logs older than configured retention
    const retention = 7 * 24 * 60 * 60 * 1000; // 7 days
    const cutoff = Date.now() - retention;

    const db = await openIndexedDB();
    const tx = db.transaction('matches', 'readwrite');
    const store = tx.objectStore('matches');
    const index = store.index('timestamp');
    const range = IDBKeyRange.upperBound(cutoff);

    let cursor = await index.openCursor(range);
    while (cursor) {
      cursor.delete();
      cursor = await cursor.continue();
    }
  }
}

// Usage in the pipeline
async function processCompletedSpeechPrivate(audio: Float32Array) {
  await PrivacyGuard.processAndForget(audio, async (a) => {
    const speaker = await verifySpeaker(a);
    if (!speaker.matched) return;

    const transcript = await transcribe(a);
    const keywords = matchKeywords(transcript);

    if (keywords.length > 0) {
      // Only persist the match event — not the transcript, not the audio
      await storeMatchEvent({
        keywords,
        timestamp: Date.now(),
        speaker: speaker.speaker,
      });

      // Notify main thread
      self.postMessage({ type: 'keyword_match', keywords, timestamp: Date.now() });
    }

    // transcript string will be GC'd — it was never stored
  });
  // audio is now zeroed by processAndForget
}
```

### Privacy Architecture Checklist

| Requirement | Implementation | Verified By |
|------------|---------------|-------------|
| No raw audio on disk | All processing in Worker RAM | Code audit |
| Audio zeroed after use | `PrivacyGuard.secureZero()` in `finally` blocks | Unit test |
| No transcript persistence | Transcript only exists as local variable | Code audit |
| Encrypted speaker profiles | AES-256-GCM in IndexedDB | Integration test |
| User can delete all data | Clear IndexedDB + revoke mic permission | UI test |
| No network transmission | No `fetch`/`WebSocket` calls from worker | CSP + code audit |
| Notification transparency | Persistent notification shows "listening" state | Manual QA |
| Data retention limits | Auto-delete match logs after N days | Scheduled check |

---

## 8. Recommended Architecture

### Technology Stack Summary

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **App Shell** | Capacitor 8+ | Native Android wrapper |
| **Background Service** | `@capawesome-team/capacitor-android-foreground-service` | Keep alive on Android |
| **Audio Capture** | Web Audio API + AudioWorklet | Low-latency mic access |
| **Data Transport** | SharedArrayBuffer + Atomics | Lock-free worklet↔worker comms |
| **VAD** | Silero VAD via ONNX Runtime Web (WASM) | Speech/silence detection |
| **Speaker ID** | ECAPA-TDNN via ONNX Runtime Web / sherpa-onnx | Speaker verification |
| **STT** | whisper.cpp WASM (tiny.en Q5_1) | On-device transcription |
| **ML Runtime** | ONNX Runtime Web (WASM backend) | Unified inference engine |
| **Model Storage** | Cache API + IndexedDB | Persistent model cache |
| **Privacy** | Web Crypto API + buffer zeroing | Encryption + secure delete |

### Model Download Strategy

```typescript
// Pre-download all models on first launch
async function downloadModels(onProgress: (pct: number) => void): Promise<void> {
  const models = [
    { url: '/models/silero_vad.onnx', size: 2_000_000 },      // 2 MB
    { url: '/models/ecapa_tdnn.onnx', size: 25_000_000 },     // 25 MB
    { url: '/models/whisper-tiny-q5.bin', size: 31_000_000 }, // 31 MB
  ];
  // Total: ~58 MB — one-time download, cached permanently

  const cache = await caches.open('ml-models-v1');
  let downloaded = 0;
  const totalSize = models.reduce((a, m) => a + m.size, 0);

  for (const model of models) {
    const existing = await cache.match(model.url);
    if (existing) {
      downloaded += model.size;
      onProgress(downloaded / totalSize);
      continue;
    }

    const response = await fetch(model.url);
    await cache.put(model.url, response);
    downloaded += model.size;
    onProgress(downloaded / totalSize);
  }
}
```

### Required HTTP Headers (for SharedArrayBuffer)

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

These are mandatory for `SharedArrayBuffer` to be available in the browser. Configure on your web server or Capacitor's local server.

### Performance Budget

| Component | Idle CPU | Active (during speech) | Memory |
|-----------|---------|----------------------|--------|
| AudioWorklet | <1% | <1% | ~1 MB |
| Silero VAD | ~2% | ~3% | ~15 MB |
| ECAPA-TDNN | 0% (lazy) | ~10% (brief) | ~40 MB |
| Whisper tiny Q5 | 0% (lazy) | ~60–80% (brief) | ~100 MB |
| **Total idle** | **~3%** | — | **~16 MB** |
| **Total active** | — | **~75–95%** (for 1–5s) | **~156 MB** |

> Active processing only occurs during confirmed speech from the target speaker — typically <5% of wall-clock time in a normal environment. The 85%+ of time spent in silence costs essentially nothing.

---

## Sources

| Source | URL | Used For |
|--------|-----|----------|
| whisper.cpp WASM | https://github.com/ggml-org/whisper.cpp | STT engine, benchmarks |
| whisper.cpp Models | https://huggingface.co/ggerganov/whisper.cpp | Model sizes, quantization |
| WASM Benchmarks | https://ggml.ai/whisper.cpp/bench.wasm/ | Mobile performance data |
| @ricky0123/vad-web | https://github.com/ricky0123/vad | Silero VAD browser wrapper |
| Silero VAD | https://github.com/snakers4/silero-vad | VAD model details |
| VAD Comparison | https://picovoice.ai/blog/best-voice-activity-detection-vad/ | Cobra vs Silero vs WebRTC |
| sherpa-onnx | https://github.com/k2-fsa/sherpa-onnx | Speaker ID in WASM |
| ONNX Runtime Web | https://onnxruntime.ai/docs/tutorials/web/ | ML inference in browser |
| SpeechBrain ECAPA-TDNN | https://huggingface.co/speechbrain/spkrec-ecapa-voxceleb | Speaker embedding model |
| Capawesome FG Service | https://capawesome.io/plugins/android-foreground-service/ | Android foreground service |
| Web Audio Samples | https://googlechromelabs.github.io/web-audio-samples/audio-worklet/ | AudioWorklet patterns |
| Deepgram Latency Guide | https://deepgram.com/learn/understanding-and-reducing-latency-in-speech-to-text-apis | Chunking best practices |
| Android Battery Guide | https://developer.android.com/docs/quality-guidelines/build-for-billions/battery-consumption | Battery optimization |
| EdgeML On-Device Guide | https://docs.edgeml.io/blog/on-device-llm-inference-2025-2026 | Mobile AI inference |
| Whisper Battery Fix | https://tildalice.io/whisper-battery-optimization-streaming/ | Tiered processing strategy |
