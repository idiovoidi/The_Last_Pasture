// Final picture: bloom, shafts of low sun, filmic curve, a little grain, and the red edge of being nearly dead.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U } from './shade.js';
// Bloom blurs the picture over and over, so a single not-a-number or infinite pixel grows into a black square.
// Check the raw bits (a compiler may drop isnan) and borrow a neighbour's colour instead.
const CLEAN = `varying vec2 vUv;uniform sampler2D tDiffuse;
bool bad(vec3 c){uvec3 b=floatBitsToUint(c)&uvec3(0x7f800000u);return b.r==0x7f800000u||b.g==0x7f800000u||b.b==0x7f800000u;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(tDiffuse,0)-1;vec3 c=texelFetch(tDiffuse,p,0).rgb;
if(bad(c)){vec3 s=vec3(0.);float n=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 q=texelFetch(tDiffuse,clamp(p+ivec2(x,y)*2,ivec2(0),m),0).rgb;if(!bad(q)){s+=q;n+=1.;}}c=n>0.?s/n:vec3(0.);}
gl_FragColor=vec4(clamp(c,0.,40.),1.);}`;
export class Post {
  constructor(renderer, scene, camera, q) {
    this.r = renderer; this.cam = camera; const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa }); this.comp = new EffectComposer(renderer, rt); this.comp.addPass(new RenderPass(scene, camera)); this.clean = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: CLEAN }); this.comp.addPass(this.clean); if (q.bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .34, .75, 1.0); this.comp.addPass(this.bloom); }
    this.fin = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector3() }, uT: { value: 0 }, uHurt: { value: 0 }, uGrey: { value: 0 }, uPhase: U.uPhase, uRays: { value: q.rays }, uExp: { value: 1 }, uAsp: { value: 1.7 }, uBlack: { value: 0 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec3 uSun;uniform float uT,uHurt,uGrey,uPhase,uRays,uExp,uAsp,uBlack;
      float ig(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      vec3 aces(vec3 v){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);v=A*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(B*(a/b),0.,1.);}
      void main(){vec2 c=vUv-.5;float v2=dot(c,c);float ab=(.0012+uHurt*.006)*v2*4.;vec3 col=vec3(texture2D(tDiffuse,vUv-c*ab).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv+c*ab).b);
       if(uRays>.5&&uSun.z>0.){vec2 d=(uSun.xy-vUv);float L=length(d*vec2(uAsp,1.));vec2 st=d/float(28)*min(1.,.95);vec2 p=vUv+st*ig(gl_FragCoord.xy);float w=1.;vec3 s=vec3(0.);for(int i=0;i<28;i++){vec3 q=texture2D(tDiffuse,p).rgb;s+=min(max(q-vec3(.85),0.),vec3(2.4))*w;w*=.955;p+=st;}col+=s/28.*uSun.z*mix(vec3(.44,.31,.19),vec3(.75,.30,.18),uPhase)*smoothstep(1.7,.1,L);}
       col*=uExp;col=aces(col*1.18);float l=dot(col,vec3(.2126,.7152,.0722));col=mix(col,mix(vec3(l)*vec3(.93,.98,1.05),vec3(l)*vec3(1.08,.96,.9),uPhase),.12+uGrey*.85);col=mix(col,col*col*(3.-2.*col),.22);
       col*=1.-v2*(.72+uHurt*.7);col=mix(col,vec3(.30,.01,.005)*(.4+l),uHurt*smoothstep(.16,.52,v2)*.85);
       col=pow(max(col,0.),vec3(1./2.2));col+=(ig(gl_FragCoord.xy+fract(uT)*517.)-.5)*.022;gl_FragColor=vec4(col*(1.-uBlack),1.);}` }); this.comp.addPass(this.fin); this.v = new THREE.Vector3();
  }
  size(w, h, pr) { this.comp.setPixelRatio(pr); this.comp.setSize(w, h); this.fin.uniforms.uAsp.value = w / h; }
  render(dt) { const u = this.fin.uniforms, v = this.v.copy(this.cam.position).addScaledVector(U.uSunDir.value, 400).project(this.cam), f = this.cam.getWorldDirection(new THREE.Vector3()).dot(U.uSunDir.value); u.uSun.value.set(v.x * .5 + .5, v.y * .5 + .5, f > .1 ? Math.min(1, (f - .1) * 1.6) : 0); u.uT.value = (u.uT.value + dt) % 10; this.comp.render(dt); }
}
