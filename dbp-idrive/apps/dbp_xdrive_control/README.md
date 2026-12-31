# DBP xDrive Control · iDrive 7

Neue, getrennte App im `dbp-adjustments`-Paket. Identisches DBP-Store-Icon, das M-Tricolour-Standardfarbschema, derselbe native Renderer, dieselbe Schrift, dieselben Tabs, beleuchtete Auswahlzeilen wie DBP Adjustments. Neutrale Anzeige der LMV-Rückmeldung ohne Fahrzeugbild. Das Farbschema ist einstellbar.

## Funktionen
- Live-Status des Verteilergetriebes mit Soll-/Ist-Drehmoment an der Vorderachse; das ist eine Steuergeräte-Rückmeldung, kein physischer Radmomentnachweis.
- Experimentelle AWD/2WD-Diagnosefunktion für die dokumentierten, kompatiblen DSC/LMV-Paare. Unbekannte Varianten (einschliesslich nicht bestätigter X3M-F97-Konfigurationen) bleiben gesperrt.
- Schaltfreigabe nur bei frischem Stillstand, P, angezogener Parkbremse, passendem Motor-/Zündungszustand, bestätigtem Prüfstandbetrieb und zweimaligem Tastendruck. Ausblenden, Stop all oder Verlassen der xDrive-Seite widerruft die Freigabe. Kein automatisches Schreiben, kein Flash, keine Codierung, kein Reset.
- Diagnose-Tab zeigt die erkannten Varianten und die Freigabebedingungen.

Diese App ist nur für die geeignete Prüfstandumgebung bestimmt, nicht für öffentliche Strassen. F97-Kompatibilität, reale Funktion und Wechselwirkungen mit Sicherheitssteuergeräten sind noch nicht am Fahrzeug validiert. MGU Store erkennt den Ordner über `dbp-idrive/mgu-repo.json` (`apps/*`); keine Änderung an den übrigen Apps oder der Navigation erforderlich.

Tests: `node dbp-idrive/kit/tools/test_dbp_xdrive_control.js` und `node dbp-idrive/kit/tools/test_dbp_xdrive_ui.js`. Für den installierbaren Build sind der vorhandene MGU App Kit und das OAP SDK erforderlich.

Quellen und Bildnachweise: LICENSE, NOTICE.
