'use strict';
/* Prepare the three source-backed DBPerformance OAP apps for the pinned
 * upstream MGU Store packSource linker. Never compiles, installs or flashes.
 * Requires no SDK donor and never contacts a vehicle. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const link = require('./upstream-oap/oap_link.js');
const ROOT = path.resolve(__dirname, '..');
const APPS = Object.freeze(['dbp_live_data', 'dbp_ambient', 'dbp_mhd_plus']);

function copy(source, destination) {
    const st = fs.lstatSync(source);
    if (st.isSymbolicLink()) throw Error('Symlink rejected: ' + source);
    if (st.isDirectory()) {
        fs.mkdirSync(destination, { recursive: true });
        for (const name of fs.readdirSync(source).sort()) copy(path.join(source, name), path.join(destination, name));
    } else if (st.isFile()) {
        fs.mkdirSync(path.dirname(destination), { recursive: true });
        fs.copyFileSync(source, destination);
    } else throw Error('Unsupported source file: ' + source);
}

function build(output) {
    if (fs.existsSync(output)) throw Error('Output already exists: ' + output);
    fs.mkdirSync(output, { recursive: true });
    const index = { schema: 1, kind: 'oap-source-only', installable: false, apps: [] };
    for (const id of APPS) {
        const app = path.join(ROOT, 'apps', id);
        const manifest = JSON.parse(fs.readFileSync(path.join(app, 'mgu-app.json'), 'utf8'));
        if (manifest.id !== id || manifest.tree !== 'package' || !manifest.modules.includes('src/main.js'))
            throw Error('Unexpected OAP source manifest: ' + id);
        const work = fs.mkdtempSync(path.join(os.tmpdir(), 'dbp-oap-'));
        try {
            copy(path.join(app, 'mgu-app.json'), path.join(work, 'mgu-app.json'));
            for (const moduleName of manifest.modules) {
                if (!moduleName.startsWith('src/') || moduleName.includes('..')) throw Error('Invalid module path');
                copy(path.join(app, 'package', moduleName), path.join(work, moduleName));
            }
            copy(path.join(app, 'package'), path.join(work, 'package'));
            fs.rmSync(path.join(work, 'package/javascript'), { recursive: true, force: true });
            const pkgPath = path.join(work, 'package/package.json');
            const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
            if (pkg.name !== id || pkg.version !== manifest.version) throw Error('Package identity mismatch: ' + id);
            pkg.main = 'javascript/app.js';
            fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
            link.readManifest(work);
            const filename = id + '-' + manifest.version + '-source.tgz';
            const archive = path.join(output, filename);
            const names = link.packSource(work, archive);
            if (!names.includes('mgu-app.json') || !names.includes('src/main.js') || !names.includes('package/package.json'))
                throw Error('Incomplete source archive: ' + id);
            const data = fs.readFileSync(archive);
            const repeat = path.join(work, 'repeat.tgz');
            link.packSource(work, repeat);
            if (!data.equals(fs.readFileSync(repeat))) throw Error('Non-deterministic source package: ' + id);
            index.apps.push({ id, version: manifest.version, archive: filename, installable: false,
                sha256: crypto.createHash('sha256').update(data).digest('hex'), bytes: data.length });
        } finally { fs.rmSync(work, { recursive: true, force: true }); }
    }
    fs.writeFileSync(path.join(output, 'source-index.json'), JSON.stringify(index, null, 2) + '\n');
    console.log('PASS: packaged', index.apps.length, 'source-backed OAP apps:', APPS.join(', '));
}
if (process.argv.length !== 4 || process.argv[2] !== '--output') throw Error('Usage: node tools/build-app-sources.js --output DIR');
build(path.resolve(process.argv[3]));
