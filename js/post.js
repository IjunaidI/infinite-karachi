// Everything that happens to the picture after the city is drawn:
//   1. corner shading and sunbeams, together in one half-size pass, then smoothed without crossing edges
//   2. reflections in wet streets, half size, only where the ground said it is wet
//   3. smart upscaling: each frame draws fewer pixels, nudged a little, and the full picture is rebuilt from past frames
//   4. bloom, film curve, sharpening, vignette
import * as THREE from 'three';
import { U, HAZE, LIT } from './render.js';
const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
const COMMON = /* glsl */`precision highp float; precision highp sampler2D; varying vec2 v;
uniform sampler2D tC,tD,tG,tR; uniform vec4 uPJ; uniform vec2 uNF; uniform mat4 uCW; uniform vec3 uCP; uniform vec2 uRS; uniform float uF;
float lin(float z){ return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }
vec3 vpos(vec2 uv,float d){ return vec3((uv*2.-1.+uPJ.zw)*uPJ.xy*d,-d); }
bool bad(vec3 c){ uvec3 b=floatBitsToUint(c)&uvec3(0x7f800000u); return b.x==0x7f800000u||b.y==0x7f800000u||b.z==0x7f800000u; } // infinity or not a number
float ign(vec2 p){ return fract(52.9829189*fract(dot(p+uF*5.588238,vec2(.06711056,.00583715)))); }
`;
// corner shading (R), sunbeams (G), distance (B)
const FX = COMMON + HAZE + LIT + /* glsl */`uniform float uN,uSteps,uPS;
vec3 at(ivec2 i){ i=clamp(i,ivec2(0),ivec2(uRS)-1); return vpos((vec2(i)+.5)/uRS,lin(texelFetch(tD,i,0).r)); }
void main(){ ivec2 i=ivec2(v*uRS); float z=texelFetch(tD,i,0).r, d=lin(z); vec2 px=(vec2(i)+.5); vec3 p=vpos(px/uRS,d); float ao=1., g=ign(floor(gl_FragCoord.xy)), bm=0.;
 if(uN>.5&&z<1.&&d<260.){
  vec3 l=at(i-ivec2(1,0)),r=at(i+ivec2(1,0)),b=at(i-ivec2(0,1)),t=at(i+ivec2(0,1)); vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l, dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b; vec3 n=cross(dx,dy); n/=max(length(n),1e-9);
  const float R=2.2; float rp=clamp(R*uPS/d,3.,90.), RR=rp*d/uPS, R2=RR*RR, s=0., bias=.03+d*.0011;
  for(float k=0.;k<uN;k++){ float a=(k+g)/uN, th=a*6.2832*4.+g*6.2832; vec3 q=at(ivec2(px+vec2(cos(th),sin(th))*rp*a))-p; float vv=dot(q,q), vn_=dot(q,n), f=max(R2-vv,0.); s+=f*f*f*max((vn_-bias)/(.02*R2+vv),0.); }
  float o=s*2.7*RR/(R2*R2*R2*uN); ao=mix(.3,1.,exp(-o*1.5)); ao=mix(ao,1.,smoothstep(150.,255.,d));
 }
 if(uSteps>.5){ // walk along the line of sight and count how much of it is in the sun
  vec3 rd=mat3(uCW)*p; float L=length(rd); rd/=L; L=min(z<1.?L:1e4,320.); float dt=L/uSteps, lit=0., all=0.;
  for(float k=0.;k<uSteps;k++){ float s=(k+g)*dt; vec3 q=uCP+rd*s; float w=exp(-max(q.y,0.)*.045-s*.004); all+=w; vec2 e=abs(q.xz-uWin.xy); if(max(e.x,e.y)<uWin.z) w*=smoothstep(-.7,.7,(q.y-textureLod(tShade,q.xz*uSM.x,0.).r)/(.3+2.*uSunH.z)); lit+=w; }
  float mu=dot(rd,uSun), ph=.012+.24*pow(max(0.,.5+.5*mu),5.)+.3*pow(max(mu,0.),12.); bm=(lit-.75*(all-lit))*dt*ph*.021;
 }
 gl_FragColor=vec4(ao,bm,min(d,6e4),1.); }`;
