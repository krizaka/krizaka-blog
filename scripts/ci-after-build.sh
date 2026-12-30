#!/usr/bin/env bash
# What only this site checks, run by the shared node-ci (input `after-build`) once the CLOSED build exists: what is served before
# the first post is published, then the OPEN build (indexing on, drafts in, so every kind of page exists) with the family's SEO
# contract, the links, the layout in a real browser, the feeds, the Open Graph images and the stubs of removed addresses.
set -euo pipefail

readonly ENDGROUP="::endgroup::"

# A pinned download: a hiccup of the host is retried (GitHub answered 504 on epubcheck and froze the repository, krizaka-internal#2962),
# a wrong file never passes, the checksum still decides.
fetch_pinned() {
  local url="$1" dest="$2" sum="$3"
  curl --proto "=https" --tlsv1.2 -fsSL --retry 5 --retry-delay 10 --retry-all-errors --connect-timeout 20 -o "$dest" "$url"
  echo "$sum  $dest" | sha256sum -c -
}

# Each step of the open build prints how long it took, so a slow Verify is never silent (krizaka-internal#3970).
timed() {
  local t0=$SECONDS
  "$@"
  echo "timing: $* took $((SECONDS - t0)) s"
}

echo "::group::Closed means closed"
grep -q "Disallow: /$" out/robots.txt
for p in out/index.html out/en/index.html; do grep -q 'name="robots" content="noindex' "$p"; done
[[ -f out/index.html && -f out/en/index.html && -f out/fr/index.html && -f out/feed.xml && -f out/fr/atom.xml && -f out/llms.txt && -f out/sitemap.xml && -f out/admin/index.html && -f out/admin/config.yml ]]
echo "$ENDGROUP"

echo "::group::Build, open, with the drafts"
APP_INDEXING_ENABLED=true APP_SHOW_DRAFTS=1 npm run build
echo "$ENDGROUP"

echo "::group::What search engines read on every page (title <= 60, description <= 155, one h1, alt on every image, no NaN)"
node scripts/check-meta.mjs out
echo "$ENDGROUP"

echo "::group::Every published post is linked from the home page, in each language (krizaka-internal#3219)"
node scripts/check-home-posts.mjs --out out
echo "$ENDGROUP"

echo "::group::The page contract of a post: the founder's signature at its end, the other language a link (krizaka-internal#3643)"
node scripts/check-post-pages.mjs --out out
echo "$ENDGROUP"

echo "::group::Commercial names (krizaka-internal#2103): the old chapters keep their historical names, so the built site is a report"
node_modules/.bin/krizaka-code-names --report out | tail -1
echo "$ENDGROUP"

