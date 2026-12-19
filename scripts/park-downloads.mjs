import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';

// Keep park.glb intact. Split the compressed stream, not individual meshes or textures.
const MAX_PART_SIZE = 576 * 1024;
export function parkDownloads() {
  const files = new Map();
  return {
    name: 'park-downloads',
    config() {
      const { assets } = JSON.parse(readFileSync('public/assets/manifest.json', 'utf8'));
      const models = {};
      for (const id of ['island', 'craft', 'carousel', 'link', 'dog']) {
        const { modelUrl } = assets.find(asset => asset.id === id);
        const source = readFileSync('public' + modelUrl.replace(/model\.glb$/, 'park.glb'));
        const stream = gzipSync(source, { level: 9 });
        const parts = [];
        // Even slices avoid a separate request for a tiny final fragment.
        const size = Math.ceil(stream.length / Math.ceil(stream.length / MAX_PART_SIZE));
        for (let start = 0; start < stream.length; start += size) {
          const bytes = stream.subarray(start, start + size);
          const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 20);
          const file = 'assets/park/' + id + '-' + hash + '.bin';
          files.set(file, bytes);
          parts.push(file);
        }
        if (!gunzipSync(Buffer.concat(parts.map(key => files.get(key)))).equals(source)) {
          throw new Error('Park download differs from source: ' + id);
        }
        models[id] = { id, modelUrl, parts };
      }
      return { define: { __PARK_DOWNLOADS__: JSON.stringify(models) } };
    },
    generateBundle() {
      for (const [fileName, source] of files) this.emitFile({ type: 'asset', fileName, source });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const bytes = files.get(req.url?.slice(1));
        if (!bytes) return next();
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.end(bytes);
      });
    },
  };
}
