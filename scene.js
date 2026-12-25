import * as THREE from 'three';
import { colorOf, SCENES } from './looks.js';

// Colours are handled as plain sRGB values from here to the screen.
THREE.ColorManagement.enabled = false;

const MAX = 34;            // petals on the fullest flower
const NU = 20;            // grid across a petal
const NV = 18;            // grid from base to tip
const FOV = 35;
const HALF = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

const { lerp, clamp, smoothstep: ss } = THREE.MathUtils;
const step = (a, b, x) => ss(x, a, b);
const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const out = (x) => 1 - (1 - x) ** 3;

const NOISE = /* glsl */`
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.; a*=.5; } return s; }`;

// Everything on the plant appears from the ground up as uReveal climbs.
const REVEAL = /* glsl */`
  float edge = vWorld.y + (hash(floor(vUv*vec2(70.,90.))+vSeed)-.5)*.7;
  if (edge > uReveal) discard;
  float glow = smoothstep(uReveal-.5, uReveal, edge);`;

const LIT_VERT = /* glsl */`
  varying vec2 vUv; varying vec3 vN; varying vec3 vWorld; varying vec3 vView; varying float vSeed;
  uniform float uSeed;
  void main(){
    vUv=uv; vSeed=uSeed;
    vec4 w=modelMatrix*vec4(position,1.);
    vWorld=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vView=cameraPosition-w.xyz;
    gl_Position=projectionMatrix*viewMatrix*w;
  }`;

const PETAL_FRAG = /* glsl */`
  precision highp float;
  varying vec2 vUv; varying vec3 vN; varying vec3 vWorld; varying vec3 vView; varying float vSeed;
  uniform vec3 uDeep,uMain,uEdge,uMoon,uLight; uniform float uT,uFlat,uReveal,uAo,uSpots;
  ${NOISE}
  void main(){
    ${REVEAL}
    vec3 V=normalize(vView), N=normalize(vN);
    float inner = dot(N,V)>0. ? 1. : 0.;
    if(inner<.5) N=-N;
    float v=vUv.y, u=vUv.x*2.-1.;
    vec3 key=normalize(vec3(-.55,.75,.75)), back=normalize(vec3(.35,.45,-1.));
    float d=clamp((dot(N,key)+.35)/1.35,0.,1.);
    float rim=pow(1.-abs(dot(N,V)),2.6);
    float through=pow(clamp(dot(-N,back)*.5+.5,0.,1.),2.);
    vec3 c=mix(uDeep,uMain,mix(1.,smoothstep(.05,.8,v)*.85+.1,.3+.7*uAo));
    float pale=smoothstep(.25,.85,dot(uMain,vec3(.3,.59,.11))); // light petals let more light through
    float vein=noise(vec2(u*34.*(1.-.35*v)+vSeed*9.,v*5.))*.6+noise(vec2(u*80.,v*9.+vSeed))*.4;
    c*=.94+.11*vein;
    c=mix(c,uEdge,pow(v,9.)*mix(.5,.34,uT)*(.7+.3*vein));
    float ao=mix(smoothstep(mix(.35,-.1,uT),mix(1.,.8,uT),v),1.,uFlat);
    ao*=mix(mix(.8,1.,uT),1.,uFlat);
    ao=mix(1.,ao,uAo);
    float sp=smoothstep(.62,.72,noise(vec2(u*13.+vSeed*7.,v*30.)))*smoothstep(.62,.3,v)*smoothstep(.05,.2,v)*smoothstep(.8,.3,abs(u));
    c=mix(c,uDeep*.55,sp*uSpots*(1.-uFlat));
    c=mix(c,uDeep*1.08,(1.-d)*.5*pale*(1.-uFlat));
    vec3 col=c*(.16+.26*pale+(.98-.12*pale)*d)*mix(.22+.3*pale,1.,ao);
    col+=uMain*through*.2*smoothstep(.4,1.,v)*(1.-uFlat);
    col+=mix(uEdge,uMoon,.5)*rim*.27*mix(.25,1.,ao)*(1.-uFlat*.8);
    col*=mix(uLight,vec3(1.),uFlat);
    col=mix(col,c*(.74+.26*d),uFlat*.85);
    col+=uMoon*glow*.9;
    gl_FragColor=vec4(col,1.);
  }`;

const GREEN_FRAG = /* glsl */`
  precision highp float;
  varying vec2 vUv; varying vec3 vN; varying vec3 vWorld; varying vec3 vView; varying float vSeed;
  uniform vec3 uMoon,uLight,uDark,uLite; uniform float uLeaf,uReveal;
  ${NOISE}
  void main(){
    ${REVEAL}
    vec3 V=normalize(vView), N=normalize(vN); if(dot(N,V)<0.) N=-N;
    float d=clamp((dot(N,normalize(vec3(-.55,.75,.75)))+.3)/1.3,0.,1.);
    float rim=pow(1.-abs(dot(N,V)),3.);
    vec3 c=mix(uDark,uLite,d);
    if(uLeaf>.5){
      float u=abs(vUv.x*2.-1.);
      float side=abs(fract(vUv.y*8.-u*1.6)-.5);
      c*=.8+.35*smoothstep(0.,.18,side);
      c=mix(c,vec3(.42,.58,.34),(1.-smoothstep(0.,.07,u))*.6);
      c=mix(c,vec3(.45,.12,.16),smoothstep(.82,1.,u)*.35);
    } else c*=.8+.3*noise(vUv*vec2(9.,60.));
    vec3 col=c*(.35+.9*d)*uLight+uMoon*rim*.28+uMoon*glow*.8;
    gl_FragColor=vec4(col,1.);
  }`;

