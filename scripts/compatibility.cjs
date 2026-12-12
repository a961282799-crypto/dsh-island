// Run inside the desktop host's bundled Node, just like its dsh.cmd launcher.
const { createRequire } = require('node:module');
const path = require('node:path');

function compatibility(hostRequire, manifest, version = hostRequire('./package.json').version) {
  const { evaluatePluginCompatibility } = hostRequire('@deepseek-ai/dsh-app-boot');
  const mismatch = evaluatePluginCompatibility(manifest, {}, version);
  return { version, compatible: mismatch === undefined };
}

if (require.main === module) {
  const host = createRequire(path.join(path.dirname(process.execPath), 'resources/app.asar/dsh/package.json'));
  console.log(JSON.stringify(compatibility(host, require('../package.json'))));
}
module.exports = { compatibility };
