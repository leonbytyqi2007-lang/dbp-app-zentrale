# DBPerformance MHD+ — Noah OBD Bridge transport research (ID7)

Source reviewed: Noahbg/mgu-apps, main, native/hu-obd-adapter/README.md and apps/noahg_obdbridge/README.md (2026-11-22).

## Actual upstream ECU route

Phone on car hotspot -> ENET discovery UDP 6811 -> diagnostic TCP 6801 -> Noah bridge -> (a) vehicle ENET gateway if it answers discovery, OR (b) head-unit InternalTasu diagnostic provider after VIN validation -> ECU.

The service restricts listeners to the hotspot, accepts only same-subnet peers, and leases a single client. TASU requests are serialized, and replies are matched to the ECU and echoed identifier. The implementation bounds queues, frames, timeouts and retries; it never replays diagnostic requests after disconnect.

Noah v1.0.0 explicitly supports the *observed BM3 client sequence only*. It is not a generic ENET proxy, does not implement MHD-specific discovery, DoIP, DCAN or vendor adapter emulation, and does not support ECU flashing.

## What we must NOT infer

- A reachable UDP 6811 or TCP 6801 listener does NOT prove that MHD accepts the bridge.
- A BM3 client connection does NOT prove an MHD client connection.
- A TASU read-only ECU response does NOT prove programming-session, bootloader or write capability.
- An existing MHD map on the phone does NOT make the head unit an authorized flash adapter.
- Do not weaken Noah's UDS allowlist or bypass its programming/security denial to force compatibility.

## DBPerformance architecture target

Original MHD phone app owns map files and initiates the operation. The ID7 head unit would provide a separately implemented and validated ENET network endpoint, and a vehicle-side diagnostic route. An authorized, documented MHD client protocol and programming transport are prerequisites before allowing any ECU writes.

### Verification milestones (no car installation prerequisite)

1. Read and document Noah's actual ENET packet framing, discovery replies, client ownership and ECU addressing from the pinned source. Record a version or commit before implementing an adapter.
2. Determine through authorized MHD documentation or controlled, consented protocol observations whether the original MHD app supports the same ENET endpoint. Do not guess from BM3 behavior.
3. Implement an offline, synthetic protocol conformance harness: discovery, framing, reply correlation, connection loss, timeouts, no request replay.
4. Prove read-only identification with the intended BMW/MHD software combinations before considering any programming transport.
5. Only consider ECU programming after independent compatibility, authorization, power supply, recovery and vehicle-level validation. The current build must remain non-flashing.

## Current implementation

- `phone-bridge-readiness.js` is an offline readiness model and explicitly reports not ready.
- `bridge-status.js` reads the BM3-only Noah service's local status; it is not a MHD client adapter.
- `flash-selection.js` and `map-catalog.js` are legacy offline metadata helpers, not a substitute for the maps stored in the original MHD phone app.
- No DBPerformance MHD diagnostic TCP listener, phone handshake or programming transport has been implemented yet.
