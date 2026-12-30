// Wraps dist/brickmania.html in an Android app: dist/brickmania.apk.
// Uses the plain Android tools, as packaged by Ubuntu:
//   apt-get install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 libandroid-23-java
// The signing key is made on first use and kept out of git. An update installs
// over the old app only if it is signed with the same key, so keep a copy.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, copyFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: at('.'), stdio: ['ignore', 'pipe', 'pipe'] });
const SDK = process.env.ANDROID_JAR ?? '/usr/lib/android-sdk/platforms/android-23/android.jar';
const KEY = process.env.BRICKMANIA_KEY ?? at('android/brickmania.keystore');
const PASS = process.env.BRICKMANIA_KEY_PASS ?? 'brickmania';
const { version } = JSON.parse(readFileSync(at('package.json'), 'utf8'));
const [a, b, c] = version.split('.').map(Number);
const tmp = at('dist/apk');

rmSync(tmp, { recursive: true, force: true });
for (const d of ['classes', 'assets', 'out']) mkdirSync(`${tmp}/${d}`, { recursive: true });
run('node', 'tools/build.mjs');
copyFileSync(at('dist/brickmania.html'), `${tmp}/assets/index.html`);
const src = at('android/src/game/brickmania/');
run('javac', '-nowarn', '-source', '8', '-target', '8', '-bootclasspath', SDK, '-d', `${tmp}/classes`, ...readdirSync(src).map(f => src + f));
run('dalvik-exchange', '--dex', `--output=${tmp}/out/classes.dex`, `${tmp}/classes`);
run('aapt', 'package', '-f', '-M', at('android/AndroidManifest.xml'), '-S', at('android/res'), '-A', `${tmp}/assets`, '-I', SDK, '-0', 'arsc',
  '--min-sdk-version', '26', '--target-sdk-version', '35', '--version-code', String(a * 10000 + b * 100 + c), '--version-name', version, '-F', `${tmp}/raw.apk`, `${tmp}/out`);
run('zipalign', '-f', '4', `${tmp}/raw.apk`, `${tmp}/aligned.apk`);
if (!existsSync(KEY)) {
  run('keytool', '-genkeypair', '-keystore', KEY, '-storetype', 'PKCS12', '-alias', 'brickmania', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '20000', '-storepass', PASS, '-dname', 'CN=BrickMania');
  console.log(`New signing key: ${KEY}. Keep a copy.`);
}
run('apksigner', 'sign', '--ks', KEY, '--ks-pass', `pass:${PASS}`, '--out', at('dist/brickmania.apk'), `${tmp}/aligned.apk`);
rmSync(tmp, { recursive: true });
console.log(`dist/brickmania.apk, version ${version}, ${Math.round(readFileSync(at('dist/brickmania.apk')).length / 1024)} KB`);
