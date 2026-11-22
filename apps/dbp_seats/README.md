# DBPerformance Seats — iDrive 7 prototype

Read-only UI model for verified driver/passenger seat status: heating and ventilation levels (0–3) and memory slot (1–2). Missing data is displayed as unavailable rather than fabricated.

**No commands** for movement, memory recall, heating, or ventilation. No BMW transport, compiled OAP, vehicle validation or upstream code copied. Real feature support depends on vehicle hardware and verified protocol integration.

Run: `node --test apps/dbp_seats/tests/*.test.js`
