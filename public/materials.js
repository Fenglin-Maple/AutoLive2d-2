import {crestCrop} from './crest.js'
import {locks} from './fringe.js'
import { rootRow, forkRow } from './sidelock.js'
import {radiance} from './radiance.js'
import { atlasHeight } from './wardrobe.js'
export const vertex = `#version 300 es
in vec4 pos;
in vec2 coord;
in vec2 reference;
out vec2 restMap;
out vec2 tangents;
uniform vec2 rimSlope[81];
out vec2 modelPoint;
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
 modelPoint=p;
 uv=pos.zw;
 st=coord;
 restMap=reference;
 tangents=rimSlope[int(clamp(floor(coord.y*80.+.5),0.,80.))];
}`
export const fragment = `#version 300 es
precision highp float;
in vec2 uv;
in vec2 st;
in vec2 restMap;
in vec2 modelPoint;
uniform vec3 bridge;
uniform vec4 orbital;
uniform int eyePass;
uniform float pinSlide;
uniform vec4 articulation;
uniform float depthCue;
uniform vec2 contourCue;
uniform float rearVolume;
uniform vec2 expressionLight;
uniform bool skinShadows;
uniform vec2 gaze;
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
uniform sampler2D lockDepth;
uniform vec3 layer; // depth, arch, signed crossing family
uniform float rootArc;
uniform float whorlGain;
uniform float sideRelief;
uniform vec2 templeGuard; // lock priority, turn-dependent ink emphasis
uniform vec2 bowTurn;
uniform float templeFill;
uniform vec4 hairStyle; // occlusion, glints, show seams, section depth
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
${radiance}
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
  // Surface normal at the swept parting, feathered across the real
  // transition into the bangs. Match the rest of the hair when centered.
  if(rootArc>0. && hairStyle.y>0.){
    vec2 xy=uv*vec2(750.,719.)-vec2(375.,2.);
    float t=clamp(xy.y/275.,0.,1.);
    float s=t*t*(3.-2.*t);
    float radius=154.+46.*s;
    float q=xy.x/radius;
    float seam=97.+.0043*xy.x*xy.x+14.*exp(-pow(abs(xy.x/19.),2.));
    float outer=1./(1.+pow(abs(xy.x/(183.+57.*s)),6.));
    float cap=1.-smoothstep(-14.,31.,xy.y-seam);
    float useArc=rootArc*smoothstep(.015,.94,abs(turn.x))*outer*(1.-smoothstep(145.,310.,xy.y));
    float derivative=252./radius*q*pow(1.+q*q,-1.5);
    vec3 rounded=spin(normalize(vec3(.002*xy.x+derivative,1.45-.0046*xy.y,1.)),1.);
    float light=dot(rounded,L);
    float value=.092*(smoothstep(-.30,.90,light)-.70)
                +.062*pow(max(0.,dot(rounded,H)),19.);
    float ridge=exp(-pow(abs((xy.y-seam+24.)/32.),2.));
    result+=vec3(.91,.98,1.)*value*useArc*(.3+.7*cap);
    result-=vec3(.050,.032,.012)*useArc*ridge*cap;
    n=normalize(mix(n,rounded,.52*useArc*cap));
  }
  // The two banks curve into a narrow trough on either side of the part.
  // Work in atlas space so the trough follows the same triangle as the ink.
  if(whorlGain>0. && lockId==0 && debugPass==0){
    vec2 xy=uv*vec2(750.,719.)-vec2(375.,2.);
    float t=smoothstep(30.,108.,xy.y);
    float offset=xy.x-mix(10.,3.,t);
    float r=abs(offset);
    float crest=exp(-pow((r/88.),2.))*(1.-smoothstep(81.,111.,xy.y));
    float visible=whorlGain*smoothstep(.00,.96,length(turn))*crest;
    float trough=exp(-pow(r/6.,2.))*smoothstep(19.,41.,xy.y);
    float slope=.010*offset-.85*tanh(offset/12.)*exp(-pow(r/41.,2.));
    vec3 normal=spin(vec3(slope,1.27-.007*xy.y,.75),1.);
    float gain=.126*(smoothstep(-.49,.91,dot(normal,L))-.65);
    float glint=hairStyle.y*.094*pow(max(0.,dot(normal,H)),15.);
    result+=visible*(vec3(.94,.99,1.)*(gain+glint)-vec3(.172,.121,.062)*trough);
    n=normalize(mix(n,normal,.6*visible));
  }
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
  vec3 legacy=vec3(.02,.070,.075)*(key-.87);
  vec3 shading=portraitShade(L,V,spin(cn,.62),registered,legacy);
  if(debugPass==3)return shading;
  result+=shading;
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
 vec2 texUV=effect==89?(uv*1254.-vec2(${crestCrop[0]}.,0.))/vec2(${crestCrop[2]}.,${crestCrop[3]}.):uv;
 vec4 col=texture(art,texUV);
 float bank=0., rolloff=0.,halfWidth=0.,templeBody=0.;
 float alongLock=clamp((uv.y*1254.-${rootRow}.)/${forkRow-rootRow}.,0.,1.);
 float archWeight=4.*alongLock*(1.-alongLock);
 float relief=sideRelief*archWeight*archWeight;
 vec2 across=vec2(1.,0.);
 if(lockId>=0) {
   vec2 point=uv*1254.;
   float row=clamp(point.y-.5,0.,1252.99);
   vec4 sides=mix(texelFetch(bands,ivec2(int(row),lockId),0),
                  texelFetch(bands,ivec2(int(row)+1,lockId),0),fract(row));
   // Transfer the painted arc to the moving curl. Continue the underlying
   // color across its former footprint using samples NORMAL to the stroke,
   // not a horizontal smear which would widen as the tip turns sideways.
   int arcIndex=textureSize(bands,0).y-1;
   if(hairStyle.w>0.&&(lockId==arcIndex-1||abs(layer.z)==3.||layer.z==-2.)){
      vec4 arc=mix(texelFetch(bands,ivec2(int(row),arcIndex),0),
                   texelFetch(bands,ivec2(int(row)+1,arcIndex),0),fract(row));
      if(lockId==arcIndex-1)sides.xy=mix(sides.xy,arc.xy,hairStyle.w);
      else if(shade<.5&&debugPass==0){
        float width=.5*(arc.y-arc.x)*arc.z;
        float d=(point.x-.5*(arc.x+arc.y))*arc.z;
        float coverInk=(1.-smoothstep(width,width+6.,abs(d)))
                 *smoothstep(325.,471.,point.y)*(1.-smoothstep(770.,781.,point.y));
        if(coverInk>.001){
          vec2 mid=uv-arc.zw*(d/1254.);
          vec2 offset=arc.zw*((width+10.)/1254.);
          vec4 a=textureLod(art,mid-offset,3.1),b=textureLod(art,mid+offset,3.1);
          vec3 fill=mix(a.rgb,b.rgb,smoothstep(-width-5.,width+5.,d));
          col.rgb=mix(col.rgb,fill*col.a,coverInk*hairStyle.w*smoothstep(.92,1.,min(a.a,b.a)));
        }
      }
   }
   // The base and wing carry some of the same painted strands. Retreat
   // the hidden copy with the *interpolated* wing edge in all passes.
   float air=orbital.w<0.?bowTurn.x:bowTurn.y;
   if(layer.z==-1. && air>0.){
      int id=orbital.w<0.?${locks.wingL.index}:${locks.wingR.index};
      vec2 band=mix(texelFetch(bands,ivec2(int(row),id),0).xy,
                    texelFetch(bands,ivec2(int(row)+1,id),0).xy,fract(row));
      float reach=smoothstep(.01,.57,air)*smoothstep(258.,537.,point.y);
      // Keep the base under the moving wing down to the brow.
      // Taper back to the original separation over the last lash.
      reach*=1.-templeFill*(1.-smoothstep(855.,961.,point.y));
      if(orbital.w<0.)sides.x=mix(sides.x,band.y-11.,reach);
      else sides.y=mix(sides.y,band.x+11.,reach);
   }
   // The front arch and its backing reuse the same brush. Their
   // separate bank coordinates must not turn this outline translucent.
   if(layer.z==1. && templeGuard.x>0.){
     float ribbon=smoothstep(229.,325.,point.y)*(1.-smoothstep(917.,968.,point.y));
     templeBody=templeGuard.x*ribbon;
     float inkWeight=templeBody*templeGuard.y;
     float guard=inkWeight*(1.-smoothstep(444.,719.,point.y));
     if(orbital.w>0.)sides.x-=guard*3.3;
     else sides.y+=guard*1.7;
     if(debugPass==0&&shade<.5&&shell==0.){
        vec4 sharp=texture(art,uv,-.56);
        vec4 soft=textureLod(art,uv,3.3);
        float body=inkWeight*smoothstep(.9,1.,min(soft.a,sharp.a));
        vec3 ink=max(vec3(0.),soft.rgb-sharp.rgb);
        col.rgb=mix(col.rgb,clamp(sharp.rgb-.25*ink,vec3(0.),vec3(col.a)),body);
     }
   }
   float dx=min(point.x-sides.x,sides.y-point.x);
   float aa=max(.65,.57*fwidth(dx));
   col*=sides.z*smoothstep(-aa,aa,dx);
   if(layer.z==-1.&&air>0.&&shade<.5&&shell==0.&&debugPass==0){
     float edge=orbital.w<0.?point.x-sides.x:sides.y-point.x;
     float shadow=exp(-max(0.,edge)/11.)+.56*(1.-smoothstep(.4,3.1,edge));
     col.rgb*=1.-air*smoothstep(335.,567.,point.y)*vec3(.20,.125,.044)*shadow;
   }
   bank=clamp((2.*point.x-sides.x-sides.y)/max(1.,sides.y-sides.x),-1.,1.);
   rolloff=sides.w;
   halfWidth=max(0.,sides.y-sides.x)*(375./1254.);
   // The gradient of the actual bank coordinate follows the ink seam,
   // including roll, flutter, and the user's 5x5 cage.
   vec2 grad=vec2(dFdx(bank),dFdy(bank));
   across=grad/max(.00001,length(grad));
 }
 // Camera depth of the section relative to its local overlap group.
 // Frontmost support wins only where the two projected masks intersect.
 if(layer.z!=0.&&hairStyle.x>0.) {
   float yaw=.64*turn.x;
   float crown=min(halfWidth*.31,1.45*layer.y)*(1.-bank*bank)*(1.-bank*bank);
   float depth=cos(yaw)*(layer.x+crown)+sin(yaw)*bank*min(98.,halfWidth)*.78;
   // On the buried side the rounded forehead strand can cross the
   // thin edge. Use the same depth correction in the rim and color passes.
   if(abs(layer.z)==1. && relief>0.) {
     float lateral=clamp(.74*(1.+orbital.w*bank),0.,1.);
     float mound=sin(3.14159*lateral);
     float near=clamp(-turn.x*orbital.w,0.,1.);
     depth+=relief*(layer.z>0.?((5.+10.*near)*mound*mound+7.*near):3.);
   }
   int ch=int(abs(layer.z)) - 1;
   if(shade>1.5){
     float feather=1.-smoothstep(.80,1.,abs(bank));
     float value=(.5+(depth-18.*(1.-feather))/224.)*smoothstep(.25,.95,col.a);
     colorOut=vec4(ch==0?value:0.,ch==1?value:0.,ch==2?value:0.,0.);
     return;
   }
   if(layer.z>0.&&shade<.5){
     float behind=(texture(lockDepth,gl_FragCoord.xy*.5/vec2(textureSize(lockDepth,0)))[ch]-.5)*224.;
     float hide=smoothstep(-2.,14.,behind-depth);
     float cover=rolloff*hairStyle.x*hide*(1.-templeBody);
     if(hairStyle.z>0.)col.rgb=mix(col.rgb,col.a*vec3(.99,.12,.39),cover);
     else col*=1.-cover;
   }
 }
 if(shell<0.){
   if(col.a<.08||st.y<.04)discard;
   // A strand edge participates in the same local depth test as its
   // front. Avoid an orphaned stroke when the other lock comes forward.
   float tip=smoothstep(.04,2.8,st.y);
   float a=alpha*tip*.84*smoothstep(.025,.61,length(turn));
   if(layer.z==1. && relief>0.) a*=1.-.93*relief*smoothstep(.6,1.,st.x);
   vec3 cool=mix(vec3(.91,.95,.99),vec3(.69,.78,.92),st.x);
   vec3 rim=mix(col.rgb,col.a*vec3(.59,.74,.91),.35);
   if(layer.z==1. && templeBody>0.) {
     // The wall should take its tint from inside the lock. Sampling
     // alternating ink and fill at adjacent edge rows creates stripes.
     vec4 fill=textureLod(art,uv+vec2(orbital.w*8./1254.,0.),2.7);
     vec3 paint=fill.rgb/max(.01,fill.a);
     rim=mix(rim,col.a*paint,templeBody*templeGuard.y*smoothstep(.6,.96,fill.a));
   }
   colorOut=vec4(rim*cool,col.a)*a;
   return;
 }
 float edge=min(st.x,1.-st.x);
 float x=st.x*2.-1.;
 float y=st.y;
 if(effect>=85 && effect<=88){
   // A slightly darker return surface under the original forelocks.
   float edge=smoothstep(.12,.94,st.y);
   float tone=effect==85?.054:effect==86?.077:.02;
   col.rgb*=1.-tone*vec3(1.,.77,.37)*(.54+.46*edge);
   // The forelock union is already in camera coordinates. Reuse it
   // for a contact shadow over the curved underlayer.
   if(effect==85||effect==86){
     vec2 at=gl_FragCoord.xy*.5/vec2(textureSize(castMap,0));
     vec2 away=pixel*vec2(-lighting.x*lighting.z*10.-turn.x*4.,-9.);
     float contact=textureLod(castMap,at-away,1.9).a;
     col.rgb*=1.-contact*vec3(.12,.074,.034)*lighting.z;
     if(sideRelief>0. && debugPass==0){
       vec2 outward=orbital.w*vec2(cos(.385*roll),-sin(.385*roll));
       float occlusion=textureLod(castMap,at-outward*pixel*11.,1.75).g;
       col.rgb*=1.-occlusion*sideRelief*lighting.z*vec3(.19,.14,.08);
     }
   }
   if(effect==88)col.rgb=mix(col.rgb,vec3(.98,.19,.40)*col.a,.81);
 }else if(effect==1){
   // Roll the visible scalp behind the temple above the exposed ear.
   // The hair behind the skin supplies the pixels revealed through the locks.
   float recession=rearVolume*(1.-smoothstep(.51,.611,y))*(1.-smoothstep(.27,.94,abs(turn.y)));
   if(-sign(turn.x)*x>1.-.199*recession)discard;
   // A clean region of the actual face texture supplies the base skin.
   // Geometry, graded rim and key light follow the projected hull.
   vec3 skin=col.rgb/max(.01,col.a);
   skin+=vec3(.023,.016,.004);
   float rim=1.-smoothstep(.0,.18,edge);
   float light=clamp(.12+.7*max(0.,-turn.x*x)+.23*turn.y,0.,1.);
   if(skinShadows)skin=mix(skin,vec3(.94,.55,.51),rim*(.10+.29*light));
   float dist=min(edge/max(.0001,fwidth(st.x)),min(y,1.-y)/max(.0001,fwidth(st.y)));
   float line=1.-smoothstep(.43,1.88,dist);
   // Soften the line where the ear meets the lifted cheek, leaving
   // the external silhouette and the lower jaw ink intact.
   float nearSide=smoothstep(.36,.94,-turn.x*x);
   float join=min(1.,contourCue.x)*nearSide*smoothstep(.21,.95,-turn.y)*(1.-smoothstep(.02,.074,abs(y-.647)));
   float cheek=min(1.,contourCue.y)*nearSide*smoothstep(.16,.96,turn.y)*exp(-pow(abs(y-.78)*16.,2.));
   if(skinShadows)skin+=cheek*(vec3(.014,.022,.013)*(1.-smoothstep(.04,.29,abs(x+.64*turn.x)))
            -vec3(.006,.045,.029)*rim);
   col=vec4(mix(skin,vec3(.52,.246,.25),line*(.86-.58*join)),1.);
 }else if(effect==2){
   // Submental plane: a soft contact terminator with a cooler reflected rim.
   float a=smoothstep(0.,.15,y)*smoothstep(0.,.42,edge);
   a*=1.-.31*smoothstep(.54,.97,y)-lighting.z*(.18*x*lighting.x+.08*turn.x*x);
   col=solid(mix(vec3(.92,.565,.568),vec3(.99,.825,.805),smoothstep(.02,.55,y)),a);
 }else if(effect==3){
   float a=(1.-smoothstep(.10,.61,y))*(1.-smoothstep(.27,.55,abs(x)));
   a*=smoothstep(.0,.065,y);
   col=solid(vec3(.73,.337,.365),a*.385);
 }else if(effect==4){
   float r=length(st*2.-1.);
   float stripes=smoothstep(.83,1.,cos(st.x*55.+st.y*20.));
   float rose=1.-smoothstep(.07,1.,r);
   float glow=orbital.w<0.?expressionLight.x:expressionLight.y;
   float intensity=.242+.086*glow+.07*joy+.038*max(0.,turn.y)+.092*orbital.z;
   col=solid(mix(vec3(1.,.40,.41),vec3(.98,.52,.57),y),rose*(intensity+stripes*(.14+.056*glow)));
 }else if(effect==5){
   float distance=y-(.04+x*x*.28);
   float occlusion=.42*(1.-smoothstep(-.02,.36,distance));
   float wetline=exp(-pow(abs(y-(.963-.29*x*x))*65.,2.))*(1.-smoothstep(.16,.68,abs(x)));
   col=solid(vec3(.20,.09,.29),occlusion)+solid(vec3(1.,.94,.96),wetline*.49);
 }else if(effect==60){
   // Soft orbital recess fades near the raised cheek.
   float r=length(vec2(x*1.02,(y-.39+.13*x*x)*2.25));
   float fall=(1.-smoothstep(.08,1.,r))*smoothstep(.03,.23,y);
   col=solid(vec3(.87,.42,.45),fall*(.105+.040*turn.x*orbital.w)*depthCue);
 }else if(effect==61){
   // A small side plane under the moving highlight. Keep the front stylized.
   vec2 q=vec2(x*48.,(y-.677)*161.);
   float yaw=min(1.,abs(turn.x)),up=max(0.,-turn.y);
   float z=turn.x;
   float h=smoothstep(-59.,-15.,q.y)*(1.-smoothstep(.0,9.,q.y));
   float curve=z*(1.-exp(-abs(q.y)*.045))*10.;
   vec2 actual=rotation(-roll*.385)*(modelPoint-bridge.xy);
   vec2 guide=nasalAxis(actual,rotation(-roll*.385));
   curve=mix(curve,-guide.x,min(1.,portrait.x)*.78);
   vec2 lightDir=rotation(.385*roll)*lighting.xy;
   float wall=exp(-pow(abs((q.x+curve+z*6.)/(6.+.2*max(0.,-q.y))),2.))*h;
   float side=1.-smoothstep(-1.,2.,q.x*sign(z)+curve*sign(z)-2.);
   float base=length(vec2((q.x+z*6.+lighting.x*2.)/(14.+5.*yaw),(q.y-8.+up*3.)/8.));
   float nostril=exp(-pow(abs((q.y-7.+.11*q.x*z)/2.8),2.))*exp(-pow(abs((q.x+z*4.)/8.),2.));
   float tint=.135*yaw*wall*side+.147*(.37+.57*yaw+.28*up)*exp(-base*base)+.071*nostril;
   float plane=portrait.x*(1.-smoothstep(.22,.96,guide.y))*h;
   float glancing=exp(-pow(abs((q.x+curve-z*1.5)/2.9),2.));
   float split=clamp(.5+.65*z*lightDir.x*lighting.z*portrait.y,0.,1.);
   tint+=.084*wall*plane*(.53+split);
   vec3 ink=mix(vec3(.86,.34,.34),vec3(1.,.98,.94),glancing*plane*(1.-split)*.84);
   col=solid(ink,depthCue*tint);
 }else if(effect==62){
   // Grazing corneal reflection. Center and cutoff respond to gaze.
   vec2 off=(st-.5)*2.;
   off.x+=.08*orbital.w*(lighting.x+.5*gaze.x)+.025*turn.x;
   float r=length(vec2(off.x,off.y-.02*gaze.y));
   float band=exp(-pow(abs((r-.813)*22.),2.));
   float glow=band*smoothstep(.32,.8,off.y)*(.63+.24*cos(off.x*16.));
   float speck=1.-smoothstep(.031,.061,length(off-vec2(.36-.06*gaze.x,.46)));
   float glint=1.-smoothstep(.018,.037,length(off-vec2(-.49,.33+.05*turn.y)));
   col=solid(vec3(.85,.985,1.),min(.86,glow+.67*speck+.79*glint)*min(1.,depthCue));
 }else if(effect==6){
   // Remove the painted-in jaw shadow from the old torso. Its replacement is a
   // projected layer clipped to the moving neck.
   float neck=(1.-smoothstep(.089,.116,uv.y*${atlasHeight}.0/1086.0))*(1.-smoothstep(.033,.046,abs(uv.x-.5)));
   col.rgb=mix(col.rgb,vec3(.998,.889,.864)*col.a,neck);
 }else if(effect==82){
   float soft=textureLod(art,uv,3.0).a;
   float hard=textureLod(art,uv,1.1).a;
   col=solid(vec3(.19,.16,.38),.27*mix(soft,hard,.26));
 }else if(effect==80 || effect==81){
   // Project the source alpha, not the RGB outline, onto stencil receivers.
   float soft=textureLod(art,uv,3.85).a;
   float hard=textureLod(art,uv,1.75).a;
   float a=mix(soft,hard,.36);
   if(effect==80){
     a*=.41*(1.-smoothstep(.23,.78,y));
     col=solid(vec3(.13,.22,.46),a);
   }else{
     a*=.35*smoothstep(.33,.58,y);
     col=solid(vec3(.21,.25,.50),a);
   }
 }else if(effect==8){
   vec4 opposite=texture(art,vec2(1.-uv.x,uv.y));
   float cover=1.-smoothstep(.59,.95,y)*(1.-.27*smoothstep(.25,.90,abs(turn.x)));
   float rear=smoothstep(-.35,.60,-sign(turn.x)*x);
   float fullness=min(1.,rearVolume)*rear*smoothstep(.37,.67,y);
   cover=mix(cover,1.-smoothstep(.76,.96,y),fullness*.84);
   col=mix(opposite,col,smoothstep(-.20,.20,turn.x))*cover;
   col.rgb*=1.+fullness*(.074-.28*smoothstep(.62,.89,y));
 }else if(effect==9){
   // The root merges into skin. Keep the painted antihelix distinct.
   float outer=orbital.w*x;
   float contact=smoothstep(-.73,-.09,outer+.27*(.6-y));
   float lobe=1.-smoothstep(.65,.94,y)*(1.-smoothstep(-.37,.16,outer));
   col*=contact*lobe;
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
 // Stencil-clipped mouth surfaces share a single upper/lower envelope.
 if(effect==70){
   float r=dot(vec2(x,(y-.46)*2.4),vec2(x,(y-.46)*2.4));
   float opacity=exp(-4.2*r)*(.128+.078*articulation.y);
   col=solid(vec3(.89,.39,.35),opacity);
 }else if(effect==71){
   float inset=.195*(1.-smoothstep(.015,.205,y));
   float side=smoothstep(.43,1.,abs(x))*(.19+.12*turn.x*x);
   float bottom=.065*smoothstep(.76,.98,y);
   col=solid(vec3(.246,.053,.135),clamp(inset+side+bottom,.0,.65)*(.79+.21*articulation.w));
 }else if(effect==72){
   float glint=exp(-pow(abs((y-.73)*8.),2.)-pow(abs((x+.24*lighting.x)*3.5),2.));
   col+=solid(vec3(1.,.86,.84),glint*.68*(1.-col.a));
 }else if(effect==73){
   float r=smoothstep(.18,.89,abs(x))*(.74+.26*turn.x*x);
   col.rgb*=1.-r*vec3(.105,.146,.108);
 }else if(effect==74){
   col.rgb*=1.-(.08+.08*turn.x*x)*smoothstep(.2,.9,abs(x));
 }else if(effect==75){
   col.rgb*=1.-vec3(.095,.128,.10)*smoothstep(.3,1.,abs(x-.19*turn.x));
   col.rgb+=vec3(.046,.025,.021)*col.a;
 }
 if(eyePass>0){
   // Evaluate in the unrolled head frame so the bridge and orbital rim
   // affect lashes, sclera and cornea together even when the head rolls.
   mat2 inverseRoll=rotation(-roll*.385);
   vec2 nr=inverseRoll*(modelPoint-bridge.xy);
   vec2 socket=inverseRoll*(modelPoint-orbital.xy);
   float farTurn=max(.0,turn.x*orbital.w);
   float fade=smoothstep(.37,1.02,farTurn)*bridge.z;
   float crest=(6.8+2.8*max(.0,-turn.y))*exp(-pow(abs((nr.y+8.)/28.),2.));
   crest-=.22*max(0.,-nr.y-26.);
   vec2 profileAxis=nasalAxis(nr,inverseRoll);
   float lipOfNose=orbital.w*profileAxis.x+(9.2+1.4*max(0.,-turn.y))*(1.-.36*profileAxis.y);
   crest=mix(crest,lipOfNose,min(1.,portrait.x)*.84);
   if(eyePass==4)col*=smoothstep(.64,.78,.5+(st.x-.5)*orbital.w);
   if(eyePass==2||eyePass==4)crest-=3.5;
   float horizontal=orbital.w*nr.x;
   float top=(1.-smoothstep(2.,19.,nr.y))*smoothstep(-73.,-34.,nr.y);
   float cut=fade*top*(1.-smoothstep(crest-2.5,crest+2.5,horizontal));
   float penumbra=fade*top*(1.-smoothstep(crest,crest+16.,horizontal));
   float cheek=49.-10.*orbital.z-4.*farTurn-3.*abs(turn.y)
     -.0012*socket.x*socket.x-.13*turn.x*turn.y*socket.x;
   cheek-=portrait.x*farTurn*(3.6+4.2*max(.0,-turn.y))*exp(-pow(abs((socket.x+orbital.w*16.)/53.),2.));
   float lifted=smoothstep(cheek-3.,cheek+3.,socket.y);
   float liftMask=clamp(orbital.z*.91+.30*abs(turn.y)+.32*farTurn,.0,1.);
   col*=1.-clamp(max(cut,lifted*liftMask)*depthCue,0.,1.);
   if(skinShadows)col.rgb*=1.-vec3(.025,.106,.087)*penumbra*depthCue;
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
 if(surface!=0&&(surface!=4||skinShadows||debugPass==3)&&(lighting.z>0.||debugPass>0)){
   col.rgb=relight(col.rgb/col.a)*col.a;
 }
 if(surface==4 && debugPass==3){colorOut=col;return;}
 if(lockId>0 && debugPass==0){
    // Directional sheen across the bevel, independent of the painted shine.
    float edge=smoothstep(.55,1.,abs(bank));
    float sheen=exp(-12.*pow(abs(bank-.42*lighting.x+.33*turn.x),2.));
    float tone=.034*sheen-.060*edge+.021*bank*(lighting.x-turn.x);
    col.rgb=clamp(col.rgb+vec3(1.,.88,.58)*tone*rolloff*lighting.z*thickness*col.a,vec3(0.),vec3(col.a));
 }
 if(lockId>0 && debugPass==0 && hairStyle.y>0.){
    // Anisotropic highlight in the strand frame. The tangent follows
    // the deformed lock, and the highlight travels across its width.
    vec2 tangent=vec2(-across.y,across.x);
    vec2 beam=lighting.xy-.56*vec2(turn.x,-turn.y);
    float mobile=clamp(.53*dot(across,beam)-.25*turn.x,-.84,.84);
    float s=bank-mobile;
    float band=exp(-s*s*23.);
    float along=(uv.y-.418-.069*turn.y+.056*dot(tangent,lighting.xy))/.106;
    float glint=band*exp(-along*along)*(.50+.5*abs(dot(beam,across)));
    float rim=smoothstep(.52,.98,abs(bank));
    float rollLight=.042*bank*dot(across,beam)-.058*rim;
    vec3 tint=vec3(.69,.88,1.)*(.135*glint+.021*band)
             +vec3(.97,.79,.45)*rollLight;
    float fade=rolloff*hairStyle.y*lighting.z*smoothstep(1.,11.,halfWidth);
    col.rgb=clamp(col.rgb+tint*fade*col.a,vec3(0.),vec3(col.a));
 }
 // A rounded bank from the painted seam into the outer side wisps.
 if(layer.z==1. && relief>0. && debugPass==0){
   float q=clamp(.74*(1.+orbital.w*bank),0.,1.);
   vec2 axis=orbital.w*across;
   float aim=dot(axis,lighting.xy)-turn.x*orbital.w*.45;
   float s=q-clamp(.39+.18*aim,.20,.62);
   float bright=hairStyle.y*.095*exp(-35.*s*s);
   float rim=.091*exp(-26.*q*q)+.082*smoothstep(.62,.94,q);
   vec3 tint=vec3(.90,.98,1.)*bright-vec3(1.,.79,.38)*rim;
   col.rgb=clamp(col.rgb+tint*lighting.z*relief*col.a,vec3(0.),vec3(col.a));
 }
 if(under>0 && thickness>0. && debugPass==0) {
    vec2 uvScreen=gl_FragCoord.xy*.5/vec2(textureSize(castMap,0));
    vec2 shift=pixel*vec2(-lighting.x*lighting.z*8.-turn.x*5.,-7.+3.*turn.y);
    vec3 nearMask=textureLod(castMap,uvScreen-.5*shift,.26).rgb;
    vec3 farMask=textureLod(castMap,uvScreen-shift,1.12).rgb;
    float contact=.53*nearMask[under-1]+.47*farMask[under-1];
    if(relief>0. && layer.z==-1.){
      // G contains the foreground sidelocks alone. Cast inward across
      // the actual moving contour, including roll and manual cage edits.
      vec2 toward=orbital.w*vec2(cos(.385*roll),-sin(.385*roll));
      vec2 along=pixel*(toward*(12.+3.*turn.x*orbital.w)+vec2(0.,6.));
      float ao=.56*textureLod(castMap,uvScreen+along*.49,.98).g
              +.44*textureLod(castMap,uvScreen+along,2.0).g;
      col.rgb*=1.-relief*lighting.z*ao*vec3(.226,.159,.075);
    }
    // The old casting channel can also belong to the lock this
    // surface just passed. Release that shadow across the near bank.
    float reveal=layer.z<0.?hairStyle.x*rolloff*smoothstep(-.18,.52,bank*turn.x):0.;
    col.rgb*=1.-vec3(.147,.104,.055)*contact*thickness*(1.-.88*reveal);
 }
 if(pinSlide>0.) {
   // Only the portion that intersects foreground hair passes behind it.
   // Sweep the hair silhouette inward in head coordinates instead of
   // dissolving the whole ornament while it remains visible in profile.
   vec2 screen=gl_FragCoord.xy*.5/vec2(textureSize(castMap,0));
   vec2 left=vec2(-cos(.385*roll),sin(.385*roll));
   vec2 shift=left*pixel*185.*(1.-pinSlide);
   float edgeNow=textureLod(castMap,screen,0.).a;
   float advancing=textureLod(castMap,screen+shift,.45).a;
   float cover=min(edgeNow,advancing)*smoothstep(0.,.14,pinSlide);
   col*=1.-cover;
 }
 if(receive>0.){
   vec2 texel=1./vec2(textureSize(castMap,0));
   vec2 screen=gl_FragCoord.xy*texel*.5;
   vec2 delta=pixel*vec2(-lighting.z*lighting.x*13.+turn.x*3.,-(10.+turn.y*3.+lighting.z*lighting.y*6.));
   float nearShadow=textureLod(castMap,screen-delta*.56,.4).a;
   float farShadow=textureLod(castMap,screen-delta,1.72).a;
   float occlusion=textureLod(castMap,screen,.5).a;
   float side=turn.x*orbital.w;
   if(eyePass==3){
     // Thin fibers transmit a trace of the brow, denser roots obscure it.
     float core=textureLod(castMap,screen,2.55).a;
     col*=1.-clamp(occlusion*(.19+.46*core+.32*max(.0,side))*depthCue,0.,1.);
   }
   float contact=skinShadows?receive*(.082*nearShadow+.151*farShadow):0.;
   if(eyePass==1&&skinShadows)contact+=depthCue*(.12+.09*max(0.,side))*nearShadow;
   col.rgb*=mix(vec3(1.),vec3(.75,.36,.43),contact);
 }
 colorOut=col*alpha*smoothstep(.012,.060,col.a);
}`