const SKY_FRAG = /* glsl */`
  precision highp float;
  uniform vec2 uRes; uniform vec3 uMoonAt; uniform vec3 uMoon,uTop,uMid,uLow,uHillA,uHillB; uniform float uTime,uHorizon,uStars,uKind,uNight;
  ${NOISE}
  float ridge(float x,float s){ return noise(vec2(x*1.3+s,s))*.6+noise(vec2(x*3.1+s,s*2.))*.28+noise(vec2(x*9.+s,1.))*.05; }
  float peaks(float x,float s){ float a=.6,v=0.; for(int i=0;i<4;i++){ v+=a*abs(fract(x+s)*2.-1.); x=x*2.1+.37; a*=.42; } return v; }
  bool is(float k){ return abs(uKind-k)<.5; }
  // one row of buildings: how high, and whether this spot is a lit window
  vec2 town(vec2 p,float n,float s,float tall){
    float x=p.x*n+s, id=floor(x), f=fract(x);
    float h=uHorizon+tall*(.25+.75*pow(hash(vec2(id,s)),1.6));
    if(hash(vec2(id,s+3.))>.7 && abs(f-.5)<.035) h+=tall*.18;
    vec2 g=vec2(f*5.,(p.y-uHorizon)*n*5.2); vec2 c=fract(g);
    float w=step(.28,c.x)*step(c.x,.72)*step(.3,c.y)*step(c.y,.75);
    w*=step(.58,hash(floor(g)+id*7.+s))*step(.06,f)*step(f,.94)*step(p.y,h-.006);
    return vec2(step(p.y,h),w);
  }
  void main(){
    vec2 px=gl_FragCoord.xy; float a=uRes.x/uRes.y; vec2 p=px/uRes.y; p.x-=a*.5;
    float h=clamp((p.y-uHorizon)/(1.-uHorizon),0.,1.);
    vec3 c=mix(uLow,uMid,smoothstep(0.,.42,h)); c=mix(c,uTop,smoothstep(.28,1.,h));
    // stars
    vec2 g=p*46.; vec2 id=floor(g); float r=hash(id);
    vec2 off=vec2(hash(id+7.),hash(id+13.))*.7+.15;
    float tw=.65+.35*sin(uTime*(.6+r*1.6)+r*60.);
    c+=vec3(1.,.93,.88)*smoothstep(.10*r,0.,length(fract(g)-off))*step(.72,r)*tw*smoothstep(.15,.6,h)*uStars;
    // northern lights
    if(is(2.)){
      for(int i=0;i<3;i++){
        float fi=float(i), wx=p.x*(1.1+fi*.35)+fi*2.3;
        float y=uHorizon+.30+fi*.12+.09*sin(wx*2.1+uTime*.11+fi)+.05*sin(wx*5.3-uTime*.17);
        float d=p.y-y, ray=.55+.45*noise(vec2(p.x*24.+fi*9.+sin(p.y*3.)*.6,uTime*.35+fi));
        float glow=smoothstep(-.012,.02,d)*exp(-max(d,0.)*(5.5-fi))*ray;
        c+=mix(vec3(.16,.95,.62),vec3(.55,.35,.95),clamp(d*3.2+fi*.18,0.,1.))*glow*(.62-.14*fi)*(.7+.3*sin(wx*1.7+uTime*.2));
      }
    }
    // moon or sun
    vec2 m=p-uMoonAt.xy; float R=uMoonAt.z, l=length(m);
    float disc=smoothstep(R,R-.0035,l);
    bool sun=(is(1.)||is(4.));
    float sea=sun?0.:smoothstep(.40,.74,fbm(m/R*2.6+3.7));
    vec3 face=uMoon*(1.-.10*sea)*(1.-(sun?0.:.10)*smoothstep(.2,1.,l/R));
    face=mix(face,mix(uLow,uMoon,.55),smoothstep(.1,-1.1,m.y/R)*(is(4.)?0.:.65));
    c+=uMoon*(sun?.42:.34)*exp(-max(l-R,0.)*(sun?3.6:5.5))*(1.-disc)*(is(4.)?.55*(1.-uNight):1.);
    c=mix(c,face,disc);
    // clouds
    if(is(4.)){
      float cl=smoothstep(.48,.72,fbm(vec2(p.x*2.2+uTime*.01,p.y*5.+2.)))*smoothstep(0.,.25,h)*smoothstep(1.1,.5,h);
      c=mix(c,mix(vec3(1.),uTop*1.6,uNight),cl*mix(.8,.25,uNight));
    } else {
      float cl=smoothstep(.5,.85,fbm(vec2(p.x*1.6+uTime*.012,p.y*8.)))*smoothstep(1.,.25,h);
      c=mix(c,mix(uLow,uMoon,.45),cl*mix(.34,.13,disc)*(is(2.)?.35:1.));
    }
    // the ground
    float h1=uHorizon+.10*ridge(p.x*1.1,3.)+.005, h2=uHorizon-.055+.12*ridge(p.x*1.5,9.), e=.0018;
    if(is(1.)){
      float dep=clamp((uHorizon-p.y)/max(uHorizon,.01),0.,1.);
      vec3 w=mix(mix(uLow,uHillA,.45),uHillB,pow(dep,.6));
      float rip=noise(vec2(p.x*(9.+20.*(1.-dep)),p.y*(130.-70.*dep)+uTime*.55));
      w=mix(w,uLow,smoothstep(.6,.9,rip)*.28*(1.-dep*.6));
      float path=exp(-pow((p.x-uMoonAt.x)/(.05+.20*dep+R*.45),2.));
      w+=uMoon*path*smoothstep(.45,.85,rip)*.75*(1.-dep*.5);
      c=mix(c,w,smoothstep(e,-e,p.y-uHorizon));
    } else if(is(2.)){
      float t0=uHorizon-.02+.20*peaks(p.x*.8,.62), t1=uHorizon-.03+.17*peaks(p.x*1.15,.21);
      float jag=noise(vec2(p.x*38.,p.y*22.))*.045;
      c=mix(c,mix(mix(uHillA,uMid,.4),vec3(.55,.74,.82),.55*smoothstep(.075,.03,t0-p.y+jag)),smoothstep(e,-e,p.y-t0));
      c=mix(c,mix(uHillA,vec3(.74,.88,.94),.8*smoothstep(.075,.03,t1-p.y+jag)),smoothstep(e,-e,p.y-t1));
      c=mix(c,uHillB,smoothstep(e,-e,p.y-h2));
    } else if(is(5.)){
      vec2 t1=town(p,17.,2.,.24), t2=town(p,11.,11.,.13);
      c=mix(c,mix(uLow,uHillA,.72),t1.x); c+=vec3(1.,.72,.42)*t1.y*t1.x*.32;
      c=mix(c,uHillB,t2.x); c=mix(c,vec3(1.,.80,.50),t2.y*t2.x*.85);
      // the river, with the lights lying in it
      float dep=clamp((uHorizon-p.y)/max(uHorizon,.01),0.,1.);
      float col=floor(p.x*70.), on=step(.62,hash(vec2(col,6.)));
      float rip=noise(vec2(p.x*26.,p.y*150.+uTime*.6));
      vec3 lamp=mix(vec3(1.,.70,.38),vec3(.95,.35,.50),step(.6,hash(vec2(col,9.))));
      vec3 w=mix(uHillA,uHillB,smoothstep(0.,.5,dep))+uLow*.18*(1.-dep);
      w+=lamp*on*smoothstep(.5,.15,abs(fract(p.x*70.)-.5))*smoothstep(.35,.8,rip)*exp(-dep*4.)*.75;
      c=mix(c,w,smoothstep(e,-e,p.y-uHorizon));
    } else {
      float mist=is(3.)||is(4.)?.25:.62;
      c=mix(c,mix(uLow,uHillA,is(3.)||is(4.)?.8:.62),smoothstep(e,-e,p.y-h1));
      if(is(3.)){ // far pines
        float x=p.x*34., i=floor(x), f=abs(fract(x)-.5), ph=.02+.035*hash(vec2(i,5.));
        float b=uHorizon-.03+.12*ridge((i+.5)/34.*1.5,9.);
        float up=(p.y-b)/ph; float tree=step(f,.42*(1.-up)*(.72+.28*fract(up*3.)))*step(0.,up+.6)*step(.35,hash(vec2(i,8.)));
        c=mix(c,mix(uMid,vec3(.13,.19,.33),.7),tree);
      }
      c=mix(c,mix(uHillB,uLow,(is(4.)?.12:.35)*smoothstep(-.14,.0,p.y-h2)),smoothstep(e,-e,p.y-h2));
    }
    c+=uLow*(is(3.)||is(4.)?.05:.18)*exp(-abs(p.y-uHorizon+.01)*16.);
    c*=1.-.28*(is(4.)?.35+.65*uNight:1.)*pow(length(vec2(p.x/max(a,.8),p.y-.5))*1.25,2.5);
    c+=(hash(px+fract(uTime))-.5)*.014;
    gl_FragColor=vec4(c,1.);
  }`;

const DUST_VERT = /* glsl */`
  attribute vec3 aTo; attribute vec3 aTint; attribute float aSeed;
  uniform float uP,uReveal,uScale,uTime,uSwirl,uSize; varying vec3 vC; varying float vA;
  void main(){
    float t=clamp(uP*1.7-aSeed*.7,0.,1.);
    float e=t<.5?4.*t*t*t:1.-pow(-2.*t+2.,3.)/2.;
    vec3 q=mix(position,aTo,e);
    float w=sin(3.14159*t);
    float ang=aSeed*6.283+e*7.5;
    q+=vec3(cos(ang),sin(ang*1.3)*.55,sin(ang))*w*(.35+aSeed*1.3)*uSwirl;
    vec4 mv=viewMatrix*vec4(q,1.);
    gl_Position=projectionMatrix*mv;
    float tw=.75+.25*sin(uTime*2.4+aSeed*90.);
    gl_PointSize=max(1.4,uSize*uScale*(.6+fract(aSeed*7.7)*.8)/-mv.z);
    vC=mix(vec3(1.,.93,.86),aTint,e);
    vA=tw*smoothstep(uReveal-.45,uReveal+.05,q.y)*smoothstep(0.,.04,uP);
  }`;
const DUST_FRAG = /* glsl */`
  precision mediump float; varying vec3 vC; varying float vA; uniform float uAlpha;
  void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.08,d)*vA*uAlpha; if(a<.01) discard; gl_FragColor=vec4(vC,a); }`;

// ---- petal shape ---------------------------------------------------------

const PROFILE = 24;
const profR = new Float32Array(PROFILE + 1);
const profY = new Float32Array(PROFILE + 1);

