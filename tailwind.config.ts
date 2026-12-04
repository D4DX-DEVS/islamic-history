import type { Config } from "tailwindcss";
// Tokens taken from the Claude design prototype (warm cream / brown / amber).
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: { DEFAULT: "#FDF3DF", 50: "#FFF9EC", 100: "#F6E8CB", 200: "#F4DEB0", 300: "#EBD3A6", 400: "#DDBF86" },
        brown: { DEFAULT: "#3A2214", 900: "#26150B", 800: "#3A2214", 600: "#6A4A32", 500: "#8F5410" },
        amber: { DEFAULT: "#E59A33", soft: "#FFD58A", pale: "#FAD99A" },
        ink: "#2A1A10",
      },
      fontFamily: {
        ml: ["var(--font-body)", "serif"],
        head: ["var(--font-head)", "Inter", "sans-serif"],
        ar: ["var(--font-ar)", "serif"],
        ui: ["var(--font-ui)", "var(--font-body)", "sans-serif"],
      },
      borderRadius: { card: "18px" },
    },
  },
  plugins: [],
} satisfies Config;
