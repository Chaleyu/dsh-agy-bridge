set -eu
if [ "$#" -eq 0 ]; then
  bash "$0" 0.2.3-alpha.2 1
  bash "$0" 0.2.3-alpha.3 2
  bash "$0" 0.2.3-alpha.4 3
  bash "$0" 0.3.0-alpha.1 4
  exit 0
fi
dsh_version=$1
cordis_revision=$2
mkdir -p .tmp
workspace=$(mktemp -d "$PWD/.tmp/host.XXXXXX")
trap 'node -e "require(\"node:fs\").rmSync(process.argv[1], {recursive:true, force:true})" "$workspace"' EXIT
package=$(npm pack --silent --ignore-scripts --pack-destination "$workspace")
cp -R test src tsconfig.json "$workspace/"
cd "$workspace"
echo '{"private":true}' > package.json
npm install --prefer-offline --ignore-scripts --no-audit --no-fund --no-save "./$package" \
  @deepseek-ai/{dsh-app-boot,dsh-llm,dsh-attachment,dsh-subagent,dsh-subagent-acp,dsh-subprocess-local,dsh-tools,dsh-web,dsh-util-values}@"$dsh_version" \
  @deepseek-ai/cordis-plugin-{group,loader,include}@"1.2.0-alpha.$cordis_revision" \
  "@deepseek-ai/cordis@4.2.0-alpha.$cordis_revision" "@deepseek-ai/cosmokit@1.10.0-alpha.$cordis_revision" \
  "@deepseek-ai/schemastery@3.20.0-alpha.$cordis_revision"
node --input-type=module - "$dsh_version" <<'JS'
import assert from 'node:assert/strict';
import { evaluatePluginCompatibility, getDshRuntimeVersion } from '@deepseek-ai/dsh-app-boot';
import manifest from 'dsh-acp-bridge/package.json' with { type: 'json' };
import { apply } from 'dsh-acp-bridge';
assert.equal(getDshRuntimeVersion(), process.argv[2]);
assert.equal(evaluatePluginCompatibility(manifest), undefined);
assert.equal(typeof apply, 'function');
console.log('Loaded', manifest.name, manifest.version, 'on DSH', getDshRuntimeVersion());
JS
cp -R node_modules/dsh-acp-bridge/{dist,client.js,package.json} .
node ../../node_modules/typescript/bin/tsc --noEmit
DSH_HOST_CHECK=1 node --test --test-force-exit test/*.test.mjs
