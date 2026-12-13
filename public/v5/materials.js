export const vertex = `#version 300 es
in vec4 pos;
in vec2 coord;
in vec2 reference;
out vec2 restMap;
out vec2 uv;
out vec2 st;
uniform vec4 view;
uniform vec2 turn;
uniform float roll;
uniform float shell;
void main(){
 // Recess the dyed underside along the same rotated depth axis as the
 // front mesh. At the roots and very ends the two skins meet.
 vec2 p=pos.xy;
 if(shell>0.){
   float yaw=.64*turn.x,a=.455*.58*turn.y,b=.455*.42*turn.y;
   vec2 axis=vec2(cos(a)*sin(yaw),sin(a)*cos(b)+cos(a)*cos(yaw)*sin(b));
   float r=roll*.385;
   float span=smoothstep(.08,.54,coord.y)*(1.-smoothstep(.70,.995,coord.y));
   p-=shell*span*mat2(cos(r),sin(r),-sin(r),cos(r))*axis;
 }
 gl_Position=vec4(p*view.xy+view.zw,0.,1.);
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
uniform float shell;
uniform sampler2D bands;
uniform int lockId;
uniform int under;
uniform float thickness;
uniform int effect;
uniform vec2 turn;
uniform sampler2D normalField;
uniform sampler2D claynormalField;
uniform sampler2D claydepthField;
uniform sampler2D depthField;
uniform vec3 lighting; // screen X, height, strength
uniform float roll;
uniform sampler2D castMap;
uniform vec2 pixel;
uniform float receive;
uniform float joy;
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
 float bank=0., rolloff=0.;
 if(lockId>=0) {
   vec2 point=uv*1254.;
   float row=clamp(point.y-.5,0.,1252.99);
   vec4 sides=mix(texelFetch(bands,ivec2(int(row),lockId),0),
                  texelFetch(bands,ivec2(int(row)+1,lockId),0),fract(row));
   float dx=min(point.x-sides.x,sides.y-point.x);
   float aa=max(.65,.57*fwidth(dx));
   col*=sides.z*smoothstep(-aa,aa,dx);
   bank=clamp((2.*point.x-sides.x-sides.y)/max(1.,sides.y-sides.x),-1.,1.);
   rolloff=sides.w;
 }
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
   col=vec4(mix(skin,vec3(.52,.246,.25),line*.86),1.);
 }else if(effect==2){
   // Submental plane: a soft contact terminator with a cooler reflected rim.
   float a=smoothstep(0.,.15,y)*smoothstep(0.,.42,edge);
   a*=1.-.31*smoothstep(.54,.97,y)-lighting.z*(.18*x*lighting.x+.08*turn.x*x);
   col=solid(mix(vec3(.92,.565,.568),vec3(.99,.825,.805),smoothstep(.02,.55,y)),a);
 }else if(effect==3){
   float a=(1.-smoothstep(.105,.51,y))*(1.-smoothstep(.26,.53,abs(x)));
   col=solid(vec3(.68,.30,.34),a*.40);
 }else if(effect==4){
   float r=length(st*2.-1.);
   float stripes=smoothstep(.83,1.,cos(st.x*55.+st.y*20.));
   float rose=1.-smoothstep(.07,1.,r);
   float intensity=.268+.08*joy+.038*max(0.,turn.y);
   col=solid(mix(vec3(1.,.40,.41),vec3(.98,.52,.57),y),rose*(intensity+stripes*.14));
 }else if(effect==5){
   float distance=y-(.04+x*x*.28);
   float occlusion=.42*(1.-smoothstep(-.02,.36,distance));
   float wetline=exp(-pow(abs(y-(.963-.29*x*x))*65.,2.))*(1.-smoothstep(.16,.68,abs(x)));
   col=solid(vec3(.20,.09,.29),occlusion)+solid(vec3(1.,.94,.96),wetline*.49);
 }else if(effect==6){
   // Remove the painted-in jaw shadow from the old torso. Its replacement is a
   // projected layer clipped to the moving neck.
   float neck=(1.-smoothstep(.071,.102,uv.y))*(1.-smoothstep(.033,.046,abs(uv.x-.5)));
   col.rgb=mix(col.rgb,vec3(.998,.889,.864)*col.a,neck);
 }else if(effect==8){
   vec4 opposite=texture(art,vec2(1.-uv.x,uv.y));
   float cover=1.-smoothstep(.58,.90,y)*(1.-smoothstep(.27,.83,abs(turn.x)));
   col=mix(opposite,col,smoothstep(-.20,.20,turn.x))*cover;
 }else if(effect==41||effect==42){
   vec2 p=uv*vec2(1122.,1402.);
   float split=max(6.,164.-.26*(p.y-820.));
   if((p.y>814.&&p.x<split)!=(effect==42))discard;
 }
 if(effect==51){
   // Taper both ends and retain the central split of the drawn closed lip.
   float antialias=max(.06,fwidth(st.y)*.46);
   float thickness=.071+.045*abs(x);
   float line=(1.-smoothstep(thickness-antialias,thickness+antialias,abs(y-.5)));
   float profile=smoothstep(.0,.10,edge)*(.32+.68*smoothstep(.025,.19,abs(x)));
   col=solid(vec3(.53,.175,.20),clamp(line*profile*.95+col.a*.37,0.,1.));
 }else if(effect==52){
   col=solid(vec3(.78,.29,.29),min(1.,1.38*col.a));
 }
 if(col.a<.018)discard;
 if(surface==6){
   vec2 off=(st-vec2(.5,.49))*2.;
   float glow=max(0.,1.-length((off-vec2(.0,.51))*vec2(1.27,2.05)));
   float rim=1.-smoothstep(.03,.18,abs(length(off)-.80));
   col.rgb*=mix(vec3(.72,.67,.79),vec3(1.0),smoothstep(.08,.55,st.y));
   float lower=smoothstep(.53,.84,st.y);
   col.rgb=mix(col.rgb,vec3(.27,.70,.94)*col.a,.21*lower);
   vec2 caustic=off-vec2(.09*lighting.x,.48);
   float crescent=exp(-100.*pow(abs(length(caustic*vec2(1.,1.3))-.38),2.))*lower;
   col.rgb+=vec3(.08,.09,.07)*col.a*crescent;
   col.rgb+=col.a*(glow*vec3(.064,.048,.023)+rim*vec3(.033,.062,.096));
 }
 if(shade>.5){colorOut=vec4(col.a);return;}
 if(shell>0.){
    colorOut=vec4(col.rgb*vec3(.59,.70,.84),col.a)*alpha*smoothstep(.0,.35,length(turn))*smoothstep(.0,1.0,shell);
    return;
 }
 if(surface!=0&&(lighting.z>0.||debugPass>0)){
   col.rgb=relight(col.rgb/col.a)*col.a;
 }
 if(lockId>0 && debugPass==0){
    // Directional sheen across the bevel, independent of the painted shine.
    float edge=smoothstep(.55,1.,abs(bank));
    float sheen=exp(-12.*pow(abs(bank-.42*lighting.x+.33*turn.x),2.));
    float tone=.034*sheen-.060*edge+.021*bank*(lighting.x-turn.x);
    col.rgb=clamp(col.rgb+vec3(1.,.88,.58)*tone*rolloff*lighting.z*thickness*col.a,vec3(0.),vec3(col.a));
 }
 if(under>0 && thickness>0. && debugPass==0) {
    vec2 uvScreen=gl_FragCoord.xy*.5/vec2(textureSize(castMap,0));
    vec2 shift=pixel*vec2(-lighting.x*lighting.z*8.-turn.x*5.,-7.+3.*turn.y);
    vec3 nearMask=textureLod(castMap,uvScreen-.5*shift,.26).rgb;
    vec3 farMask=textureLod(castMap,uvScreen-shift,1.12).rgb;
    float contact=.53*nearMask[under-1]+.47*farMask[under-1];
    col.rgb*=1.-vec3(.147,.104,.055)*contact*thickness;
 }
 if(receive>0.){
   vec2 texel=1./vec2(textureSize(castMap,0));
   vec2 screen=gl_FragCoord.xy*texel*.5;
   vec2 delta=pixel*vec2(-lighting.z*lighting.x*13.+turn.x*3.,-(10.+turn.y*3.+lighting.z*lighting.y*6.));
   float nearShadow=textureLod(castMap,screen-delta*.56,.4).a;
   float farShadow=textureLod(castMap,screen-delta,1.72).a;
   float contact=receive*(.082*nearShadow+.151*farShadow);
   col.rgb*=mix(vec3(1.),vec3(.75,.36,.43),contact);
 }
 colorOut=col*alpha*smoothstep(.012,.060,col.a);
}`
