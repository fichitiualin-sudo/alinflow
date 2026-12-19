import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Build once from the public icon. Never use request headers or workspace data in a profile.
export const dynamic = "force-static";

export async function GET() {
  const icon = await readFile(join(process.cwd(), "public", "apple-touch-icon.png"), "base64");
  const profile = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadType</key><string>Configuration</string>
  <key>PayloadVersion</key><integer>1</integer>
  <key>PayloadIdentifier</key><string>hu.alinflow.home</string>
  <key>PayloadUUID</key><string>4ABE8EB8-DC03-46C7-9562-E9C39E483DE3</string>
  <key>PayloadDisplayName</key><string>AlinFlow</string>
  <key>PayloadDescription</key><string>Az AlinFlow eltávolítható ikonját teszi ki a Főképernyőre. Az ikon a https://www.alinflow.hu/ oldalt nyitja meg külön ablakban. A használathoz internetkapcsolat kell.</string>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>PayloadType</key><string>com.apple.webClip.managed</string>
      <key>PayloadVersion</key><integer>1</integer>
      <key>PayloadIdentifier</key><string>hu.alinflow.home.webclip</string>
      <key>PayloadUUID</key><string>E8DDE8C6-2061-4707-95FE-90BFA736A2CC</string>
      <key>PayloadDisplayName</key><string>AlinFlow</string>
      <key>Label</key><string>AlinFlow</string>
      <key>URL</key><string>https://www.alinflow.hu/</string>
      <key>FullScreen</key><true/>
      <key>IsRemovable</key><true/>
      <key>IgnoreManifestScope</key><false/>
      <key>Precomposed</key><true/>
      <key>Icon</key><data>${icon}</data>
    </dict>
  </array>
</dict>
</plist>`;

  return new Response(profile, {
    headers: {
      "Content-Type": "application/x-apple-aspen-config",
      "Content-Disposition": 'attachment; filename="AlinFlow.mobileconfig"',
      "X-Content-Type-Options": "nosniff",
    },
  });
}