// Each flower describes one petal. t runs from the heart (0) to the outside (1), j is a
// steady random number, b is how far that petal has opened. Angles are from vertical.
//   r0 start radius · len length · belly how far it swells before rising · lean · curl at the tip
//   wide: wraps around the heart (radians)   or   half: a strap this wide, with a cup
const bud = (t) => ({ len: 0.98 - 0.04 * t, belly: lerp(0.05, 0.36, t), lean: lerp(-0.04, 0.03, t), curl: lerp(-0.12, -0.5, t), wide: lerp(2.3, 1.25, t ** 0.6) });
const KINDS = {
  rose: {
    n: 34, loose: 16, tilt: 0.56, scale: 1, drop: 0, stem: 1, leaves: 'spray', sepals: true, thorns: true, ao: 1,
    petal: (t, i, j, b) => {
      const c = bud(t);
      return {
        at: i * 2.399963 + j * 0.25, len: lerp(c.len + 0.04, lerp(1, 1.46, t), b), belly: lerp(c.belly, lerp(0.045, 0.46, t ** 0.95), b),
        lean: lerp(c.lean, lerp(-0.03, 0.86 + j * 0.2, t ** 2.1), b), curl: lerp(c.curl, lerp(-0.1, 1.45 + j * 0.4, t ** 1.7), b),
        wide: lerp(c.wide, lerp(2.3, 0.8, t ** 0.75), b), nip: lerp(0.13, 0.3, t), ruffle: 0.3 + t * b, back: b * t,
      };
    },
  },
  peony: {
    n: 34, loose: 14, tilt: 0.56, scale: 1.02, drop: 0, stem: 1, leaves: 'spray', sepals: true, ao: 0.85,
    petal: (t, i, j, b) => {
      const c = bud(t);
      return {
        at: i * 2.399963 + j * 0.7, len: lerp(c.len, lerp(0.98, 1.34, t) + j * 0.12, b), belly: lerp(c.belly, lerp(0.1, 0.62, t ** 0.7), b),
        lean: lerp(c.lean, lerp(0, 0.6 + j * 0.25, t ** 1.6) + (j - 0.5) * 0.24, b), curl: lerp(c.curl, lerp(-0.3, 0.05 + j * 0.5, t), b),
        wide: lerp(c.wide, lerp(1.5, 0.72, t ** 0.6), b), nip: 0.16, ruffle: 0.5 + 2.3 * b, back: 0,
      };
    },
  },
  tulip: {
    n: 6, loose: 6, regrow: true, tilt: 0.34, scale: 1.28, drop: -0.5, stem: 1.15, leaves: 'blade', ao: 0.8,
    petal: (t, i, j, b) => {
      const out = i > 2 ? 1 : 0;
      return {
        at: i * 2.0944 + out * 1.0472, len: 1.42, belly: lerp(0.32, 0.43, b) + out * 0.035, lean: lerp(-0.03, 0.1 + out * 0.05 + j * 0.05, b),
        curl: lerp(-0.62, 0.02 + out * 0.3 * j, b), wide: 1.12, nip: 0.42, point: 0.07, ruffle: 0.25, back: 0,
      };
    },
  },
  lily: {
    n: 6, loose: 6, regrow: true, tilt: 0.86, scale: 1.12, drop: -0.1, stem: 0.95, leaves: 'blade', ao: 0.45, spots: 1, heart: 'lily',
    petal: (t, i, j, b) => {
      const out = i > 2 ? 1 : 0;
      return {
        at: i * 2.0944 + out * 1.0472, r0: 0.03, len: lerp(1.35, 1.72, b), belly: 0.05, lean: lerp(0.03, 0.6 + out * 0.1, b), curl: lerp(-0.14, 1.75, b),
        half: lerp(0.15, out ? 0.29 : 0.37, b), cup: lerp(1, 0.34, b), tip: 'point', ruffle: 1.1, back: 0,
      };
    },
  },
  lotus: {
    n: 24, loose: 14, tilt: 0.62, scale: 1.14, drop: -0.3, stem: 1.05, leaves: null, ao: 0.6, heart: 'lotus',
    petal: (t, i, j, b) => ({
      at: i * 2.399963, r0: lerp(0.09, 0.17, t), len: lerp(1.02, lerp(0.86, 1.36, t), b), belly: 0.1, lean: lerp(-0.05 + t * 0.14, lerp(0.22, 1.12, t), b),
      curl: lerp(-0.3, -0.52, b), half: lerp(0.24, lerp(0.24, 0.34, t), b), cup: lerp(1.1, 0.8, b), tip: 'point', ruffle: 0, back: 0,
    }),
  },
  sunflower: {
    n: 34, loose: 34, tilt: 0.92, scale: 0.98, drop: -0.05, stem: 1.5, leaves: 'spray', sepals: true, ao: 0.4, heart: 'sunflower',
    petal: (t, i, j, b) => ({
      at: (i / 34) * Math.PI * 2 + (j - 0.5) * 0.08, r0: 0.5, len: lerp(0.62, 0.86 + (i % 2) * 0.1 + j * 0.12, b), belly: 0,
      lean: lerp(-0.5, 1.18 + (i % 2) * 0.22, b), curl: lerp(-0.9, 0.22 + j * 0.35, b), half: 0.15, cup: 0.45, tip: 'point', ruffle: 0.4, back: 0,
    }),
  },
  daisy: {
    n: 26, loose: 26, tilt: 0.86, scale: 1.18, drop: -0.1, stem: 0.8, leaves: null, ao: 0.3, heart: 'daisy',
    petal: (t, i, j, b) => ({
      at: (i / 26) * Math.PI * 2 + (j - 0.5) * 0.06, r0: 0.2, len: lerp(0.62, 0.88 + j * 0.08, b), belly: 0,
      lean: lerp(-0.25, 1.24 + (i % 2) * 0.16, b), curl: lerp(-0.4, 0.2 + j * 0.25, b), half: 0.115, cup: 0.3, tip: 'round', ruffle: 0.2, back: 0,
    }),
  },
};
const steady = (i) => { const x = Math.sin(i * 91.7) * 43.7; return x - Math.floor(x); };

const profA = new Float32Array(PROFILE + 1);
function shapePetal(pos, i, bloom, kind) {
  const t = i / (kind.n - 1), jit = steady(i);
  const b = ease(clamp(bloom * 1.7 - (1 - t) * 0.7, 0, 1)); // outer petals open first
  const q = kind.petal(t, i, jit, b);
  const { len, lean, curl } = q;

  const turn = clamp(q.belly / (len * 0.6), 0.08, 0.8);
  let r = q.r0 || 0, y = 0;
  profR[0] = r; profY[0] = 0; profA[0] = lean;
  for (let k = 1; k <= PROFILE; k++) {
    const s = (k - 0.5) / PROFILE;
    const a = lerp(1.5, lean, step(0, turn, s)) + curl * step(0.5, 1, s) ** 1.3;
    r += Math.sin(a) * len / PROFILE;
    y += Math.cos(a) * len / PROFILE;
    profR[k] = r; profY[k] = y; profA[k] = a;
  }

  const ct = Math.cos(q.at), st = Math.sin(q.at);
  let o = 0;
  for (let iv = 0; iv <= NV; iv++) {
    const v = q.half ? 1 - (1 - iv / NV) ** 1.5 : iv / NV;
    // a strap narrows to a point, or rounds over
    const w = !q.half ? 0 : q.tip === 'point' ? 0.12 * (1 - v) + Math.sin(Math.PI * v ** 0.86) ** 0.8
      : Math.min(1, 0.4 + v * 1.1) * Math.sqrt(Math.max(0, 1 - (Math.max(0, v - 0.72) / 0.28) ** 2));
    for (let iu = 0; iu <= NU; iu++) {
      const u = (iu / NU) * 2 - 1, au = Math.abs(u);
      const wave = Math.sin(u * 5.2 + jit * 20) * 0.6 + Math.sin(u * 10.7 + jit * 47) * 0.35;
      const ve = q.half ? v : clamp(v * (1 - q.nip * au ** (q.point ? 1.9 : 2.6)
        + (q.point || 0.035 * t * b) * Math.exp(-((u / 0.16) ** 2))), 0, 1);
      const f = ve * PROFILE, k = Math.min(PROFILE - 1, f | 0), m = f - k;
      let R = lerp(profR[k], profR[k + 1], m), Y = lerp(profY[k], profY[k + 1], m), side;
      if (q.half) {
        const a = lerp(profA[k], profA[k + 1], m), hw = q.half * w;
        const lift = q.cup * u * u * hw + wave * 0.03 * q.ruffle * au * Math.sin(v * 13 + jit * 9) * step(0.1, 0.5, v) + (au < 0.09 ? -0.012 : 0);
        side = u * hw;
        R -= Math.cos(a) * lift;
        Y += Math.sin(a) * lift;
      } else {
        R = Math.max(0.004, R);
        const phi = u * q.wide, back = q.back * step(0.45, 1, au) * step(0.35, 1, v);
        R += u * lerp(0.05, 0.03, t) * step(0, 0.4, v);          // one edge tucks under the next petal
        R += wave * 0.03 * v ** 4 * q.ruffle;
        Y += wave * 0.032 * v ** 3 * q.ruffle - back * 0.2;
        const rho = R * lerp(1, 1.12, q.back);
        side = Math.sin(phi) * rho;
        R += back * 0.05 - rho * (1 - Math.cos(phi));
      }
      pos[o++] = ct * R - st * side;
      pos[o++] = Y;
      pos[o++] = st * R + ct * side;
    }
  }
}

