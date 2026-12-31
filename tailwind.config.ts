import type { Config } from "tailwindcss";
// Tokens taken from the Claude design prototype (warm cream / brown / amber).
// Colours that must change with the reading theme come from the variables in globals.css, split by role (text, background,
// border, gradient) because one colour can need opposite values: brown is dark text on a page but also a button's fill.
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const surface = { DEFAULT: v("b-cream"), 50: v("b-cream-50"), 100: v("b-cream-100"), 200: v("b-cream-200"), 300: v("b-cream-300"), 400: v("b-cream-400") };
const text = { brown: { DEFAULT: v("t-brown"), 600: v("t-brown-600"), 500: v("t-brown-500") }, ink: v("t-ink") };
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
      textColor: text,
      placeholderColor: text,
      caretColor: { brown: v("t-brown") },
      backgroundColor: { cream: surface, brown: { DEFAULT: v("b-brown") }, amber: { pale: v("b-amber-pale") } },
      gradientColorStops: { cream: surface, amber: { pale: v("b-amber-pale") } },
      borderColor: { cream: { 300: v("l-cream-300"), 400: v("l-cream-400") }, brown: { DEFAULT: v("l-brown") } },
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
