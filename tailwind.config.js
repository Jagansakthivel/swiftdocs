function withOpacity(variableName) {
  return ({ opacityValue }) => {
    if (opacityValue !== undefined) {
      return `color-mix(in srgb, var(${variableName}) calc(${opacityValue} * 100%), transparent)`;
    }
    return `var(${variableName})`;
  };
}

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ['"PP Neue Montreal"', '"Inter"', "system-ui", "-apple-system", "sans-serif"],
        serif: ['"PP Editorial New"', '"Newsreader"', "Georgia", "serif"],
        mono: ['"Geist Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        desk: "var(--bg-desk)",
        paper: "var(--bg-paper)",
        floating: "var(--bg-floating)",
        chip: {
          DEFAULT: "var(--bg-chip)",
          border: "var(--border-chip)",
        },
        canvas: withOpacity("--bg-canvas"),
        mat: withOpacity("--bg-mat"),
        surface: withOpacity("--bg-surface"),
        hairline: "var(--border-hairline)",
        ink: {
          DEFAULT: withOpacity("--text-primary"),
          secondary: "var(--text-secondary)",
          muted: withOpacity("--text-muted"),
          attribution: "var(--text-attribution)",
        },
        signal: {
          DEFAULT: withOpacity("--accent-signal"),
          hover: withOpacity("--accent-signal-hover"),
        },
        savings: "var(--accent-savings)",
      },
      borderRadius: {
        sharp: "10px",
        btn: "12px",
        chip: "10px",
        popover: "14px",
        inspector: "20px",
        sheet: "24px",
      },
      boxShadow: {
        paper: "var(--shadow-paper)",
        floating: "var(--shadow-floating)",
      },
    },
  },
  plugins: [],
};
