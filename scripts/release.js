#!/usr/bin/env node

/**
 * Release script for Permapress Desktop
 *
 * This script helps manage releases by:
 * - Updating version numbers
 * - Tagging main, which triggers the GitHub Actions release
 *
 * Desktop releases come only from main, the commit production runs (0172). A version bump is an
 * ordinary commit: merge it into staging and promote it. Then `tag` tags main
 * on the clone's remote for this repository (0339).
 */

import { execFileSync } from 'child_process';
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');
const PUBLIC_REPO = 'JournoLabs/permapress';

// Parse command line arguments
const args = process.argv.slice(2);
const command = args[0];
const version = args[1];

if (!command) {
  console.log(`
Permapress Desktop Release Script

Usage:
  node scripts/release.js <command> [version]

Commands:
  patch     - Create a patch release (0.1.0 -> 0.1.1)
  minor     - Create a minor release (0.1.0 -> 0.2.0)
  major     - Create a major release (0.1.0 -> 1.0.0)
  version   - Set a specific version (e.g., 1.2.3)
  tag       - Tag the public main with the version it carries, and push that tag

Examples:
  node scripts/release.js patch
  node scripts/release.js version 1.2.3
  node scripts/release.js tag
`);
  process.exit(1);
}

// The root version names the release tag; electron-builder reads the desktop one for the build.
// Both carry the same version.
const packagePath = join(rootDir, 'package.json');
const desktopPackagePath = join(rootDir, 'apps/desktop/package.json');
const packageJson = JSON.parse(readFileSync(packagePath, 'utf8'));
const currentVersion = packageJson.version;

console.log(`Current version: ${currentVersion}`);

// Version bumping logic
function bumpVersion(current, type) {
  const [major, minor, patch] = current.split('.').map(Number);

  switch (type) {
    case 'major':
      return `${major + 1}.0.0`;
    case 'minor':
      return `${major}.${minor + 1}.0`;
    case 'patch':
      return `${major}.${minor}.${patch + 1}`;
    default:
      throw new Error(`Invalid version type: ${type}`);
  }
}

// Update the version in the root and desktop package.json
function updateVersion(newVersion) {
  for (const path of [packagePath, desktopPackagePath]) {
    const json = JSON.parse(readFileSync(path, 'utf8'));
    json.version = newVersion;
    writeFileSync(path, JSON.stringify(json, null, 2) + '\n');
  }
  console.log(`✅ Updated version to ${newVersion} in package.json and apps/desktop/package.json`);
}

// Tag the public repository's main with the version in its package.json, and push only that tag.
function tagMain() {
  // The remote for this repository, whatever this clone calls it (0324, 0339).
  const remote = execFileSync(join(__dirname, 'public-remote'), [PUBLIC_REPO], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim();
  const main = `${remote}/main`;
  const git = (...gitArgs) => execFileSync('git', gitArgs, { encoding: 'utf8' }).trim();

  execFileSync('git', ['fetch', '--quiet', remote], { stdio: 'inherit' });
  const sha = git('rev-parse', `refs/remotes/${main}`);
  const mainVersion = JSON.parse(git('show', `${sha}:package.json`)).version;
  const desktopVersion = JSON.parse(git('show', `${sha}:apps/desktop/package.json`)).version;
  if (desktopVersion !== mainVersion) {
    console.error(
      `❌ ${main} has ${mainVersion} in package.json but ${desktopVersion} in apps/desktop/package.json. Bump with this script on staging and promote it first.`,
    );
    process.exit(1);
  }
  const tagName = `v${mainVersion}`;

  if (git('ls-remote', '--tags', remote, `refs/tags/${tagName}`)) {
    console.error(`❌ ${tagName} is already released. Bump the version on staging and promote it first.`);
    process.exit(1);
  }

  // The push, tried first: a pre-push hook that refuses it must not leave a local tag behind.
  try {
    execFileSync('git', ['push', '--dry-run', '--quiet', remote, `${sha}:refs/tags/${tagName}`], { stdio: 'inherit' });
  } catch {
    console.error(`❌ Can't push ${tagName} to ${remote} from this clone, so nothing was tagged.`);
    process.exit(1);
  }

  git('tag', '-a', tagName, sha, '-m', `Release ${tagName}`);
  execFileSync('git', ['push', remote, `refs/tags/${tagName}`], { stdio: 'inherit' });
  console.log(`✅ Tagged ${main} (${sha.slice(0, 7)}) as ${tagName}`);
}

// Main execution
try {
  let newVersion;

  switch (command) {
    case 'patch':
    case 'minor':
    case 'major':
      newVersion = bumpVersion(currentVersion, command);
      break;

    case 'version':
      if (!version) {
        console.error('❌ Version required for version command');
        process.exit(1);
      }
      newVersion = version;
      break;

    case 'tag':
      tagMain();
      process.exit(0);

    default:
      console.error(`❌ Unknown command: ${command}`);
      process.exit(1);
  }

  if (newVersion) {
    updateVersion(newVersion);
    console.log(`
✅ Version updated to ${newVersion}

To release it:
1. Commit the bump on a branch and merge it into staging.
2. Promote it: scripts/promote
3. Tag main: node scripts/release.js tag
`);
  }
} catch (error) {
  console.error('❌ Error:', error.message);
  process.exit(1);
}
