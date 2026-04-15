import * as fs from 'fs';
import * as path from 'path';
import { uploadSourcemap } from './uploader';

export interface WhatapSourcemapUploadPluginOptions {
  apiUrl: string;
  pcode: string | number;
  apiToken: string;
  version: string;
  host: string;
  deleteAfterUpload?: boolean;
  include?: RegExp | RegExp[];
  exclude?: RegExp | RegExp[];
  silent?: boolean;
}

export interface VitePluginLike {
  name: string;
  apply?: 'build' | 'serve';
  enforce?: 'pre' | 'post';
  configResolved: (config: any) => void;
  closeBundle: () => Promise<void>;
}

const PLUGIN_NAME = 'whatap-sourcemap-upload';

function toArray<T>(v: T | T[] | undefined): T[] {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

function matches(file: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(file));
}

function collectMapFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile() && e.name.endsWith('.map')) out.push(p);
    }
  };
  walk(dir);
  return out;
}

function validateOptions(options: WhatapSourcemapUploadPluginOptions): void {
  if (!options) throw new Error(`${PLUGIN_NAME}: options are required`);
  const required: (keyof WhatapSourcemapUploadPluginOptions)[] = [
    'apiUrl',
    'pcode',
    'apiToken',
    'version',
    'host',
  ];
  for (const k of required) {
    const v = options[k];
    if (v === undefined || v === null || v === '') {
      throw new Error(`${PLUGIN_NAME}: option "${k}" is required`);
    }
  }
}

export function whatapSourcemapUpload(
  options: WhatapSourcemapUploadPluginOptions
): VitePluginLike {
  validateOptions(options);

  const includes = toArray(options.include);
  const excludes = toArray(options.exclude);
  let outputDir: string | undefined;
  let root: string = process.cwd();

  const log = (msg: string) => {
    if (options.silent) return;
    // eslint-disable-next-line no-console
    console.log(`[${PLUGIN_NAME}] ${msg}`);
  };
  const warn = (msg: string) => {
    if (options.silent) return;
    // eslint-disable-next-line no-console
    console.warn(`[${PLUGIN_NAME}] ${msg}`);
  };

  return {
    name: PLUGIN_NAME,
    apply: 'build',
    enforce: 'post',
    configResolved(config: any) {
      root = config.root || process.cwd();
      const outDir = (config.build && config.build.outDir) || 'dist';
      outputDir = path.isAbsolute(outDir) ? outDir : path.resolve(root, outDir);
    },
    async closeBundle() {
      try {
        if (!outputDir) {
          warn('Could not resolve output directory');
          return;
        }

        const mapFiles = collectMapFiles(outputDir);
        const filtered = mapFiles.filter((abs) => {
          const rel = path.relative(outputDir!, abs).split(path.sep).join('/');
          if (includes.length && !matches(rel, includes)) return false;
          if (excludes.length && matches(rel, excludes)) return false;
          return true;
        });

        if (!filtered.length) {
          log(`No .map files found in ${outputDir}`);
          return;
        }

        for (const filePath of filtered) {
          const rel = path.relative(outputDir, filePath).split(path.sep).join('/');
          try {
            const res = await uploadSourcemap({
              apiUrl: options.apiUrl,
              pcode: options.pcode,
              apiToken: options.apiToken,
              version: options.version,
              host: options.host,
              filePath,
              fileName: rel,
            });
            log(`Uploaded ${rel} (HTTP ${res.statusCode})`);

            if (options.deleteAfterUpload) {
              try {
                fs.unlinkSync(filePath);
                log(`Deleted ${rel}`);
              } catch (e: any) {
                warn(`Failed to delete ${rel}: ${e.message}`);
              }
            }
          } catch (e: any) {
            warn(`Failed to upload ${rel}: ${e.message}`);
          }
        }
      } catch (e: any) {
        warn(`Unexpected error: ${e && e.message ? e.message : e}`);
      }
    },
  };
}

export default whatapSourcemapUpload;
export { uploadSourcemap };
