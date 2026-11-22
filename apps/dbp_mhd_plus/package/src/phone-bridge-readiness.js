'use strict';
/**
 * Phone-hosted MHD transport readiness. The original MHD app owns maps and
 * initiates flashing; this head unit is only a prospective network bridge.
 * A BM3 client or reachable Noah observer never proves MHD compatibility.
 * This module deliberately opens no sockets and sends no ECU frames.
 */
function assess(input) {
  input = input || {};
  const phoneWifi = input.phoneWifi === true;
  const mhdProtocolVerified = input.mhdProtocolVerified === true;
  const internalRouteVerified = input.internalRouteVerified === true;
  const programmingAuthorized = input.programmingAuthorized === true;
  const bridgeReadOnly = input.bridgeReadOnly !== false;
  const blockers = [];
  if (!phoneWifi) blockers.push('Handy-WLAN-Verbindung nicht bestätigt');
  if (!mhdProtocolVerified) blockers.push('MHD-Clientprotokoll nicht verifiziert');
  if (!internalRouteVerified) blockers.push('Interner ECU-Diagnosepfad nicht verifiziert');
  if (!programmingAuthorized) blockers.push('Flash-Transport nicht autorisiert');
  if (bridgeReadOnly) blockers.push('Vorhandene Bridge ist nur lesend / BM3');
  return Object.freeze({
    mode: 'PHONE_MHD_ENET_BRIDGE',
    mapsOwner: 'MHD_PHONE_APP',
    flashInitiator: 'MHD_PHONE_APP',
    ready: false, // no approved MHD programming transport exists in this build
    blockers: Object.freeze(blockers)
  });
}
module.exports = {assess:assess};
