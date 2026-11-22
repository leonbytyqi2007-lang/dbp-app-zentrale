# DBP-MHD+ v0.5 – source-only

- Four ID7 GPU/RHMI screen definitions and controller navigation retained from v0.4.
- MHD map/flap/cooling action paths retained from original project; unverified on hardware.
- MHD Connect includes **read-only** Noahbg OBD Bridge service status inspection via local Unix socket. It cannot send diagnostic requests or flash.
- Noahbg OBD Bridge 1.0.0 only claims BM3 compatibility; status connection does **not** establish MHD compatibility.
- Read-only inspection is optional, no external service is bundled, and failure is nonfatal.
- Offline Node 8-compatible tests cover missing service, error response, valid status, malformed response, oversized response, connection status.

**DO NOT INSTALL OR MERGE AS A WORKING RELEASE.** Hardware compatibility, packaging, runtime permissions and vehicle command safety remain unverified.
