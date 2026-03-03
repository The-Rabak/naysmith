export interface WhisperInput {
  type: 'transcribe';
  audioBuffer: Float32Array;
  sampleRate: number;
  requestId: string;
}

export interface WhisperOutput {
  type: 'transcription';
  requestId: string;
  text: string;
  confidence: number;
  durationMs: number;
}

export type WhisperWorkerMessage = WhisperInput;
export type WhisperWorkerResult = WhisperOutput;
