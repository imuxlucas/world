// From project root: npm ci --prefix scripts/park-assets && node scripts/park-assets/build.mjs
// Append model IDs, e.g. "dog link", to rebuild only those files.
// Commit the park copies alongside the originals. The studio still edits the original meshes.
import { readFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { join, compactPrimitive, textureCompress, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const { assets } = JSON.parse(await readFile('public/assets/manifest.json', 'utf8'));
// Only join siblings in rigid assemblies. Motion rigs depend on named nodes and local pivots.
const rigid = new Set(['canopy', 'lights', 'column', 'base', 'craft_hardware', 'craft_structure']);
const models = ['carousel', 'craft', 'island', 'link', 'dog'];
const requested = process.argv.slice(2);
if (requested.some(id => !models.includes(id))) throw new Error('Unknown park model');
for (const id of models) {
  if (requested.length && !requested.includes(id)) continue;
  const { modelUrl } = assets.find(asset => asset.id === id);
  if (!modelUrl.endsWith('/model.glb')) throw new Error('Unexpected model path: ' + modelUrl);
  const source = 'public' + modelUrl;
  const doc = await io.read(source);
  // Keep the original topology for the skinned dog and the central sculpture only.
  const cupid = id === 'link' && doc.getRoot().listNodes().find(node =>
    node.getParentNode()?.getName() === 'link_cupid' && node.getMesh()
  )?.getMesh();
  if (id === 'link' && !cupid) throw new Error('Missing link_cupid sculpture');
  for (const mesh of doc.getRoot().listMeshes()) {
    if (id === 'dog' || mesh === cupid) continue;
    for (const prim of mesh.listPrimitives()) {
      const triangles = prim.getIndices().getCount() / 3;
      if (triangles < 300) continue;
      // Protect smooth highlights along the island rim and the metal roof.
      const ratio = triangles > 5000 ? 0.18 : 0.42;
      const [indices] = MeshoptSimplifier.simplifyWithAttributes(
        new Uint32Array(prim.getIndices().getArray()), prim.getAttribute('POSITION').getArray(), 3,
        prim.getAttribute('NORMAL').getArray(), 3, [0.08, 0.08, 0.08], null,
        Math.floor(triangles * ratio) * 3, id === 'island' ? 0.0006 : 0.002,
      );
      prim.setIndices(doc.createAccessor().setArray(indices));
      compactPrimitive(prim);
    }
  }
  if (id === 'carousel' || id === 'craft') {
    await doc.transform(join({ filter: node => rigid.has(node.getParentNode()?.getName()) }));
  }
  const webp = { encoder: sharp, targetFormat: 'webp', quality: 90 };
  if (id === 'dog') {
    // Keep the original 4K fur JPEG without another lossy encode.
    await doc.transform(textureCompress({ ...webp, pattern: /^texture_normal$/, quality: 96 }));
  } else if (id === 'link') {
    // Only the sculpture uses these three 2K maps. Leave the cabin canopies unchanged.
    await doc.transform(
      textureCompress({ ...webp, pattern: /^texture_/, quality: 96 }),
      textureCompress({ ...webp, pattern: /^canopy-/, resize: [1024, 1024] }),
    );
  } else {
    const limit = id === 'island' ? 2048 : 1024;
    await doc.transform(textureCompress({ ...webp, resize: [limit, limit] }));
  }
  await doc.transform(
    reorder({ encoder: MeshoptEncoder, target: 'size' }),
    // Craft's animated shaders use local vertex positions. Keep their original coordinate system.
    quantize({ pattern: id === 'craft' ? /^(NORMAL|TEXCOORD_0)$/ : /.*/,
      quantizePosition: 16, quantizeNormal: 12, quantizeTexcoord: 14 }),
  );
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(source.replace(/model\.glb$/, 'park.glb'), doc);
}
