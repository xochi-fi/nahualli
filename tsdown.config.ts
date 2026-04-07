import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["./src/index.ts", "./src/worker.ts"],
  deps: {
    neverBundle: ["@noble/curves", "@noble/hashes"],
  },
  format: ["esm"],
  dts: {
    enabled: true,
    eager: true,
  },
  minify: true,
});
