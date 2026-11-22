#!/usr/bin/env node
'use strict';
/*
 * Offline, metadata-only compatibility analysis.
 * Input: a JSON array of packet metadata collected with the owner's consent.
 * Never captures traffic, opens a network socket, sends UDS or stores payloads.
 * Example:
 * [{"direction":"phone_to_car","transport":"udp","port":6811,"bytes":"000000000011"},
 *  {"direction":"phone_to_car","transport":"tcp","port":6801,"bytes":"000000030001f41222"}]
 * Input must contain only relevant protocol bytes and must be redacted before
 * being supplied here. Raw packet bytes are NEVER included in the output.
 */
const fs = require('fs');
const { classifyDatagram } = require('./enet-evidence');
const MAX_INPUT_BYTES = 256 * 1024;
const MAX_RECORDS = 512;
const MAX_PACKET_BYTES = 4096;
function isValidDiscoveryReply(raw) {
    // Mirrors Noah's BMWVIN marker and 17-character VIN syntax; never return the VIN.
    const marker = Buffer.from('BMWVIN', 'ascii');
    const offset = raw.indexOf(marker, 6);
    if (offset < 0 || offset + marker.length + 17 > raw.length) return false;
    const vin = raw.toString('ascii', offset + marker.length, offset + marker.length + 17);
    return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin);
}
function analyze(records) {
    if (!Array.isArray(records) || records.length > MAX_RECORDS) throw Error('expected <=512 packet records');
    const summary = { observed: records.length, discoveryProbes: 0, hsfzFrames: 0,
        invalidFrames: 0, unknownFrames: 0, udp6811: 0, tcp6801: 0,
        discoveryObserved: false, discoveryReplyObserved: false, tcpTransportObserved: false,
        tcpRequestObserved: false, tcpResponseObserved: false,
        mhdIdentityVerified: false, ecuResponseVerified: false, flashingVerified: false,
        evidenceStage: 'NO_DISCOVERY' };
    const pendingBySession = new Map();
    for (const r of records) {
        if (!r || typeof r !== 'object' || Array.isArray(r)) throw Error('invalid packet record');
        if (!['phone_to_car','car_to_phone'].includes(r.direction)) throw Error('invalid direction');
        if (!['udp','tcp'].includes(r.transport)) throw Error('invalid transport');
        if (!Number.isInteger(r.port) || r.port < 1 || r.port > 65535) throw Error('invalid port');
        if (r.session !== undefined && (typeof r.session !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(r.session))) throw Error('invalid session');
        if (typeof r.bytes !== 'string' || r.bytes.length > MAX_PACKET_BYTES * 2 ||
            r.bytes.length % 2 || !/^[0-9a-fA-F]*$/.test(r.bytes)) throw Error('invalid hex bytes');
        if (r.transport === 'udp' && r.port === 6811) summary.udp6811++;
        if (r.transport === 'tcp' && r.port === 6801) summary.tcp6801++;
        const frame = classifyDatagram(Buffer.from(r.bytes, 'hex'));
        if (frame.kind === 'ENET_DISCOVERY_PROBE' && r.transport === 'udp' &&
            r.port === 6811 && r.direction === 'phone_to_car') summary.discoveryProbes++;
        else if (frame.kind === 'HSFZ_FRAME' && frame.type === 0x11 &&
            r.transport === 'udp' && r.port === 6811 && r.direction === 'car_to_phone') {
            // Require a preceding probe and valid BMWVIN marker; never disclose VIN.
            if (summary.discoveryProbes > 0 && isValidDiscoveryReply(Buffer.from(r.bytes, 'hex')))
                summary.discoveryReplyObserved = true;
        }
        else if (frame.kind === 'HSFZ_FRAME' && r.transport === 'tcp' && r.port === 6801) {
            summary.hsfzFrames++;
            // HSFZ type 1 carries diagnostic requests AND replies; type 2 is transfer acknowledgement.
            // Alive/control frames and an unsolicited reply do not prove exchange.
            if (r.direction === 'phone_to_car' && frame.type === 1) {
                summary.tcpRequestObserved = true;
                // Match reply addressing in reverse; do not retain or report payloads.
                const raw = Buffer.from(r.bytes, 'hex');
                pendingBySession.set(r.session === undefined ? '' : r.session, [raw[6], raw[7]]);
            }
            if (r.direction === 'car_to_phone' && frame.type === 1) {
                const key = r.session === undefined ? '' : r.session;
                const pending = pendingBySession.get(key);
                if (pending) {
                    const raw = Buffer.from(r.bytes, 'hex');
                    if (raw[6] === pending[1] && raw[7] === pending[0]) {
                        summary.tcpResponseObserved = true;
                        pendingBySession.delete(key);
                    }
                }
            }
        }
        else if (frame.kind.startsWith('INVALID_')) summary.invalidFrames++;
        else summary.unknownFrames++;
    }
    summary.discoveryObserved = summary.discoveryProbes > 0;
    // An ordered request/reply is stronger evidence than arbitrary bidirectional frames.
    summary.tcpTransportObserved = summary.tcpRequestObserved && summary.tcpResponseObserved;
    // Transport evidence only; never infer MHD identity or real ECU access.
    if (summary.discoveryObserved) summary.evidenceStage = 'PROBE_ONLY';
    if (summary.discoveryReplyObserved) summary.evidenceStage = 'DISCOVERY_REPLY_OBSERVED';
    if (summary.discoveryReplyObserved && summary.tcpTransportObserved)
        summary.evidenceStage = 'HSFZ_EXCHANGE_OBSERVED';
    return summary;
}
if (require.main === module) {
    try {
        const name = process.argv[2];
        if (!name || process.argv.length !== 3) throw Error('usage: node enet-trace-summary.js <redacted-packets.json>');
        const size = fs.statSync(name).size;
        if (size > MAX_INPUT_BYTES) throw Error('input too large');
        console.log(JSON.stringify(analyze(JSON.parse(fs.readFileSync(name, 'utf8'))), null, 2));
    } catch (e) {
        console.error('ENET trace analysis failed:', e.message);
        process.exitCode = 1;
    }
}
module.exports = { analyze };
