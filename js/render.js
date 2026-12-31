// Materials, sky, sea and post-processing. All haze, sun and night values live in one shared set of uniforms.
import * as THREE from 'three';
export const U = {
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uHz: { value: new THREE.Color() }, uHs: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() },
  uFog: { value: .00115 }, uNight: { value: 0 }, uTime: { value: 0 }, uWet: { value: 0 }, uCar: { value: new THREE.Vector3() }, uCarD: { value: new THREE.Vector3(0, 0, 1) }, uHead: { value: 0 }, uReal: { value: 0 }, tCoast: { value: null }, uCB: { value: new THREE.Vector4(0, 0, 1, 1) },
  // city-wide light (light.js): shade heights, how built-up it is, raw heights; uSM: 1/size, shadows on, corner shading on, reach of the close-up shadows; uWin: the area they cover
  tShade: { value: null }, tSky: { value: null }, tH: { value: null }, uSM: { value: new THREE.Vector4(1, 0, 0, 150) }, uSunH: { value: new THREE.Vector3(1, 0, 1) }, uWin: { value: new THREE.Vector3(0, 0, 1) }, uFoc: { value: new THREE.Vector3() }, uFr: { value: 0 }, uBias: { value: 0 }, uRefl: { value: 1 }
};
export const HAZE = /* glsl */`
uniform vec3 uSun,uHz,uHs,uZen,uSunC,uCar,uCarD; uniform float uFog,uNight,uTime,uWet,uHead;
vec3 haze(vec3 d){ float s=max(dot(normalize(vec3(d.x,max(d.y,0.)*.35+1e-4,d.z)),normalize(vec3(uSun.x,max(uSun.y,.0)*.35,uSun.z))),0.); return mix(uHz,uHs,.72*pow(s,6.)+.18*pow(s,2.)); }
float fogAmt(vec3 v){ float d=length(v)*uFog; return 1.-exp(-pow(d,3.3)*4.); }
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
// baked lamplight: l packs strength (0..2) and colour (sodium orange .. LED white); it fades with height
vec3 lampL(float l,float y){ float w=floor(l*.5)/7., i=l-floor(l*.5)*2.; return mix(vec3(1.,.55,.2),vec3(1.,.88,.7),w)*i*uNight*exp(-max(y-3.5,0.)*.15); }
float headl(vec3 w){ vec3 q=w-uCar; float d=length(q); float c=dot(q/max(d,.01),uCarD); return uHead*smoothstep(.86,.97,c)*24./(14.+d*d*.05)*smoothstep(2.,14.,d); }
`;
export const LIT = /* glsl */`
uniform sampler2D tShade,tSky; uniform vec4 uSM; uniform vec3 uSunH,uWin,uFoc; uniform float uFr,uBias,uRefl;
// is this point in the sun? sh: how many metres towards the sun to start looking
float sunAt(vec3 p,float sh,float soft){ vec2 q=p.xz+uSunH.xy*sh, w=abs(q-uWin.xy); if(max(w.x,w.y)>uWin.z) return 1.; return 1.-smoothstep(-.6,.6,(textureLod(tShade,q*uSM.x,0.).r-p.y-sh*uSunH.z)/soft); }
// close to the car the crisp shadow map handles the last 40 m and this map everything beyond; further out this map does it all
float nearW(vec3 p){ return uSM.y<.5?1.:1.-smoothstep(uSM.w-70.,uSM.w-25.,length(vec3(p.x-uFoc.x,uFoc.y*.6,p.z-uFoc.z))); }
float citySun(vec3 p,vec3 n,float s,float w){ if(uSM.y<.5) return s; float f=1.; if(w<1.) f=sunAt(p+vec3(n.x*2.6,.45,n.z*2.6),1.8,.35+3.2*uSunH.z); if(w>0.) f=mix(f,s*sunAt(p,40.,.35+3.2*uSunH.z),w); return f; }
float skyAt(vec3 p,vec3 n){ if(uSM.z<.5) return 1.; vec2 q=p.xz+n.xz*3.,w=abs(q-uWin.xy); if(max(w.x,w.y)>uWin.z) return 1.; float o=max(textureLod(tSky,q*uSM.x,0.).r-max(p.y,0.),0.); return mix(1.,1.12/(1.+o*.17),uSM.z*(1.-.45*uNight)); }
`;
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vRay;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvRay=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nvarying vec3 vRay;\nfloat gA=1.;\n' + HAZE + LIT + '#endif';
THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb=mix(gl_FragColor.rgb,haze(normalize(vRay)),fogAmt(vRay));\n#ifdef CARPX\ngA=1.25;\n#endif\n{ uvec3 b_=floatBitsToUint(gl_FragColor.rgb)&uvec3(0x7f800000u); if(b_.x==0x7f800000u||b_.y==0x7f800000u||b_.z==0x7f800000u) gl_FragColor.rgb=diffuseColor.rgb*(uHz*.8+uSunC*.5+.03); } // lighting broke down: plain colour, not black\ngl_FragColor.rgb=min(gl_FragColor.rgb,vec3(64.)); // a sun glint can pass 65504, which the picture stores as infinity\n#ifdef OPAQUE\ngl_FragColor.a=gA;\n#endif\n#endif';
// Alpha carries a note for the picture passes: below 1 = how mirror-like (puddles), 1 = still, 1.25 = the car, 2 and up = traffic, with its heading and speed.
{ const c = THREE.ShaderChunk, a = c.lights_fragment_begin, i0 = a.indexOf('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap'), i1 = a.indexOf('RE_Direct(', i0), line = a.slice(i0, a.indexOf('\n', i0));
  let t = a.slice(0, i0) + '#ifdef USE_FOG\nif(dot(geometryNormal,directLight.direction)>0.){ vec3 lp_=vRay+cameraPosition; float lw_=receiveShadow?nearW(lp_):0., ls_=1.; if(lw_>0.) ls_=' + line.slice(line.indexOf('getShadow'), line.lastIndexOf(':')).trim() + '; directLight.color*=citySun(lp_,(vec4(geometryNormal,0.)*viewMatrix).xyz,ls_,lw_); }\n#else\n' + line + '\n#endif\n#elif defined(USE_FOG)\nif(dot(geometryNormal,directLight.direction)>0.) directLight.color*=uSM.y<.5?1.:citySun(vRay+cameraPosition,(vec4(geometryNormal,0.)*viewMatrix).xyz,1.,0.);\n#endif\n' + a.slice(i1);
  const h = t.indexOf('#ifdef USE_LIGHT_PROBES_GRID'); t = t.slice(0, h) + '#ifdef USE_FOG\nirradiance*=skyAt(vRay+cameraPosition,(vec4(geometryNormal,0.)*viewMatrix).xyz);\n#endif\n' + t.slice(h); c.lights_fragment_begin = t;
  c.shadowmap_pars_fragment = c.shadowmap_pars_fragment.replace('fract( dot( position, vec2(', 'fract( dot( position + uFr * 5.588238, vec2('); // a fresh speckle every frame, so frames average out
}
// see-through things must not overwrite that note
export function keepA(m) { const add = m.blending === THREE.AdditiveBlending; m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; }
const share = s => Object.assign(s.uniforms, U);
export function patch(mat, key, fn) { mat.onBeforeCompile = s => { share(s); fn?.(s); }; mat.customProgramCacheKey = () => key; return mat; }
export const glow = (mat, key) => patch(mat, key || 'plain', s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*headl(vRay+cameraPosition)*.6;'); });

// ---- instanced props: position, size, yaw/tilt/taper/glow, colour ----
const IV = /* glsl */`attribute vec3 iP,iS,iC; attribute float iL; attribute vec4 iR; attribute vec4 aCol;
mat3 iM(){ float c=cos(iR.x),s=sin(iR.x),a=cos(iR.y),b=sin(iR.y); return mat3(c,0.,-s, 0.,1.,0., s,0.,c)*mat3(1.,0.,0., 0.,a,b, 0.,-b,a); }`;
const IPOS = 'vec3 q=position; q.xz*=mix(1.,iR.z,clamp(q.y,0.,1.)); vec3 transformed=iM()*(q*iS)+iP;';
export const propMat = glow(new THREE.MeshLambertMaterial({ color: '#fff' }), 'prop');
{
  const old = propMat.onBeforeCompile;
  propMat.onBeforeCompile = s => { old(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + IV + '\nvarying vec4 vC; varying float vE,vY; flat varying float vL;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal/iS; if(iR.z<.999&&abs(normal.y)<.5)objectNormal.y+=(1.-iR.z)*.5/iS.y*2.; objectNormal=normalize(iM()*normalize(objectNormal));').replace('#include <begin_vertex>', IPOS + ' vC=vec4(mix(aCol.rgb,aCol.rgb*iC,step(.5,aCol.a)),aCol.a); vE=iR.w+(aCol.a>.2&&aCol.a<.4?3.:0.); vY=transformed.y; vL=iL;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vC; varying float vE,vY; flat varying float vL;').replace('#include <map_fragment>', 'diffuseColor.rgb*=vC.rgb*mix(mix(.7,.9,uSM.z),1.,smoothstep(-.2,2.2,vY));').replace('totalEmissiveRadiance+=', 'totalEmissiveRadiance+=diffuseColor.rgb*(vE*mix(.05,1.,uNight)+lampL(vL-floor(vL*.01)*100.,vY)*.85); { float mv_=floor(vL*.01); if(mv_>.5) gA=mv_+1.; } totalEmissiveRadiance+=');
  };
}
export const propDepth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
propDepth.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + IV).replace('#include <begin_vertex>', IPOS); };

