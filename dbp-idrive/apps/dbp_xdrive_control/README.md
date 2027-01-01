# DBP xDrive · iDrive 7
Version 0.1.6 zeigt auf einer Seite die vom nativen BMW-MDrive-Status gemeldeten Modi 4WD, 4WD Sport und 2WD an. Die Kennungsanzeige aus 0.1.5 entfällt. Nur ein bekannter Modus mit aktivem Funktionsqualifier und frischer Rückmeldung wird markiert. Keine Auswahlfunktion: Umschalten erfolgt weiterhin über das vorhandene originale BMW-M-xDrive-Menü und dessen Sicherheitslogik. Keine Schreibbefehle, kein Diagnosezugriff, kein Flash, keine Codierung und keine DSC-Deaktivierung.

Die Enum-Zuordnung basiert auf [idrive7-apps Car Vitals](https://github.com/cauliflowermossgrape/idrive7-apps/blob/main/apps/car_vitals/main.js) (MIT). Die Anzeige muss am konkreten Fahrzeug noch überprüft werden; ein Statussignal ist kein unabhängiger mechanischer Nachweis.

Tests: `node dbp-idrive/kit/tools/test_dbp_xdrive_control.js` und `node dbp-idrive/kit/tools/test_dbp_xdrive_ui.js`.

## Diagnose-Entwurf (nicht veröffentlicht)
Zeigt mögliche DSC-Felder aus dem bereits lesend empfangenen MDrive-Status als Rohdaten an. Sie gelten nicht als verifizierter DSC-Zustand oder Freigabe. Es gibt weiterhin keinerlei Schaltfunktion; keine neuen Fahrzeugzugriffsrechte. Die konkreten Feldnamen und Werte müssen am Fahrzeug bestätigt werden.
