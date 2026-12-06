import type { Metadata } from "next";
import { Caveat, Fraunces, Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" });
const caveat = Caveat({ subsets: ["latin"], variable: "--font-hand" });

export const metadata: Metadata = {
  title: "La Cuenta Por Favor — divide la cuenta con un QR CoDi",
  description:
    "Producto para restaurantes: un QR CoDi abierto por mesa, varios comensales aportan lo suyo desde su app bancaria (o pagan con tarjeta) y la cuenta se cierra sola. Payments powered by Pey.",
};

// Aplica el tema guardado/preferido antes del primer paint (evita flash).
const themeInit = `(function(){try{var t=localStorage.getItem("lcp-theme");if(t!=="dark"&&t!=="light"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.setAttribute("data-theme",t);}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} ${fraunces.variable} ${caveat.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
