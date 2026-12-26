import type { EvidenceApiSnapshot, DeliveryContract } from '@evidence/api';
import type { DomainModelDocument } from '@evidence/schema';
import type { OwnershipRejectionStatus } from '@evidence/delivery-contracts';
export interface StubContract
  extends Pick<EvidenceApiSnapshot, 'routes' | 'hypermedia' | 'affordances'> {
  model: DomainModelDocument;
  document: DeliveryContract;
  contextIds: readonly string[];
  ownershipRejectionStatus?: OwnershipRejectionStatus;
  /** Pre-existing read-only records supplied by a reference service fixture. */
  readFixtures?: Readonly<
    Record<string, readonly (Record<string, unknown> & { id: string })[]>
  >;
}
