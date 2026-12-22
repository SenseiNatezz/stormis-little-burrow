import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.85,...extra});
export const colors={cream:mat('#fff3d9'),black:mat('#29292e'),pink:mat('#ed9cab'),wood:mat('#bb7945'),gold:mat('#e3b46e'),green:mat('#82977a')};
export function mesh(parent,geo,material,x=0,y=0,z=0){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
export function ball(p,m,x,y,z,sx,sy=sx,sz=sx){const o=mesh(p,new THREE.SphereGeometry(1,24,16),m,x,y,z);o.scale.set(sx,sy,sz);return o;}
export function box(p,m,x,y,z,w,h,d,r=.06){return mesh(p,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z);}
export function cyl(p,m,x,y,z,r,h){return mesh(p,new THREE.CylinderGeometry(r,r,h,40),m,x,y,z);}
export function group(p,x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);p.add(g);return g;}