echo "::group::The family's SEO contract, every link, the layout"
npm install --no-save --ignore-scripts --no-audit --no-fund serve@14.2.6
node_modules/.bin/serve out -l 3000 >/dev/null 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for _ in $(seq 1 30); do curl -sf http://localhost:3000/robots.txt >/dev/null && break; sleep 1; done
timed node scripts/check-seo-family.mjs --base http://localhost:3000 --host https://blog.krizaka.com --index on --limit 60
timed node scripts/check-links.mjs --base http://localhost:3000 --host https://blog.krizaka.com --external
node_modules/.bin/playwright install --with-deps chromium
# The tests that open a browser run here, once Chromium is installed (never in `npm test`, which runs before it).
timed node --test tests/browser/*.test.mjs
timed node scripts/check-layout.mjs --base http://localhost:3000 --posts out
# The top and the end of a post against their approved baselines (tests/visual/; a change to the template remakes them with --update).
timed node scripts/check-visual.mjs --base http://localhost:3000
# The console of the home and of a chapter: no CORS refusal on the CDN's AVIF covers, no unused preload (krizaka-internal#3975).
timed node scripts/check-console.mjs --base http://localhost:3000 --out out
echo "$ENDGROUP"

echo "::group::Reading offline: every chapter is saveable and in the service worker's precache, and a saved chapter opens with no network"
# The same chapters as the build it checks: the open build above has the drafts in its manifest.
APP_SHOW_DRAFTS=1 node scripts/check-offline.mjs
node scripts/check-offline-reading.mjs --base http://localhost:3000 --out out
echo "$ENDGROUP"

echo "::group::Downloads: the EPUB and the PDF of every chapter and of the series, in each language, each checked"
# pandoc 3.13 (the EPUB), pinned by its checksum; Chromium (the PDF) is the one Playwright installed above.
if ! command -v pandoc >/dev/null || [[ "$(pandoc --version | head -1)" != "pandoc 3.13" ]]; then
  fetch_pinned https://github.com/jgm/pandoc/releases/download/3.13/pandoc-3.13-1-amd64.deb /tmp/pandoc.deb 7e3736f255090296ca5d1a14291a76b9b3c43cd385011b1621a4d0c16091a70f
  sudo dpkg -i /tmp/pandoc.deb
fi
# epubcheck 5.2.1 (W3C, Java is on the runner): every EPUB must validate with no error and no warning (gen-downloads runs it).
fetch_pinned https://github.com/w3c/epubcheck/releases/download/v5.2.1/epubcheck-5.2.1.zip /tmp/epubcheck.zip 0532f6291faa2bb729dd253f958868a2a57dbd2c32f881a97c7c980c5940309e
unzip -q -o /tmp/epubcheck.zip -d /tmp
EPUBCHECK_JAR=/tmp/epubcheck-5.2.1/epubcheck.jar node scripts/gen-downloads.mjs --out downloads-out
node scripts/gen-downloads.mjs check
grep -q '<enclosure url="https://krizaka-assets.b-cdn.net/sites/blog/posts/downloads/' out/feed.xml
grep -q 'rel="enclosure" type="application/pdf"' out/fr/atom.xml
grep -q '"attachments"' out/feed.json
echo "$ENDGROUP"

echo "::group::Core Web Vitals budget (LCP <= 2.5 s, CLS <= 0.1, phone window, CPU x4)"
node scripts/check-vitals.mjs --base http://localhost:3000 --posts out
echo "$ENDGROUP"

echo "::group::The feeds are pure XML a reader accepts (no XSLT); the old /feed/ page is a stub to the story"
for f in out/feed.xml out/fr/feed.xml out/atom.xml out/fr/atom.xml; do python3 -c "import sys, xml.dom.minidom as m; m.parse(sys.argv[1])" "$f"; done
! grep -q 'xml-stylesheet' out/feed.xml out/fr/feed.xml out/atom.xml out/fr/atom.xml
[[ ! -e out/feed.xsl ]]
grep -q 'http-equiv="refresh" content="0; url=/en/"' out/feed/index.html
grep -q 'http-equiv="refresh" content="0; url=/fr/"' out/fr/feed/index.html
for p in out/en/index.html out/fr/index.html; do grep -q 'id="subscribe"' "$p"; done
grep -q 'href="#subscribe"' out/en/basics/understanding-ai-before-you-start/index.html
grep -q 'id="subscribe"' out/en/basics/understanding-ai-before-you-start/index.html
echo "$ENDGROUP"

echo "::group::Open Graph images, feeds listing, retired addresses"
[[ -f out/og/understanding-ai-before-you-start.png && -f out/fr/og/understanding-ai-before-you-start.png ]]
grep -q "/en/story/what-a-gpu-costs/" out/feed.xml && grep -q "/fr/story/what-a-gpu-costs/" out/fr/atom.xml
grep -q 'http-equiv="refresh" content="0; url=/en/story/what-a-gpu-costs/"' out/posts/what-image-and-video-generation-costs/index.html
for p in story series tags search saved feed posts; do
  grep -q 'http-equiv="refresh" content="0; url=/en/"' "out/$p/index.html"
  grep -q 'http-equiv="refresh" content="0; url=/fr/"' "out/fr/$p/index.html"
done
grep -q 'http-equiv="refresh" content="0; url=/en/story/what-a-gpu-costs/"' out/tags/costs/index.html
echo "$ENDGROUP"