const SMOOTH = COMMON + /* glsl */`uniform vec2 off; void main(){ vec4 c=texture2D(tG,v); vec2 s=c.rg*.32; float w=.32; for(int k=1;k<3;k++){ float g=k==1?.23:.11; for(int e=-1;e<2;e+=2){ vec4 q=texture2D(tG,v+off*float(k*e)); float a=g*max(0.,1.-abs(q.b-c.b)/(.12+c.b*.03)); s+=q.rg*a; w+=a; } } gl_FragColor=vec4(s/w,c.b,1.); }`;
// reflections: look for what the mirrored ray hits, first in the picture itself, then in the height map
const REFL = COMMON + HAZE + LIT + /* glsl */`uniform sampler2D tH; uniform mat4 uVP; uniform vec3 uAmb;
void main(){ ivec2 i=ivec2(v*uRS); vec4 c=texelFetch(tC,i,0); float M=1.-c.a, z=texelFetch(tD,i,0).r; gl_FragColor=vec4(0.); if(M<.03||z>=1.) return; float d=lin(z); if(d>330.) return;
 vec3 q=mat3(uCW)*vpos((vec2(i)+.5)/uRS,d), p=q+uCP, rd=normalize(q); float g=ign(floor(gl_FragCoord.xy)), g2=ign(floor(gl_FragCoord.xy)+31.); float rough=mix(.085,.012,smoothstep(.2,.6,M));
 vec2 w=p.xz*7.; float e=.35, h0=vn(w+uTime*vec2(1.7,-1.3)); vec3 n=normalize(vec3((vn(w+vec2(e,0)+uTime*vec2(1.7,-1.3))-h0)*.05+(g-.5)*rough,1.,(vn(w+vec2(0,e)+uTime*vec2(1.7,-1.3))-h0)*.05+(g2-.5)*rough));
 vec3 r=reflect(rd,n); r.y=abs(r.y)+.004; r=normalize(r); vec3 sky=mix(haze(r),uZen,clamp(r.y,0.,1.)), col=sky; float conf=0., t=.25+g*.25, last=0.; p.y+=.03;
 for(int k=0;k<26;k++){ vec3 a=p+r*t; vec4 cl=uVP*vec4(a,1.); if(cl.w<.4) break; vec2 uv=cl.xy/cl.w*.5+.5; if(uv.x<0.||uv.x>1.||uv.y>1.||uv.y<0.) break; float sd=lin(texelFetch(tD,ivec2(uv*uRS),0).r), df=cl.w-sd;
  if(df>0.&&df<.5+(t-last)*1.6){ float lo=last,hi=t; for(int b=0;b<4;b++){ float m=(lo+hi)*.5; vec4 cm=uVP*vec4(p+r*m,1.); vec2 um=cm.xy/cm.w*.5+.5; if(cm.w>lin(texelFetch(tD,ivec2(um*uRS),0).r)) hi=m; else lo=m; } cl=uVP*vec4(p+r*hi,1.); uv=cl.xy/cl.w*.5+.5; col=min(textureLod(tC,uv,0.).rgb,vec3(7.)); vec2 ed=min(uv,1.-uv); conf=smoothstep(0.,.05,min(ed.x,ed.y)); break; }
  last=t; t*=1.24; }
 if(conf<.99){ float s=3.+g*3.; vec3 fb=sky; float fc=0.; for(int k=0;k<11;k++){ vec3 a=p+r*s; vec2 e2=abs(a.xz-uWin.xy); if(max(e2.x,e2.y)>uWin.z) break; if(textureLod(tH,a.xz*uSM.x,0.).r>a.y+.4){ float lw=step(.62,h21(floor(vec2(a.x+a.z,a.y)*.4)))*uNight; fb=vec3(.42,.36,.29)*uAmb+lw*vec3(.5,.32,.15); fb=mix(fb,haze(r),fogAmt(a-uCP)); fc=.9; break; } s*=1.36; } col=mix(fb,col,conf); conf=max(conf,fc); }
 gl_FragColor=vec4((col-sky)*conf*smoothstep(330.,240.,d),1.); }`;
