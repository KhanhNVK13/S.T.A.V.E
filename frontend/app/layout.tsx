import type { Metadata } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono, Unbounded } from "next/font/google";
import "./globals.css";
import { AccessibilityProvider } from "../context/accessibility-context";
import { AuthProvider } from "../context/auth-context";
import { AccountLanguageSync } from "../components/account-language-sync";
import { TermsGate } from "../components/terms-gate";
import { ThemeProvider } from "../context/theme-context";
import { DevModeProvider } from "../context/dev-mode-context";
import { I18nProvider } from "../context/i18n-context";
import { ShellSwitch } from "../components/shell/shell-switch";
import { FlashToastHost } from "../components/flash-toast";
import { SkipLink } from "../components/skip-link";
import { SpaceBackdrop } from "../components/space/space-backdrop";

const staveSans = Be_Vietnam_Pro({
  variable: "--font-stave-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["300", "400", "500", "600", "700"],
});

const staveMono = JetBrains_Mono({
  variable: "--font-stave-mono",
  subsets: ["latin"],
});

const staveDisplay = Unbounded({
  variable: "--font-stave-display",
  subsets: ["latin"],
  weight: "800",
});

export const metadata: Metadata = {
  title: { template: "%s · STAVE", default: "STAVE — Version control for MIDI music projects" },
  description:
    "Source Tracking and Version Control Environment for MIDI Music Projects",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${staveSans.variable} ${staveMono.variable} ${staveDisplay.variable} h-full antialiased`}
    >
      <body className="h-full bg-background font-sans text-foreground">
        <AccessibilityProvider>
          <I18nProvider>
            <AuthProvider>
              <AccountLanguageSync />
              <TermsGate />
              <ThemeProvider>
                <DevModeProvider>
                  <SpaceBackdrop />
                  <SkipLink />
                  <ShellSwitch>{children}</ShellSwitch>
                  <FlashToastHost />
                </DevModeProvider>
              </ThemeProvider>
            </AuthProvider>
          </I18nProvider>
        </AccessibilityProvider>
      </body>
    </html>
  );
}
