export interface VadInput {
  type: 'audio-chunk';
  samples: Float32Array;
  sampleRate: number;
  chunkId: number;
}

export interface VadOutput {
  type: 'vad-result';
  chunkId: number;
  isSpeech: boolean;
  probability: number;
  speakerVerified: boolean;
  speakerConfidence: number;
}

export type VadWorkerMessage = VadInput;
export type VadWorkerResult = VadOutput;
