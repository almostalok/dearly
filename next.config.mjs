export default {
  devIndicators: false,
  serverExternalPackages: ["sharp", "octokit"],
  outputFileTracingIncludes: {
    "/api/**/*": [
      "./runtime.js",
      "./runtime.css",
      "./server/gate.cjs",
      "./public/**/*",
    ],
  },
};
