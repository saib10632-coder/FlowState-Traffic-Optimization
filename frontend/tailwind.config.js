/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: { extend: { colors: { traffic: { green: "#27a879", yellow: "#e5a436", red: "#e26560" } } } },
  plugins: []
};
