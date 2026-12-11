import type {DurableLegacyEvidence} from './cosmetic-catalog.mjs';
export const LEGACY_JOURNAL_KEY:'mutation-mayhem:run-journal:v1';
export type LegacyEvidenceRead=Readonly<{status:'ok';evidence:DurableLegacyEvidence}|{status:'missing'|'invalid';evidence:null}>;
export function readLegacyJournalEvidence(raw:string|null):LegacyEvidenceRead;
export function mergeUnlockEvidence(legacy:DurableLegacyEvidence|null,archive:DurableLegacyEvidence|null):DurableLegacyEvidence|null;
