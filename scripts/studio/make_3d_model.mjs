// Prepares a mint.gg CC0 garment GLB for the studio: scales it to real size (52 cm chest) and a natural length,
// swaps its colour texture for a grey shading map (made from that texture), and compresses it.
// Usage: node make_3d_model.mjs in.glb shade.jpg out.glb
// Needs @gltf-transform/core, @gltf-transform/extensions, @gltf-transform/functions and meshoptimizer.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, meshopt, prune, dedup, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import fs from 'fs';
await MeshoptEncoder.ready;
const [,, src, shade, out] = process.argv;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc=await io.read(src); const root=doc.getRoot();
const prim=root.listMeshes()[0].listPrimitives()[0];
const pos=prim.getAttribute('POSITION'); const a=pos.getArray().slice();
let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]; for(let i=0;i<a.length;i+=3) for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],a[i+j]);hi[j]=Math.max(hi[j],a[i+j]);}
// body width at 35% up from the hem
const yb=lo[1]+0.35*(hi[1]-lo[1]); let wl=1e9,wh=-1e9; for(let i=0;i<a.length;i+=3) if(Math.abs(a[i+1]-yb)<0.02){wl=Math.min(wl,a[i]);wh=Math.max(wh,a[i]);}
const s=0.52/(wh-wl), cx=(wl+wh)/2, cz=(lo[2]+hi[2])/2;
// AI models run long: squash height so length is about 1.42 x chest width (a size L tee or polo)
const ys=Math.max(0.8,Math.min(1,(1.42*(wh-wl))/(hi[1]-lo[1])));
console.log('height ratio',((hi[1]-lo[1])/(wh-wl)).toFixed(2),'y squash',ys.toFixed(3));
console.log('body width',(wh-wl).toFixed(3),'scale',s.toFixed(4));
for(let i=0;i<a.length;i+=3){a[i]=(a[i]-cx)*s; a[i+1]=(a[i+1]-lo[1])*s*ys+0.93; a[i+2]=(a[i+2]-cz)*s;}
pos.setArray(a);
const nor=prim.getAttribute('NORMAL'); if(nor){const n=nor.getArray().slice(); for(let i=0;i<n.length;i+=3){const y=n[i+1]/ys; const l=Math.hypot(n[i],y,n[i+2])||1; n[i]/=l; n[i+1]=y/l; n[i+2]/=l;} nor.setArray(n);}
const mat=prim.getMaterial();
const tex=doc.createTexture('shade').setImage(fs.readFileSync(shade)).setMimeType('image/jpeg');
for (const t of root.listTextures()) if (t!==tex) t.dispose();
mat.setBaseColorTexture(tex).setBaseColorFactor([1,1,1,1]).setRoughnessFactor(0.92).setMetallicFactor(0).setName('fabric');
// normals change with the squash: recompute from the geometry in three at load
await doc.transform(weld(), dedup(), prune(), quantize({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:14}), meshopt({encoder:MeshoptEncoder,level:'medium'}));
await io.write(out,doc);
console.log(out, fs.statSync(out).size);
