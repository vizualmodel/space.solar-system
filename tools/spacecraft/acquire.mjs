import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
const cache = path.resolve(process.argv[2] ?? 'C:/dev/spacecraft-authoring/originals');
await mkdir(cache, { recursive: true });
const records = [];
for (const [id, slug] of [['jwst','james-webb-space-telescope'],['roman','nancy-grace-roman-space-telescope']]) {
  for (const variant of ['a','b']) {
    const page = `https://science.nasa.gov/3d-resources/${slug}-${variant}/`;
    const html = await (await fetch(page)).text();
    const urls = [...html.matchAll(/https[^"<>\s]+\.glb(?:\?[^"<>\s]*)?/g)].map(m=>m[0].replaceAll('&amp;','&'));
    const url = urls.find(u=>u.includes('assets.science.nasa.gov/content/'));
    if (!url) throw Error(`No official GLB link: ${page}`);
    const file = path.join(cache, `${id}-${variant}.glb`);
    let bytes;
    try { bytes = await readFile(file); } catch {
      const response = await fetch(url); if (!response.ok) throw Error(`${url}: ${response.status}`);
      bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.toString('ascii',0,4)!=='glTF' || bytes.readUInt32LE(4)!==2 || bytes.readUInt32LE(8)!==bytes.length) throw Error('Invalid GLB');
      await writeFile(file, bytes, {flag:'wx'});
    }
    const json=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    const record = {id,variant,page,url,file,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,acquired:new Date().toISOString(),credit:id==='jwst'&&variant==='a'?'NASA/Goddard Space Flight Center':'NASA/Christopher R. Meaney',terms:'https://www.nasa.gov/nasa-brand-center/images-and-media/',generator:json.asset,meshes:json.meshes?.length,materials:json.materials?.length,textures:json.textures?.length??0,extensions:json.extensionsUsed??[]};
    records.push(record); console.log(JSON.stringify(record));
    await writeFile(path.join(cache,`${id}-${variant}-gltf.json`),JSON.stringify(json,null,2));
  }
}
await writeFile(path.join(cache,'acquisition.json'),JSON.stringify(records,null,2));
