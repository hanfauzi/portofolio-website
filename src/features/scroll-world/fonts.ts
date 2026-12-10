import { IBM_Plex_Mono, Saira } from "next/font/google";

// Display: Saira, squarish like the lettering on a cockpit display. Its width axis (50 to 125) also drives the titles'
// arrival: they come in narrow and stretch out as the camera reaches them.
export const display = Saira({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-display",
});

// Labels: monospace, read like the waypoints and readouts on a flight instrument.
export const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});
