const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// Include the monorepo root so symlinked packages in node_modules/.pnpm resolve.
config.watchFolders = [monorepoRoot];

// Resolve from the artifact's own node_modules FIRST, then the monorepo root.
// This prevents Metro from picking up incompatible hoisted packages at the root.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];

module.exports = config;
