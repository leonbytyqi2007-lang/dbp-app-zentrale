# DBP xDrive · iDrive 7
Version 0.1.5 ist eine temporäre Nur-Lese-Diagnose für den F97-Kompatibilitätscheck. Die drei vorgesehenen Fahrmodi 4WD, 4WD Sport und 2WD werden ohne Auswahl- oder Schaltfunktion gezeigt. Die ECU-Kennungen von DSC und LMV werden unabhängig abgefragt; keine Antwort wird als solche angezeigt. Ein Foto der Kennungen genügt für den Vergleich mit dokumentierten Varianten; kein VIN, Schlüssel oder Token erforderlich.

Keine Schreibbefehle, kein Flash, keine Codierung, keine DSC-Deaktivierung, kein Moduswechsel. Eine gelesene Kennung belegt keine tatsächliche Kompatibilität oder Funktion. Vorherige experimentelle Prüfstandfunktion ist in dieser Version nicht enthalten.

Tests: `node dbp-idrive/kit/tools/test_dbp_xdrive_control.js` und `node dbp-idrive/kit/tools/test_dbp_xdrive_ui.js`.
