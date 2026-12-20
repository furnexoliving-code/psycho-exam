import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // The public pages' palette: the institute's navy, deepened for
        // the dark bands, and the saffron of its mark as the one accent.
        brand: {
          ink: "#071433",
          deep: "#0a1f52",
          navy: "#0d2a6b",
          royal: "#2447c9",
          sky: "#7fb0ff",
          saffron: "#ff9933",
          gold: "#ffc266",
          flame: "#ff7a1a",
          mist: "#f5f7fc",
          line: "#e4e9f3",
        },
        rrb: {
          banner: "#1565b0",
          bannerDark: "#0d4a85",
          teal: "#0fb9c4",
          tealDark: "#0a97a1",
        },
        wt: {
          teal: "#1cb8cc",
          tealDark: "#149dad",
          banner: "#1668b3",
          bar: "#e9f7fa",
          pill: "#22b9cf",
          submit: "#34226e",
        },
        palette: {
          notVisited: "#d9d9d9",
          notAnswered: "#e8453c",
          answered: "#4caf50",
          review: "#8e44ad",
          reviewAnswered: "#8e44ad",
        },
      },
      fontFamily: {
        exam: ['"Segoe UI"', "Arial", "Helvetica", "sans-serif"],
        brand: ["var(--font-brand)", '"Segoe UI"', "Arial", "Helvetica", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(13,42,107,0.04), 0 8px 24px rgba(13,42,107,0.06)",
        lift: "0 2px 6px rgba(13,42,107,0.06), 0 20px 44px rgba(13,42,107,0.13)",
        glow: "0 10px 28px rgba(255,138,31,0.38)",
      },
      keyframes: {
        "kc-rise": { from: { opacity: "0", transform: "translateY(18px)" }, to: { opacity: "1", transform: "none" } },
        "kc-float": { "0%, 100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-6px)" } },
      },
      animation: {
        rise: "kc-rise 0.8s cubic-bezier(0.2, 0.7, 0.2, 1) both",
        float: "kc-float 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
