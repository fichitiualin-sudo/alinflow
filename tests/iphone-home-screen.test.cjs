const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { harness } = require("./helpers.cjs");
const publicDir = path.resolve(__dirname, "../public");
const manifest = harness().load("src/app/manifest.ts").default();

test("the installed app always starts at the root and carries no session, workspace or customer state", () => {
  assert.equal(manifest.name, "AlinFlow");
  assert.equal(manifest.short_name, "AlinFlow");
  assert.equal(manifest.display, "standalone");
  for (const key of ["id", "scope", "start_url"]) assert.equal(manifest[key], "/");
  assert.equal(manifest.lang, "hu");
});

test("AlinFlow has a square opaque iPhone home icon and both install icon sizes", () => {
  const apple = { src: "/apple-touch-icon.png", sizes:"180x180", type:"image/png" };
  const expected = new Set(["192x192", "512x512"]);
  for (const icon of [apple, ...manifest.icons]) {
    const png = fs.readFileSync(path.join(publicDir, icon.src));
    assert.equal(icon.type, "image/png");
    assert.equal(png.subarray(0,8).toString("hex"), "89504e470d0a1a0a");
    const width = png.readUInt32BE(16);
    assert.equal(png.readUInt32BE(20), width);
    assert.equal(icon.sizes, width + "x" + width);
    assert.equal(png[25], 2); // RGB without an alpha channel
    expected.delete(icon.sizes);
  }
  assert.equal(expected.size, 0);
});

function help(userAgent, standalone, media) {
  let visible = false;
  const react = {
    useState: () => [visible, next => { visible = next; }],
    useEffect: run => run(),
  };
  const { IPhoneInstallHelp } = harness({
    navigator: { userAgent, standalone },
    window: { matchMedia: query => ({ matches: media && query === "(display-mode: standalone)" }) },
  }, { react, "react/jsx-runtime": require("react/jsx-runtime") }).load("src/components/alinflow/HomeScreenApp.tsx");
  IPhoneInstallHelp();
  return IPhoneInstallHelp();
}

test("the iPhone install guide stays out of the installed app and other browsers", () => {
  assert.equal(help("iPhone", false, false).type, "details");
  assert.equal(help("iPhone", true, false), null);
  assert.equal(help("iPhone", undefined, true), null);
  assert.equal(help("Windows", false, false), null);
});

test("iPhone download contains only a removable full-screen web clip for the public AlinFlow URL", async () => {
  const route = harness(
    { process: { cwd: () => path.dirname(publicDir) } },
    { "node:fs/promises": fs.promises, "node:path": path },
  ).load("src/app/AlinFlow.mobileconfig/route.ts");
  assert.equal(route.dynamic, "force-static");
  const response = await route.GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/x-apple-aspen-config");
  assert.equal(response.headers.get("content-disposition"), 'attachment; filename="AlinFlow.mobileconfig"');
  const xml = await response.text();
  assert.deepEqual([...xml.matchAll(/<key>PayloadType<\/key>\s*<string>([^<]+)<\/string>/g)].map(m => m[1]),
    ["Configuration", "com.apple.webClip.managed"]);
  assert.equal(xml.match(/<dict>/g)?.length, 2);
  assert.match(xml, /<key>URL<\/key>\s*<string>https:\/\/www\.alinflow\.hu\/<\/string>/);
  assert.match(xml, /<key>IsRemovable<\/key>\s*<true\/>/);
  assert.match(xml, /<key>FullScreen<\/key>\s*<true\/>/);
  assert.match(xml, /<key>IgnoreManifestScope<\/key>\s*<false\/>/);
  assert.doesNotMatch(xml, /PayloadRemovalDisallowed|TargetApplicationBundleIdentifier/);
  const icon = xml.match(/<data>([^<]+)<\/data>/)?.[1];
  assert.equal(icon, fs.readFileSync(path.join(publicDir, "apple-touch-icon.png"), "base64"));
});
