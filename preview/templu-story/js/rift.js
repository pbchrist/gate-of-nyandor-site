// The Voyd Rift in 3D: a sphere inside which the other telling shows.
// Any material can belong to one telling (material.userData.stream = 'fv' | 'dp'); it is cut at the sphere's edge.
import * as THREE from '../vendor/three.module.js';
export const RIFT = {
  uRiftC: { value: new THREE.Vector3() }, uRiftR: { value: 0 }, uRiftSide: { value: 0 }, // side 0: outside is fv
  uTimeR: { value: 0 },
};
export function applyRift(s, m) {
  const st = m.userData.stream; if (!st) return;
  Object.assign(s.uniforms, RIFT, { uMine: { value: st === 'fv' ? 0 : 1 } });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;')
    .replace('#include <project_vertex>', `#include <project_vertex>
vec4 rw_=vec4(transformed,1.);
#ifdef USE_INSTANCING
rw_=instanceMatrix*rw_;
#endif
vRW=(modelMatrix*rw_).xyz;`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW; uniform vec3 uRiftC; uniform float uRiftR,uRiftSide,uMine,uTimeR;')
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
float rd=distance(vRW,uRiftC)+sin(vRW.x*7.+uTimeR*3.)*.05+sin(vRW.y*9.-uTimeR*4.)*.05-uRiftR;
bool insideR=rd<0.; float here=insideR?1.-uRiftSide:uRiftSide; if(abs(here-uMine)>.5) discard;`)
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>
if(uRiftR>.01){ float eg=smoothstep(.1,0.,abs(rd)); gl_FragColor.rgb+=mix(vec3(.31,.58,.97),vec3(.95,.47,.3),uMine)*eg*1.3; }`);
}

/** Everything else in the room takes the other telling's light while it is inside the sphere: copper and shadow. */
export function gradeRift(s) {
  Object.assign(s.uniforms, { uRiftC: RIFT.uRiftC, uRiftR: RIFT.uRiftR, uTimeR: RIFT.uTimeR });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;').replace('#include <project_vertex>', '#include <project_vertex>\nvGW=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW; uniform vec3 uRiftC; uniform float uRiftR,uTimeR;').replace('#include <tonemapping_fragment>', `
if(uRiftR>.01){ float gd=distance(vGW,uRiftC)+sin(vGW.x*7.+uTimeR*3.)*.05+sin(vGW.z*9.-uTimeR*4.)*.05-uRiftR, gi=smoothstep(.05,-.05,gd); vec3 c0=gl_FragColor.rgb; float gl=dot(c0,vec3(.35,.4,.25)); vec3 cu=mix(vec3(.62,.16,.05),vec3(1.75,.80,.36),clamp(gl*1.6,0.,1.))*gl*1.2; gl_FragColor.rgb=mix(c0,cu,gi*.82); gl_FragColor.rgb+=vec3(1.,.42,.16)*(smoothstep(.55,0.,-gd)*gi*.28+smoothstep(.06,0.,abs(gd))*.9); }
#include <tonemapping_fragment>`);
}
