import { publicUrl } from './publicUrl';

type ParkAsset = { id: string; modelUrl: string; parts: string[] };
declare const __PARK_DOWNLOADS__: Record<string, ParkAsset>;
export const parkAssets = __PARK_DOWNLOADS__;
export const firstModels = ['island', 'craft'];
const canUnpack = typeof DecompressionStream !== 'undefined';

// Start the first two small models while the browser is still loading Three.js.
// The preload is consumed by the matching fetch and does not own scene state.
export function preloadPark() {
  if (!canUnpack || (location.hash && location.hash !== '#park')) return;
  for (const id of firstModels) {
    for (const file of parkAssets[id].parts) {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'fetch';
      link.crossOrigin = 'anonymous';
      link.href = publicUrl('/' + file);
      document.head.appendChild(link);
    }
  }
}

async function readPart(file: string, signal: AbortSignal) {
  // Only content-addressed parts can safely be reused after the HTTP cache expires.
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(publicUrl('/' + file), { signal, cache: 'force-cache' });
      if (!response.ok) throw new Error(String(response.status));
      return await response.arrayBuffer();
    } catch (error) {
      if (signal.aborted || attempt >= 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 400));
      signal.throwIfAborted();
    }
  }
}

export async function downloadParkModel(asset: ParkAsset, signal: AbortSignal) {
  if (canUnpack) {
    try {
      const parts: ArrayBuffer[] = [];
      let next = 0;
      // Two concurrent requests per large file avoid queuing the entire wheel ahead of the dog.
      const worker = async () => {
        while (next < asset.parts.length) {
          const index = next++;
          parts[index] = await readPart(asset.parts[index], signal);
        }
      };
      try {
        await Promise.all([worker(), worker()]);
      } finally {
        // A failed worker should not leave its sibling fetching more parts.
        next = asset.parts.length;
      }
      const stream = new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
      return await new Response(stream).arrayBuffer();
    } catch (error) {
      if (signal.aborted) throw error;
      // Older deployments and interrupted updates can still serve the original GLB.
    }
  }
  const url = publicUrl(asset.modelUrl.replace(/model\.glb$/, 'park.glb'));
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`无法读取 ${asset.id} 模型`);
  return response.arrayBuffer();
}
