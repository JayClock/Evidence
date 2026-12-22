import type { SensorReport } from '@evidence/model-core';
import type { DevelopmentStatus } from '@evidence/protocol';
type ProjectionProblem = { kind: 'blocked' | 'failed'; error: string };

export type DeliverySyncStatus =
  | { kind: 'running' }
  | {
      kind: 'synced';
      directory: string;
      issues: readonly string[];
      development?: DevelopmentStatus;
    }
  | ProjectionProblem;

export type AcceptanceSyncStatus =
  | { kind: 'running' | 'empty' }
  | { kind: 'synced'; flows: number }
  | ProjectionProblem;

export interface ArtifactStatus {
  persistenceId: string;
  revision: number;
  sourceDigest: string;
  delivery: DeliverySyncStatus;
  acceptance: AcceptanceSyncStatus;
  sensors:
    | { kind: 'running' }
    | { kind: 'checked'; report: SensorReport }
    | { kind: 'failed'; error: string };
}
