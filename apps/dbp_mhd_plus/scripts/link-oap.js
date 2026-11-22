'use strict';
/*
 * Offline DBPerformance MHD+ OAP linker, based on pinned upstream MGU Store.
 * Requires an authorized SDK donor bundle supplied locally by the operator.
 * Never downloads, uploads, flashes, installs or executes vehicle commands.
 * Usage:
 * node apps/dbp_mhd_plus/scripts/link-oap.js --source dbp-oap-source \\
 *   --donor /private/path/authorized-oap.tgz --out /private/path/dbp-mhd-plus.tgz
 *
 * The donor and output should be kept outside public build artifacts.
 */
const fs = require('fs');
const path = require('path');
const link = require('../../../tools/upstream-oap/oap_link.js');

function args(argv) {
    const values = {};
    for (let i = 0; i < argv.length; i += 2) {
        const name = argv[i];
        if (!['--source', '--donor', '--out'].includes(name) || !argv[i + 1] || values[name])
            throw new Error('Expected --source DIR --donor AUTHORIZED_OAP --out FILE');
        values[name] = argv[i + 1];
    }
    if (!values['--source'] || !values['--out'])
        throw new Error('Expected --source DIR --donor AUTHORIZED_OAP --out FILE');
    return values;
}

function main() {
    const options = args(process.argv.slice(2));
    const source = path.resolve(options['--source']);
    const output = path.resolve(options['--out']);
    const manifest = link.readManifest(source);
    if (manifest.id !== 'dbp_mhd_plus' || manifest.modules[0] !== 'src/main.js')
        throw new Error('Unexpected source package');
    if (!options['--donor'])
        throw new Error('SDK donor not provided; refusing to create a compiled package');
    const donor = path.resolve(options['--donor']);
    if (!fs.statSync(donor).isFile()) throw new Error('SDK donor is not a file');
    if (donor === output) throw new Error('Output must not overwrite SDK donor');
    if (output.startsWith(source + path.sep))
        throw new Error('Output must not be written inside source tree');
    if (fs.existsSync(output)) throw new Error('Output already exists; refusing overwrite');
    const result = link.build(source, output, { donors: [donor], epoch: 1763769600 });
    if (!fs.statSync(output).size) throw new Error('Empty compiled OAP archive');
    console.log(JSON.stringify({ id: result.id, version: result.version,
        moduleCount: result.moduleCount, bytes: result.bytes, output,
        note: 'Built offline; not tested or approved for vehicle installation' }, null, 2));
}
try { main(); } catch (err) {
    console.error('OAP link failed:', err.message);
    process.exitCode = 1;
}
