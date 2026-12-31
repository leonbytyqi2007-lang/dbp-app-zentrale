# DBPerformance xDrive Control 0.1.0

Eigenständige iDrive-7-App. Prüfstanddiagnose über den vorhandenen internen TASU-Link, kein Flashen und keine FDL-Codierung. Experimentelle Umschaltung für die in den Quellen dokumentierten DSC/LMV-Kombinationen; sonst nur Live-Diagnose. Keine Garantie für den X3M F97. Parkbremse/Prüfstand müssen vom Bediener bestätigt sein; die App prüft P, Stillstand, Motor/Zündung und frische Signale unmittelbar vor jedem Schreibvorgang. Keine automatische Wiederholung eines Schreibbefehls, kein Schreibzugriff im Hintergrund. LMV-Rückmeldung ist kein unabhängiger Messnachweis der Drehmomentübertragung. Falls AWD-Taste nicht unterstützt wird, Zündungswechsel und Rückmeldung prüfen. Keine Verwendung auf öffentlicher Strasse oder Fahrzeugübergabe ohne fachgerechte Validierung.

Quellen: [Issue #28](https://github.com/cauliflowermossgrape/idrive7-apps/issues/28), [Issue #64](https://github.com/cauliflowermossgrape/idrive7-apps/issues/64), [MIT-Lizenz](package/LICENSE).

Der MGU Store benötigt den bestehenden Renderer und einen funktionierenden SDK/Deploy-Pfad. Installation am Fahrzeug und Prüfung auf geeignetem Prüfstand stehen aus. Node-Test: `node apps/dbp_xdrive_control/tests/control.test.js`.
