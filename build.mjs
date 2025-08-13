import { build } from 'esbuild';
import { promises as fs } from 'fs';
import path from 'path';

const isWatch = process.argv.includes('--watch');
const outdir = 'build';

const entries = {
  contentScript: 'src/content/contentScript.ts',
  popup: 'src/popup/popup.ts',
  options: 'src/options/options.ts',
  serviceWorker: 'background/serviceWorker.ts'
};

async function ensureDirs() {
  await fs.mkdir(outdir, { recursive: true });
}

async function copyStatic() {
  // HTML & CSS passthrough (non-bundled)
  const staticFiles = [
    // Popup
    ['src/popup/popup.html', 'popup.html'],
    ['src/popup/popup.css', 'popup.css'],
    // Options
    ['src/options/options.html', 'options.html'],
    ['src/options/options.css', 'options.css'],
    // Shared styles
    ['src/styles/overrides.css', 'overrides.css']
  ];

  for (const [src, dest] of staticFiles) {
    try {
      const data = await fs.readFile(src);
      await fs.writeFile(path.join(outdir, dest), data);
    } catch {
      // ignore missing during early scaffolding
    }
  }

  // Generate transformed manifest for build/ so user may load either root or build
  try {
    const raw = JSON.parse(await fs.readFile('manifest.json', 'utf8'));
    const transformed = { ...raw };

    // Adjust paths for build/ root context
    if (transformed.action?.default_popup === 'build/popup.html') {
      transformed.action.default_popup = 'popup.html';
    }
    if (transformed.options_page === 'build/options.html') {
      transformed.options_page = 'options.html';
    }
    if (transformed.background?.service_worker === 'build/serviceWorker.js') {
      transformed.background.service_worker = 'serviceWorker.js';
    }
    if (Array.isArray(transformed.content_scripts)) {
      const stripBuild = (p) => p.replace(/^build[\\/]/, '');
      transformed.content_scripts = transformed.content_scripts.map(cs => {
        const clone = { ...cs };
        clone.js = (clone.js || []).map(stripBuild);
        clone.css = (clone.css || []).map(stripBuild);
        return clone;
      });
    }
    await fs.writeFile(path.join(outdir, 'manifest.json'), JSON.stringify(transformed, null, 2));
  } catch (e) {
    console.warn('[build] manifest transform skipped', e?.message);
  }
}

async function runBuild() {
  await ensureDirs();
  await copyStatic();

  const ctx = await build({
    entryPoints: Object.values(entries),
    entryNames: '[name]',
    bundle: true,
    sourcemap: true,
    target: 'es2022',
    format: 'esm',
    outdir,
    logLevel: 'info',
    minify: false,
    define: {
      __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
      __VERSION__: JSON.stringify(process.env.npm_package_version || '0.0.0')
    }
  });

  if (isWatch) {
    console.log('[watch] build started. Rebuilding on changes...');
    const chokidar = await import('chokidar');
    const watcher = chokidar.watch([
      'src/**/*.{ts,tsx,js,css,html}',
      'background/**/*.ts'
    ], { ignoreInitial: true });

    watcher.on('all', async () => {
      try {
        await runIncremental();
      } catch (e) {
        console.error(e);
      }
    });

    async function runIncremental() {
      await ctx.rebuild?.();
      await copyStatic();
      console.log('[watch] rebuilt at', new Date().toLocaleTimeString());
    }
  }
}

runBuild().catch(err => {
  console.error(err);
  process.exit(1);
});
