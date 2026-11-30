import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LAZAYNOVA — Control Plane",
  description:
    "Native-first AI platform control plane: L3 native language model, L4 code intelligence, L5 bounded research, unified dispatch engine, model registry and release readiness.",
  applicationName: "LAZAYNOVA Control Plane",
  keywords: ["LAZAYNOVA", "native AI", "L3", "L4", "L5", "unified engine", "Termux", "Hugging Face", "Vercel"],
};

export const viewport: Viewport = {
  themeColor: "#06070b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="lz-grid antialiased">
        <a
          href="#lz-main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:right-2 lz-chip"
        >
          تخطَّ إلى المحتوى
        </a>
        <div id="lz-main">{children}</div>
      </body>
    </html>
  );
}
