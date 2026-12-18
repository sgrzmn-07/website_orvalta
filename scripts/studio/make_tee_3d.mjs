// Builds public/media/studio/tee-3d.glb from shirt.glb in https://github.com/prashant3285/garment (MIT).
// Run from a folder with shirt.glb copied to a.glb, after: npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
// Removes textures, turns the V-neck into a crew neck, then quantizes and meshopt-compresses.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureTransform } from '@gltf-transform/extensions';
import { quantize, meshopt, prune, dedup } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc=await io.read('a.glb');
const root=doc.getRoot();
const body=doc.createMaterial('body').setBaseColorFactor([1,1,1,1]).setRoughnessFactor(0.95).setMetallicFactor(0).setDoubleSided(true);
const rib=doc.createMaterial('rib').setBaseColorFactor([1,1,1,1]).setRoughnessFactor(0.95).setMetallicFactor(0).setDoubleSided(true);
const names={ '37':'front','7':'back','36':'sleeveL','39':'sleeveR','Pattern2D_768516':'ribFrontL','Pattern2D_768528':'ribFrontR','Pattern2D_768527':'ribBack' };
for (const m of root.listMeshes()) {
  const nm=names[m.getName()]; m.setName(nm);
  const prims=m.listPrimitives();
  // keep outer + inner surfaces and the edge strip
  for (const p of prims) p.setMaterial(nm.startsWith('rib')?rib:body);
}
for (const n of root.listNodes()) if (n.getMesh()) n.setName(n.getMesh().getName());
for (const t of root.listTextures()) t.dispose();
for (const mat of root.listMaterials()) if (mat!==body && mat!==rib) mat.dispose();
for (const e of root.listExtensionsUsed()) if (e.extensionName!=='KHR_mesh_quantization') e.dispose();

// ---- crew neck: round off the V at the front ----
const get=n=>root.listMeshes().find(m=>m.getName()===n).listPrimitives()[0].getAttribute('POSITION');
const ribs=[get('ribFrontL'),get('ribFrontR')];
// lower edge of the V from rib vertices, by |x|
const B=40, XW=0.097, low=new Array(B+1).fill(9);
for (const acc of ribs){const a=acc.getArray();for(let i=0;i<a.length;i+=3){const k=Math.min(B,Math.round(Math.abs(a[i])/XW*B));low[k]=Math.min(low[k],a[i+1]);}}
for(let k=1;k<=B;k++) if(low[k]===9) low[k]=low[k-1];
const yv=x=>{const t=Math.min(B,Math.abs(x)/XW*B), k=Math.floor(t), f=t-k; return low[k]*(1-f)+low[Math.min(B,k+1)]*f;};
const Ytop=yv(XW*0.98), Y0=low[0]+0.028;
const yc=x=>{const u=Math.min(1,Math.abs(x)/XW); return Y0+(Ytop-Y0)*(1-Math.sqrt(1-u*u));};
const D=x=>Math.max(0,yc(x)-yv(x));
console.log('V tip',low[0].toFixed(3),'crew',Y0.toFixed(3),'top',Ytop.toFixed(3));
const L=0.07;
// polylines (|x|, y) for V lower edge and crew target, with arc length
const N=60, V=[], C=[];
for(let i=0;i<=N;i++){const x=XW*i/N; V.push([x,yv(x)]); C.push([x,yc(x)]);}
const arc=P=>{const s=[0];for(let i=1;i<P.length;i++)s.push(s[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));return s;};
const sV=arc(V), sC=arc(C), LV=sV[N], LC=sC[N];
function at(P,s,t){ // point + unit normal (pointing up/inward = +y side) at arc length t
  let i=1; while(i<N && s[i]<t) i++; const f=Math.min(1,Math.max(0,(t-s[i-1])/(s[i]-s[i-1]||1)));
  const x=P[i-1][0]+(P[i][0]-P[i-1][0])*f, y=P[i-1][1]+(P[i][1]-P[i-1][1])*f;
  const tx=P[i][0]-P[i-1][0], ty=P[i][1]-P[i-1][1], l=Math.hypot(tx,ty)||1; return [x,y,-ty/l,tx/l];}
