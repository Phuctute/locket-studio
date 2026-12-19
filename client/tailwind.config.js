/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        locket: {
          gold: "#FFB800",
          amber: "#FF8A00",
          surface: "#121216",
          card: "#19191F",
        },
      },
    },
  },
  plugins: [],
};
