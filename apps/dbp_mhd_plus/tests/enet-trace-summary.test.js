'use strict';
const assert = require('assert');
const { analyze } = require('./enet-trace-summary');
const result = analyze([
    { direction:'phone_to_car', transport:'udp', port:6811, bytes:'000000000011' },
    { direction:'phone_to_car', transport:'tcp', port:6801, bytes:'000000030001f41222' },
    { direction:'car_to_phone', transport:'tcp', port:6801, bytes:'00000003000112f462' },
]);
assert.strictEqual(result.discoveryObserved, true);
assert.strictEqual(result.tcpTransportObserved, true);
assert.strictEqual(result.tcpRequestObserved, true);
assert.strictEqual(result.tcpResponseObserved, true);
const ackOnly = analyze([
    {direction:'phone_to_car',transport:'tcp',port:6801,bytes:'000000030001f41222'},
    {direction:'car_to_phone',transport:'tcp',port:6801,bytes:'00000003000212f462'},
]);
assert.strictEqual(ackOnly.tcpResponseObserved,false,'transfer ACK is not an ECU response');
assert.strictEqual(ackOnly.tcpTransportObserved,false);
const oneWay = analyze([{direction:'phone_to_car',transport:'tcp',port:6801,bytes:'000000030001f41222'}]);
assert.strictEqual(oneWay.tcpRequestObserved, true);
assert.strictEqual(oneWay.tcpResponseObserved, false);
assert.strictEqual(oneWay.tcpTransportObserved, false);
const unsolicited = analyze([
    {direction:'car_to_phone',transport:'tcp',port:6801,bytes:'00000003000112f462'},
    {direction:'phone_to_car',transport:'tcp',port:6801,bytes:'000000030001f41222'},
]);
assert.strictEqual(unsolicited.tcpTransportObserved, false, 'response must follow request');
const controlsOnly = analyze([
    {direction:'phone_to_car',transport:'tcp',port:6801,bytes:'000000000012'},
    {direction:'car_to_phone',transport:'tcp',port:6801,bytes:'000000000012'},
]);
assert.strictEqual(controlsOnly.tcpTransportObserved, false, 'control frames are not diagnostic exchange');
const wrongTypes = analyze([
    {direction:'phone_to_car',transport:'tcp',port:6801,bytes:'000000030002f41222'},
    {direction:'car_to_phone',transport:'tcp',port:6801,bytes:'00000003000112f462'},
]);
assert.strictEqual(wrongTypes.tcpTransportObserved, false, 'diagnostic message types must match directions');
const wrongAddress = analyze([
    {direction:'phone_to_car',transport:'tcp',port:6801,bytes:'000000030001f41222'},
    {direction:'car_to_phone',transport:'tcp',port:6801,bytes:'00000003000134f462'},
]);
assert.strictEqual(wrongAddress.tcpTransportObserved, false, 'unrelated ECU response must not confirm diagnostic exchange');
const correctAfterWrong = analyze([
    {direction:'phone_to_car',transport:'tcp',port:6801,bytes:'000000030001f41222'},
    {direction:'car_to_phone',transport:'tcp',port:6801,bytes:'00000003000134f462'},
    {direction:'car_to_phone',transport:'tcp',port:6801,bytes:'00000003000112f462'},
]);
assert.strictEqual(correctAfterWrong.tcpTransportObserved, true, 'matching response should confirm transport');
const crossSession = analyze([
    {direction:'phone_to_car',transport:'tcp',port:6801,session:'connection_a',bytes:'000000030001f41222'},
    {direction:'car_to_phone',transport:'tcp',port:6801,session:'connection_b',bytes:'00000003000112f462'},
]);
assert.strictEqual(crossSession.tcpTransportObserved, false, 'different TCP sessions cannot confirm exchange');
const sameSession = analyze([
    {direction:'phone_to_car',transport:'tcp',port:6801,session:'connection_a',bytes:'000000030001f41222'},
    {direction:'car_to_phone',transport:'tcp',port:6801,session:'connection_a',bytes:'00000003000112f462'},
]);
assert.strictEqual(sameSession.tcpTransportObserved, true, 'matching TCP session and addresses');
assert.throws(()=>analyze([{direction:'phone_to_car',transport:'tcp',port:6801,session:'bad session!',bytes:''}]),/invalid session/);
const missingReplySession = analyze([
    {direction:'phone_to_car',transport:'tcp',port:6801,session:'connection_a',bytes:'000000030001f41222'},
    {direction:'car_to_phone',transport:'tcp',port:6801,bytes:'00000003000112f462'},
]);
assert.strictEqual(missingReplySession.tcpTransportObserved, false, 'missing reply session cannot match a tagged request');
const missingRequestSession = analyze([
    {direction:'phone_to_car',transport:'tcp',port:6801,bytes:'000000030001f41222'},
    {direction:'car_to_phone',transport:'tcp',port:6801,session:'connection_a',bytes:'00000003000112f462'},
]);
assert.strictEqual(missingRequestSession.tcpTransportObserved, false, 'tagged reply cannot match an untagged request');
const interleavedSessions = analyze([
    {direction:'phone_to_car',transport:'tcp',port:6801,session:'a',bytes:'000000030001f41222'},
    {direction:'phone_to_car',transport:'tcp',port:6801,session:'b',bytes:'000000030001f51222'},
    {direction:'car_to_phone',transport:'tcp',port:6801,session:'a',bytes:'00000003000112f462'},
]);
assert.strictEqual(interleavedSessions.tcpTransportObserved, true, 'interleaved requests from other sessions must not erase a pending request');
const interleavedWrongReply = analyze([
    {direction:'phone_to_car',transport:'tcp',port:6801,session:'a',bytes:'000000030001f41222'},
    {direction:'phone_to_car',transport:'tcp',port:6801,session:'b',bytes:'000000030001f51222'},
    {direction:'car_to_phone',transport:'tcp',port:6801,session:'b',bytes:'00000003000112f462'},
]);
assert.strictEqual(interleavedWrongReply.tcpTransportObserved, false, 'a response from the wrong session must not match');
const syntheticVin = 'WBA12345678901234'; // synthetic test-only identifier, never a real VIN
const discoveryReply = Buffer.concat([Buffer.from('000000170011', 'hex'), Buffer.from('BMWVIN' + syntheticVin, 'ascii')]).toString('hex');
const discoveryRoundTrip = analyze([
    {direction:'phone_to_car',transport:'udp',port:6811,bytes:'000000000011'},
    {direction:'car_to_phone',transport:'udp',port:6811,bytes:discoveryReply},
]);
assert.strictEqual(discoveryRoundTrip.discoveryObserved, true);
assert.strictEqual(discoveryRoundTrip.discoveryReplyObserved, true);
assert.strictEqual(discoveryRoundTrip.mhdIdentityVerified, false, 'discovery is not MHD identity');
assert.strictEqual(analyze([{direction:'car_to_phone',transport:'udp',port:6811,bytes:discoveryReply}]).discoveryReplyObserved, false, 'reply without preceding probe');
assert.strictEqual(analyze([{direction:'phone_to_car',transport:'udp',port:6811,bytes:'000000000011'}, {direction:'car_to_phone',transport:'udp',port:6811,bytes:'00000001001100'}]).discoveryReplyObserved, false, 'generic type 0x11 is not BMWVIN identification');
assert(!JSON.stringify(discoveryRoundTrip).includes(syntheticVin), 'VIN must never appear in summary');
assert.strictEqual(analyze([{direction:'phone_to_car',transport:'udp',port:6811,bytes:'000000000011'}]).discoveryReplyObserved, false);
assert.strictEqual(result.discoveryProbes, 1);
assert.strictEqual(result.hsfzFrames, 2);
assert.strictEqual(result.mhdIdentityVerified, false);
assert.strictEqual(result.ecuResponseVerified, false);
assert.strictEqual(result.flashingVerified, false);
assert(!JSON.stringify(result).includes('f41222'), 'must not expose raw payload');
assert.strictEqual(analyze([]).discoveryObserved, false);
assert.strictEqual(analyze([{direction:'car_to_phone',transport:'udp',port:6811,bytes:'000000000011'}]).discoveryObserved, false);
assert.throws(()=>analyze([{direction:'phone_to_car',transport:'udp',port:6811,bytes:'nothex'}]),/invalid hex/);
assert.throws(()=>analyze(Array(513).fill({direction:'phone_to_car',transport:'udp',port:6811,bytes:''})),/512/);
console.log('PASS: bounded offline trace analysis never claims MHD identity or ECU connectivity');
