/**
 * Agent Skill: Building and Packaging
 *
 * This skill defines patterns and procedures for building and packaging
 * the @reaatech/context-window-planner library.
 */

export const skill = {
  name: 'build',
  description: 'Building and packaging the library',
  version: '1.0.0',
};

/**
 * Build configuration for tsup
 */
export function createTsupConfig() {
  return {
    type: 'file',
    name: 'packages/core/tsup.config.ts',
    content: `/**
 * tsup configuration for @reaatech/context-window-planner core package.
 * 
 * @see https://tsup.egoist.dev/
 */

import { defineConfig } from 'tsup';

export default defineConfig({
  // Entry point
  entry: ['src/index.ts'],

  // Output formats
  format: ['esm', 'cjs'],

  // Generate declaration files
  dts: true,

  // Generate source maps
  sourcemap: true,

  // Clean output directory before build
  clean: true,

  // Split output into multiple files
  splitting: false,

  // Minify output
  minify: false,

  // Keep names for better debugging
  keepNames: true,

  // External packages (don't bundle these)
  external: [
    // Peer dependencies should be external
  ],

  // Inject CSS (not needed for this library)
  injectStyle: false,

  // Target environment
  target: 'node18',

  // Treeshake unused code
  treeshake: true,

  // Out directory
  outDir: 'dist',
});
`,
  };
}

/**
 * Package.json scripts for building
 */
export function createPackageScripts() {
  return {
    type: 'file',
    name: 'packages/core/package.json',
    content: `{
  "name": "@reaatech/context-window-planner",
  "version": "0.1.0",
  "description": "Optimize token allocation within LLM context windows",
  "type": "module",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": {
        "types": "./dist/index.d.ts",
        "default": "./dist/index.js"
      },
      "require": {
        "types": "./dist/index.d.ts",
        "default": "./dist/index.cjs"
      }
    }
  },
  "files": [
    "dist",
    "README.md",
    "LICENSE"
  ],
  "license": "MIT",
  "author": "reaatech",
  "homepage": "https://github.com/reaatech/context-window-planner#readme",
  "repository": {
    "type": "git",
    "url": "https://github.com/reaatech/context-window-planner.git",
    "directory": "packages/core"
  },
  "bugs": {
    "url": "https://github.com/reaatech/context-window-planner/issues"
  },
  "keywords": [
    "llm",
    "context-window",
    "token-budget",
    "packing",
    "rag",
    "conversation",
    "typescript"
  ],
  "scripts": {
    "build": "tsup",
    "dev": "tsup --watch",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "test:ui": "vitest --ui",
    "lint": "biome check src test",
    "lint:fix": "biome check --write src test",
    "typecheck": "tsc --noEmit",
    "prepublishOnly": "pnpm run build",
    "clean": "rm -rf dist"
  },
  "dependencies": {},
  "devDependencies": {
    "@types/node": "^24.19.5",
    "@vitest/coverage-v8": "^5.1.2",
    "tsup": "^9.0.0",
    "typescript": "^5.9.3",
    "vitest": "^5.1.2"
  },
  "peerDependencies": {},
  "engines": {
    "node": ">=20.0.0"
  },
  "sideEffects": false
}
`,
  };
}

/**
 * Root package.json for workspace
 */
export function createRootPackageJson() {
  return {
    type: 'file',
    name: 'package.json',
    content: `{
  "name": "@reaatech/context-window-planner-monorepo",
  "version": "0.1.0",
  "private": true,
  "description": "Optimize token allocation within LLM context windows",
  "type": "module",
  "license": "MIT",
  "author": "reaatech",
  "homepage": "https://github.com/reaatech/context-window-planner#readme",
  "repository": {
    "type": "git",
    "url": "https://github.com/reaatech/context-window-planner.git"
  },
  "bugs": {
    "url": "https://github.com/reaatech/context-window-planner/issues"
  },
  "scripts": {
    "build": "pnpm -r run build",
    "dev": "pnpm -r run dev",
    "test": "pnpm -r run test",
    "test:coverage": "pnpm -r run test:coverage",
    "lint": "biome check .",
    "lint:fix": "biome check --write .",
    "typecheck": "pnpm -r run typecheck",
    "clean": "pnpm -r run clean"
  },
  "devDependencies": {
    "@biomejs/biome": "^1.9.4",
    "@changesets/changelog-github": "^2.0.1",
    "@changesets/cli": "^3.2.0",
    "@types/node": "^24.19.5",
    "@fast-check/vitest": "^0.6.2",
    "typescript": "^5.9.3",
    "vite": "^8.4.4",
    "vitest": "^5.1.2",
    "@vitest/coverage-v8": "^5.1.2",
    "tsup": "^9.0.0"
  },
  "engines": {
    "node": ">=20.19.0",
    "pnpm": ">=12.29.0"
  },
  "packageManager": "pnpm@12.29.0"
}
`,
  };
}

/**
 * Biome configuration
 */
export function createBiomeConfig() {
  return {
    type: 'file',
    name: 'biome.json',
    content: `{
  "$schema": "https://biomejs.dev/schemas/1.9.4/schema.json",
  "files": {
    "ignore": ["dist", ".turbo", "node_modules", "coverage"]
  },
  "organizeImports": {
    "enabled": true
  },
  "linter": {
    "enabled": true,
    "rules": {
      "recommended": true,
      "suspicious": {
        "noExplicitAny": "error"
      },
      "style": {
        "noNonNullAssertion": "error"
      }
    }
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "space",
    "indentWidth": 2,
    "lineWidth": 100
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "single",
      "trailingCommas": "all"
    }
  }
}
`,
  };
}

/**
 * TypeScript base configuration
 */
export function createTsConfig() {
  return {
    type: 'file',
    name: 'tsconfig.base.json',
    content: `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": ["ES2022"],
    
    // Strict type checking
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "strictBindCallApply": true,
    "strictPropertyInitialization": true,
    "noImplicitThis": true,
    "alwaysStrict": true,
    
    // Additional checks
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "exactOptionalPropertyTypes": true,
    
    // Module settings
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    
    // Source maps
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    
    // Paths (for monorepo)
    "baseUrl": "."
  },
  "exclude": [
    "node_modules",
    "dist",
    "coverage",
    "**/*.test.ts",
    "**/*.spec.ts"
  ]
}
`,
  };
}

/**
 * Create .gitignore
 */
export function createGitignore() {
  return {
    type: 'file',
    name: '.gitignore',
    content: `# Dependencies
node_modules/
.pnpm-store/

# Build outputs
dist/
build/
*.tsbuildinfo

# Coverage
coverage/

# Logs
logs/
*.log
npm-debug.log*
pnpm-debug.log*

# IDE
.idea/
.vscode/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db

# Environment
.env
.env.local

# Temporary
tmp/
temp/
*.tmp
`,
  };
}

/**
 * Generate all build configuration files
 */
export function generateBuildFiles() {
  const files = {};

  const tsupConfig = createTsupConfig();
  const packageScripts = createPackageScripts();
  const rootPackage = createRootPackageJson();
  const biomeConfig = createBiomeConfig();
  const tsConfig = createTsConfig();
  const gitignore = createGitignore();

  files[tsupConfig.name] = tsupConfig.content;
  files[packageScripts.name] = packageScripts.content;
  files[rootPackage.name] = rootPackage.content;
  files[biomeConfig.name] = biomeConfig.content;
  files[tsConfig.name] = tsConfig.content;
  files[gitignore.name] = gitignore.content;

  return files;
}

export default skill;
