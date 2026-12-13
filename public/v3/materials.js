export const vertex = `#version 300 es
in vec4 pos;
in vec2 coord;
in vec2 reference;
out vec2 restMap;
out vec2 uv;
out vec2 st;
uniform vec4 view;
void main(){
 gl_Position=vec4(pos.xy*view.xy+view.zw,0.,1.);
 uv=pos.zw;
 st=coord;
 restMap=reference;
}`
export const fragment = `#version 300 es
precision highp float;
in vec2 uv;
in vec2 st;
in vec2 restMap;
out vec4 colorOut;
uniform sampler2D art;
uniform float alpha;
uniform float shade;
uniform int effect;
uniform vec2 turn;
uniform sampler2D normalField;
uniform sampler2D claynormalField;
uniform sampler2D claydepthField;
uniform sampler2D depthField;
uniform vec3 lighting; // screen X, height, strength
uniform float roll;
uniform int surface;
uniform int debugPass;
mat2 rotation(float t){float c=cos(t),s=sin(t);return mat2(c,s,-s,c);}
vec3 spin(vec3 n,float fraction){
 n.yz=rotation(-turn.y*.455*fraction*.58)*n.yz;
 n.xz=rotation(-turn.x*.64*fraction)*n.xz;
 n.yz=rotation(-turn.y*.455*fraction*.42)*n.yz;
 n.xy=rotation(-roll*.385*fraction)*n.xy;
 return normalize(n);
}
// Keep the original cel-shading and add one bounded, direction-dependent
// contribution. No light is allowed to paint RGB outside the original alpha.
vec3 relight(vec3 paint){
 vec3 L=normalize(vec3(lighting.xy*1.12,.90));
 vec3 V=vec3(0.,0.,1.);
 vec3 H=normalize(L+V);
 vec3 result=paint;
 vec4 whole=textureLod(claynormalField,restMap,2.4);
 vec4 rangeAll=textureLod(claydepthField,restMap,2.4);
 float zAll=clamp(rangeAll.r/max(.003,rangeAll.a),0.,1.);
 vec3 profile=whole.rgb/max(.003,whole.a);
 float registered=smoothstep(.67,.96,min(whole.a,rangeAll.a));
 vec3 baseNormal=normalize(profile*2.-1.);
 if(surface==1){
  vec4 mapped=texture(normalField,uv);
  vec4 range=texture(depthField,uv);
  vec3 raw=mapped.rgb/max(.003,mapped.a);
  float confidence=smoothstep(.60,.98,min(mapped.a,range.a));
  float h=clamp(range.r/max(.003,range.a),0.,1.);
  if(debugPass==1)return vec3(mix(h,zAll,registered));
  if(debugPass==2)return mix(raw,profile,registered);
  vec3 fallback=normalize(vec3((uv.x-.5)*1.7,(.42-uv.y)*1.4,.88));
  // Use the full clay pass for the low frequencies, and a high-pass
  // difference from the registered close-up only for small strand normals.
  vec4 smoothed=textureLod(normalField,uv,4.3);
  vec3 detail=(raw-smoothed.rgb/max(.003,smoothed.a))*2.;
  vec3 broad=mix(fallback,baseNormal,.86*registered);
  vec3 local=normalize(broad+clamp(detail,vec3(-.45),vec3(.45))*.65*confidence);
  h=mix(h,zAll,registered*.85);
  vec3 n=spin(local,.83);
  float key=dot(n,L);
  float light=.113*(smoothstep(-.18,.88,key)-.69);
  float glint=.067*pow(max(dot(n,H),0.),25.)*(.42+.58*h);
  float edge=.048*pow(max(0.,1.-n.z),2.)*smoothstep(-.53,.1,key);
  result+=vec3(1.,.98,.82)*max(0.,light)+vec3(1.04,.9,.44)*min(0.,light)
          +vec3(.76,.92,1.)*(glint+edge)+.041*(h-.69)*confidence;
 }else if(surface==2||surface==3||surface==7){
  vec2 q=surface==7?vec2(uv.x*1.8-.9,.45-uv.y):surface==3?vec2(uv.x*2.-1.,1.-uv.y*2.):vec2(st.x*2.-1.,.6-st.y);
  vec3 n=spin(vec3(.9*q.x,q.y,sqrt(max(.08,1.-dot(q,q)*.88))),surface==3?.28:.46);
  // Coarse normals emphasize the roundness of the long locks. In the
  // occluded back and narrow alpha margins use the analytical surface.
  float w=smoothstep(.57,.78,zAll)*registered;
  if(surface==2)n=normalize(mix(n,spin(baseNormal,.51),w*.27));
  float key=smoothstep(-.31,.93,dot(n,L));
  result+=vec3(.92,.97,.87)*(.097*(key-.61)+.023*pow(max(0.,dot(n,H)),23.));
 }else if(surface==4){
  vec2 q=vec2(st.x*2.-1.-.18*turn.x,cos(st.y*3.14159265)+.18*turn.y);
  vec3 n=spin(vec3(q*.90,sqrt(max(.10,1.-dot(q,q)*.82))),.19);
  // The face moves underneath the bangs, so suppress high frequencies
  // and the hair-covered parts of the neutral reference.
  vec4 coarse=textureLod(claynormalField,restMap,4.35);
  vec3 cn=normalize(coarse.rgb/max(.003,coarse.a)*2.-1.);
  float skin=smoothstep(.53,.69,st.y)*(1.-smoothstep(.49,.91,abs(q.x)));
  n=normalize(mix(n,spin(cn,.62),.48*skin*registered));
  float key=smoothstep(-.38,.74,dot(n,L));
  result+=vec3(.02,.070,.075)*(key-.87);
 }else if(surface==5){
  // Moving reflection on the metal edge of the brooch.
  float stripe=st.x+st.y*.38-.72+.43*turn.x+.24*turn.y-.26*lighting.x;
  result+=vec3(.11,.10,.064)*exp(-stripe*stripe*82.)*smoothstep(.17,.62,paint.r);
 }else if(surface==6){
  float shine=length(st-vec2(.5+.19*L.x,.54-.18*L.y));
  result+=vec3(.052,.084,.113)*exp(-shine*shine*18.)*(.66+.34*L.y);
 }
 return clamp(mix(paint,result,lighting.z),0.,1.);
}
vec4 solid(vec3 color,float a){return vec4(color*a,a);}
void main(){
 vec4 col=texture(art,uv);
 float edge=min(st.x,1.-st.x);
 float x=st.x*2.-1.;
 float y=st.y;
 if(effect==1){
   // A clean region of the actual face texture supplies the base skin.
   // Geometry, graded rim and key light follow the projected hull.
   vec3 skin=col.rgb/max(.01,col.a);
   skin+=vec3(.023,.016,.004);
   float rim=1.-smoothstep(.0,.18,edge);
   float light=clamp(.12+.7*max(0.,-turn.x*x)+.23*turn.y,0.,1.);
   skin=mix(skin,vec3(.94,.55,.51),rim*(.10+.29*light));
   float dist=min(edge/max(.0001,fwidth(st.x)),min(y,1.-y)/max(.0001,fwidth(st.y)));
   float line=1.-smoothstep(.43,1.88,dist);
   col=vec4(mix(skin,vec3(.51,.245,.24),line*.91),1.);
 }else if(effect==2){
   // Submental plane: a soft contact terminator with a cooler reflected rim.
   float a=smoothstep(0.,.097,y)*smoothstep(0.,.36,edge);
   a*=1.-.31*smoothstep(.54,.97,y)-lighting.z*(.18*x*lighting.x+.08*turn.x*x);
   col=solid(mix(vec3(.94,.57,.55),vec3(.995,.83,.805),smoothstep(.02,.55,y)),a);
 }else if(effect==3){
   float a=(1.-smoothstep(.105,.51,y))*(1.-smoothstep(.26,.53,abs(x)));
   col=solid(vec3(.68,.30,.34),a*.40);
 }else if(effect==4){
   float r=length(st*2.-1.);
   float stripes=smoothstep(.83,1.,cos(st.x*55.+st.y*20.));
   col=solid(vec3(.99,.42,.42),(1.-smoothstep(.0,.99,r))*(.22+stripes*.18));
 }else if(effect==5){
   float distance=y-(.04+x*x*.28);
   col=solid(vec3(.16,.07,.21),.27*(1.-smoothstep(-.02,.31,distance)));
 }else if(effect==6){
   // Remove the painted-in jaw shadow from the old torso. Its replacement is a
   // projected layer clipped to the moving neck.
   float neck=(1.-smoothstep(.071,.102,uv.y))*(1.-smoothstep(.033,.046,abs(uv.x-.5)));
   col.rgb=mix(col.rgb,vec3(.998,.889,.864)*col.a,neck);
 }else if(effect==8){
   vec4 opposite=texture(art,vec2(1.-uv.x,uv.y));
   float cover=1.-smoothstep(.58,.90,y)*(1.-smoothstep(.27,.83,abs(turn.x)));
   col=mix(opposite,col,smoothstep(-.20,.20,turn.x))*cover;
 }else if(effect>=31&&effect<=37){
   // Follow the negative spaces between the original individual locks.
   vec2 p=uv*1254.;
   float a=390.+max(0.,p.y-732.)*.33;
   float b=447.+max(0.,p.y-657.)*.27;
   float c=784.-max(0.,p.y-650.)*.18;
   float d=mix(837.+max(0.,p.y-690.)*.15,826.,smoothstep(866.,972.,p.y));
   int strand=p.x<a?31:p.x<b?33:p.x<c?35:p.x<d?34:32;
   if(strand==31 && p.x>=327. && p.x<378. && p.y>=739. && p.y<896.)strand=36;
   if(strand==32 && p.x>844. && p.x<=906. && p.y>=733. && p.y<890.)strand=37;
   if(strand!=effect)discard;
 }else if(effect==41||effect==42){
   vec2 p=uv*vec2(1122.,1402.);
   float split=max(6.,164.-.26*(p.y-820.));
   if((p.y>814.&&p.x<split)!=(effect==42))discard;
 }
 if(col.a<.018)discard;
 if(shade>0.){
   float d=texture(depthField,uv).r;
   col.rgb=vec3(.58,.22,.32)*col.a;
   col*=mix(1.,.64+.44*d,lighting.z);
 }else if(surface!=0&&(lighting.z>0.||debugPass>0)){
   col.rgb=relight(col.rgb/col.a)*col.a;
 }
 colorOut=col*alpha*smoothstep(.012,.060,col.a);
}`
