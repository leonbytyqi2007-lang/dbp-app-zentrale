# MHD iOS ↔ iDrive 7: adapterless compatibility evidence

Status: **NOT VERIFIED**. This is a read-only investigation checklist, not an ECU flashing implementation.

## Verified upstream facts (Noahbg/mgu-apps, native/hu-obd-adapter)

- `README.md`: v1.0.0 supports the observed **bootmod3 (BM3)** diagnostic sequence only. Other ENET clients are explicitly unsupported.
- `protocol.go`: ENET discovery probe bytes `00 00 00 00 00 11`; HSFZ uses a six-byte header (4-byte big-endian body length, 2-byte message type).
- `network.go`: gateway discovery broadcasts the probe on UDP and requires a valid BMWVIN identification response; TCP diagnostic transport uses a discovered gateway address.
- `README.md`: external client entry points are UDP 6811 and TCP 6801 on the car hotspot. A connected client is not proof that the client is MHD.
- `protocol.go`: diagnostic forwarding is intentionally limited to read-oriented operations; programming/security/coding requests are denied. **Do not weaken this boundary to test discovery.**

Source: https://github.com/Noahbg/mgu-apps/tree/main/native/hu-obd-adapter

## Unknowns that prevent a justified MHD claim

1. Does **MHD iOS** send the ENET discovery probe on UDP 6811 when connected to the **BMW hotspot without the external adapter**?
2. Does MHD open TCP 6801 on the discovered gateway, or require its own adapter discovery, authentication, addressing, or routing?
3. Does its diagnostic initialization use compatible HSFZ control words, tester addresses, and ECU targeting?
4. Can it read harmless DME identification data using the current read-only allowlist?
5. What exact, independently validated vehicle-specific transport and recovery requirements would be needed for programming? **Not in scope for this bridge.**

## Minimum non-programming evidence sequence

- **A. Network discovery:** collect a consented, redacted iPhone-to-hotspot packet trace in a controlled test. Record only timestamps, protocol, ports, lengths, and discovery/control message types. Never commit VINs, tokens, raw ECU replies, or vehicle identifiers.
- **B. Compare:** contrast the trace with the BM3 discovery and HSFZ framing in upstream `protocol.go`. Mark each observed field as match / mismatch / unknown; do not infer missing traffic.
- **C. Connection:** if discovery matches, test one read-only diagnostic session and harmless DME identification query. Confirm actual ECU response, not a synthetic success.
- **D. Stop condition:** if MHD requests programming, security access, coding, or writes, keep the current bridge rejection intact and stop. No flash tests on an unverified transport.

## Acceptance criteria

- **DISCOVERY_CONFIRMED** requires observed MHD iOS discovery and response on the real hotspot.
- **READ_ONLY_CONNECTED** requires MHD iOS identity established and a real ECU identification response.
- **FLASH_COMPATIBLE** is **not** an available status in this investigation. It requires separate protocol, continuity, power and recovery validation; no test or UI may infer it from A–C.

Current result: **UNKNOWN / NOT VERIFIED**. A green GitHub CI validates offline code, not iPhone or vehicle interoperability.


## Next hardware checkpoint: MHD iPhone / BMW hotspot (read-only)

**Required operator evidence, not yet collected.** Offline CI cannot establish that the iPhone can discover the bridge or communicate with a DME.

1. On a stationary vehicle with the owner's permission, record the exact iDrive software version, iPhone iOS version, MHD app version, and whether the iPhone joins the vehicle hotspot. Do not record the vehicle VIN or hotspot credentials.
2. Check whether MHD offers an ENET/network-adapter option. Record the exact on-screen option and any error text. Do not select flash, unlock, write, coding, or programming operations.
3. With the bridge in its current read-only configuration, observe whether MHD sends UDP 6811 discovery and attempts TCP 6801. A UI screenshot or a connection-status label alone does **not** prove these packets were sent.
4. If a consented trace can be obtained using a lawful capture method available on the test setup, reduce it **locally** to the JSON metadata schema accepted by `tests/enet-trace-summary.js`. Keep only relevant ENET framing bytes. The sample analyzer requires complete HSFZ frames and currently does **not** reassemble split TCP packets. Never commit a raw PCAP, VIN, tokens, DME payload, IP addresses, or personal identifiers.
5. Run `node apps/dbp_mhd_plus/tests/enet-trace-summary.js path/to/redacted-packets.json` locally. Share only its aggregate output and the non-sensitive UI/version observations. Do not interpret `discoveryReplyObserved` or `tcpTransportObserved` as proof of MHD identity, DME access, or flash readiness.
6. If no suitable packet capture is possible, mark network discovery **UNKNOWN** rather than guessing. The next engineering decision is whether a passive, read-only, consented observer can be built for the actual iDrive hardware without changing Noah's bridge forwarding rules.

**Decision gate:** a real MHD session must first show compatible discovery, then a separately verified harmless DME identification read. Programming stays out of scope even if both pass.
