// Camera looks down and forward. World Y is up. Positive Z points toward the viewer.
const camera = `
uniform vec4 view; // camera x,z, focal length in world units, aspect
uniform vec2 framing, yaw;
vec4 project(vec3 p) {
  p.xz = mat2(yaw.x,yaw.y,-yaw.y,yaw.x)*(p.xz-view.xy);
  float depth = view.z - dot(p.yz, vec2(.8,.6));
  return vec4(p.x*framing.x, (.6*p.y-.8*p.z)*framing.x*view.w+framing.y*depth,
    depth*1.003-.64,depth);
}`;

export const planetVertex = `
attribute vec3 position;
${camera}
uniform vec4 body;
uniform mediump vec4 orbit; // spin, tilt, seed, material
uniform mediump vec4 sink; // attraction target, distortion, ring?
varying mediump vec3 normal, local;
varying mediump float band;
mat2 turn(float a) {
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}
void main(){
  local=position;
  vec3 v=position;
  band=length(v.xz);
  if(orbit.w<.5 && sink.w==0.){
    float rock=sin(dot(v,vec3(7.,2.,4.))+orbit.z*42.)*sin(v.y*6.+v.x*3.);
    v*=.97+.19*rock;
  }
  v.xz=turn(orbit.x)*v.xz;
  if(sink.w>.5) {
    float tear=smoothstep(.19,.65,sink.z);
    v.xz=turn(tear*band*.35)*v.xz;
    v*=1.+tear*(.24*sin(band*71.)+.12);
    v.y+=tear*.32*sin(7.*v.z+band*3.);
  }
  v.yz=turn(-.55)*v.yz;
  v.xy=turn(orbit.y)*v.xy;
  normal=v;
  vec3 p=body.xyz+v*body.w;
  vec2 dir=normalize(sink.xy-body.xz+vec2(.0001));
  float stretch=sink.z*max(0.,.5+.5*dot(dir,v.xz));
  p.xz+=dir*body.w*stretch*stretch*1.5;
  gl_Position=project(p);
}`;

export const planetFragment = `
uniform sampler2D noiseMap;
uniform mediump vec4 orbit;
uniform mediump vec4 sink;
uniform float clock;
varying mediump vec3 normal, local;
varying mediump float band;
float fbm(vec2 p){
  return dot(texture2D(noiseMap,p), vec4(.5,.28,.15,.07));
}
void main(){
  float kind=orbit.w;
  vec3 n=normalize(normal);
  vec3 eye=vec3(0.,.8,.6);
  vec3 light=normalize(vec3(-.76,.53,-.21));
  float facing=clamp(dot(n,eye),0.,1.);
  float diffuse=dot(n,light);
  float rim=pow(1.-facing,3.);
  float seed=orbit.z;
  if(sink.w>.5){
    float t=(band-1.19)/.88;
    float gap=smoothstep(.47,.48,t)*(1.-smoothstep(.54,.55,t));
    float bands=.56+.24*sin(t*33.)+.18*sin(t*212.)+.08*cos(t*127.);
    float alpha=clamp(.46+bands*.62-gap*.88,0.,1.);
    float shadow=smoothstep(.3,1.05,length(cross(normal,light)));
    if(dot(normal,light)>0.)shadow=1.;
    vec3 dust=mix(vec3(.56,.31,.19),vec3(1.,.91,.72),bands);
    if(kind>5.5)dust=vec3(.47,.84,1.);
    gl_FragColor=vec4(dust*(.25+.85*shadow),alpha*(1.-smoothstep(.22,.49,sink.z)));
    return;
  }
  vec2 uv=local.xz*.33+local.y*vec2(.17,.42)+seed*9.;
  float f=fbm(uv);
  float detail=fbm(uv*4.8);
  vec3 albedo, air;
  float sun=0.;
  if(kind<.5){
    albedo=mix(vec3(.25,.39,.62),vec3(.92,.98,1.),f);
    air=vec3(.22,.58,.9);
  } else if(kind<1.5) {
    albedo=mix(vec3(.36,.32,.43),vec3(.96,.85,.70),f*.9+detail*.28);
    air=vec3(.36,.41,.52);
  } else if(kind<2.5) {
    float land=smoothstep(.44,.51,f+.1*(detail-.5));
    vec3 sea=vec3(.02,.25,.68), soil=mix(vec3(.04,.63,.49),vec3(.56,.73,.37),detail);
    if(seed<.23){sea=vec3(.41,.09,.14);soil=vec3(1.,.48,.16);}
    else if(seed>.69){sea=vec3(.09,.10,.55);soil=vec3(.88,.32,.90);}
    albedo=mix(sea,soil,land);
    float clouds=fbm(uv*1.78+vec2(clock*.003,.05*sin(local.y*12.)));
    albedo=mix(albedo,vec3(.97,1.,1.),smoothstep(.51,.72,clouds));
    air=seed<.23?vec3(1.,.38,.13):vec3(.13,.75,1.);
  } else if(kind<3.5){
    float lat=local.y+.08*(f-.5)+.02*sin(local.z*8.);
    float v=.51+.25*sin(lat*24.)+.13*sin(lat*65.)+.07*sin(lat*180.)+.11*detail;
    albedo=mix(vec3(.52,.21,.12),vec3(1.,.92,.71),v);
    if(seed>.64) albedo=mix(vec3(.14,.23,.58),vec3(.77,.94,1.),v);
    air=vec3(.61,.36,.19);
  } else {
    float flares=fbm(uv*1.8+vec2(clock*.016,f*.14));
    float heat=clamp(flares*1.3+detail*.58-.25,0.,1.);
    albedo=mix(vec3(1.,.15,.014),vec3(1.,.97,.5),heat);
    if(kind>4.5) albedo=mix(vec3(.54,.005,.055),vec3(1.,.29,.10),heat);
    if(kind>5.5) albedo=mix(vec3(.03,.38,1.),vec3(.95,1.,1.),heat);
    air=kind>5.5?vec3(.2,.72,1.):vec3(1.,.15,.02);
    sun=1.;
  }
  float daylight=pow(max(0.,diffuse+.14),.72);
  vec3 shaded=albedo*(.12+1.16*daylight);
  shaded+=air*rim*(.24+max(0.,diffuse)*1.14);
  shaded+=vec3(.13,.15,.25)*max(0.,dot(n,-light))*.53;
  if(kind<.5)shaded+=albedo*.27;
  vec3 result=mix(shaded,albedo+air*rim*.52,sun);
  if(sink.z>.24) {
    float veins=abs(f+.13*detail-.53);
    result+=vec3(1.,.43,.09)*smoothstep(.24,.8,sink.z)*(1.-smoothstep(.004,.036,veins));
  }
  gl_FragColor=vec4(result,1.);
}`;

