/**
 * Agent Skill: Release and Publishing Workflows
 *
 * This skill defines patterns and procedures for releasing and publishing
 * the @reaatech/context-window-planner library.
 */

export const skill = {
  name: 'release',
  description: 'Release and publishing workflows',
  version: '1.0.0',
};

/**
 * Create GitHub release workflow
 */
export function createReleaseWorkflow() {
  return {
    type: 'file',
    name: '.github/workflows/release.yml',
    content: `name: Release

on:
  workflow_dispatch:

concurrency:
  group: \${{ github.workflow }}-\${{ github.ref }}
  cancel-in-progress: false

permissions:
  contents: read

env:
  NODE_VERSION: "26"

jobs:
  release:
    name: Release
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pull-requests: write
      id-token: write
    steps:
      - name: Checkout
        uses: actions/checkout@v7
        with:
          fetch-depth: 0

      - name: Setup pnpm
        uses: pnpm/action-setup@v6

      - name: Setup Node.js
        uses: actions/setup-node@v7
        with:
          node-version: \${{ env.NODE_VERSION }}
          cache: "pnpm"

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Verify pnpm version
        run: pnpm --version

      - name: Validate changesets
        run: pnpm exec changeset status

      - name: Build packages
        run: pnpm build

      - name: Create release PR or publish to npm
        id: changesets
        uses: changesets/action@v2
        with:
          github-token: \${{ github.token }}
          publish-script: pnpm release
          version-script: pnpm version-packages:ci
          commit-message: "chore(release): version packages"
          pr-title: "chore(release): version packages"
        env:
          PNPM_CONFIG_PROVENANCE: "true"
`,
  };
}

/**
 * Create version bump script
 */
export function createVersionScript() {
  return {
    type: 'file',
    name: 'scripts/version.js',
    content: `#!/usr/bin/env node

/**
 * Version bump script for @reaatech/context-window-planner.
 * 
 * Usage:
 *   node scripts/version.js major|minor|patch|prerelease
 *   node scripts/version.js 1.2.3
 */

import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';

const ROOT = process.cwd();
const PACKAGE_JSON_PATH = join(ROOT, 'packages', 'core', 'package.json');
const ROOT_PACKAGE_JSON_PATH = join(ROOT, 'package.json');

/**
 * Parse version string
 */
function parseVersion(version) {
  const match = version.match(/^(\\d+)\\.(\\d+)\\.(\\d+)(?:-(.+))?$/);
  if (!match) {
    throw new Error(\`Invalid version: \${version}\`);
  }
  return {
    major: parseInt(match[1], 10),
    minor: parseInt(match[2], 10),
    patch: parseInt(match[3], 10),
    prerelease: match[4],
  };
}

/**
 * Format version string
 */
function formatVersion(version) {
  const base = \`\${version.major}.\${version.minor}.\${version.patch}\`;
  return version.prerelease ? \`\${base}-\${version.prerelease}\` : base;
}

/**
 * Bump version based on type
 */
function bumpVersion(current, type) {
  const version = parseVersion(current);
  
  switch (type) {
    case 'major':
      version.major++;
      version.minor = 0;
      version.patch = 0;
      version.prerelease = undefined;
      break;
    case 'minor':
      version.minor++;
      version.patch = 0;
      version.prerelease = undefined;
      break;
    case 'patch':
      version.patch++;
      version.prerelease = undefined;
      break;
    case 'prerelease':
      if (version.prerelease) {
        const match = version.prerelease.match(/^(.+?)(\\d+)$/);
        if (match) {
          version.prerelease = \`\${match[1]}\${parseInt(match[2], 10) + 1}\`;
        } else {
          version.prerelease = \`\${version.prerelease}1\`;
        }
      } else {
        version.prerelease = 'beta.1';
      }
      break;
    default:
      // Assume it's a specific version
      return formatVersion(parseVersion(type));
  }
  
  return formatVersion(version);
}

/**
 * Read and parse JSON file
 */
function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf-8'));
}

/**
 * Write JSON file
 */
function writeJson(path, data) {
  writeFileSync(path, JSON.stringify(data, null, 2) + '\\n');
}

/**
 * Main function
 */
function main() {
  const bumpType = process.argv[2];
  
  if (!bumpType) {
    console.error('Usage: node scripts/version.js major|minor|patch|prerelease|<version>');
    process.exit(1);
  }
  
  // Read current version
  const packageJson = readJson(PACKAGE_JSON_PATH);
  const rootPackageJson = readJson(ROOT_PACKAGE_JSON_PATH);
  const currentVersion = packageJson.version;
  
  console.log(\`Current version: \${currentVersion}\`);
  
  // Calculate new version
  const newVersion = bumpVersion(currentVersion, bumpType);
  console.log(\`New version: \${newVersion}\`);
  
  // Update package.json files
  packageJson.version = newVersion;
  writeJson(PACKAGE_JSON_PATH, packageJson);
  
  rootPackageJson.version = newVersion;
  writeJson(ROOT_PACKAGE_JSON_PATH, rootPackageJson);
  
  console.log('Updated package.json files');
  
  // Create git tag
  const tagName = \`v\${newVersion}\`;
  console.log(\`Creating git tag: \${tagName}\`);
  
  execSync('git add packages/core/package.json package.json', { stdio: 'inherit' });
  execSync(\`git commit -m "chore: release v\${newVersion}"\`, { stdio: 'inherit' });
  execSync(\`git tag \${tagName}\`, { stdio: 'inherit' });
  
  console.log('\\nVersion bumped successfully!');
  console.log(\`Run 'git push && git push --tags' to publish\`);
}

main();
`,
  };
}

