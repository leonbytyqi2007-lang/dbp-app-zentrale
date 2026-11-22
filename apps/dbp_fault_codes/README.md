# DBPerformance Fault Codes — iDrive 7 prototype

## Implemented
- SAE J1979 Mode 03 stored, Mode 07 pending and Mode 0A permanent code decoding from already-reassembled responses
- Input validation, zero padding removal, duplicate code removal
- Read-only diagnostic state model with loading, ready and error states
- UI-facing view model grouping codes by vehicle system and by stored/pending/permanent category; accepts both the original stored-only state and multi-service diagnostic sessions
- Node.js unit tests for decoder, state model, diagnostic sessions and category-aware view model

## Not yet implemented
- Connection to BMW MGU, ECU or OBD transport
- Native iDrive 7 renderer and installable package
- BMW-specific manufacturer fault descriptions
- Clearing codes or commanding vehicle systems (intentionally not provided)

Run locally: `node --test apps/dbp_fault_codes/*.test.js`

**Status:** software prototype only; not an installed or vehicle-tested app.
