import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "La Cuenta Por Favor",
  description:
    "Divide la cuenta de tu mesa con un solo QR CoDi: cada quien paga lo suyo desde su banco y la cuenta se cierra sola.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