/**
 * Create publish checklist
 */
export function createPublishChecklist() {
  return {
    type: 'file',
    name: 'PUBLISH_CHECKLIST.md',
    content: `# Publishing Checklist

Use this checklist before publishing a new version.

## Pre-Publish

- [ ] All tests passing (\`pnpm test\`)
- [ ] Test coverage ≥90% (\`pnpm test:coverage\`)
- [ ] Biome clean (\`pnpm lint\`)
- [ ] TypeScript clean (\`pnpm typecheck\`)
- [ ] Build successful (\`pnpm build\`)
- [ ] Documentation updated
  - [ ] README.md reflects new features
  - [ ] API docs generated (\`pnpm docs\`)
  - [ ] CHANGELOG.md updated
- [ ] Version bumped correctly
  - [ ] package.json version updated
  - [ ] Git tag created

## Publishing

- [ ] Add a changeset for each affected public package
- [ ] Merge the changes after CI passes
- [ ] Dispatch the Release workflow to create the Version Packages PR
- [ ] Merge the Version Packages PR after CI passes
- [ ] Dispatch Release again to publish through npm trusted publishing

## Post-Publish

- [ ] Verify npm package published
- [ ] Verify GitHub release created
- [ ] Verify new versions mirrored to GitHub Packages
- [ ] Test installation: \`npm install @reaatech/context-window-planner@latest\`
- [ ] Announce release (if significant)

## Version Guidelines

Follow [Semantic Versioning](https://semver.org/):

- **Major**: Breaking changes
- **Minor**: New features (backward compatible)
- **Patch**: Bug fixes (backward compatible)
- **Prerelease**: Alpha/beta releases (e.g., 1.0.0-beta.1)
`,
  };
}

/**
 * Create npm publish configuration
 */
export function createNpmConfig() {
  return {
    type: 'file',
    name: '.npmrc',
    content: `# NPM Configuration for @reaatech/context-window-planner

# Use provenance for security
provenance=true

# Always use exact versions when saving dependencies
save-exact=true

# Registry
registry=https://registry.npmjs.org/

# Scope registry (if using scoped packages)
@reaatech:registry=https://registry.npmjs.org/
`,
  };
}

/**
 * Generate all release-related files
 */
export function generateReleaseFiles() {
  const files = {};

  const releaseWorkflow = createReleaseWorkflow();
  const publishChecklist = createPublishChecklist();
  const npmConfig = createNpmConfig();

  files[releaseWorkflow.name] = releaseWorkflow.content;
  files[publishChecklist.name] = publishChecklist.content;
  files[npmConfig.name] = npmConfig.content;

  return files;
}

export default skill;
