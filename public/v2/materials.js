export const vertex = `#version 300 es
in vec4 pos;
in vec2 coord;
out vec2 uv;
out vec2 st;
uniform vec4 view;
void main(){
 gl_Position=vec4(pos.xy*view.xy+view.zw,0.,1.);
 uv=pos.zw;
 st=coord;
}`
export const fragment = `#version 300 es
precision highp float;
in vec2 uv;
in vec2 st;
out vec4 colorOut;
uniform sampler2D art;
uniform float alpha;
uniform float shade;
uniform int effect;
uniform vec2 turn;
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
   float a=smoothstep(0.,.07,y)*smoothstep(0.,.36,edge);
   col=solid(mix(vec3(.93,.59,.58),vec3(.995,.80,.77),smoothstep(.04,.57,y)),a);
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
 }else if(effect>=31&&effect<=35){
   // Follow the negative spaces between the original individual locks.
   vec2 p=uv*1254.;
   float a=390.+max(0.,p.y-732.)*.33;
   float b=447.+max(0.,p.y-657.)*.27;
   float c=784.-max(0.,p.y-650.)*.18;
   float d=mix(837.+max(0.,p.y-690.)*.15,826.,smoothstep(866.,972.,p.y));
   int strand=p.x<a?31:p.x<b?33:p.x<c?35:p.x<d?34:32;
   if(strand!=effect)discard;
 }else if(effect==41||effect==42){
   vec2 p=uv*vec2(1122.,1402.);
   float split=max(6.,164.-.26*(p.y-820.));
   if((p.y>814.&&p.x<split)!=(effect==42))discard;
 }
 if(col.a<.018)discard;
 if(shade>0.)col.rgb=vec3(.58,.22,.32)*col.a;
 colorOut=col*alpha*smoothstep(.012,.060,col.a);
}`
