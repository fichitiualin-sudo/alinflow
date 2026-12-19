import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./workday.css";
import "./field-calendar.css";

export const metadata: Metadata = {
  title: "AlinFlow",
  description: "Klímás ügyviteli rendszer",
  applicationName: "AlinFlow",
  appleWebApp: { capable: true, title: "AlinFlow", statusBarStyle: "default" },
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: {
    apple: { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    icon: { url: "/icons/alinflow.svg", type: "image/svg+xml" },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#08111f",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hu" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
try {
  var theme = window.localStorage.getItem("alinflow-theme");
  document.documentElement.dataset.theme = theme === "light" ? "light" : "dark";
} catch (error) {
  document.documentElement.dataset.theme = "dark";
}
            `.trim(),
          }}
        />
      </head>
      <body className="bg-[#08111F] text-white antialiased" style={{ margin: 0, background: "#08111F", color: "white" }}>{children}</body>
    </html>
  );
}
