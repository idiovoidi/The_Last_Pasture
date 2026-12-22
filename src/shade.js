// Shared uniforms and shader patches: height fog lit by the sun, and dithered see-through when something blocks the player.
import * as THREE from 'three';
export const U = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(.22, .3, 1).normalize() }, uSunCol: { value: new THREE.Color(1.5, 1.1, .7) },
  uPhase: { value: 0 }, uPlayer: { value: new THREE.Vector3() }, uBurn: { value: 80 }, uFlash: { value: 0 },
  uTram: { value: Array.from({ length: 7 }, () => new THREE.Vector4(0, 0, 1, 0)) },
};
export const GLSL_NOISE = `
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn3(p);p=p*2.03+7.1;a*=.5;}return s;}
`;
const C = THREE.ShaderChunk;
C.fog_pars_vertex = `#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif`;
C.fog_vertex = `#ifdef USE_FOG\nvFogV=mvPosition.xyz;\n#endif`;
C.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFogV;uniform float fogDensity;uniform vec3 uSunDir;uniform vec3 uSunCol;\n#endif`;
C.fog_fragment = `#ifdef USE_FOG
{vec3 wd=vFogV*mat3(viewMatrix);float dist=length(wd);vec3 dir=wd/dist;float hg=max(cameraPosition.y+wd.y,0.);
float f=1.-exp(-pow(dist*fogDensity,1.5));f=max(f,(1.-exp(-dist*.022))*exp(-hg*.6)*.38);
vec3 fc=mix(fogColor,uSunCol,pow(max(dot(dir,uSunDir),0.),9.)*.5);
gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,f);
// One broken or infinite pixel becomes a black square once bloom spreads it, so none may leave a surface.
vec3 k=gl_FragColor.rgb;gl_FragColor.rgb=vec3(k.r>=0.?min(k.r,40.):0.,k.g>=0.?min(k.g,40.):0.,k.b>=0.?min(k.b,40.):0.);}
#endif`;
const FADE = `
{vec3 fw=vFogV*mat3(viewMatrix);vec3 cp=uPlayer-cameraPosition;float L=length(cp);vec3 cd=cp/L;float t=dot(fw,cd);
float dd=length(fw-cd*clamp(t,0.,L));float fade=min(t<L-.4?smoothstep(.55,1.9,dd):1.,smoothstep(.9,2.8,length(fw)));
float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(fade<ign*.98+.01)discard;}`;
let key = 0;
// o: {vPars, vert, preVert, fPars, color, emissive, rough, fade, uniforms, alpha}
export function patch(mat, o = {}) {
  const id = 'p' + key++;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime,uPhase,uBurn;uniform vec4 uTram[7];\n${o.noiseV ? GLSL_NOISE : ''}\n${o.vPars || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.preNormal || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vert || ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime,uPhase,uBurn,uFlash;uniform vec3 uPlayer;\n${GLSL_NOISE}\n${o.fPars || ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${o.fade ? FADE : ''}\n${o.discard || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.color || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.emissive || ''}`);
  };
  mat.customProgramCacheKey = () => id;
  return mat;
}
