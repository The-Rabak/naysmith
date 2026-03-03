import type { WordEventPayload } from '../domain/word-event';

export interface IngestEventsRequest {
  events: WordEventPayload[];
}

export interface IngestEventsResponse {
  accepted: string[];
  rejected: string[];
  duplicates: string[];
}