// reflections smear a little, mostly up and down as on real wet tarmac; dry pixels carry no weight
const SMEAR = COMMON + `uniform vec2 off; void main(){ float d=texture2D(tG,v).b; vec4 s=texture2D(tR,v)*.3; float r=clamp(26./d,.35,2.2); for(int k=1;k<4;k++){ float g=k==1?.2:k==2?.1:.05; s+=(texture2D(tR,v+off*float(k)*r)+texture2D(tR,v-off*float(k)*r))*g; } gl_FragColor=s; }`;
const MIX = COMMON + HAZE + LIT + /* glsl */`uniform vec4 uOn; // corner shading, beams, reflections
void main(){ ivec2 i=ivec2(v*uRS); vec4 c=texelFetch(tC,i,0); float z=texelFetch(tD,i,0).r, d=min(lin(z),6e4);
 vec2 hs=vec2(textureSize(tG,0)), hp=v*hs-.5, f=fract(hp); ivec2 b=ivec2(floor(hp)), mx=ivec2(hs)-1; vec2 s=vec2(0.); float w=0.; vec4 rs=vec4(0.); for(int k=0;k<4;k++){ ivec2 o=ivec2(k&1,k>>1), q=clamp(b+o,ivec2(0),mx); vec4 g=texelFetch(tG,q,0); vec2 m=mix(1.-f,f,vec2(o)); float a=(m.x*m.y+.02)/(.02+abs(g.b-d)/d); s+=g.rg*a; if(uOn.z>.5) rs+=texelFetch(tR,q,0)*a; w+=a; } s/=w;
 if(uOn.x>.5&&z<1.){ vec3 rd=mat3(uCW)*vpos(v,d); float l=max(c.r,max(c.g,c.b)); float k=mix(s.r,1.,max(smoothstep(.55,1.9,l),fogAmt(rd))); c.rgb*=mix(vec3(k),vec3(1.),vec3(.06,.03,0.)*(1.-k)); }
 if(uOn.y>.5) c.rgb=max(c.rgb+(uSunC*vec3(1.,.86,.66))*s.g*uOn.w,c.rgb*.72);
 if(uOn.z>.5&&c.a<.98) c.rgb=max(c.rgb+rs.rgb/max(rs.a,1e-3)*(1.-c.a)*.75,0.);
 if(bad(c.rgb)) c.rgb=vec3(0.); gl_FragColor=c; }`;
