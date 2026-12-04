import { IBM_Plex_Sans_Thai } from "next/font/google";

// ฟอนต์เดียวทั้งแอป: IBM Plex Sans Thai (มีทั้งอักษรไทยและละติน) globals.css ใช้ผ่านตัวแปร --font-ibm-plex-sans-thai
const ibm_plex_sans_thai = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans-thai",
});

/** className ที่ตั้งบน <html> เพื่อให้ตัวแปรฟอนต์ใช้ได้ทั้งหน้า */
export const FONT_VARIABLE_CLASSES = ibm_plex_sans_thai.variable;