function closest(px,py){let best=[1e9,0,0];for(let i=1;i<=N;i++){const [ax,ay]=V[i-1],[bx,by]=V[i];const dx=bx-ax,dy=by-ay;const l2=dx*dx+dy*dy;let f=((px-ax)*dx+(py-ay)*dy)/l2;f=Math.max(0,Math.min(1,f));const qx=ax+dx*f,qy=ay+dy*f;const d=Math.hypot(px-qx,py-qy);if(d<best[0])best=[d,sV[i-1]+Math.sqrt(l2)*f,i];}
  const [,t]=best; const [qx,qy,nx,ny]=at(V,sV,t); const sd=(px-qx)*nx+(py-qy)*ny; return [t,sd];}
// z of the front surface, sampled on a grid from the front body
const GX=48, GY=60, gx0=-0.12, gx1=0.12, gy0=1.30, gy1=1.64, Zg=new Float32Array((GX+1)*(GY+1)).fill(NaN);
{const a=root.listMeshes().find(m=>m.getName()==='front').listPrimitives()[0].getAttribute('POSITION').getArray();
 for(let i=0;i<a.length;i+=3){const gi=Math.round((a[i]-gx0)/(gx1-gx0)*GX), gj=Math.round((a[i+1]-gy0)/(gy1-gy0)*GY); if(gi<0||gi>GX||gj<0||gj>GY) continue; const k=gj*(GX+1)+gi; if(!(Zg[k]>=a[i+2])) Zg[k]=a[i+2];}
 // fill holes upward from below
 for(let gi=0;gi<=GX;gi++) for(let gj=1;gj<=GY;gj++){const k=gj*(GX+1)+gi; if(isNaN(Zg[k])) Zg[k]=Zg[k-(GX+1)];}
 for(let gi=0;gi<=GX;gi++) for(let gj=GY-1;gj>=0;gj--){const k=gj*(GX+1)+gi; if(isNaN(Zg[k])) Zg[k]=Zg[k+(GX+1)];}}
function zs(x,y){const fx=Math.min(GX,Math.max(0,(x-gx0)/(gx1-gx0)*GX)), fy=Math.min(GY,Math.max(0,(y-gy0)/(gy1-gy0)*GY));const i=Math.min(GX-1,Math.floor(fx)),j=Math.min(GY-1,Math.floor(fy)),u=fx-i,v=fy-j;const g=(a,b)=>Zg[b*(GX+1)+a];
 return (g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v;}
// straight V line from the tip to the shoulder point; each vertex moves with the
// V point it lies across from, fading out below the neckline and past the shoulder.
const y0=low[0], ux0=XW, uy0=Ytop-y0, LVl=Math.hypot(ux0,uy0), ux=ux0/LVl, uy=uy0/LVl, nx=-uy, ny=ux;
function deform(acc,isRib){const a=acc.getArray().slice();for(let i=0;i<a.length;i+=3){const x=a[i],y=a[i+1]; const ax=Math.abs(x);
  const t=ax*ux+(y-y0)*uy, sd=ax*nx+(y-y0)*ny; const tc=Math.max(0,Math.min(LVl,t));
  const [cx,cy]=at(C,sC,tc/LVl*LC); const vx=ux*tc, vy=y0+uy*tc;
  let w=(isRib||sd>=0)?1:Math.exp(sd/L); if(t>LVl) w*=Math.max(0,1-(t-LVl)/0.03); if(w<1e-3) continue;
  const sx=Math.sign(x||1); const X2=sx*(ax+(cx-vx)*w), Y2=y+(cy-vy)*w; a[i+2]=a[i+2]+(zs(X2,Y2)-zs(x,y)); a[i]=X2; a[i+1]=Y2;} acc.setArray(a);}
const all=n=>[...new Set(root.listMeshes().find(m=>m.getName()===n).listPrimitives().map(p=>p.getAttribute('POSITION')))];
console.log('accessors per mesh', all('front').length);
for (const n of ['ribFrontL','ribFrontR']) all(n).forEach(a=>deform(a,true));
all('front').forEach(a=>deform(a,false));
await doc.transform(dedup(), prune(), quantize({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:12}), meshopt({encoder:MeshoptEncoder,level:'medium'}));
await io.write('tee.glb',doc);
