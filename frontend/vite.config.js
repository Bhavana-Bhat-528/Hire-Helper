import { defineConfig } from "vite";
const react = require("@vitejs/plugin-react");

module.exports = defineConfig({
  plugins: [react()],
});
