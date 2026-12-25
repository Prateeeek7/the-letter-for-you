#!/bin/bash
# Puts the app online. Only the files listed here are uploaded.
set -euo pipefail
cd "$(dirname "$0")"
SITE=the-letter-for-you.vercel.app
OUT=.vercel/output
rm -rf "$OUT"
mkdir -p "$OUT/static"
cp index.html open.html style.css og.jpg open.js common.js link.js short.js looks.js music.js scene.js write.js moods.js "$OUT/static/"

# The one bit of server code: storing scrambled letters.
[ -d node_modules/@vercel/functions ] || npm ci --silent
FN="$OUT/functions/api/letter.func"
npx esbuild server/letter.js --bundle --platform=node --target=node22 --format=cjs --log-level=warning \
  --footer:js='module.exports = module.exports.default;' --outfile="$FN/index.js"
echo '{"type":"commonjs"}' > "$FN/package.json"
cat > "$FN/.vc-config.json" <<'JSON'
{ "runtime": "nodejs22.x", "handler": "index.js", "launcherType": "Nodejs", "shouldAddHelpers": false, "regions": ["bom1"], "maxDuration": 15 }
JSON

# The writing page used to have a private address. Send anyone who saved it to the main one.
OLD=$(cat .write-address 2>/dev/null || echo write)
cat > "$OUT/config.json" <<JSON
{
  "version": 3,
  "routes": [
    { "src": "/(.*)", "headers": {
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy": "frame-ancestors 'self'" }, "continue": true },
    { "src": "/$OLD(\\\\.html)?", "status": 308, "headers": { "Location": "/" } },
    { "handle": "filesystem" }
  ],
  "overrides": { "open.html": { "path": "l" } }
}
JSON
# $SITE is registered on the project as a production address, so it follows each deploy.
vercel deploy --prebuilt --prod --yes
echo "Live: https://$SITE"
