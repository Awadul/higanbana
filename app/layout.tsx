import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Higanbana — Where time stands still",
  description: "A visual story of the red spider lily, remembrance, and the beauty of impermanence.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