// the upscaler
const TAA = COMMON + /* glsl */`uniform sampler2D tH2; uniform vec2 uOS,uJ; uniform mat4 uPV,uCarR; uniform float uDT,uCut;
vec3 toY(vec3 c){ c/=1.+max(c.r,max(c.g,c.b)); return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); }
vec3 toC(vec3 y){ vec3 c=max(vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z),0.); return c/max(1.-max(c.r,max(c.g,c.b)),.02); }
vec4 cub(vec2 uv){ vec2 p=uv*uOS, c=floor(p-.5)+.5, f=p-c, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2, p0=(c-1.)/uOS, p3=(c+2.)/uOS, p12=(c+w2/w12)/uOS;
 vec4 r=textureLod(tH2,vec2(p12.x,p0.y),0.)*(w12.x*w0.y)+textureLod(tH2,vec2(p0.x,p12.y),0.)*(w0.x*w12.y)+textureLod(tH2,p12,0.)*(w12.x*w12.y)+textureLod(tH2,vec2(p3.x,p12.y),0.)*(w3.x*w12.y)+textureLod(tH2,vec2(p12.x,p3.y),0.)*(w12.x*w3.y); return r/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y); }
void main(){ vec2 rp=v*uRS; ivec2 i=ivec2(floor(rp-uJ)), mx=ivec2(uRS)-1, bi=i; float sc=uOS.x/uRS.x, W=0., W2=0., best=2., near=0.; vec3 c=vec3(0.),c2=vec3(0.),m1=vec3(0.),m2=vec3(0.),mn=vec3(9.),mxc=vec3(-9.), ok=vec3(0.);
 for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ ivec2 q=clamp(i+ivec2(x,y),ivec2(0),mx); vec3 s=texelFetch(tC,q,0).rgb; if(bad(s)) s=ok; else ok=s; s=toY(s); vec2 o=(vec2(i+ivec2(x,y))+.5+uJ-rp)*sc; float w=exp(-dot(o,o)*2.); float w2=exp(-dot(o,o)*.55); c2+=s*w2; W2+=w2; near=max(near,w); w+=1e-5; c+=s*w; W+=w; m1+=s; m2+=s*s; mn=min(mn,s); mxc=max(mxc,s); float z=texelFetch(tD,q,0).r; if(z<best){best=z;bi=q;} }
 c/=W; c2/=W2; m1/=9.; m2=sqrt(max(m2/9.-m1*m1,0.));
 float code=texelFetch(tC,bi,0).a, d=lin(best); vec2 tu=(vec2(bi)+.5)/uRS; vec3 wp=mat3(uCW)*vpos(tu,d)+uCP; float keep=14., tight=1.25;
 if(code>1.1&&code<1.4) wp=(uCarR*vec4(wp,1.)).xyz; else if(code>1.9){ float k=code-2., a=floor(k/31.), sp=k-a*31.; if(sp<.5){ keep=2.5; tight=.9; } else { a*=.09817477; wp-=vec3(sin(a),0.,cos(a))*sp*uDT; } }
 vec4 pc=uPV*vec4(wp,1.); vec2 hu=v+(pc.xy/pc.w*.5+.5)-(tu+uJ/uRS); float n=0.; vec3 o=c2; // no history: a softer, smoother guess
 if(uCut<.5&&pc.w>0.&&hu.x>0.&&hu.y>0.&&hu.x<1.&&hu.y<1.){ vec4 h=cub(hu); if(bad(h.rgb)||bad(h.aaa)) h=vec4(c2,0.); /* past frames feed the next one, so one bad pixel would stay and grow */ float mv=length((hu-v)*uOS); keep=mix(keep,min(keep,6.),clamp(mv/24.,0.,1.)); tight=mix(tight,1.,clamp(mv/6.,0.,1.)); vec3 hy=h.rgb, lo=max(m1-m2*tight,mn), hi=min(m1+m2*tight,mxc), ce=(lo+hi)*.5, ex=(hi-lo)*.5+1e-4, dv=hy-ce; vec3 ts=abs(dv)/ex; float k=max(ts.x,max(ts.y,ts.z)); if(k>1.) hy=ce+dv/k; n=min(max(h.a,0.),keep); n*=mix(1.,.45,clamp((k-1.)*.5,0.,1.)); o=mix(hy,mix(c2,c,clamp(n*.7,0.,1.)),near/(n+near)); }
 gl_FragColor=vec4(o,n+near); }`;
