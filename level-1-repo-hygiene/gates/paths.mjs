import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$|(^|\/)test_[^/]+\.py$|_test\.(py|go)$/;

const TEST_SUPPORT = /(^|\/)(tests?|__tests__|__mocks__|e2e|fixtures?|__snapshots__|testdata)\/|(^|\/)conftest\.py$|\.snap$/;

const NON_PRODUCTION =
  /\.(md|mdx|mdc|txt|lock)$|^docs?\/|(^|\/)node_modules\/|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|go\.sum)$|(^|\/)(database\.types|types\.gen)\.ts$/;

const MANIFEST = /(^|\/)(package\.json|pyproject\.toml|setup\.cfg|go\.mod|Cargo\.toml|Gemfile)$/;

export const isTest = (path) => TEST_FILE.test(path) || TEST_SUPPORT.test(path);
export const isProduction = (path) => !isTest(path) && !NON_PRODUCTION.test(path);
export const isRevertable = (path) => isProduction(path) && !MANIFEST.test(path);

export function isMain(argv1, metaUrl) {
  if (!argv1) return false;
  return realpathSync(argv1) === realpathSync(fileURLToPath(metaUrl));
}

export const git = (cwd, args) =>
  execFileSync('git', ['-c', 'core.quotepath=off', ...args], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

export function argValue(argv, i) {
  if (argv[i + 1] === undefined) throw new Error(`${argv[i]} needs a value`);
  return argv[i + 1];
}
