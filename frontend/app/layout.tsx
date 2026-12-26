import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocuMind AI | Assistant PDF",
  description:
    "Assistant intelligent pour analyser et interroger plusieurs documents PDF grâce au RAG et à l'intelligence artificielle locale.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}