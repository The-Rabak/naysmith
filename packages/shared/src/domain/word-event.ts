/** WordEvent as stored on the server. No transcript/audio data. */
export interface WordEvent {
  id: string; // UUIDv7 — client-generated
  userId: string;
  deviceId: string;
  wordConfigId: string;
  confidence: number; // 0.0 - 1.0
  detectedAt: Date; // client timestamp
  receivedAt: Date; // server timestamp
}

/** Payload sent from device to server — strict privacy: no transcript context */
export interface WordEventPayload {
  id: string; // UUIDv7
  wordConfigId: string;
  deviceId: string;
  confidence: number;
  detectedAt: string; // ISO 8601
}
