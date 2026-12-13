// Evaluated in the unrolled head frame (X right, Y down). Surface
// gradients are converted to camera normals (X right, Y up, Z forward).
export const radiance = `
uniform vec4 faceEyes;
uniform vec2 faceMouth;
uniform vec2 rootPoint;
uniform vec2 portrait;
in vec2 tangents;
float blob(vec2 p){
  return exp(-dot(p,p));
}
vec2 slopeOf(vec2 p,vec2 radius,float height){
  vec2 q=p/radius;
  return 2.*height*blob(q)*vec2(q.x,-q.y)/radius;
}
vec2 eyeSlope(vec2 p,float side){
  float farTurn=max(0.,side*turn.x);
  float width=1.-.32*farTurn;
  vec2 center=vec2(-side*(6.+9.*farTurn),67.-10.*farTurn);
  return slopeOf(p,vec2(91.*width,63.),-8.0)
       + slopeOf(p-center,vec2(103.*width,76.),11.5)
       + slopeOf(p+vec2(0.,56.),vec2(87.*width,42.),4.6);
}
// The side of the nose closest to the far lid recedes towards the root
// as one travels up the bridge. Shared by the skin and eye clipping passes.
vec2 nasalAxis(vec2 relative,mat2 local){
  vec2 root=local*(rootPoint-bridge.xy);
  float t=clamp(-relative.y/max(22.,-root.y),0.,1.);
  return vec2(root.x*t*t,t);
}
vec3 portraitShade(vec3 L,vec3 V,vec3 baseNormal,float registered,vec3 legacy){
  mat2 local=rotation(-roll*.385);
  vec2 left=local*(modelPoint-faceEyes.xy);
  vec2 right=local*(modelPoint-faceEyes.zw);
  vec2 nose=local*(modelPoint-bridge.xy);
  vec2 lips=local*(modelPoint-faceMouth);
  vec2 axis=nasalAxis(nose,local);
  vec2 ridge=vec2(nose.x-axis.x,nose.y+24.);
  float u=2.*st.x-1.;
  float h=sqrt(max(.018,1.-u*u));
  // For z = k*w*sqrt(1-u²), w is half width and u=(x-center)/w.
  // Left and right outline derivatives give w' and center'.
  float slope=.5*(tangents.y-tangents.x+u*(tangents.x+tangents.y));
  vec3 N=normalize(vec3(.82*u,.75*slope,h));
  vec2 detail=eyeSlope(left,-1.)+eyeSlope(right,1.);
  detail+=bridge.z*(slopeOf(nose,vec2(26.,22.),4.9)
     +slopeOf(ridge,vec2(24.,53.),5.6));
  detail+=slopeOf(lips,vec2(66.,37.),5.1)
      +slopeOf(lips-vec2(0.,49.),vec2(63.,39.),6.5);
  N.xy+=detail*h;
  N=normalize(N);
  N.xy=rotation(-.385*roll)*N.xy;
  // Only use the clay model to fill in low spatial frequencies. Keep
  // its neutral bangs and painted eye sockets off the jaw.
  float guide=registered*.18*smoothstep(.52,.67,st.y)*(1.-smoothstep(.68,.86,st.y))
    *(1.-smoothstep(.42,.88,abs(u)));
  N=normalize(mix(N,baseNormal,guide));
  if(debugPass==3)return N*.5+.5;
  float key=dot(N,L);
  float diffuse=.68*smoothstep(-.28,.66,key)+.32*smoothstep(.12,.37,key);
  float grazing=pow(max(0.,1.-N.z),2.);
  vec2 lamp=rotation(.385*roll)*L.xy;
  vec2 castDir=vec2(-lamp.x,lamp.y);
  // A small displaced penumbra, tied to the nose tip, and a reflected
  // edge on the far cheek. Both remain beneath the feature layers.
  float noseShadow=bridge.z*blob((nose-castDir*18.-vec2(0.,3.))/vec2(16.,11.));
  float glancing=blob((nose+castDir*9.)/vec2(11.,14.))*bridge.z;
  float bloom=blob((lips-vec2(0.,21.))/vec2(40.,11.));
  float spec=pow(max(dot(N,normalize(L+V)),0.),19.);
  vec3 reflected=vec3(.028,.039,.051)*grazing;
  vec3 color=vec3(.067,.137,.139)*(diffuse-.9)
      +reflected+vec3(.028,.034,.032)*(spec*.58+glancing)
      -vec3(.053,.103,.091)*noseShadow-vec3(.024,.056,.052)*bloom;
  return mix(legacy,color,portrait.y);
}
`