// The same petal pressed flat, so a note can be written on it.
const FLAT = (() => {
  const p = new Float32Array((NU + 1) * (NV + 1) * 3);
  let o = 0;
  for (let iv = 0; iv <= NV; iv++) {
    const v = 1 - (1 - iv / NV) ** 1.9; // more rows near the tip, where it rounds over
    const w = 0.05 * (1 - v) + Math.sin(Math.PI * v ** 1.38) ** 0.56;
    for (let iu = 0; iu <= NU; iu++) {
      const u = (iu / NU) * 2 - 1;
      p[o++] = u * w * (1 + 0.012 * Math.sin(v * 21 + u * 3));
      p[o++] = (v - 0.56 + 0.05 * v * v * Math.abs(u) ** 1.5) * 2.15;
      p[o++] = 0.12 * u * u - 0.05 * Math.sin(v * 5) + 0.02 * Math.sin(u * 8 + v * 4);
    }
  }
  return p;
})();

function gridGeometry(nu, nv) {
  const n = (nu + 1) * (nv + 1);
  const g = new THREE.BufferGeometry();
  const uv = new Float32Array(n * 2);
  const idx = [];
  for (let v = 0, o = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
    uv[o++] = u / nu; uv[o++] = v / nv;
    if (u < nu && v < nv) {
      const a = v * (nu + 1) + u, b = a + nu + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function leaflet(len, wid, droop, serrate = 0.06) {
  const g = gridGeometry(12, 26);
  const p = g.attributes.position.array;
  for (let iv = 0, o = 0; iv <= 26; iv++) {
    const v = iv / 26;
    const w = Math.sin(Math.PI * v ** 0.78) ** 0.9 * (1 + serrate * ((v * 13) % 1 - 0.5) * 2);
    for (let iu = 0; iu <= 12; iu++) {
      const u = iu / 6 - 1;
      p[o++] = u * w * wid;
      p[o++] = Math.abs(u) * w * wid * 0.38 - droop * v * v * len + Math.sin(v * 9 + u * 2) * 0.012;
      p[o++] = v * len;
    }
  }
  g.computeVertexNormals();
  return g;
}

// Many small shapes as one, so a sunflower's seeds cost a single draw.
function merged(parts) {
  const list = parts.map(([g, m]) => { const x = g.index ? g.toNonIndexed() : g.clone(); x.applyMatrix4(m); return x; });
  const all = new THREE.BufferGeometry();
  for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const a = new Float32Array(list.reduce((t, g) => t + g.attributes[k].array.length, 0));
    let o = 0;
    for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    all.setAttribute(k, new THREE.BufferAttribute(a, n));
  }
  return all;
}
const place = (x, y, z, sx, sy = sx, sz = sx, e = [0, 0, 0]) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)), new THREE.Vector3(sx, sy, sz));
function seeds(n, radius, dome, size) {
  const ball = new THREE.IcosahedronGeometry(1, 1);
  return merged(Array.from({ length: n }, (_, i) => {
    const k = Math.sqrt((i + 0.5) / n), a = i * 2.399963;
    const s = size * (0.75 + 0.35 * k);
    return [ball, place(Math.cos(a) * k * radius, dome * (1 - k * k) + 0.02 * Math.sin(k * 9), Math.sin(a) * k * radius, s, s * 1.3, s)];
  }));
}

const NIGHT = Object.fromEntries(Object.entries({ uTop: '#120d26', uMid: '#2b1d45', uLow: '#5b3357', uHillA: '#33264a', uHillB: '#1c1530', uGrassA: '#0c0a16', uGrassB: '#1d2a2a' })
  .map(([k, c]) => [k, new THREE.Color(c)]));

// ---- the scene -----------------------------------------------------------

export class RoseScene {
  constructor(host, { calm = false } = {}) {
    this.host = host;
    this.sharp = 2;
    this.calm = calm;
    this.tweens = new Set();
    this.time = 0;
    this.bloom = 1;
    this.shownBloom = -1;
    this.spin = 0; this.spinV = 0;
    this.focus = 0;           // 0 = on the rose, 1 = looking up at the sky
    this.plucked = [];
    this.held = null;

    const r = (this.gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    host.append(r.domElement);
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);

    const col = () => ({ value: new THREE.Color() });
    this.u = {
      uDeep: col(), uMain: col(), uEdge: col(), uMoon: col(), uLight: col(),
      uTop: col(), uMid: col(), uLow: col(), uHillA: col(), uHillB: col(), uGrassA: col(), uGrassB: col(),
      uReveal: { value: 9 }, uTime: { value: 0 },
    };
    this.pal = Object.fromEntries(['uTop', 'uMid', 'uLow', 'uHillA', 'uHillB', 'uGrassA', 'uGrassB', 'uLight', 'uMoon'].map((k) => [k, new THREE.Color()]));
    this.kind = KINDS.rose;
    this.place = SCENES.moon;
    this.#sky(); this.#plant(); this.#grass(); this.#air();
    this.setColor('red', true);
    this.setFlower('rose');
    this.setScene('moon', true);

    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    this.#drag();
    this.pause(false);
  }

  pause(on) {
    let last = performance.now(), frames = 0, spent = 0;
    this.gl.setAnimationLoop(on ? null : (now) => {
      // on a slower phone, trade a little sharpness for smooth movement
      const ms = now - last;
      if (ms < 200) { frames++; spent += ms; }
      if (frames === 60) {
        if (spent / 60 > 26 && this.sharp > 1) { this.sharp = Math.max(1, Math.min(this.sharp, devicePixelRatio || 1) - 0.4); this.resize(); }
        frames = spent = 0;
      }
      this.step(clamp((now - last) / 1000, 0, 0.05));
      last = now;
    });
  }