// ---- wall panels: one quad each, detail and rooms behind the glass come from the shader ----
const WV = /* glsl */`attribute vec3 iP; attribute vec4 iA; attribute vec3 iB; attribute vec3 iC; attribute float iL; // iA: w h dir layer, iB: ru rv seed, iL: lamplight
void basis(float d,out vec3 n,out vec3 u,out vec3 v){ if(d<9.){float a=sin(d),c=cos(d);n=vec3(a,0,c);u=vec3(c,0,-a);v=vec3(0,1,0);}else{float a=sin(d-10.),c=cos(d-10.);n=vec3(0,1,0);u=vec3(c,0,-a);v=vec3(-a,0,-c);} }`;
const WPOS = 'vec3 n_,u_,v_; basis(iA.z,n_,u_,v_); vec3 transformed=iP+u_*position.x*iA.x+v_*(position.y+(iA.z>9.?-.5:0.))*iA.y;';
export function wallMaterial(atlas) {
  const m = patch(new THREE.MeshLambertMaterial({ color: '#fff' }), 'wall', s => {
    s.uniforms.tA = { value: atlas.map }; s.uniforms.tM = { value: atlas.mask };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + WV + '\nvarying vec2 vU; flat varying vec4 vI; flat varying vec3 vT,vN_,vU_; flat varying float vLm; varying float vY,vH;').replace('#include <beginnormal_vertex>', 'vec3 n0,u0,v0; basis(iA.z,n0,u0,v0); vec3 objectNormal=n0;')
      .replace('#include <begin_vertex>', WPOS + ' vU=vec2(position.x+.5,position.y)*iB.xy; vI=vec4(iA.w,iB.z,iA.x/iB.x,iA.y/iB.y); vT=iC; vN_=n_; vU_=u_; vY=iA.z>9.?30.:transformed.y; vH=transformed.y; vLm=iL;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray tA,tM; varying vec2 vU; flat varying vec4 vI; flat varying vec3 vT,vN_,vU_; flat varying float vLm; varying float vY,vH; vec3 gEm;`)
      .replace('#include <map_fragment>', /* glsl */`
      vec4 al=texture(tA,vec3(vU,vI.x),uBias); vec3 mk=texture(tM,vec3(vU,vI.x),uBias).rgb; gEm=vec3(0.);
      vec3 cl=al.rgb*mix(vec3(1.),vT,mk.g); float dist=length(vRay); vec3 rd=vRay/dist;
      if(mk.r>.04){
        vec2 cell=floor(vU); float id=h21(cell+vI.y*91.7+vI.x*7.), lit=step(id,(vI.x==61.||vI.x==17.||vI.x==63.?.34:.5)*uNight)*(.55+.95*h11(id*41.)), hu=h11(id*77.3); vec2 f=fract(vU);
        vec3 warm=mix(vec3(1.,.66,.32),vec3(.86,.95,1.),step(.6,hu)); float tv=step(.9,h11(id*63.)); warm=mix(warm,vec3(.3,.5,1.)*(.7+.3*sin(uTime*(5.+hu*6.)+id*90.)),tv); vec3 wallc=mix(vec3(.75,.68,.55),mix(vec3(.45,.68,.66),vec3(.85,.6,.5),h11(hu*31.)),step(.4,hu)); vec3 rm;
        if(dist<190.){ // trace the view ray into a little box room
          vec3 sz=vec3(vI.z,vI.w,3.6), p=vec3(f*sz.xy,0.), v=vec3(dot(rd,vU_),rd.y,dot(rd,-vN_)); v+=vec3(1e-4);
          vec3 t=(step(0.,v)*sz-p)/v; float k=min(t.x,min(t.y,t.z)); vec3 h=p+v*k; float far=h.z/sz.z;
          if(k==t.z){ rm=wallc; vec2 q=h.xy/sz.xy; float tube=smoothstep(.02,.0,abs(q.y-.8))*step(abs(q.x-.5),.22); rm=mix(rm,vec3(3.),tube*lit); vec2 pc=abs(q-vec2(.3+.4*hu,.55)); if(pc.x<.12&&pc.y<.13)rm=mix(vec3(.75,.2,.15),vec3(.1,.35,.4),h11(id*13.)); if(q.y<.3&&abs(q.x-.55)<.3)rm=vec3(.35,.2,.13)*(.7+.6*h11(id*5.)); }
          else if(k==t.x) rm=wallc*.82; else rm=v.y>0.?vec3(.92,.9,.85):mix(vec3(.42,.3,.22),vec3(.6,.58,.52),step(.5,fract(h.x)+0.)*step(.5,hu));
          rm*=mix(1.,.55,far);
          float cu=h11(id*19.7); if(cu<.38){ float side=smoothstep(.5-.42*cu/.38,.52-.42*cu/.38,abs(f.x-.5)*1.); vec3 cc=.55+.45*cos(6.28*(vec3(0.,.33,.67)+hu*2.)); rm=mix(rm,cc*(.65+.35*sin(f.x*90.)),side); }
        } else rm=wallc*.6;
        vec3 rf=reflect(rd,vN_); float fr=.06+.94*pow(1.-max(dot(-rd,vN_),0.),4.); vec3 sky=mix(haze(rf),uZen,clamp(rf.y*1.4,0.,1.));
        float day=1.-uNight; gEm+=mk.r*(rm*warm*lit*1.25 + rm*.1*day*(uHz+uZen) + sky*(fr*.85+(vI.x==17.?.38:.1)));
        cl=mix(cl,vec3(.012,.018,.02),mk.r);
      }
      gEm+=mk.b*cl*uNight*(vI.x<12.5&&vI.x>5.5?1.7:1.25)*step(.12,h11(vI.y*57.));
      { vec3 w_=vRay+cameraPosition; cl*=mix(.78,1.12,vn(vec2(w_.x+w_.z,w_.y+w_.x*.3)*.11+vI.y*9.))*mix(.93,1.05,vn(vec2(w_.x-w_.z,w_.y)*.9)); } cl*=mix(mix(.58,.86,uSM.z),1.,smoothstep(-.5,6.5,vY)); if(vN_.y>.5){ cl=mix(cl,cl*.55,uWet); float m_=uWet*(.08+.5*pow(1.-max(-rd.y,0.),4.)); m_*=uRefl; gA=1.-m_; vec3 r_=vec3(rd.x,-rd.y,rd.z); gEm+=m_*mix(haze(r_),uZen,clamp(r_.y,0.,1.))*.75; } diffuseColor.rgb=cl; gEm+=cl*lampL(vLm,vH)*.8;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm+diffuseColor.rgb*headl(vRay+cameraPosition)*.6;');
  }); return m;
}
export const wallDepth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
wallDepth.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + WV).replace('#include <begin_vertex>', WPOS); };

// ---- ground: one quad per 24 m tile, streets drawn from the tile's four sockets ----
export const groundMat = patch(new THREE.MeshLambertMaterial({ color: '#fff' }), 'ground', s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 iP; attribute vec4 iA; attribute vec3 iB; varying vec2 vG; flat varying vec4 vS; flat varying vec3 vB;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0,1,0);').replace('#include <begin_vertex>', 'vec3 transformed=vec3(iP.x+position.x*24.,0.,iP.y+position.z*24.); vG=position.xz*24.; vS=iA; vB=iB;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
varying vec2 vG; flat varying vec4 vS; flat varying vec3 vB; vec3 gEm;
float hw(float s){return s<.5?-9.:s<1.5?2.4:s<2.5?5.2:10.4;} float aa(float d){return clamp(.5-d/max(fwidth(d),.001),0.,1.);}`)
    .replace('#include <map_fragment>', /* glsl */`
    vec2 p=vG; vec3 wp=vRay+cameraPosition; float dist=length(vRay), fade=smoothstep(260.,60.,dist); gEm=vec3(0.);
    float g1=vn(wp.xz*.35), g2=vn(wp.xz*2.3), g3=mix(.5,h21(floor(wp.xz*14.)),fade*smoothstep(60.,10.,dist)); float b=vB.x; vec3 c;
    if(b<.5) c=mix(vec3(.38,.33,.26),vec3(.47,.42,.34),g1)*(.86+.24*g2);
    else if(b<1.5) c=mix(vec3(.12,.17,.05),vec3(.26,.24,.1),g1*.8)*(.75+.5*g2*fade+.15*g3);
    else if(b<3.5) c=mix(vec3(.6,.56,.48),vec3(.5,.45,.37),step(.5,fract(floor(wp.x/2.)*.5+floor(wp.z/2.)*.5)))*(.9+.15*g2);
    else if(b<4.5) c=vec3(.33,.31,.28)*(.8+.35*g1)*(.9+.15*g2); else c=mix(vec3(.46,.36,.22),vec3(.3,.29,.12),smoothstep(.45,.8,g1))*(.85+.25*g2);
    float mx=max(max(vS.x,vS.y),max(vS.z,vS.w));
    if(mx>.5){
      float n=hw(vS.x),e=hw(vS.y),so=hw(vS.z),w=hw(vS.w); vec2 q=abs(p);
      float d=min(min(max(q.x-n,p.y-1.),max(q.x-so,-p.y-1.)),min(max(q.y-e,-p.x-1.),max(q.y-w,p.x-1.))); d=min(d,max(q.x-max(n,so),q.y-max(e,w)));
      float pw=mx<1.5?1.6:mx<2.5?2.8:1.6; float pav=step(.5,fract(floor(wp.x/.8)*.5+floor(wp.z/.8)*.5)); vec3 fp=mix(vec3(.45,.4,.33),vec3(.38,.33,.27),pav*fade)*(.85+.25*g1); if(mx>1.5&&mod(floor((p.x+p.y)/1.2),2.)>0.&&d<.42)fp=vec3(.62,.5,.12); else if(mx>1.5&&d<.42)fp=vec3(.05);
      c=mix(c,fp,aa(d-pw));
      float dust=vB.z; vec3 as=mix(vec3(.105,.1,.098),vec3(.2,.17,.135),dust*.75)*(.8+.35*g1)*(.93+.1*g2+.1*g3); float patchy=step(.8,vn(wp.xz*.16+7.)); as*=1.-.22*patchy; as=mix(as,vec3(.3,.25,.18),smoothstep(-1.6,0.,d)*(.25+.5*dust));
      float nsRoad=step(.5,vS.x+vS.z), ewRoad=step(.5,vS.y+vS.w), junc=nsRoad*ewRoad; float hx=max(n,so),hz=max(e,w); vec3 pt=vec3(.62,.6,.54)*(.7+.3*g2);
      float along,across,W,sk; if(nsRoad>.5&&(ewRoad<.5||q.y>hz)){along=p.y;across=p.x;W=hx;sk=p.y<0.?vS.x:vS.z;}else{along=p.x;across=p.y;W=hz;sk=p.x>0.?vS.y:vS.w;}
      float edge=junc>.5?(abs(along)-(nsRoad>.5&&q.y>hz?hz:hx)):99.; bool inJ=junc>.5&&q.x<hx&&q.y<hz;
      if(!inJ&&sk>1.5){ float dash=step(.45,fract(along/4.)); if(sk<2.5)as=mix(as,pt,aa(abs(across)-.07)*dash*step(2.6,edge)); else { as=mix(as,pt,aa(abs(abs(across)-5.6)-.08)*dash); as=mix(as,vec3(.6,.45,.1),aa(abs(abs(across)-1.35)-.08)); as=mix(as,pt,aa(abs(abs(across)-9.9)-.07)); }
        if(edge<2.4&&edge>.4) as=mix(as,pt,step(.5,fract(across/1.1))*.85*aa(-min(edge-.4,2.4-edge))); }
      as=mix(as,as*.45,uWet); float in_=aa(d); c=mix(c,as,in_);
      float pud=uWet*smoothstep(.52,.7,vn(wp.xz*.22+3.))*in_; vec3 rf=normalize(vRay*vec3(1,-1,1)); { float gz=pow(1.-max(rf.y,0.),3.), m_=max(pud*(.55+.45*gz),uWet*in_*(.12+.6*gz)); m_*=uRefl; gA=1.-m_; gEm+=m_*mix(haze(rf),uZen,clamp(rf.y,0.,1.))*.75; } c*=1.-.8*pud;
      // baked light: pools under the lamps, and shop glow along the pavement
      vec2 lp=mx>2.5?vec2(0.):(nsRoad>.5?vec2(5.4,0.):vec2(0.,5.4)); if(junc<.5||mx<2.5){ float l=length(p-lp), r=mx>2.5?12.:8., i=1./((1.+l*l/(r*r))*(1.+l*l/(r*r))); gEm+=c*(mx>2.5?vec3(1.,.88,.7):vec3(1.,.55,.2))*uNight*i*1.5; }
    }
    c*=1.-.25*uWet; diffuseColor.rgb=c;`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm+diffuseColor.rgb*headl(vRay+cameraPosition);');
});

// ---- the real map's ground: one quad per chunk, one layer of a texture array each ----
const SHORE = 'uniform float uReal; uniform sampler2D tCoast; uniform vec4 uCB; vec2 shoreR(vec2 p){ vec4 c=texture2D(tCoast,(p-uCB.xy)/uCB.zw); return vec2((c.r*255.-128.)*3.,c.g); }';
export const realGround = { t: { value: null } };
export const realMat = patch(new THREE.MeshLambertMaterial({ color: '#fff' }), 'realg', s => {
  s.uniforms.tG = realGround.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float iL; varying vec2 vG; flat varying float vL;').replace('#include <begin_vertex>', 'vec3 transformed=position; vG=position.xz; vL=iL;');
  s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nprecision highp sampler2DArray; uniform sampler2DArray tG; varying vec2 vG; flat varying float vL; vec3 gEm; float aa(float d){return clamp(.5-d/max(fwidth(d),.001),0.,1.);}\n' + SHORE)
    .replace('#include <map_fragment>', /* glsl */`
    vec3 wp=vRay+cameraPosition; vec2 so=shoreR(wp.xz); float g1=vn(wp.xz*.35), g2=vn(wp.xz*2.3); if(so.x>-mix(3.,50.,so.y)+(g1-.5)*7.) discard;
    float dist=length(vRay), fade=smoothstep(260.,60.,dist), g3=mix(.5,h21(floor(wp.xz*14.)),fade*smoothstep(60.,10.,dist)), g4=vn(wp.xz*.045); gEm=vec3(0.);
    vec4 t=texture(tG,vec3((.5+vG*(255./192.))/256.,vL)); float d=t.r*16.-8., mj=t.g, lb=t.b, lamp=t.a;
    vec3 earth=mix(vec3(.4,.31,.21),vec3(.5,.41,.29),g1)*(.84+.22*g2+.08*g3), urban=mix(vec3(.4,.35,.28),vec3(.48,.43,.35),g1)*(.86+.2*g2), scrub=mix(vec3(.47,.38,.25),vec3(.3,.29,.14),smoothstep(.45,.75,g1*.6+g4*.5))*(.82+.25*g2+.1*g3), lush=mix(vec3(.1,.16,.04),vec3(.24,.24,.09),g1*.8)*(.75+.5*g2*fade+.15*g3);
    vec3 pave=mix(vec3(.47,.43,.36),vec3(.41,.37,.31),step(.5,fract(floor(wp.x/1.2)*.5+floor(wp.z/1.2)*.5))*fade)*(.88+.2*g2);
    vec3 c=mix(earth,urban,smoothstep(.42,.52,lb)); c=mix(c,pave,smoothstep(.55,.61,lb)); c=mix(c,scrub,smoothstep(.62,.7,lb)); c=mix(c,lush,smoothstep(.8,.9,lb)); c*=.9+.2*g4;
    float wat=smoothstep(.17,.11,lb); vec3 rf0=normalize(vRay*vec3(1,-1,1)); float fr0=.04+.6*pow(1.-max(-vRay.y/dist,0.),4.); float bank=smoothstep(.34,.2,lb)*(1.-wat); c=mix(c,vec3(.17,.15,.1),bank*.8);
    c=mix(c,vec3(.055,.06,.035)*(.8+.5*g2),wat); gEm+=wat*fr0*mix(haze(rf0),uZen,clamp(rf0.y,0.,1.));
    float lane=1.-smoothstep(.14,.3,mj), big=smoothstep(.5,.6,mj), pw=mix(1.1,2.1,big)*(1.-lane);
    float has=step(.05,mj); vec3 fp=mix(vec3(.46,.41,.34),vec3(.39,.34,.28),step(.5,fract(floor(wp.x/.8)*.5+floor(wp.z/.8)*.5))*fade)*(.85+.25*g1); if(big>.5&&mj<.97&&d<.34) fp=mod(floor((wp.x+wp.z)/1.3),2.)>0.?vec3(.62,.5,.12):vec3(.05); c=mix(c,fp,aa(d-pw)*has*(1.-lane)*(1.-smoothstep(.62,.7,lb)*(1.-big))*step(mj,.97));
    vec3 as=mix(vec3(.105,.1,.098),vec3(.17,.15,.125),(1.-big)*.6)*(.8+.35*g1)*(.93+.1*g2+.1*g3); as*=1.-.2*step(.8,vn(wp.xz*.16+7.)); as=mix(as,vec3(.3,.25,.18),smoothstep(-1.4,0.,d)*mix(.55,.3,big));
    vec3 le=mix(vec3(.33,.28,.21),vec3(.24,.21,.17),step(.45,g1))*(.82+.25*g2+.12*g3); le=mix(le,vec3(.05,.055,.04),fade*aa(abs(d+.32)-.13)); as=mix(as,le,lane); as=mix(as,as*.45,uWet);
    float in_=aa(d)*has; c=mix(c,as,in_); float pud=uWet*smoothstep(.52,.7,vn(wp.xz*.22+3.))*max(in_,.5*step(lb,.5)); c*=1.-.8*pud; { float gz=pow(1.-max(rf0.y,0.),3.), m_=max(pud*(.55+.45*gz),uWet*(.3+.7*in_)*(1.-smoothstep(.62,.7,lb)*(1.-in_))*(.12+.6*gz)); m_*=uRefl; gA=1.-m_; gEm+=m_*mix(haze(rf0),uZen,clamp(rf0.y,0.,1.))*.75; }
    { float i=lamp*1.6; gEm+=c*mix(vec3(1.,.55,.2),vec3(1.,.88,.7),smoothstep(.45,.75,mj)*.8+.1)*uNight*i/(1.+.3*i)*1.7; }
    c*=1.-.25*uWet; diffuseColor.rgb=c;`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm+diffuseColor.rgb*headl(vRay+cameraPosition);');
});

// ---- sea and beach in one plane ----
export const seaMat = patch(new THREE.MeshLambertMaterial({ color: '#fff' }), 'sea', s => {
  s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>
${SHORE}
vec3 gEm; float coast(float x){return 1100.+46.*sin(x*.0021+1.3)+20.*sin(x*.0073)+7.*sin(x*.021);} float wv(vec2 p){float t=uTime;return vn(p*.16+vec2(t*.3,-t*.42))*.6+vn(p*.43+vec2(-t*.5,-t*.7))*.28+vn(p*1.3+vec2(t,-t*1.2))*.12;}`)
    .replace('#include <map_fragment>', /* glsl */`
    vec3 wp=vRay+cameraPosition, rd=normalize(vRay); float dist=length(vRay); gEm=vec3(0.); vec2 so=uReal>.5?shoreR(wp.xz):vec2(wp.z-coast(wp.x),1.); float calm=so.y, sh=so.x, sw=(sin(uTime*.42+wp.x*.012)*4.+sin(uTime*.27+wp.x*.031)*2.5)*mix(.12,1.,calm); float g=vn(wp.xz*.3),g2=vn(wp.xz*2.7);
    vec3 sand=mix(vec3(.53,.43,.29),vec3(.44,.35,.23),g)*(.88+.2*g2); float tr=smoothstep(.75,.8,vn(wp.xz*vec2(.9,.12)))*.12; sand*=1.-tr; float wet=smoothstep(-20.,2.,sh+sw*.5); sand=mix(sand,vec3(.2,.16,.11),wet);
    float wat=smoothstep(-.6,.6,sh-sw); vec3 deep=mix(vec3(.12,.2,.17),vec3(.018,.085,.1),smoothstep(0.,150.,sh));
    float e=.7; float h0=wv(wp.xz),hx=wv(wp.xz+vec2(e,0)),hz=wv(wp.xz+vec2(0,e)); float amp=mix(1.5,.25,smoothstep(80.,900.,dist))*mix(.45,1.,max(calm,smoothstep(100.,350.,sh))); vec3 nn=normalize(vec3((h0-hx)*amp,1.,(h0-hz)*amp));
    vec3 rf=reflect(rd,nn); rf.y=abs(rf.y); float fr=.03+.97*pow(1.-max(dot(-rd,nn),0.),5.); vec3 sky=mix(haze(rf),uZen,clamp(rf.y*1.5,0.,1.)); float gl=pow(max(dot(rf,uSun),0.),260.)*9.;
    float r1=sin(sh*.16-uTime*.75+sin(wp.x*.02)*1.4+g*1.5), brk=smoothstep(.93,1.,r1)*smoothstep(130.,20.,sh)*smoothstep(.25,.6,vn(wp.xz*vec2(.05,.2)+uTime*.05)); float foam=max(brk,smoothstep(3.2,.2,abs(sh-sw-1.2))*(.55+.45*g2)); foam*=wat*mix(.25,1.,calm); sand=mix(sand*vec3(.72,.7,.66),sand,calm);
    vec3 c=mix(sand,mix(deep,vec3(.82,.84,.8),foam*(.6+.4*g2)),wat); gEm+=wat*(1.-foam)*(sky*fr*.95+uSunC*gl*.25)+wet*(1.-wat)*.22*sky*pow(1.-max(-rd.y,0.),3.); diffuseColor.rgb=c;`)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm+diffuseColor.rgb*headl(vRay+cameraPosition);');
});

// ---- sky ----
export const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U }, vertexShader: 'varying vec3 vD; void main(){vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww;}', fragmentShader: HAZE + /* glsl */`
varying vec3 vD; float fbm(vec2 p){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*vn(p);p=p*2.03+17.;a*=.5;}return r;}
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(haze(d),uZen,1.-exp(-y*3.2)); float s=max(dot(d,uSun),0.);
 c+=uSunC*(smoothstep(.99955,.9998,s)*14.+pow(s,90.)*.35+pow(s,10.)*.06);
 if(y>.01){ vec2 q=d.xz/(y+.12); float n=fbm(q*1.1+uTime*.006)*.75+fbm(q*3.1-uTime*.01)*.25; float cv=smoothstep(mix(.52,.3,uWet),mix(.8,.6,uWet),n)*smoothstep(.02,.22,y); vec3 cc=mix(uHz*1.05,uSunC*.36+uHz*.6,.35+.65*pow(s,2.)); cc=mix(cc,uHz*.55,uWet*.7); c=mix(c,cc,cv*mix(.62,.95,uWet)); }
 if(uNight>.2){ vec2 q=d.xz/(1.+d.y)*190.; vec2 i=floor(q); float r=h21(i); vec2 f=fract(q)-.5; c+=uNight*step(.988,r)*smoothstep(.22,.0,length(f))*(.5+.5*sin(uTime*2.+r*900.))*smoothstep(.05,.4,y)*.8*smoothstep(.55,1.,uNight); vec3 md=normalize(vec3(-.45,.62,-.5)); float m=dot(d,md); float sh=dot(d,normalize(md+vec3(.016,.006,.0))); c+=uNight*(smoothstep(.9994,.9996,m)*(1.-smoothstep(.9992,.9996,sh))*vec3(2.2,2.1,1.7)+pow(max(m,0.),300.)*.12); }
 gl_FragColor=vec4(clamp(c,0.,64.),1.); }` });

// headlight and tail-light pools under traffic, drawn additively on the road
export const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { ...U }, vertexShader: 'attribute vec3 iP,iS,iC; attribute vec4 iR; varying vec2 v; varying vec3 c; varying float d; void main(){ float a=sin(iR.x),b=cos(iR.x); vec3 q=position*iS; vec3 w=vec3(q.x*b+q.z*a,0.,-q.x*a+q.z*b)+iP; v=position.xz*2.; c=iC*iR.w; vec4 m=viewMatrix*vec4(w,1.); d=length(m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: 'uniform float uNight; varying vec2 v; varying vec3 c; varying float d; void main(){ float r=length(v), f=pow(max(0.,1.-r),1.6); gl_FragColor=vec4(c*f*uNight*smoothstep(300.,120.,d),1.); }' }); keepA(beamMat);
// ---- time of day ----
const K = [ // hour, horizon, sun side, zenith, sun colour, sun power, fill sky, fill ground, fill power, night
  [0, '#262233', '#2c2535', '#070b1a', '#9db2dc', .42, '#3a4875', '#4a362c', 1.35, 1], [4.8, '#2a2738', '#3a3040', '#0a1022', '#9db2dc', .38, '#3e4c7a', '#4a362c', 1.35, 1],
  [6.1, '#a98d86', '#f0a268', '#3d5678', '#ffb072', 1.5, '#8e93ab', '#54443a', 1.1, .45], [8, '#cfc3ac', '#f2d7a2', '#5f8fb4', '#ffe0b0', 2.9, '#a9c2d6', '#6e5c48', 1.35, 0],
  [12, '#cdd0c6', '#e2ddc6', '#4a86b8', '#fff3dc', 3.5, '#b5cfe2', '#7a6a54', 1.45, 0], [16, '#cfc8b4', '#efd9ac', '#4f88b4', '#ffe6bc', 3.5, '#a9c4d8', '#75614a', 1.4, 0],
  [17.7, '#c9a88e', '#f7b46c', '#4c7299', '#ffc27c', 3.7, '#93a4c4', '#6b4d38', 1.3, .05], [18.6, '#a07a70', '#ee8a4e', '#3a5480', '#ff9450', 1.6, '#7c7fa6', '#54392e', 1.15, .45], [19.1, '#6d5f74', '#b8705c', '#24365e', '#b09ab0', .5, '#5a6494', '#46332c', 1.1, .85], [19.9, '#332c40', '#4a3846', '#0d1530', '#9db2dc', .4, '#404d7c', '#4a362c', 1.3, 1], [24, '#262233', '#2c2535', '#070b1a', '#9db2dc', .42, '#3a4875', '#4a362c', 1.35, 1]
].map(k => k.map(v => typeof v === 'string' ? new THREE.Color(v) : v));
const tmp = new THREE.Color();
export function setTime(t, wet, sun, hemi, focus) {
  let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++; const a = K[i], b = K[i + 1], f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))), c = n => tmp.copy(a[n]).lerp(b[n], f), v = n => a[n] + (b[n] - a[n]) * f, ng = v(9), grey = new THREE.Color('#8d9696').multiplyScalar(1 - ng * .92);
  U.uHz.value.copy(c(1)).lerp(grey, wet * .75); U.uHs.value.copy(c(2)).lerp(grey, wet * .8); U.uZen.value.copy(c(3)).lerp(grey.multiplyScalar(.7), wet * .75);
  const day = t > 5.6 && t < 19.1, ang = day ? (t - 5.6) / 13.5 * Math.PI : 0; if (day) U.uSun.value.set(Math.cos(ang) * .95, Math.max(.035, Math.sin(ang)), .42).normalize(); else U.uSun.value.set(-.45, .62, -.5).normalize();
  U.uSunC.value.copy(c(4)).multiplyScalar(day ? 1 - wet * .85 : 0); U.uNight.value = Math.max(ng, wet * .25); U.uWet.value = wet; U.uFog.value = .00115 * (1 + wet * .45);
  sun.color.copy(c(4)); sun.intensity = v(5) * (1 - wet * .75); hemi.color.copy(c(6)); hemi.groundColor.copy(c(7)); hemi.intensity = v(8) * (1.15 + wet * .3);
  { const k = U.uSM.value.y * (1 - ng) * (1 - wet); hemi.intensity *= 1 - .42 * k; sun.intensity *= 1 + .42 * k; } return ng; // with shadows everywhere, the open sky needs to do less
}
