import type {Metadata} from "next";
import "./globals.css";
export const metadata:Metadata={title:"StockCheck · Barcode operations",description:"Check barcode numbers, compare product names, and save items."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
