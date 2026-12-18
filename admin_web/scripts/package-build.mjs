import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const adminWebDir = path.resolve(import.meta.dirname, '..');

if (process.env.VERCEL || process.env.HOSTINGER || adminWebDir.includes('/hbuilds/')) {
  process.exit(0);
}

const outDir = path.resolve(adminWebDir, '..', 'build');
const outZip = path.join(outDir, 'admin_web-hostinger.zip');

fs.mkdirSync(outDir, { recursive: true });

const pyScript = `
import os, sys, zipfile

src, out = sys.argv[1], sys.argv[2]
exclude_dirs = {"node_modules", ".next", ".git", "dist", "dist-ssr"}
exclude_files = {".env", "tsconfig.tsbuildinfo", ".DS_Store"}

count = 0
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:
    for root, dirs, files in os.walk(src):
        dirs[:] = [d for d in dirs if d not in exclude_dirs]
        for f in files:
            if f in exclude_files or f.endswith(".log"):
                continue
            full = os.path.join(root, f)
            zf.write(full, os.path.relpath(full, src))
            count += 1

size_mb = os.path.getsize(out) / (1024 * 1024)
print(f"Packaged {out} ({count} files, {size_mb:.2f} MB)")
`;

execFileSync('python3', ['-c', pyScript, adminWebDir, outZip], { stdio: 'inherit' });