export const skyFragment = `
uniform sampler2D sky;
uniform vec4 lens;
uniform vec4 drift;
varying mediump vec2 uv;
void main() {
  vec2 p=uv-lens.xy;
  p.y*=lens.w;
  float d=length(p);
  vec2 bend=normalize(p+vec2(.0001))*lens.z*lens.z/max(d,lens.z)*.65;
  bend.y/=lens.w;
  vec2 q=(uv-.5)*.86+.5+drift.xy-bend;
  vec3 c=texture2D(sky,clamp(q,.002,.998)).rgb;
  if(drift.z>.5)c=mix(c,c.bgr*vec3(1.55,.74,.82),.8);
  if(drift.z>1.5)c=vec3(c.b*.69,c.g*1.14,c.r*1.84);
  c*=.65+.33*smoothstep(.13,.7,d);
  gl_FragColor=vec4(c+vec3(.012,.014,.047)+drift.w*vec3(.22,.32,.48),1.);
}`;

export const spriteVertex = `
attribute vec2 position;
${camera}
uniform vec4 body;
varying mediump vec2 coord;
void main(){
  vec4 p=project(body.xyz);
  coord=position;
  p.xy+=position*body.w*framing.x*vec2(1.,view.w);
  gl_Position=p;
}`;

export const glowFragment = `
varying mediump vec2 coord;
uniform vec4 tint;
void main(){
  float d=length(coord);
  float a=pow(max(0.,1.-d),2.)*tint.a;
  gl_FragColor=vec4(tint.rgb*a,a);
}`;

// Warped front and rear arcs of the disk meet at the photon ring.
export const holeFragment = `
varying mediump vec2 coord;
uniform vec4 tint;
uniform float clock;
uniform sampler2D noiseMap;
void main(){
  vec2 p=coord*3.42;
  p=mat2(.975,.222,-.222,.975)*p;
  float r=length(p);
  if(r>3.42)discard;
  float rr=max(.01,r);
  float edge=1.-smoothstep(.92,1.,r);
  float bend=exp(-p.x*p.x*.74);
  float y=p.y-(p.y>0.?1.02:-.69)*bend;
  vec2 disk=vec2(p.x,y*3.65);
  float a=atan(disk.y,disk.x);
  float d=length(disk);
  float v=a*.318+clock*.21;
  float noise=texture2D(noiseMap,vec2(d*.19,v*.4)).g;
  float streak=.61+.21*sin(d*51.+noise*7.+clock*2.)+.18*cos(d*93.-a*2.+clock);
  float dust=(1.-smoothstep(1.18,3.28,d))*smoothstep(.21,1.15,d);
  dust*=streak*(1.32-.38*p.x);
  float photon=.045/(abs(r-.986)+.025);
  float shine=exp(-abs(r-1.)*2.5)*.46;
  float band=dust*(1.-edge)+photon+shine;
  vec3 col=tint.rgb*band+vec3(1.,.94,.83)*max(0.,band-.77)*1.75;
  col=mix(col,vec3(.002,.003,.012),edge);
  float alpha=clamp(edge+band*.85,0.,1.);
  gl_FragColor=vec4(col,alpha);
}`;

export const pointVertex = `
attribute vec3 position;
attribute vec4 paint;
${camera}
uniform float resolution;
varying mediump vec3 color;
void main(){
  gl_Position=project(position);
  gl_PointSize=clamp(paint.w*resolution/max(gl_Position.w,.1),1.,32.);
  color=paint.rgb;
}`;

export const pointFragment = `
varying mediump vec3 color;
void main(){
  float d=length(gl_PointCoord-.5)*2.;
  gl_FragColor=vec4(color*max(0.,1.-d*d),1.);
}`;
