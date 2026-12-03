# Integrated production Firestore rules (sygepec-v4)

The rules active on the shared sygepec-v4 database are a single file: the SYGEPEC app rules plus the InnovaTax block. The InnovaTax block is `firebase/firestore.rules.snippet` indented by 4 spaces, the same way `firebase/test/build-rules.mjs` wraps it.

- `firestore.rules`: what is deployed. Built on 2026-12-02 from the live ruleset (released 2026-11-11), with its InnovaTax block replaced by the current snippet. The SYGEPEC part is byte-for-byte unchanged.
- `firestore.rules.live-2026-11-11`: the ruleset that was live before, kept for rollback.

Checks before deploy: `npm run test:rules` and `npm run test:integration` with `.generated/firestore.rules` replaced by `firestore.rules` (56/56 and 46/46), and a `firebase deploy --only firestore:rules --dry-run` compile.

Deploy (rules only, from a folder whose firebase.json points at this file):
``n{ "firestore": { "rules": "firestore.rules" } }
npx firebase deploy --only firestore:rules --project sygepec-v4
``n