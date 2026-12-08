/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#14211d",
        forest: "#1d5948",
        mint: "#eaf4ef",
        cream: "#faf9f6",
        coral: "#e78463"
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"] },
      boxShadow: { soft: "0 16px 48px rgba(20,33,29,0.08)" }
    }
  },
  plugins: []
};
