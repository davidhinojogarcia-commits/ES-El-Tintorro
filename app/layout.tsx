import type { Metadata, Viewport } from "next";
import "./globals.css";
import InstallApp from "@/components/install-app";
import {version} from "../package.json";

export const metadata: Metadata = {
  title:"E.S. EL TINTORRO",
  description:"Repostajes, precio por litro y existencias del depósito compartido.",
  icons:{icon:"/favicon.png",shortcut:"/favicon.png",apple:"/apple-touch-icon.png"},
  robots:{index:false,follow:false},
  manifest:"/manifest.webmanifest",
  appleWebApp:{capable:true,title:"El Tintorro",statusBarStyle:"default"},
  referrer:"no-referrer",
};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#79000c",viewportFit:"cover"};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>) {
  return <html lang="es"><body><InstallApp/>{children}<footer className="app-version" data-app-version={version} aria-label={"Versión de la aplicación "+version}>{"v"+version}</footer></body></html>;
}
