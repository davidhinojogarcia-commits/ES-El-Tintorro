import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title:"E.S. EL TINTORRO",
  description:"Repostajes, precio por litro y existencias del depósito compartido.",
  icons:{icon:"/favicon.svg",shortcut:"/favicon.svg"},
  robots:{index:false,follow:false},
  manifest:"/manifest.webmanifest",
  appleWebApp:{capable:true,title:"El Tintorro",statusBarStyle:"default"},
  referrer:"no-referrer",
};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#123f39",viewportFit:"cover"};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>) {
  return <html lang="es"><body>{children}</body></html>;
}
