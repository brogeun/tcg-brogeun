// Shared by the surface and light streams. The brush's vertical axis points in
// its direction of travel. Pigment comes in and out in linear RGB.
export const spellInkTypes=Object.freeze({
  flame:4, storm:5, ice:6, pressure:7, feather:8, echo:9, water:10, furnace:11, fireFold:12
});

export const spellInkGLSL=`
float giOval(vec2 p,vec2 center,vec2 radii){
  return (length((p-center)/radii)-1.0)*min(radii.x,radii.y);
}
float giTaper(vec2 p,vec2 a,vec2 b,float ra,float rb){
  vec2 ab=b-a;
  float h=clamp(dot(p-a,ab)/dot(ab,ab),0.0,1.0);
  return length(p-a-h*ab)-mix(ra,rb,h);
}
float giCross(vec2 a,vec2 b){return a.x*b.y-a.y*b.x;}
float giEdge(vec2 p,vec2 a,vec2 b){return giCross(b-a,p-a)/length(b-a);}
float giTri(vec2 p,vec2 a,vec2 b,vec2 c){
  float s=-sign(giCross(b-a,c-a));
  return max(s*giEdge(p,a,b),max(s*giEdge(p,b,c),s*giEdge(p,c,a)));
}
// The rim remains visible against snow, sand and dark water. Colors for local
// palettes are authored as display colors; the vertex pigment is already linear.
vec4 giPaint(float d,vec4 ink,vec3 shade,vec3 body,vec3 hi,float plane,float gleam,float aa){
  float inside=1.0-smoothstep(-aa,aa,d);
  vec3 mid=mix(body*body,ink.rgb,0.30);
  vec3 shadow=mix(shade*shade,ink.rgb*0.13,0.28);
  vec3 rgb=mix(shadow,mid,plane);
  rgb=mix(rgb,hi*hi,gleam);
  rgb=mix(shadow,rgb,smoothstep(-0.060-aa,-0.060+aa,-0.12-d));
  return vec4(rgb,ink.a*inside);
}
float giFill(float d,float aa){return 1.0-smoothstep(-aa,aa,d);}

vec4 giFlame(vec2 p,vec4 ink,float f,float aa){
  // The three tongues are lobes of the same flame, with unequal notches
  // cut into the crown. The pocket of light flickers up through the body.
  p.x+=0.062*sin(5.1*p.y-f)*smoothstep(-0.65,0.85,p.y);
  float d=giOval(p,vec2(-0.02,-0.30),vec2(0.61,0.59));
  d=min(d,giTri(p,vec2(-0.54,-0.39),vec2(0.16,-0.15),vec2(-0.40,0.76)));
  d=min(d,giTri(p,vec2(-0.25,-0.46),vec2(0.34,-0.22),vec2(0.16,0.95)));
  d=min(d,giTri(p,vec2(0.12,-0.53),vec2(0.57,-0.30),vec2(0.77,0.42)));
  d=max(d,-giOval(p,vec2(-0.63,0.33),vec2(0.25,0.29)));
  float hot=giOval(p,vec2(-0.06,-0.45),vec2(0.34,0.32));
  hot=min(hot,giTri(p,vec2(-0.28,-0.50),vec2(0.21,-0.57),vec2(0.02,0.38)));
  float inner=giFill(hot,aa);
  float plane=mix(0.51,1.0,giFill(d+0.16+0.05*sin(p.y*5.0-f),aa));
  float spark=giFill(giTri(p,vec2(-0.14,-0.64),vec2(0.12,-0.58),vec2(0.01,-0.23)),aa);
  return giPaint(d,ink,vec3(0.42,0.055,0.14),vec3(1.0,0.32,0.075),vec3(1.0,0.97,0.70),plane,max(inner*0.76,spark),aa);
}
vec4 giStorm(vec2 p,vec4 ink,float f,float aa){
  p.x+=0.035*sin(f)*p.y;
  vec2 a=vec2(0.22,-0.88),b=vec2(-0.20,-0.18),c=vec2(0.17,-0.24),d=vec2(-0.13,0.89);
  float core=min(giTaper(p,a,b,0.038,0.146),min(giTaper(p,b,c,0.14,0.135),giTaper(p,c,d,0.13,0.014)));
  float fork=min(giTaper(p,b,vec2(-0.61,0.13),0.072,0.059),giTaper(p,vec2(-0.61,0.13),vec2(-0.77,0.48),0.06,0.013));
  fork=min(fork,giTaper(p,vec2(0.10,-0.64),vec2(0.63,-0.29),0.070,0.014));
  float edge=min(core,fork);
  float spine=giFill(core+0.064,aa);
  return giPaint(edge,ink,vec3(0.36,0.18,0.60),vec3(1.0,0.64,0.15),vec3(1.0,1.0,0.86),0.97,spine,aa);
}
vec4 giIce(vec2 p,vec4 ink,float f,float aa){
  vec2 tip=vec2(0.07,0.93),heel=vec2(-0.16,-0.87),l=vec2(-0.41,-0.17),r=vec2(0.47,0.05);
  float left=giTri(p,heel,l,tip),right=giTri(p,heel,tip,r);
  float d=min(left,right);
  d=min(d,giTri(p,vec2(-0.20,-0.61),vec2(-0.54,-0.33),vec2(-0.74,0.34)));
  d=min(d,giTri(p,vec2(0.28,-0.63),vec2(0.64,-0.35),vec2(0.66,0.03)));
  float plane=0.40+0.60*giFill(left,aa);
  float ridge=giFill(giTaper(p,heel,tip,0.065,0.012),aa);
  float reflection=giFill(abs(p.y-0.40*p.x-0.33*sin(f))-0.068,aa)*giFill(right,aa);
  return giPaint(d,ink,vec3(0.075,0.22,0.44),vec3(0.39,0.85,1.0),vec3(0.91,1.0,1.0),plane,max(ridge,reflection*0.83),aa);
}
vec4 giPressure(vec2 p,vec4 ink,float f,float aa){
  // A tilted pressure bow. Leave its mouth open; the trailing slipstreams
  // diverge on opposite sides of the front, without closing a circular halo.
  p.y-=0.16*p.x;
  float outer=giOval(p,vec2(0.01,-0.06),vec2(0.86,0.72));
  float cavity=giOval(p,vec2(-0.12,-0.38),vec2(0.75,0.66));
  float bow=max(outer,-cavity);
  float edge=min(bow,giTri(p,vec2(0.59,0.28),vec2(0.82,-0.16),vec2(0.33,-0.89)));
  edge=min(edge,giTri(p,vec2(-0.79,0.12),vec2(-0.60,0.25),vec2(-0.88,-0.51)));
  float rim=giFill(abs(outer+0.15)-0.040,aa);
  float channel=giFill(abs(p.y-0.24+0.45*p.x*p.x-0.045*sin(f))-0.037,aa);
  return giPaint(edge,ink,vec3(0.13,0.30,0.50),vec3(0.43,0.78,0.80),vec3(0.90,1.0,0.97),0.62+0.35*step(p.x,0.28),max(rim,channel*0.68),aa);
}
vec4 giFeather(vec2 p,vec4 ink,float f,float aa){
  float t=clamp((p.y+0.85)/1.72,0.0,1.0);
  float shaft=-0.17+0.43*t*t;
  float x=p.x-shaft;
  float width=0.53*pow(max(0.0,4.0*t*(1.0-t)),0.78);
  float d=max(abs(x+(x>0.0?0.0:0.052))-width,max(-p.y-0.84,p.y-0.87));
  float notchY=p.y-abs(x)*0.73;
  float notches=abs(fract((notchY+0.78)*2.55)-0.5)*0.39;
  d=max(d,min(0.073-notches,abs(x)-0.14));
  float quill=giTaper(p,vec2(-0.19,-0.94),vec2(0.24,0.83),0.042,0.010);
  d=min(d,quill);
  float veins=giFill(notches-0.094,aa)*smoothstep(0.08,0.19,abs(x));
  float ridge=giFill(abs(x)-0.065,aa);
  float luster=0.20*giFill(abs(p.y-0.53*sin(f))-0.115,aa);
  return giPaint(d,ink,vec3(0.43,0.12,0.19),vec3(1.0,0.57,0.17),vec3(1.0,0.95,0.58),x<0.0?0.62:1.0,max(ridge,max(veins*0.58,luster)),aa);
}
vec4 giEcho(vec2 p,vec4 ink,float f,float aa){
  // Two overlapping leaves curl around an hourglass-shaped gap.
  p.x+=0.05*sin(f)*p.y;
  vec2 a=vec2(-0.61,-0.68),b=vec2(0.53,-0.57),c=vec2(0.57,0.73),d=vec2(-0.55,0.60);
  float below=giTri(p,a,b,vec2(0.10,0.16));
  float above=giTri(p,c,d,vec2(-0.07,-0.13));
  float leaf=min(below,above);
  float cut=giTri(p,vec2(-0.37,0.50),vec2(0.29,0.55),vec2(0.005,0.10));
  leaf=max(leaf,-cut);
  leaf=min(leaf,giTaper(p,a,vec2(-0.76,-0.17),0.06,0.007));
  leaf=min(leaf,giTaper(p,c,vec2(0.71,0.24),0.06,0.008));
  float shard=giFill(giTri(p,vec2(-0.33,-0.53),vec2(0.24,-0.46),vec2(0.055,-0.20+0.065*sin(f))),aa);
  float vein=giFill(giTaper(p,a,c,0.033,0.025),aa);
  return giPaint(leaf,ink,vec3(0.25,0.15,0.44),vec3(0.50,0.88,0.65),vec3(1.0,0.83,0.58),below<above?0.81:0.97,max(shard*0.96,vein),aa);
}
vec4 giWater(vec2 p,vec4 ink,float f,float aa){
  // Crescent crest over a wedge of falling water with a separate foam bead.
  p.x+=0.034*sin(4.0*p.y-f);
  float outer=giOval(p,vec2(-0.14,0.00),vec2(0.62,0.76));
  float hollow=giOval(p,vec2(0.26,-0.04),vec2(0.48,0.42));
  float crest=max(outer,-hollow);
  float sweep=giTri(p,vec2(-0.71,-0.25),vec2(-0.72,-0.77),vec2(0.80,-0.70));
  float curl=giTaper(p,vec2(0.035,0.58),vec2(0.52,0.30),0.15,0.073);
  curl=min(curl,giTaper(p,vec2(0.52,0.30),vec2(0.40,0.15),0.073,0.018));
  float bead=giOval(p,vec2(0.70,0.40),vec2(0.077,0.093));
  float d=min(min(crest,sweep),min(curl,bead));
  float foam=giFill(abs(outer+0.085)-0.074,aa)*smoothstep(0.12,0.31,p.y);
  foam=max(foam,max(giFill(curl,aa)*0.92,giFill(bead,aa)));
  float strata=giFill(abs(outer+0.26)-0.061,aa);
  return giPaint(d,ink,vec3(0.05,0.20,0.36),vec3(0.17,0.67,0.83),vec3(0.83,1.0,0.98),0.56+0.39*strata,foam,aa);
}
// Broad, interlocking billows are drawn in surface space: their contours
// remain continuous across all triangles rather than repeating on every face.
vec4 giFurnace(vec2 p,vec4 ink,float aa){
  vec2 ripple=vec2(sin(6.3*p.y+2.2*p.x+spellTime*3.4),
                   sin(5.6*p.x-3.4*p.y-spellTime*3.1));
  vec2 q=p+.066*ripple+.032*vec2(sin(14.0*p.y+2.0*p.x),cos(11.0*p.x-5.0*p.y));
  float a=length((q-vec2(-.35,.30))*vec2(.95,1.02))-.45;
  float b=length((q-vec2(.38,.31))*vec2(1.10,.88))-.42;
  float c=length((q-vec2(.03,-.32))*vec2(.91,1.08))-.49;
  float d=length((q-vec2(-.65,-.29))*vec2(1.24,.86))-.35;
  float e=length((q-vec2(.70,-.31))*vec2(1.38,.87))-.32;
  float field=min(min(a,b),min(c,min(d,e))),r=length(p);
  vec3 coal=vec3(.46,.14,.17),scarlet=vec3(.91,.24,.12);
  vec3 amber=vec3(1.0,.58,.11),honey=vec3(1.0,.81,.29),white=vec3(1.0,.955,.70);
  vec3 color=mix(coal,scarlet,1.0-smoothstep(.02-aa,.16+aa,field));
  color=mix(color,amber,1.0-smoothstep(-.13-aa,-.03+aa,field));
  color=mix(color,honey,1.0-smoothstep(-.26-aa,-.19+aa,field));
  // Curling lashes of incandescent liquid crawl across each swelling lobe.
  float crease=min(abs(a+.085),min(abs(b+.070),min(abs(c+.072),abs(d+.090))));
  float yaw=q.x*.49+q.y*.73;
  float curl=(1.0-smoothstep(.010,.045+aa,crease))*(.67+.32*sin(4.1*yaw+1.0));
  color=mix(color,white,curl);
  // Fragmented scoria pieces at the perimeter catch light on one edge.
  float wave=sin(q.x*14.2+2.0*sin(6.1*q.y))*cos(10.3*q.y-3.9*q.x);
  float crust=smoothstep(.51,.77,r)*smoothstep(.15-aa,.34+aa,wave);
  color=mix(color,vec3(.39,.17,.18),crust*.9);
  color=mix(color,amber,.79*smoothstep(.60,.82,r)*(1.0-smoothstep(.02,.13+aa,abs(wave-.19))));
  return vec4(color*color,ink.a);
}
vec4 giFireFold(vec2 p,vec4 ink,float aa){
  float u=p.y*.5+.5;
  float curl=sin(5.6*p.x+1.9*sin(3.1*p.y+spellTime*3.0)+1.7*p.y);
  float smaller=sin(8.8*p.x-2.6*p.y+spellTime*2.0);
  float boundary=.27+.18*curl+.065*smaller;
  vec3 rgb=mix(vec3(.65,.19,.20),vec3(.98,.33,.10),smoothstep(boundary-.22-aa,boundary-.16+aa,u));
  rgb=mix(rgb,vec3(1.0,.65,.18),smoothstep(boundary+.05-aa,boundary+.13+aa,u));
  rgb=mix(rgb,vec3(1.0,.89,.49),smoothstep(boundary+.38-aa,boundary+.45+aa,u));
  float line=(1.0-smoothstep(.014,.048+aa,abs(u-boundary-.37)))*smoothstep(-.92,-.5,p.x);
  rgb=mix(rgb,vec3(1.0,.98,.81),line*.85);
  return vec4(rgb*rgb,ink.a);
}
vec4 spellInk(vec2 uv,float mode,vec4 ink){
  // Fixed-size texels keep the artwork stable as the camera zooms. At small
  // screen sizes derivative-based coverage keeps the silhouette antialiased.
  float aa=clamp(max(fwidth(uv.x),fwidth(uv.y))*0.48,0.012,0.13);
  vec2 p=mix(uv,(floor(uv*20.0)+0.5)/20.0,0.46);
  float f=mod(floor(spellTime*9.0)+floor(fract(mode)*32.0+0.01),8.0)*0.78539816;
  if(mode<4.5)return giFlame(p,ink,f,aa);
  if(mode<5.5)return giStorm(p,ink,f,aa);
  if(mode<6.5)return giIce(p,ink,f,aa);
  if(mode<7.5)return giPressure(p,ink,f,aa);
  if(mode<8.5)return giFeather(p,ink,f,aa);
  if(mode<9.5)return giEcho(p,ink,f,aa);
  if(mode<10.5)return giWater(p,ink,f,aa);
  if(mode<11.5)return giFurnace(p,ink,aa);
  return giFireFold(p,ink,aa);
}`;
