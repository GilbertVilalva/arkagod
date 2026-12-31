import { execFileSync } from 'node:child_process';
import { unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSync } from 'esbuild';

const outFile = join(tmpdir(), `arkagod-audit-levels-${process.pid}.cjs`);

try {
  buildSync({
    entryPoints: ['scripts/auditLevels.ts'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: outFile,
  });
  execFileSync(process.execPath, [outFile], { stdio: 'inherit' });
} finally {
  try {
    unlinkSync(outFile);
  } catch {
    // ignore cleanup error
  }
}