  #sky() {
    this.sky = {
      uRes: { value: new THREE.Vector2() }, uMoonAt: { value: new THREE.Vector3() },
      uHorizon: { value: 0.2 }, uStars: { value: 1 },
      uKind: { value: 0 }, uNight: { value: 0 }, uTime: this.u.uTime,
      ...Object.fromEntries(['uMoon', 'uTop', 'uMid', 'uLow', 'uHillA', 'uHillB'].map((k) => [k, this.u[k]])),
    };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.sky, fragmentShader: SKY_FRAG, depthTest: false, depthWrite: false,
      vertexShader: 'void main(){ gl_Position=vec4(position.xy,1.,1.); }',
    }));
    quad.frustumCulled = false;
    quad.renderOrder = -10;
    this.scene.add(quad);
  }

  #green(geo, leaf, parent, dark = '#0d2b1c', lite = '#336b38') {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { uDark: { value: new THREE.Color(dark) }, uLite: { value: new THREE.Color(lite) }, uLight: this.u.uLight, uMoon: this.u.uMoon, uReveal: this.u.uReveal, uLeaf: { value: leaf ? 1 : 0 }, uSeed: { value: Math.random() } },
      vertexShader: LIT_VERT, fragmentShader: GREEN_FRAG, side: THREE.DoubleSide,
    }));
    parent.add(m);
    return m;
  }

  #plant() {
    this.plant = new THREE.Group();
    this.scene.add(this.plant);

    this.curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0.01), new THREE.Vector3(0, -0.4, -0.18), new THREE.Vector3(0.07, -1.3, -0.3),
      new THREE.Vector3(0.0, -2.5, -0.2), new THREE.Vector3(-0.09, -3.8, 0), new THREE.Vector3(0, -6.5, 0),
    ]);
    this.stem = this.#green(new THREE.TubeGeometry(this.curve, 90, 0.042, 10), false, this.plant);
    this.stemRest = this.stem.geometry.attributes.position.array.slice();
    this.thorns = new THREE.Group(); this.sprays = new THREE.Group(); this.blades = new THREE.Group();
    this.plant.add(this.thorns, this.sprays, this.blades);

    // thorns
    for (const [s, side] of [[0.17, 1], [0.27, -1], [0.4, 1], [0.52, -1]]) {
      const c = new THREE.ConeGeometry(0.035, 0.17, 8);
      c.translate(0, 0.085, 0);
      const m = this.#green(c, false, this.thorns);
      m.position.copy(this.curve.getPoint(s)).add(new THREE.Vector3(side * 0.035, 0, 0.01));
      m.rotation.set(0.1, 0, -side * 1.25);
    }

    // two sprays of leaves
    for (const [s, yaw, size] of [[0.25, -0.3, 1.0], [0.36, Math.PI + 0.3, 1.15]]) {
      const g = new THREE.Group();
      g.position.copy(this.curve.getPoint(s));
      g.rotation.set(0, yaw, 0.42);
      g.scale.setScalar(size);
      const twig = new THREE.CatmullRomCurve3([
        new THREE.Vector3(), new THREE.Vector3(0.35, 0.03, 0.04), new THREE.Vector3(0.72, -0.05, 0.04)]);
      this.#green(new THREE.TubeGeometry(twig, 16, 0.018, 6), false, g);
      for (const [x, y, ry, L] of [[0.72, -0.05, Math.PI / 2, 0.78], [0.42, 0.02, 0.45, 0.56], [0.42, 0.02, Math.PI - 0.45, 0.56]]) {
        const m = this.#green(leaflet(L, L * 0.34, 0.24), true, g);
        m.position.set(x, y, 0.04);
        m.rotation.set(0, ry, 0);
        m.rotateX(-0.32);
      }
      this.sprays.add(g);
    }

    // long leaves from the ground, for tulips and lilies
    for (const [s, yaw, L, up] of [[0.62, 0.5, 2.5, 1.18], [0.66, Math.PI - 0.3, 2.9, 1.24], [0.6, -1.1, 1.9, 1.05]]) {
      const pivot = new THREE.Group();
      pivot.position.copy(this.curve.getPoint(s));
      pivot.rotation.y = yaw + Math.PI / 2 - 0.4;
      this.#green(leaflet(L, 0.2, 0.42, 0), true, pivot, '#123524', '#4a8a57').rotation.x = -up;
      this.blades.add(pivot);
    }

    // the head nods towards you
    this.head = new THREE.Group();
    this.head.rotation.x = 0.56;
    this.plant.add(this.head);
    const hip = new THREE.SphereGeometry(0.15, 18, 14);
    hip.scale(1, 1.05, 1);
    this.hip = this.#green(hip, false, this.head);
    this.hip.position.y = -0.07;

    // what sits in the middle once it opens
    const tube = (pts, rad) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 12, rad, 6);
    const ball = new THREE.IcosahedronGeometry(1, 2), id = new THREE.Matrix4();
    const heart = (key, ...parts) => {
      const g = new THREE.Group();
      for (const [geo, dark, lite] of parts) this.#green(geo, false, g, dark, lite);
      this.head.add(g);
      this.hearts[key] = g;
    };
    this.hearts = {};
    heart('sunflower', [merged([[ball, place(0, -0.03, 0, 0.55, 0.15, 0.55)]]), '#1c0d06', '#3b1f0d'],
      [seeds(300, 0.54, 0.13, 0.026), '#2b1408', '#8a5220']);
    heart('daisy', [merged([[ball, place(0, -0.02, 0, 0.25, 0.13, 0.25)]]), '#7a4503', '#c98a10'],
      [seeds(150, 0.25, 0.13, 0.019), '#a86404', '#ffd23f']);
    const stamen = (n, r0, r1, y1) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + 0.3, c = Math.cos(a), s = Math.sin(a), k = 0.86 + 0.28 * steady(i + 3);
      return { a, end: [c * r1 * k, y1 * k, s * r1 * k], pts: [[c * r0, 0, s * r0], [c * (r0 + r1) * 0.42, y1 * 0.55, s * (r0 + r1) * 0.42], [c * r1 * k, y1 * k, s * r1 * k]] };
    });
    const lily = stamen(6, 0.03, 0.42, 1.02), lotus = stamen(34, 0.12, 0.3, 0.3);
    heart('lily', [merged([...lily.map((q) => [tube(q.pts, 0.012), id]), [tube([[0, 0, 0], [0.02, 0.6, 0.02], [0.05, 1.16, 0.06]], 0.018), id], [ball, place(0.05, 1.17, 0.06, 0.04, 0.03, 0.04)]]), '#5d7a3c', '#c9dc9a'],
      [merged(lily.map((q) => [ball, place(...q.end, 0.026, 0.026, 0.085, [0, -q.a, 0])])), '#6b2408', '#c2571a']);
    heart('lotus', [merged([[new THREE.CylinderGeometry(0.15, 0.09, 0.24, 20), place(0, 0.14, 0, 1)], ...Array.from({ length: 9 }, (_, i) => [ball, place(i ? Math.cos(i * 0.785) * 0.095 : 0, 0.265, i ? Math.sin(i * 0.785) * 0.095 : 0, 0.02)])]), '#8a7a1c', '#e6d65a'],
      [merged(lotus.flatMap((q) => [[tube(q.pts, 0.007), id], [ball, place(...q.end, 0.014, 0.034, 0.014)]])), '#b06f08', '#ffd45c']);
    this.sepals = [];
    for (let i = 0; i < 5; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = i * 1.2566;
      const m = this.#green(leaflet(0.72, 0.1, 0.12, 0), true, pivot);
      m.position.z = 0.07;
      this.sepals.push(m);
      this.head.add(pivot);
    }

    this.flower = new THREE.Group();
    this.head.add(this.flower);
    this.petals = [];
    for (let i = 0; i < MAX; i++) {
      const u = {
        uDeep: this.u.uDeep, uMain: this.u.uMain, uEdge: this.u.uEdge, uMoon: this.u.uMoon,
        uLight: this.u.uLight, uAo: { value: 1 }, uSpots: { value: 0 },
        uReveal: { value: 9 }, uT: { value: i / (MAX - 1) }, uFlat: { value: 0 }, uSeed: { value: (i * 0.618) % 1 },
      };
      const m = new THREE.Mesh(gridGeometry(NU, NV), new THREE.ShaderMaterial({
        uniforms: u, vertexShader: LIT_VERT, fragmentShader: PETAL_FRAG, side: THREE.DoubleSide,
      }));
      m.frustumCulled = false;
      m.userData = { i, u };
      this.petals.push(m);
      this.flower.add(m);
    }
  }

  #grass() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -0.55, 0.55, 0, 0.55, 0.55, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    const n = 420;
    const mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uTime: this.u.uTime, uGrassA: this.u.uGrassA, uGrassB: this.u.uGrassB },
      vertexShader: `uniform float uTime; varying float vH; varying float vD;
        void main(){ vec3 p=position; float ph=float(gl_InstanceID)*1.7; float bend=sin(ph)*.35+sin(uTime*.9+ph*.05+instanceMatrix[3].x)*.09;
          vH=p.y; vD=fract(ph*.37); vec4 w=instanceMatrix*vec4(p,1.); w.x+=bend*p.y*p.y*length(instanceMatrix[1].xyz);
          gl_Position=projectionMatrix*modelViewMatrix*w; }`,
      fragmentShader: `uniform vec3 uGrassA,uGrassB; varying float vH; varying float vD;
        void main(){ vec3 c=mix(uGrassA,uGrassB,vH*(.35+.65*vD)); gl_FragColor=vec4(c,1.); }`,
    }), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const x = (Math.random() * 2 - 1), z = Math.random() * 3 - 1.8;
      const h = 0.35 + Math.random() ** 2 * 0.95;
      m.compose(p.set(x * 6.5, -0.15, z), q, s.set(0.018 + Math.random() * 0.02, h, 1));
      mesh.setMatrixAt(i, m);
    }
    mesh.frustumCulled = false;
    this.grass = mesh;
    this.scene.add(mesh);
  }

  #points(n, size, swirl) {
    const g = new THREE.BufferGeometry();
    for (const [k, s] of [['position', 3], ['aTo', 3], ['aTint', 3], ['aSeed', 1]])
      g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s));
    const seed = g.attributes.aSeed.array;
    for (let i = 0; i < n; i++) seed[i] = Math.random();
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: {
        uP: { value: 0 }, uReveal: { value: -99 }, uAlpha: { value: 1 }, uSize: { value: size },
        uSwirl: { value: swirl }, uScale: { value: 1 }, uTime: this.u.uTime,
      },
      vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, transparent: true, depthWrite: false,
      depthTest: false, blending: THREE.AdditiveBlending,
    }));
    pts.frustumCulled = false;
    pts.visible = false;
    pts.renderOrder = 5;
    this.scene.add(pts);
    return pts;
  }

  #air() {
    this.dust = this.#points(9000, 0.03, 1);
    this.dust.material.blending = THREE.NormalBlending; // glowing dust vanishes against the moon
    this.stars = this.#points(5200, 0.036, 0.5);

    // fireflies
    const n = 46, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(Math.random() * 2 - 1) * 5, Math.random() * 5 - 3.6, Math.random() * 4 - 2.4], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.flies = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uTime: this.u.uTime, uScale: { value: 1 }, uMoon: this.u.uMoon }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime,uScale; varying float vA; void main(){ float k=position.x*9.+position.z*5.; vec3 p=position;
        p+=vec3(sin(uTime*.31+k),sin(uTime*.43+k*1.7)*.6,cos(uTime*.27+k))*.45; vec4 mv=viewMatrix*vec4(p,1.);
        vA=pow(.5+.5*sin(uTime*1.1+k*3.),3.); gl_Position=projectionMatrix*mv; gl_PointSize=.11*uScale/-mv.z; }`,
      fragmentShader: `precision mediump float; uniform vec3 uMoon; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.;
        float a=(exp(-d*d*7.)*.8+smoothstep(.22,.05,d))*vA*smoothstep(1.,.7,d); gl_FragColor=vec4(mix(uMoon,vec3(1.,.8,.45),.6),a*.8); }`,
    }));
    this.flies.frustumCulled = false;
    this.scene.add(this.flies);

    // snow
    const flakes = 700, fp = new Float32Array(flakes * 3);
    for (let i = 0; i < flakes; i++) fp.set([(Math.random() * 2 - 1) * 5, Math.random() * 12, Math.random() * 7 - 3], i * 3);
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    this.snow = new THREE.Points(fg, new THREE.ShaderMaterial({
      uniforms: { uTime: this.u.uTime, uScale: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: `uniform float uTime,uScale; varying float vA; void main(){ float k=position.x*7.+position.z*3.; vec3 p=position;
        p.y=mod(p.y-uTime*(.32+.22*fract(k)),12.)-6.; p.x+=sin(uTime*.5+k)*.3; vec4 mv=viewMatrix*vec4(p,1.);
        vA=.45+.5*fract(k*1.7); gl_Position=projectionMatrix*mv; gl_PointSize=(.03+.035*fract(k*3.1))*uScale/-mv.z; }`,
      fragmentShader: `precision mediump float; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(1.,1.,1.,smoothstep(1.,.35,d)*vA); }`,
    }));
    this.snow.frustumCulled = false;
    this.scene.add(this.snow);

    // loose petals on the wind
    const geo = gridGeometry(NU, NV);
    geo.attributes.position.array.set(FLAT.map((v, i) => (i % 3 === 2 ? v * 3.2 : v)));
    geo.computeVertexNormals();
    const drift = this.petals[MAX - 1].material.clone();
    drift.uniforms = { ...this.petals[MAX - 1].userData.u, uReveal: { value: 9 }, uAo: { value: 0.4 }, uT: { value: 1 }, uFlat: { value: 0.35 } };
    this.loose = Array.from({ length: 9 }, (_, i) => {
      const m = new THREE.Mesh(geo, drift);
      m.scale.setScalar(0.07 + Math.random() * 0.05);
      m.userData = { x: Math.random() * 9 - 4.5, y: Math.random() * 7, z: Math.random() * 3 - 2, v: 0.22 + Math.random() * 0.2, k: i * 2.1 };
      this.scene.add(m);
      return m;
    });
  }

  // ---- framing

  resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    const dpr = Math.min(devicePixelRatio || 1, this.sharp);
    this.gl.setPixelRatio(dpr);
    this.gl.setSize(w, h);
    this.w = w; this.h = h;
    this.cam.aspect = w / h;
    this.dist = Math.max(8.2, 1.72 / (HALF * this.cam.aspect));
    this.sky.uRes.value.set(Math.round(w * dpr), Math.round(h * dpr));
    for (const p of [this.dust, this.stars, this.flies, this.snow]) p.material.uniforms.uScale.value = (h * dpr) / (2 * HALF);
    this.frame();
  }

  frame() {
    const f = this.focus;
    const d = this.dist * (1 + 0.2 * f);
    const H = 2 * d * HALF;
    const sway = this.calm ? 0 : Math.sin(this.time * 0.17) * 0.12;
    const look = lerp(-H * 0.13, H * 0.045, f);
    this.cam.position.set(sway, look + 0.9, d);
    this.cam.lookAt(sway * 0.3, look, 0);
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
    this.H = H;

    // the moon sits behind the rose and sinks as you look up
    const [ox, oy, or] = this.orb;
    const narrow = Math.abs(ox) > 0.5 ? Math.min(1, this.cam.aspect * 1.15) : 1; // keep it in view on a phone
    const m = new THREE.Vector3(ox * narrow, lerp(oy, Math.min(oy, 0.1), f), -1).project(this.cam);
    this.sky.uMoonAt.value.set(m.x * 0.5 * this.cam.aspect, m.y * 0.5 + 0.5, (or * lerp(1, 0.82, f)) / H);
    // night falls as you look up, so the stars have somewhere to be
    const dark = f * (this.place.day ? 0.94 : 0.55);
    for (const [k, c] of Object.entries(this.pal)) this.u[k].value.copy(c).lerp(NIGHT[k] || c, NIGHT[k] ? dark * (k === 'uTop' || this.place.day ? 1 : 0.5) : 0);
    this.sky.uNight.value = this.place.day ? f : 0;
    this.sky.uStars.value = lerp(this.place.stars, 1, f);
    this.sky.uHorizon.value = lerp(0.2, 0.13, f);
    this.grass.position.y = -H * 0.13 - H * 0.5 - 0.02;
    this.grass.scale.set(Math.max(0.4, (H * this.cam.aspect) / 9), Math.max(1, H / 6), 1);
  }

  // ---- animation helpers

  tween(sec, fn, fade = false) {
    return new Promise((done) => {
      if (this.calm) sec = Math.min(sec, 0.25);
      this.tweens.add({ t: 0, sec, fn, done, fade });
    });
  }

  step(dt) {
    this.time += dt;
    this.u.uTime.value = this.calm ? 0 : this.time;
    for (const tw of [...this.tweens]) {
      if (!this.tweens.has(tw)) continue;
      tw.t += dt;
      const x = Math.min(1, tw.t / tw.sec);
      tw.fn(x);
      if (x === 1) { this.tweens.delete(tw); tw.done(); }
    }
    this.spin += this.spinV * dt + (this.calm || this.dragging ? 0 : dt * 0.045);
    if (!this.dragging) this.spinV *= Math.exp(-dt * 2.2);
    this.flower.rotation.y = this.spin;
    if (!this.calm) {
      this.plant.rotation.z = Math.sin(this.time * 0.6) * 0.012;
      this.head.rotation.z = Math.sin(this.time * 0.6 + 0.8) * 0.03;
    }
    if (this.bloom !== this.shownBloom) this.#shape();
    for (const p of this.petals) if (!p.userData.free) p.userData.u.uReveal.value = this.u.uReveal.value;

    const loose = this.calm ? 0 : step(0.75, 1, this.bloom) * (this.u.uReveal.value > 5 ? 1 : 0);
    for (const m of this.loose) {
      const d = m.userData;
      m.visible = loose > 0;
      d.y -= d.v * dt;
      if (d.y < -4.6) d.y = 4.6;
      const s = this.time * 0.7 + d.k;
      m.position.set(d.x * Math.min(1, this.cam.aspect) + Math.sin(s) * 0.5, d.y, d.z);
      m.rotation.set(s * 1.1, s * 0.6, Math.sin(s) * 1.2);
    }
    this.frame();
    this.gl.render(this.scene, this.cam);
  }

  #shape() {
    this.shownBloom = this.bloom;
    for (const m of this.petals) {
      if (m.userData.free) continue;
      if (!m.visible) continue;
      shapePetal(m.geometry.attributes.position.array, m.userData.i, this.bloom, this.kind);
      this.#touch(m);
    }
    for (const s of this.sepals) s.rotation.x = lerp(-1.25, 0.5, this.bloom);
    const h = this.hearts[this.kind.heart];
    if (h) h.scale.setScalar(lerp(this.kind.heart === 'sunflower' ? 0.8 : 0.5, 1, this.bloom));
  }

  #touch(m) {
    m.geometry.attributes.position.needsUpdate = true;
    m.geometry.computeVertexNormals();
  }

  // ---- what the page calls

  setColor(key, now) {
    const c = colorOf(key);
    this.#fade([[this.u.uDeep, c.deep], [this.u.uMain, c.main], [this.u.uEdge, c.edge]].map(([u, hex]) => [u.value, hex]), now);
  }

  #fade(pairs, now) {
    const set = pairs.map(([v, hex]) => [v, v.clone(), new THREE.Color(hex)]);
    if (now) return set.forEach(([v, , b]) => v.copy(b));
    this.tween(0.8, (x) => set.forEach(([v, a, b]) => v.lerpColors(a, b, x)), true);
  }

  setScene(key, now) {
    const p = (this.place = SCENES[key] || SCENES.moon);
    this.sky.uKind.value = p.kind;
    this.orb = p.at;
    this.snow.visible = p.kind === 3;
    this.flies.visible = p.kind !== 3 && p.kind !== 5;
    const map = { uTop: p.top, uMid: p.mid, uLow: p.low, uHillA: p.hillA, uHillB: p.hillB, uGrassA: p.grassA, uGrassB: p.grassB, uLight: p.light, uMoon: p.orb };
    this.#fade(Object.entries(map).map(([k, hex]) => [this.pal[k], hex]), now);
  }

  setFlower(key) {
    const k = (this.kind = KINDS[key] || KINDS.rose);
    this.petals.forEach((m, i) => {
      m.visible = i < k.n;
      m.userData.u.uT.value = Math.min(1, i / (k.n - 1));
      m.userData.u.uAo.value = k.ao;
      m.userData.u.uSpots.value = k.spots || 0;
    });
    for (const [name, g] of Object.entries(this.hearts)) g.visible = name === k.heart;
    this.sepals.forEach((s) => { s.visible = !!k.sepals; });
    this.thorns.visible = !!k.thorns;
    this.sprays.visible = k.leaves === 'spray';
    this.sprays.position.y = key === 'sunflower' ? -0.75 : 0; // clear of the wide face
    this.blades.visible = k.leaves === 'blade';
    this.head.rotation.x = k.tilt;
    this.head.scale.setScalar(k.scale);
    this.plant.position.y = k.drop;
    // thicker or thinner stem, measured from its middle line
    const a = this.stem.geometry.attributes.position, c = new THREE.Vector3();
    for (let i = 0; i <= 90; i++) {
      this.curve.getPointAt(i / 90, c);
      for (let j = 0; j <= 10; j++) {
        const o = (i * 11 + j) * 3;
        ['x', 'y', 'z'].forEach((ax, n) => { a.array[o + n] = c[ax] + (this.stemRest[o + n] - c[ax]) * k.stem; });
      }
    }
    a.needsUpdate = true;
    this.shownBloom = -1;
  }

  // Everything back in place: a full rose, or bare ground waiting for one.
  reset(full) {
    for (const tw of this.tweens) if (tw.fade) tw.fn(1); // a colour change must still land
    this.tweens.clear();
    this.held = null;
    this.focus = 0;
    this.spin = 0; this.spinV = 0;
    this.plucked = [];
    for (const m of this.petals) {
      m.userData.free = false;
      m.userData.u.uFlat.value = 0;
      m.visible = m.userData.i < this.kind.n;
      m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.setScalar(1);
      if (m.parent !== this.flower) this.flower.add(m);
    }
    this.shownBloom = -1;
    this.bloom = full ? 1 : 0;
    this.u.uReveal.value = full ? 9 : -99;
    this.dust.visible = this.stars.visible = false;
  }

  bloomTo(b, sec) {
    const a = this.bloom;
    return this.tween(sec, (x) => { this.bloom = lerp(a, b, ease(x)); });
  }

  #worldAt(px, py, z) {
    const v = new THREE.Vector3((px / this.w) * 2 - 1, 1 - (py / this.h) * 2, 0.5).unproject(this.cam).sub(this.cam.position);
    return v.multiplyScalar((z - this.cam.position.z) / v.z).add(this.cam.position);
  }

  // The letter (a rectangle on screen) breaks into dust that settles into a closed bud.
  async gather(rect) {
    this.bloom = 0;
    this.#shape();
    this.scene.updateMatrixWorld(true);
    const g = this.dust.geometry.attributes, n = g.aSeed.count;
    const v = new THREE.Vector3(), green = new THREE.Color('#4f8a57');
    const solids = [];
    this.plant.traverseVisible((m) => {
      if (m.isMesh && !this.petals.includes(m)) solids.push(m);
    });
    const N = this.kind.n, first = N > 20 ? N * 0.35 : 0; // the outside is what shows
    for (let i = 0; i < n; i++) {
      v.copy(this.#worldAt(rect.left + Math.random() * rect.width, rect.top + Math.random() * rect.height, 1.5));
      g.position.setXYZ(i, v.x, v.y, v.z + (Math.random() - 0.5) * 0.1);
      const petal = i < n * 0.55;
      const m = petal ? this.petals[(first + Math.random() * (N - first)) | 0]
        : i < n * 0.72 ? this.stem : solids[(Math.random() * solids.length) | 0];
      const a = m.geometry.attributes.position;
      v.fromBufferAttribute(a, (Math.random() * a.count) | 0).applyMatrix4(m.matrixWorld);
      const j = petal ? 0 : 0.035;
      g.aTo.setXYZ(i, v.x + (Math.random() - 0.5) * j, v.y + (Math.random() - 0.5) * j * 3, v.z);
      const c = petal ? this.u.uEdge.value.clone().lerp(this.u.uMain.value, Math.random()) : m.material.uniforms.uLite?.value || green;
      g.aTint.setXYZ(i, c.r, c.g, c.b);
    }
    for (const k of ['position', 'aTo', 'aTint']) g[k].needsUpdate = true;
    const u = this.dust.material.uniforms;
    u.uReveal.value = -99; u.uAlpha.value = 0.9;
    this.dust.visible = true;
    await this.tween(this.calm ? 0.2 : 4.6, (x) => { u.uP.value = x; });
    const lo = -this.H * 0.7, hi = 2.6;
    await this.tween(2.4, (x) => { u.uReveal.value = this.u.uReveal.value = lerp(lo, hi, x); });
    this.u.uReveal.value = 9;
    this.dust.visible = false;
  }

  // Which petal is under the finger? Only the outer ones come away.
  petalAt(px, py) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((px / this.w) * 2 - 1, 1 - (py / this.h) * 2), this.cam);
    const on = this.petals.filter((m) => m.visible && !m.userData.free);
    on.forEach((m) => m.geometry.computeBoundingSphere());
    const hit = ray.intersectObjects(on, false)[0];
    if (!hit) return null;
    return hit.object.userData.i >= this.kind.n - this.kind.loose ? hit.object : this.nextPetal();
  }

  nextPetal() {
    // the one facing the viewer most, among the outer petals
    let best = null, score = -9;
    for (const m of this.petals.slice(this.kind.n - this.kind.loose, this.kind.n)) {
      if (m.userData.free) continue;
      const i = m.userData.i, a = this.kind.petal(i / (this.kind.n - 1), i, steady(i), 1).at - this.spin;
      const s = Math.sin(a) + m.userData.i * 0.05;
      if (s > score) { score = s; best = m; }
    }
    return best;
  }

  // Brings a petal to the viewer, pressed flat. Resolves with its size on screen.
  async pluck(m, widthPx) {
    const d = m.userData;
    d.free = true;
    d.u.uReveal.value = 9;
    this.scene.attach(m);
    this.held = m;
    const src = m.geometry.attributes.position.array.slice();
    const p0 = m.position.clone(), q0 = m.quaternion.clone(), q1 = new THREE.Quaternion(), p1 = new THREE.Vector3(), s0 = m.scale.x;
    const D = this.dist * 0.42;
    const scale = (widthPx / this.w) * (2 * D * HALF * this.cam.aspect) / 2;
    const arr = m.geometry.attributes.position.array;
    await this.tween(1.7, (x) => {
      const e = ease(x), f = ease(clamp(x * 1.4 - 0.4, 0, 1));
      p1.set(0, 0, -D).applyMatrix4(this.cam.matrixWorld);
      q1.copy(this.cam.quaternion);
      m.position.lerpVectors(p0, p1, e);
      m.position.y -= Math.sin(x * Math.PI) * 0.35;
      m.quaternion.slerpQuaternions(q0, q1, e);
      m.rotateZ(Math.sin(x * Math.PI) * 0.5);
      m.scale.setScalar(lerp(s0, scale, e));
      for (let i = 0; i < arr.length; i++) arr[i] = lerp(src[i], FLAT[i], f);
      this.#touch(m);
      d.u.uFlat.value = f;
    });
  }

  // Lets the held petal go on the wind.
  async release() {
    const m = this.held;
    if (!m) return;
    this.held = null;
    const p = m.position.clone(), q = m.quaternion.clone(), s = m.scale.x, side = Math.random() > 0.5 ? 1 : -1;
    const spin = new THREE.Quaternion(), e = new THREE.Euler();
    const span = this.H * Math.max(0.5, this.cam.aspect) * 0.45;
    await this.tween(1.6, (x) => {
      const k = x * x * (1.6 - 0.6 * x);
      m.position.set(p.x + side * k * span, p.y + Math.sin(x * 5) * 0.12 - k * this.H * 0.42, p.z);
      m.quaternion.copy(q).multiply(spin.setFromEuler(e.set(k * 3.2, k * side * 2.4, k * side * 1.8)));
      m.scale.setScalar(s * lerp(1, 0.35, k));
    });
    m.visible = false;
    if (!this.kind.regrow) return;
    // a flower with six petals would soon be bare, so a new one grows
    m.userData.free = false;
    m.userData.u.uFlat.value = 0;
    m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.setScalar(0.01);
    this.flower.add(m);
    m.visible = true;
    this.shownBloom = -1;
    this.tween(1.4, (x) => m.scale.setScalar(lerp(0.01, 1, out(x))));
  }

  // Looks up, and the stars gather into a name.
  async writeInStars(name) {
    // more letters need more stars
    const n = Math.round(clamp(name.length * 260, 1500, this.stars.geometry.attributes.aSeed.count));
    this.stars.geometry.setDrawRange(0, n);
    const cv = document.createElement('canvas');
    cv.width = 1200; cv.height = 900;
    const c = cv.getContext('2d', { willReadFrequently: true });
    const font = (px) => { c.font = `italic ${px}px Rosarivo, Kalam, Georgia, serif`; };
    font(100);
    // where the name will hang: one line, or more if that makes the letters bigger
    const d = this.dist * 1.2, H = 2 * d * HALF, W = H * this.cam.aspect;
    const words = name.split(/\s+/).filter(Boolean), room = [W * 0.84, H * 0.23];
    let best = null;
    for (let n = 1; n <= Math.min(3, words.length); n++) {
      const lines = [];
      const goal = c.measureText(name).width / n;
      for (const word of words) {
        const last = lines[lines.length - 1];
        if (last !== undefined && (lines.length === n || c.measureText(`${last} ${word}`).width <= goal * 1.18)) lines[lines.length - 1] += ` ${word}`;
        else lines.push(word);
      }
      const wide = Math.max(...lines.map((l) => c.measureText(l).width));
      const fit = Math.min(room[0] / wide, room[1] / (lines.length * 112), (H * 0.17) / 95); // world units per pixel at 100px
      if (!best || fit > best.fit * 1.12) best = { lines, wide, fit };
    }
    const { lines } = best;
    const size = Math.min(210, 100 * 1120 / best.wide, 100 * 860 / (lines.length * 112));
    font(size);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
    lines.forEach((l, i) => c.fillText(l, 600, 450 + (i - (lines.length - 1) / 2) * size * 1.12));
    const px = c.getImageData(0, 0, 1200, 900).data, ink = [];
    for (let y = 0; y < 900; y += 2) for (let x = 0; x < 1200; x += 2)
      if (px[(y * 1200 + x) * 4 + 3] > 120) ink.push([x, y]);

    const from = this.focus;
    const look = this.tween(3.2, (x) => { this.focus = lerp(from, 1, ease(x)); });
    if (!ink.length) return look;

    const unit = best.fit * 100 / size;
    const cy = H * 0.045 + H * 0.34;
    const g = this.stars.geometry.attributes;
    for (let i = 0; i < n; i++) {
      const [x, y] = ink[(Math.random() * ink.length) | 0];
      g.aTo.setXYZ(i, (x - 600 + Math.random() * 2) * unit, cy - (y - 450 + Math.random() * 2) * unit, 0);
      g.position.setXYZ(i, (Math.random() - 0.5) * W * 1.5, cy + (Math.random() - 0.35) * H * 0.7, -1 - Math.random() * 2);
      g.aTint.setXYZ(i, 1, 0.95, 0.88);
    }
    for (const k of ['position', 'aTo', 'aTint']) g[k].needsUpdate = true;
    const u = this.stars.material.uniforms;
    // few pixels per letter on a phone: smaller stars keep the name readable
    u.uSize.value = clamp(unit * 7, 0.014, 0.04);
    u.uP.value = 0;
    u.uAlpha.value = 0.95;
    this.stars.visible = true;
    await Promise.all([look, this.tween(4.2, (x) => { u.uP.value = x; })]);
  }

  #drag() {
    const el = this.gl.domElement;
    let last = null, moved = 0, lastT = 0;
    el.addEventListener('pointerdown', (e) => { last = e.clientX; moved = 0; lastT = e.timeStamp; this.dragging = true; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => {
      if (last === null) return;
      const dx = e.clientX - last, dt = Math.max(8, e.timeStamp - lastT) / 1000;
      last = e.clientX; lastT = e.timeStamp; moved += Math.abs(dx);
      this.spin += dx * 0.009;
      this.spinV = clamp((dx * 0.009) / dt, -5, 5);
    });
    const end = (e) => {
      if (last === null) return;
      last = null; this.dragging = false;
      if (e.timeStamp - lastT > 80) this.spinV = 0;
      if (moved < 8 && e.type === 'pointerup') {
        const r = el.getBoundingClientRect();
        this.onTap?.(e.clientX - r.left, e.clientY - r.top);
      }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
}