const UNPACK = 'vec3 rd_(vec2 u){ vec3 y=texture2D(t,u).rgb; if(yc<.5) return y; vec3 c=max(vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z),0.); return c/max(1.-max(c.r,max(c.g,c.b)),.02); }';
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q);
    const vs = 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', base = { depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: vs };
    const mk = f => new THREE.ShaderMaterial({ ...base, fragmentShader: 'varying vec2 v; uniform sampler2D t,b0,b1,b2; uniform vec2 px; uniform float k,speed,time,yc,sharp;' + UNPACK + f, uniforms: Object.fromEntries(['t', 'b0', 'b1', 'b2', 'px', 'k', 'speed', 'time', 'yc', 'sharp'].map(n => [n, { value: n === 'px' ? new THREE.Vector2() : /^(t|b\d)$/.test(n) ? null : 0 }])) });
    this.down = mk('void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=(vec2(i%2,i/2)-.5)*2.*px;c+=min(rd_(v+o),vec3(9.));}c*=.25;if(k>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(k,k+1.,l);}gl_FragColor=vec4(c,1.);}');
    this.blur = mk('void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+px*1.385).rgb+texture2D(t,v-px*1.385).rgb)*.316;c+=(texture2D(t,v+px*3.23).rgb+texture2D(t,v-px*3.23).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
    this.out = mk(`vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){ vec2 q=v-.5; vec3 c=rd_(v); if(sharp>0.){ vec3 a=rd_(v+vec2(px.x,0.)),b=rd_(v-vec2(px.x,0.)),d=rd_(v+vec2(0.,px.y)),e=rd_(v-vec2(0.,px.y)); vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e))); c=clamp(c+(c-(a+b+d+e)*.25)*sharp,lo*.9,hi*1.1); }
 if(speed>.01){ for(int i=1;i<6;i++)c+=rd_(.5+q*(1.-float(i)*.011*speed*dot(q,q)*3.)); c/=6.; }
 c+=texture2D(b0,v).rgb*.35+texture2D(b1,v).rgb*.32+texture2D(b2,v).rgb*.3; c*=.92; c=aces(c); c=pow(c,vec3(1./2.2));
 float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.2); c=mix(c,c*c*(3.-2.*c),.24); c*=1.-dot(q*vec2(1.,.9),q)*.62; c+=(fract(sin(dot(v*1e3+time,vec2(12.9,78.2)))*43758.5)-.5)*.012; gl_FragColor=vec4(c,1.); }`);
    // the new passes share one set of uniforms with the city's materials
    const S = this.S = { ...U, tC: { value: null }, tD: { value: null }, tG: { value: null }, tR: { value: null }, tH2: { value: null }, uPJ: { value: new THREE.Vector4() }, uNF: { value: new THREE.Vector2() }, uCW: { value: new THREE.Matrix4() }, uCP: { value: new THREE.Vector3() }, uRS: { value: new THREE.Vector2() }, uOS: { value: new THREE.Vector2() }, uJ: { value: new THREE.Vector2() }, uF: { value: 0 }, uN: { value: 0 }, uSteps: { value: 0 }, uPS: { value: 1 }, off: { value: new THREE.Vector2() }, uVP: { value: new THREE.Matrix4() }, uPV: { value: new THREE.Matrix4() }, uCarR: { value: new THREE.Matrix4() }, uAmb: { value: new THREE.Color() }, uOn: { value: new THREE.Vector4() }, uDT: { value: 0 }, uCut: { value: 1 } };
    const fs = f => new THREE.ShaderMaterial({ ...base, uniforms: S, fragmentShader: f }); this.fx = fs(FX); this.smooth = fs(SMOOTH); this.refl = fs(REFL); this.smear = fs(SMEAR); this.mix = fs(MIX); this.taa = fs(TAA);
    this.cut = true; this.f = 0; this.last = 0; this.pv = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.carP = new THREE.Matrix4(); this.pm = new THREE.Matrix4(); this.cl = new THREE.Vector2(); this.black = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.black.needsUpdate = true;
  }
  // w, h: the finished picture. o.scale: how much of it is drawn each frame. o.up: rebuild the rest from past frames
  size(w, h, o) {
    this.dispose(); this.o = o; const rw = Math.max(2, Math.round(w * o.scale)), rh = Math.max(2, Math.round(h * o.scale)), T = (a, b, k) => new THREE.WebGLRenderTarget(Math.max(2, a), Math.max(2, b), { ...HF, ...k }); this.W = w; this.H = h;
    this.fxOn = o.ao || o.beam || o.wet; this.main = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, samples: o.up ? 0 : o.ms }); if (this.fxOn || o.up) { const d = this.main.depthTexture = new THREE.DepthTexture(rw, rh); d.minFilter = d.magFilter = THREE.NearestFilter; }
    if (this.fxOn) { this.g = [0, 1].map(() => T(rw >> 1, rh >> 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); this.comp = T(rw, rh); if (o.wet) this.rf = [0, 1].map(() => T(rw >> 1, rh >> 1)); }
    if (o.up) this.hist = [0, 1].map(() => T(w, h)); this.b = [4, 8, 16].map(d => [0, 1].map(() => T(w / d | 0, h / d | 0))); this.cut = true;
  }
  dispose() { this.main?.depthTexture?.dispose(); for (const t of [this.main, this.comp, ...(this.rf || []), ...(this.g || []), ...(this.hist || []), ...(this.b?.flat() || [])]) t?.dispose(); this.comp = this.rf = this.g = this.hist = null; }
  draw(m, dst) { this.q.material = m; this.r.setRenderTarget(dst); this.r.render(this.sc, this.cam); }
  pass(m, src, dst, x, y) { m.uniforms.t.value = src; m.uniforms.px.value.set(x, y); this.draw(m, dst); }
  // jump: the camera cut to somewhere else, so past frames are no use. car: the car's position, amb: the fill light
  render(scene, cam, { speed, time, bloom, car, amb, jump }) {
    const r = this.r, o = this.o, S = this.S, E = cam.projectionMatrix.elements, rw = this.main.width, rh = this.main.height; this.f = (this.f + 1) % 1024; if (jump) this.cut = true; cam.updateMatrixWorld();
    // nudge the camera by part of a pixel, a different part each frame
    let jx = 0, jy = 0; const e8 = E[8], e9 = E[9]; this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (o.up) { const hal = (i, b) => { let f = 1, q = 0; while (i > 0) { f /= b; q += f * (i % b); i = Math.floor(i / b); } return q; }, N = Math.ceil(8 / (o.scale * o.scale)), k = this.f % N + 1; jx = hal(k, 2) - .5; jy = hal(k, 3) - .5; E[8] += 2 * jx / rw; E[9] += 2 * jy / rh; }
    U.uFr.value = S.uF.value = o.up ? this.f % 64 : 0; U.uBias.value = o.up ? Math.log2(o.scale) - .25 : 0;
    r.setRenderTarget(this.main); r.render(scene, cam); let src = this.main;
    S.tC.value = this.main.texture; S.tD.value = this.main.depthTexture; S.uPJ.value.set(1 / E[0], 1 / E[5], E[8], E[9]); S.uNF.value.set(cam.near, cam.far); S.uCW.value.copy(cam.matrixWorld); S.uCP.value.setFromMatrixPosition(cam.matrixWorld); S.uRS.value.set(rw, rh);
    if (this.fxOn) {
      const low = U.uSun.value.y, sb = o.beam && U.uSunC.value.r > .02 ? Math.min(1, Math.max(0, (.66 - low) / .3)) * (1 - U.uWet.value) : 0, wet = o.wet && U.uWet.value > .03, any = o.ao || sb > .01;
      S.uN.value = o.ao; S.uSteps.value = sb > .01 ? o.beam : 0; S.uPS.value = rh * .5 * E[5]; S.uAmb.value.copy(amb); S.uOn.value.set(o.ao ? 1 : 0, sb > .01 ? 1 : 0, wet ? 1 : 0, sb);
      if (any || wet) { this.draw(this.fx, this.g[0]); if (any) { S.tG.value = this.g[0].texture; S.off.value.set(1 / this.g[0].width, 0); this.draw(this.smooth, this.g[1]); S.tG.value = this.g[1].texture; S.off.value.set(0, 1 / this.g[0].height); this.draw(this.smooth, this.g[0]); } S.tG.value = this.g[0].texture;
        if (wet) { S.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.draw(this.refl, this.rf[0]); S.tR.value = this.rf[0].texture; S.off.value.set(0, 1 / this.rf[0].height); this.draw(this.smear, this.rf[1]); S.tR.value = this.rf[1].texture; S.off.value.set(.5 / this.rf[0].width, 0); this.draw(this.smear, this.rf[0]); S.tR.value = this.rf[0].texture; } this.draw(this.mix, this.comp); src = this.comp; }
    }
    E[8] = e8; E[9] = e9; let yc = 0;
    if (o.up) { // rebuild the full-size picture
      S.tC.value = src.texture; S.uOS.value.set(this.W, this.H); S.uJ.value.set(jx, jy); S.uPV.value.copy(this.cut ? this.vp : this.pv); S.uCarR.value.copy(this.carP).multiply(this.pm.copy(car).invert()); S.uDT.value = this.cut ? 0 : time - this.last; S.uCut.value = this.cut ? 1 : 0; S.tH2.value = this.hist[0].texture; this.draw(this.taa, this.hist[1]); this.hist.reverse(); src = this.hist[0]; yc = 1; this.cut = false;
    }
    this.pv.copy(this.vp); this.carP.copy(car); this.last = time;
    const u = this.out.uniforms, full = src; if (bloom) this.b.forEach(([a, b], i) => { this.down.uniforms.k.value = i ? 0 : .95; this.down.uniforms.yc.value = i ? 0 : yc; this.pass(this.down, src.texture, a, .5 / src.width, .5 / src.height); this.pass(this.blur, a.texture, b, 1 / a.width, 0); this.pass(this.blur, b.texture, a, 0, 1 / a.height); src = a; });
    u.b0.value = bloom ? this.b[0][0].texture : this.black; u.b1.value = bloom ? this.b[1][0].texture : this.black; u.b2.value = bloom ? this.b[2][0].texture : this.black; u.speed.value = speed; u.time.value = time % 10; u.yc.value = yc; u.sharp.value = o.up ? .45 : 0; this.pass(this.out, full.texture, null, 1 / full.width, 1 / full.height);
  }
}
