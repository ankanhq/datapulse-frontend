// Rowmira's own profile pictures: creatures made of stacked rows (0 to 39) and things from the sea (40 to 55). Signed distance fields, traced on the CPU.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
typedef struct{float x,y,z;}V;
static inline V v(float x,float y,float z){V r={x,y,z};return r;}
static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);} static inline V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);} static inline V mv(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline float len(V a){return sqrtf(dot(a,a));} static inline V nrm(V a){return mul(a,1/len(a));}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;} static inline float mx(float a,float b){return a>b?a:b;} static inline float mn(float a,float b){return a<b?a:b;}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);} static inline V mix(V a,V b,float t){return add(mul(a,1-t),mul(b,t));}
static V hx(unsigned h){float r=((h>>16)&255)/255.f,g=((h>>8)&255)/255.f,b=(h&255)/255.f;return v(powf(r,2.2f),powf(g,2.2f),powf(b,2.2f));}
typedef struct{float d;V c;float g,e;}M; // distance, colour, gloss, glow
static M m; static V P;
static inline V rx(V p,float a){float c=cosf(a),s=sinf(a);return v(p.x,c*p.y-s*p.z,s*p.y+c*p.z);} static inline V ry(V p,float a){float c=cosf(a),s=sinf(a);return v(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);} static inline V rz(V p,float a){float c=cosf(a),s=sinf(a);return v(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
static inline float sph(V p,float r){return len(p)-r;}
static inline float ell(V p,V r){float k0=len(v(p.x/r.x,p.y/r.y,p.z/r.z)),k1=len(v(p.x/(r.x*r.x),p.y/(r.y*r.y),p.z/(r.z*r.z)));return k1<1e-6?-mn(r.x,mn(r.y,r.z)):k0*(k0-1)/k1;}
static inline float cap(V p,V a,V b,float r1,float r2){V pa=sub(p,a),ba=sub(b,a);float h=cl(dot(pa,ba)/dot(ba,ba),0,1);return len(sub(pa,mul(ba,h)))-(r1+(r2-r1)*h);}
static inline float box(V p,V b,float r){V q=v(fabsf(p.x)-b.x+r,fabsf(p.y)-b.y+r,fabsf(p.z)-b.z+r);return len(v(mx(q.x,0),mx(q.y,0),mx(q.z,0)))+mn(mx(q.x,mx(q.y,q.z)),0)-r;}
static inline float tor(V p,float R,float r){float q=sqrtf(p.x*p.x+p.y*p.y)-R;return sqrtf(q*q+p.z*p.z)-r;} // ring facing the camera
static inline float hor(V p,float R,float r){float q=sqrtf(p.x*p.x+p.z*p.z)-R;return sqrtf(q*q+p.y*p.y)-r;} // ring lying flat
static inline float arc(V p,float a,float R,float r){float x=fabsf(p.x),s=sinf(a),c=cosf(a);float k=(c*x>s*p.y)?(x*s+p.y*c):sqrtf(x*x+p.y*p.y);return sqrtf(mx(dot(p,p)+R*R-2*R*k,0))-r;} // opens around +y
static inline float puck(V p,float w,float h,float dp,float cr,float r){ // a row: a soft pill
  float qx=fabsf(p.x)-(w-cr),qz=fabsf(p.z)-(dp-cr);float d2=sqrtf(mx(qx,0)*mx(qx,0)+mx(qz,0)*mx(qz,0))+mn(mx(qx,qz),0)-cr+r;float dy=fabsf(p.y)-h+r;
  return mn(mx(d2,dy),0)+sqrtf(mx(d2,0)*mx(d2,0)+mx(dy,0)*mx(dy,0))-r;}
static inline float cone(V p,float h,float r1,float r2,float rd){ // upright, base at 0
  float q=sqrtf(p.x*p.x+p.z*p.z);float t=cl(p.y/h,0,1);float R=r1+(r2-r1)*t;float k=h/sqrtf(h*h+(r1-r2)*(r1-r2));return mx((q-R)*k,mx(-p.y,p.y-h))*0.9f-rd;}
static void U(float d,V c,float g){if(d<m.d){m.d=d;m.c=c;m.g=g;m.e=0;}}
static void E(float d,V c){if(d<m.d){m.d=d;m.c=c;m.g=.3f;m.e=1;}}
static void B(float d,V c,float g,float k){float h=cl(.5f+.5f*(m.d-d)/k,0,1);m.d=m.d*(1-h)+d*h-k*h*(1-h);m.c=mix(m.c,c,ss(.35f,.65f,h));m.g=m.g*(1-h)+g*h;}
static inline V sx(V p){return v(fabsf(p.x),p.y,p.z);} // mirror
static inline V at(V p,float x,float y,float z){return v(p.x-x,p.y-y,p.z-z);}

#define FZ .74f
static V INK,WHITE,YEL,BLUE,DEEP,PINK;
// rows: top, face, bottom
static V F; static int SH,WAVE; static float T,FY,AX,FX,Y1,Y2,SA,SB;static V SC; // face space, shape, head offset, face height, arm and foot reach, row edges, extra stripe
static float shp(V p){switch(SH){
  case 1: return ell(at(p,0,-.08f,0),v(1.06f,1.0f,.94f));                                                  // ball
  case 2: {float a=ell(at(p,0,.50f,0),v(.76f,.66f,.70f)),b=ell(at(p,0,-.42f,0),v(1.04f,.74f,.88f));float k=.38f,h=cl(.5f+.5f*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h);} // pear
  case 3: return puck(at(p,0,.08f,0),.70f,1.18f,.64f,.60f,.50f);                                           // tall
  case 4: return puck(at(p,0,-.36f,0),1.24f,.76f,.88f,.84f,.60f);                                          // loaf
  case 5: {float a=ell(at(p,0,.26f,0),v(1.12f,.88f,.88f)),b=puck(at(p,0,-.86f,0),.60f,.34f,.50f,.48f,.24f);float k=.10f,h=cl(.5f+.5f*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h);} // big head
  case 6: return puck(at(p,0,-.02f,0),.98f,.92f,.80f,.34f,.24f);                                           // block
  case 7: {V q=v(p.x,p.y,p.z*1.12f);return cap(q,v(0,-.20f,0),v(0,.58f,0),.98f,.50f)*.92f;}                // gumdrop
  case 8: return ell(at(p,0,-.38f,0),v(.80f,.76f,.74f));                                                   // tiny ball
  case 9: {V q=v(p.x,p.y,p.z*1.08f);float a=cap(q,v(0,-.28f,0),v(0,.30f,0),.90f,.52f),b=cap(q,v(0,.30f,0),v(.14f,1.22f,0),.50f,.045f);float k=.22f,h=cl(.5f+.5f*(b-a)/k,0,1);return (b*(1-h)+a*h-k*h*(1-h))*.92f;} // drop
  } return 9;}
static void body(int sh,V top,V face,V bot){SH=sh;
  static const float tt[]={.97f,.92f,1.14f,1.25f,.38f,1.13f,.88f,1.02f,.36f,1.24f},fy[]={0,.02f,.40f,.42f,-.26f,.22f,.06f,.12f,-.36f,-.14f},ax[]={1,1.02f,.86f,.72f,1.18f,.60f,1.0f,.84f,.80f,.88f},fx[]={.40f,.40f,.44f,.32f,.70f,.30f,.44f,.42f,.32f,.38f},y1[]={0,.56f,.78f,.92f,.06f,.72f,.52f,.62f,.02f,.42f},y2[]={0,-.56f,-.38f,-.42f,-.86f,-.66f,-.56f,-.56f,-.78f,-.66f};
  T=tt[sh]-.97f;FY=fy[sh];AX=ax[sh];FX=fx[sh];if(Y1>50){Y1=y1[sh];}if(Y2>50){Y2=y2[sh];}
  if(sh==0){U(puck(at(P,0,-.80f,0),.92f,.27f,.66f,.62f,.20f),bot,.25f);B(puck(at(P,0,.66f,0),.90f,.34f,.70f,.66f,.32f),top,.25f,.05f);B(puck(at(P,0,-.04f,0),1.0f,.53f,.76f,.72f,.33f),face,.25f,.05f);F=P;return;}
  float d=shp(P);float g1=(P.y-Y1)/.045f,g2=(P.y-Y2)/.045f;d+=.035f*(expf(-g1*g1)+expf(-g2*g2)); // the rows
  V c=P.y>Y1?top:P.y>Y2?face:bot;if(P.y<SA&&P.y>SB){c=SC;d-=.03f;}U(d,c,.25f);
  F=P;if(P.z>.05f){float z=1.25f;for(int i=0;i<6;i++)z-=shp(v(P.x,P.y,z))*1.05f;z=mx(z,.30f);F.z=P.z-z+FZ;}else F.z=-3;F.y=P.y-FY;}
static void feet(V c){U(ell(at(sx(P),FX,-1.10f,.34f),v(.24f,.13f,.30f)),c,.25f);}
static void arms(V c){float y=SH==4?-.50f:SH==5?-.66f:SH==8?-.40f:-.16f;V q=P;q.y-=y;float w=P.x>0?-1:1;if(WAVE&&P.x>0)U(cap(q,v(AX-.04f,0,.18f),v(AX+.30f,.34f,.30f),.12f,.15f),c,.25f);else U(cap(sx(q),v(AX-.04f,0,.20f),v(AX+.18f,-.28f,.34f),.12f,.15f),c,.25f);}
static void eyes(float x,float y,float s){s*=1.14f;V p=at(sx(F),x,y,FZ);
  U(ell(p,v(.135f*s,.185f*s,.075f*s)),INK,1);
  for(int i=-1;i<2;i+=2){E(sph(at(F,i*x-.045f*s,y+.075f*s,FZ+.062f*s),.046f*s),WHITE);E(sph(at(F,i*x+.05f*s,y-.075f*s,FZ+.062f*s),.022f*s),WHITE);}}
static void bigeyes(float x,float y,float s,V iris){for(int i=-1;i<2;i+=2){V p=at(F,i*x,y,FZ-.02f);U(ell(p,v(.24f*s,.26f*s,.12f*s)),WHITE,.9f);U(ell(at(p,-i*.03f*s,-.01f,.075f*s),v(.15f*s,.17f*s,.075f*s)),iris,1);U(ell(at(p,-i*.03f*s,-.01f,.105f*s),v(.092f*s,.11f*s,.06f*s)),INK,1);E(sph(at(p,-i*.03f*s-.05f*s,.07f*s,.155f*s),.04f*s),WHITE);}}
static void happy(float x,float y){V p=at(sx(F),x,y,FZ+.005f);U(arc(p,1.15f,.13f,.036f),INK,.6f);}
static void sleepy(float x,float y){V p=at(sx(F),x,y,FZ+.005f);p.y=-p.y;U(arc(p,1.15f,.13f,.034f),INK,.6f);}
static void smile(float y,float R){V p=at(F,0,y+R,FZ+.005f);p.y=-p.y;U(arc(p,.75f,R,.032f),INK,.5f);}
static void cat3(float y){V p=at(sx(F),.075f,y,FZ+.01f);p.y=-p.y;U(arc(p,1.35f,.075f,.027f),INK,.5f);}
static void openm(float y,float s){V p=at(F,0,y,FZ);float d=ell(p,v(.17f*s,.15f*s,.06f));d=mx(d,p.y-.045f*s);U(d,hx(0x6b1626),.4f);U(mx(ell(at(p,0,-.09f*s,.02f),v(.10f*s,.075f*s,.055f)),d-.02f),hx(0xff7d8c),.5f);}
static float ck=0;static V CK;static float CX=1; // cheeks are painted on afterwards
static void cheeks(float y,V c){ck=y;CK=c;}
static void paint(){if(ck>-5&&F.z>.45f&&!m.e&&m.g<.4f){float q=len(v((fabsf(F.x)-.60f*CX)/.15f,(F.y-ck)/.10f,0));m.c=mix(m.c,CK,.75f*(1-ss(.55f,1.1f,q)));}}
static void earsR(float x,float y,float r,V c,V in){y+=.04f+T;r*=1.12f;V p=at(sx(P),x,y,0);B(sph(v(p.x,p.y,p.z*1.5f),r),c,.25f,.05f);U(ell(at(p,0,0,r*.55f),v(r*.62f,r*.62f,r*.24f)),in,.25f);}
static void earsT(float x,float y,float h,V c,V in){y+=.07f+T;h*=1.25f;V p=rz(at(sx(P),x,y,0),.30f);B(cap(v(p.x,p.y,p.z*1.25f),v(0,-.05f,0),v(0,h,0),.27f,.07f),c,.25f,.05f);U(cap(v(p.x,p.y,(p.z-.17f)*1.9f),v(0,0,0),v(0,h*.72f,0),.15f,.035f),in,.25f);}
static void nose(float y,V c){U(ell(at(F,0,y,FZ+.03f),v(.085f,.06f,.06f)),c,.9f);}
static void muzzle(float y,V c,float s){U(ell(at(F,0,y,FZ-.05f),v(.30f*s,.21f*s,.14f)),c,.25f);}
static void glasses(V c,float x,float y,float R){U(tor(at(sx(F),x,y,FZ+.09f),R,.036f),c,.8f);U(cap(F,v(-x+R,y+.03f,FZ+.09f),v(x-R,y+.03f,FZ+.09f),.03f,.03f),c,.8f);U(cap(sx(F),v(x+R,y+.03f,FZ+.07f),v(.99f,y+.04f,.25f),.03f,.03f),c,.8f);}


static float poly(V p,const float*q,int n,float th,float r){float d=1e9,s=1;for(int i=0,j=n-1;i<n;j=i,i++){float ex=q[2*j]-q[2*i],ey=q[2*j+1]-q[2*i+1],wx=p.x-q[2*i],wy=p.y-q[2*i+1];float h=cl((wx*ex+wy*ey)/(ex*ex+ey*ey),0,1),bx=wx-ex*h,by=wy-ey*h;d=mn(d,bx*bx+by*by);int a=p.y>=q[2*i+1],b=p.y<q[2*j+1],c=ex*wy>ey*wx;if((a&&b&&c)||(!a&&!b&&!c))s=-s;}d=s*sqrtf(d);float z=fabsf(p.z)-th;return mn(mx(d,z),0)+sqrtf(mx(d,0)*mx(d,0)+mx(z,0)*mx(z,0))-r;}
static void sea(int k){V red=hx(0xff5a4f),org=hx(0xff9a3c),wood=hx(0x9a5a2c),sand=hx(0xffdf9e),leaf=hx(0x35b36b),steel=hx(0xdfeaf2);ck=-9;F=v(0,0,-3);V p;
switch(k){
 case 40:{U(mx(ell(at(P,0,-.38f,0),v(1.15f,.66f,.50f)),P.y+.42f),P.y>-.58f?WHITE:red,.7f);U(cap(P,v(-.08f,-.5f,0),v(-.08f,1.62f,0),.05f,.035f),wood,.4f);
  static const float a[]={.02f,-.22f,.02f,1.50f,1.0f,-.22f},b[]={-.20f,-.22f,-.20f,1.30f,-.92f,-.22f};p=P;p.z-=.16f*(1-p.x*p.x)*cosf(p.y*.9f);float w=P.y;U(poly(p,a,3,.02f,.03f)*.8f,(w>.22f&&w<.48f)?YEL:WHITE,.3f);U(poly(p,b,3,.02f,.03f)*.8f,BLUE,.3f);U(poly(at(P,.12f,1.62f,0),(const float[]){-.18f,.10f,-.18f,-.10f,.18f,0},3,.01f,.02f),red,.3f);}break;
 case 41:{static const float h[]={-1.35f,.10f,1.35f,.10f,.80f,-.85f,-.80f,-.85f},t[]={-.72f,-.10f,0,1.15f,.72f,-.10f};p=P;float z=fabsf(P.z);p.z=z-.30f*(1-ss(.2f,1.35f,fabsf(P.x)))-.20f*(P.y+.4f)*(1-fabsf(P.x)/1.5f);float d=poly(p,h,4,.02f,.02f)*.7f;
  float gx=fabsf(fmodf(P.x+4.f,.34f)-.17f),gy=fabsf(fmodf(P.y+4.02f,.24f)-.12f);int line=gx<.012f||gy<.012f;int row=P.y>-.50f&&P.y<-.26f;U(d,line?hx(0x7cc4ea):row?YEL:WHITE,.2f);p=P;float e=poly(p,t,3,.02f+.16f*cl(1-(P.y+.1f)/1.2f,0,1),.02f)*.8f;int r2=P.y>.22f&&P.y<.46f;U(e,line?hx(0x7cc4ea):r2?hx(0x8fd6ff):hx(0xf1f8fd),.2f);}break;
 case 42:{U(ell(at(P,-.1f,-1.02f,0),v(1.15f,.42f,.85f)),hx(0x7b8fa1),.1f);B(ell(at(P,.62f,-.92f,.30f),v(.48f,.34f,.42f)),hx(0x8fa3b5),.1f,.1f);float w=P.y;U(cone(at(P,0,-.85f,0),1.75f,.52f,.34f,.02f),((int)floorf((w+.85f)/.35f))%2?WHITE:red,.5f);U(puck(at(P,0,.96f,0),.50f,.07f,.50f,.49f,.05f),DEEP,.5f);p=at(P,0,1.20f,0);float q=sqrtf(p.x*p.x+p.z*p.z);E(mx(q-.25f,fabsf(p.y)-.20f),hx(0xffe066));for(int i=0;i<6;i++){float a=i*1.047f+.3f;U(cap(P,v(cosf(a)*.28f,1.0f,sinf(a)*.28f),v(cosf(a)*.28f,1.42f,sinf(a)*.28f),.03f,.03f),DEEP,.5f);}U(cone(at(P,0,1.40f,0),.36f,.42f,.03f,.02f),red,.5f);U(sph(at(P,0,1.82f,0),.07f),YEL,.8f);U(box(at(P,0,-.52f,.47f),v(.13f,.24f,.05f),.04f),DEEP,.3f);U(sph(at(P,0,.42f,.38f),.09f),DEEP,.8f);}break;
 case 43:{U(ell(at(P,0,-1.0f,0),v(1.4f,.42f,1.0f)),sand,.05f);V a=v(.30f,-.75f,0),b=v(.10f,.0f,0),c=v(-.16f,.72f,0);for(int i=0;i<9;i++){float t=i/8.f;V q=add(add(mul(a,(1-t)*(1-t)),mul(b,2*t*(1-t))),mul(c,t*t));U(cap(P,q,add(q,v(-.03f,.10f,0)),.15f-.05f*t,.17f-.05f*t),i%2?hx(0xb7713c):hx(0xa0602f),.15f);}
  for(int i=0;i<7;i++){float g=i*.8976f+.25f;V q=ry(sub(P,c),g);q.y+=q.x*q.x*.55f-.36f*q.x;q.z*=1;U(ell(at(q,.52f,.06f,0),v(.62f,.045f,.19f))*.6f,i%2?leaf:hx(0x4cc97d),.35f);}for(int i=0;i<3;i++)U(sph(at(P,-.30f+i*.15f,.60f-(i==1)*.07f,.16f),.105f),hx(0x6b3a1e),.6f);
  U(cap(P,v(-.72f,-.70f,.35f),v(-.50f,.06f,.30f),.03f,.03f),WHITE,.5f);p=rz(at(P,-.50f,-.02f,.30f),.28f);float rr=sqrtf(p.x*p.x+p.z*p.z);float an=atan2f(p.z,p.x);U(mx(fabsf(len(v(p.x,p.y+.35f,p.z))-.58f)-.02f,-p.y-.02f)*.8f,((int)floorf((an+3.1416f)/.5236f))%2?red:WHITE,.3f);(void)rr;}break;
 case 44:{const float N1[][4]={{0,1,.25f,1.05f},{.86f,.5f,.1f,.92f},{-.80f,.62f,.1f,.98f},{.35f,.45f,.85f,.80f},{-.45f,.35f,.85f,.78f},{.95f,-.1f,.35f,.85f},{-.98f,-.05f,.25f,.95f},{0,0,-1,.6f},{0,-1,0,1.0f},{.1f,.15f,1,.72f}};float d=-9;p=P;for(int i=0;i<10;i++){V n=nrm(v(N1[i][0],N1[i][1],N1[i][2]));d=mx(d,dot(at(p,-.22f,.08f,0),n)-N1[i][3]);}U(d,hx(0xd8f1fc),.8f);d=-9;for(int i=0;i<10;i++){V n=nrm(v(-N1[i][0],N1[i][1],N1[i][2]));d=mx(d,dot(at(p,.78f,-.42f,.15f),n)-N1[i][3]*.56f);}U(d,hx(0xaedff6),.8f);d=0;m.c=mix(m.c,hx(0x4bb6e8),ss(-.1f,-.95f,P.y));}break;
 case 45:{V c=hx(0x2f7fd0);U(cap(v(P.x,P.y,P.z*1.1f),v(0,-1.2f,0),v(0,.42f,0),.50f,.15f)*.9f,c,.5f);V q=sx(P);p=rz(at(q,.56f,.78f,0),-.52f);p.y+=.35f*p.x*p.x;B(ell(p,v(.74f,.27f,.11f))*.8f,c,.5f,.16f);U(ell(at(P,0,-.62f,.34f),v(.20f,.55f,.20f)),hx(0xe6f4fb),.4f);for(int i=0;i<5;i++){float a=-1.0f+i*.5f;V s=v(sinf(a)*1.25f,-.62f+cosf(a)*.42f,.35f);if(i==2)continue;U(cap(P,s,add(s,v(sinf(a)*.10f,.20f,0)),.11f,.03f),hx(0xbfeaff),.9f);}}break;
 case 46:{p=rz(at(P,0,.15f,0),-.22f);float w=p.x+.0f;V c=fabsf(w)<.07f?WHITE:p.y>.55f?YEL:p.y>.30f?WHITE:p.y>-.45f?BLUE:p.y>-.68f?WHITE:red;V q=p;q.z-=.10f*q.y*q.y*.4f;U(ell(q,v(.50f,1.42f,.10f))*.75f,c,.9f);U(ell(at(P,.10f,-1.18f,0),v(1.35f,.30f,.8f)),sand,.05f);{V s=rz(rx(at(P,-.82f,-.80f,.42f),-.5f),.3f);float r=len(v(s.x,s.y,0)),a=atan2f(s.x,s.y);U(mx(r-.17f-.11f*powf(.5f+.5f*cosf(a*5),1.5f),fabsf(s.z)-.06f)*.6f-.03f,org,.3f);}}break;
 case 47:{float a=atan2f(P.x,P.z);V cc[4]={red,WHITE,YEL,WHITE};V c=cc[((int)floorf((a+3.1416f)/.5236f))%4];if(P.y>.36f&&P.y<.58f)c=BLUE;V q=at(P,0,.62f,0);float d=cap(q,v(0,0,0),v(0,-.92f,0),1.0f,.26f)*.92f;d=mx(d,-(P.y+.52f));d+=.022f*fabsf(sinf(a*6));U(d,c,.6f);for(int i=0;i<4;i++){float sxx=i&1?1:-1,sz=i&2?1:-1;U(cap(P,v(sxx*.26f,-.48f,sz*.22f),v(sxx*.20f,-.92f,sz*.17f),.022f,.022f),wood,.3f);}U(puck(at(P,0,-1.10f,0),.29f,.21f,.26f,.14f,.07f),hx(0xc98243),.2f);U(puck(at(P,0,-.92f,0),.32f,.05f,.29f,.16f,.04f),hx(0x8a4f26),.3f);}break;
 case 48:{V c1=hx(0xff8fae);V q=rx(at(P,0,-.62f,-.12f),-.22f);float r=len(v(q.x*.88f,q.y,0)),a=atan2f(q.x*.88f,q.y);float R=1.62f+.05f*cosf(a*13);float ridge=.055f*cosf(a*13)*ss(.1f,1.2f,r);float d=mx(mx(r-R,fabsf(q.z+.30f*(1-r*r*.35f))-.07f-ridge),fabsf(a)-1.25f)*.55f-.03f;V c=mix(hx(0xffd3c4),c1,ss(.3f,1.5f,r));if(fabsf(r-1.12f)<.06f)c=YEL;U(d,c,.7f);
  V b=at(P,0,-.78f,.18f);float a2=atan2f(b.x,b.z);float e=ell(b,v(1.22f,.44f,.98f));e=mx(e,b.y-.06f);e+=.03f*cosf(a2*14);U(e*.7f,c1,.6f);U(mx(ell(at(b,0,.05f,0),v(1.06f,.12f,.84f)),-9),hx(0xffe6df),.5f);U(sph(at(P,0,-.40f,.40f),.38f),hx(0xf4f1ff),1);}break;
 case 49:{V br=hx(0xb06a33),g=hx(0xffc93a);U(box(at(P,0,-.62f,0),v(1.02f,.46f,.66f),.07f),fabsf(fmodf(P.y+3,.30f)-.02f)<.02f?hx(0x7a4320):br,.25f);V l=rx(at(P,0,-.16f,-.62f),.95f);l=at(l,0,0,.64f);float q=sqrtf(l.y*l.y*1.2f+l.z*l.z);float d=mx(mx(q-.66f,-(q-.55f)),mx(fabsf(l.x)-1.02f,-l.y));U(d*.8f,br,.25f);for(int i=-1;i<2;i++){U(box(at(P,i*.80f,-.62f,0),v(.09f,.49f,.70f),.04f),g,.9f);U(mx(mx(q-.70f,-(q-.53f)),mx(fabsf(l.x-i*.80f)-.09f,-l.y))*.8f,g,.9f);}
  U(ell(at(P,0,-.20f,0),v(.90f,.26f,.52f)),g,.9f);for(int i=0;i<16;i++){float a=i*2.4f,r=.17f*sqrtf(i);V c=v(cosf(a)*r*1.15f,.03f-r*r*.22f,sinf(a)*r*.62f+.05f);V s=rx(rz(sub(P,c),sinf(i*3.f)*.7f),cosf(i*2.f)*.6f+.5f);U(mx(len(v(s.x,s.z,0))-.17f,fabsf(s.y)-.03f)*.8f-.012f,i%3?g:YEL,.95f);}{V s=rz(at(P,.30f,.17f,.22f),.3f);U((fabsf(s.x)+fabsf(s.y)*1.2f+fabsf(s.z)-.24f)*.55f,red,1);s=rz(at(P,-.38f,.15f,.20f),-.4f);U((fabsf(s.x)+fabsf(s.y)*1.2f+fabsf(s.z)-.22f)*.55f,BLUE,1);}U(box(at(P,0,-.40f,.70f),v(.17f,.20f,.06f),.05f),YEL,.9f);U(sph(at(P,0,-.38f,.76f),.055f),INK,.5f);}break;
 case 50:{V c=hx(0xff8a4c);p=rz(at(P,0,.0f,0),.18f);U(ell(p,v(.52f,.52f,.30f)),c,.35f);for(int i=0;i<5;i++){float a=i*1.25664f;V e=v(sinf(a)*1.32f,cosf(a)*1.32f,-.06f);B(cap(v(p.x,p.y,p.z*1.15f),v(0,0,0),e,.42f,.13f)*.88f,c,.35f,.16f);}for(int i=0;i<5;i++){float a=i*1.25664f;for(int j=1;j<5;j++){float r=j*.27f;U(sph(at(p,sinf(a)*r,cosf(a)*r,.36f-.062f*j),.085f-.010f*j),hx(0xffe0a8),.5f);}}U(sph(at(p,0,0,.37f),.10f),YEL,.5f);}break;
 case 51:{V c=hx(0xb18cff),c2=hx(0xff9fd0);U(mx(ell(at(P,0,.42f,0),v(1.08f,.98f,.95f)),-(P.y-.18f))*.9f-.03f,c,1);p=at(P,0,.20f,0);float a=atan2f(p.z,p.x),r=sqrtf(p.x*p.x+p.z*p.z);U(sqrtf((r-1.0f)*(r-1.0f)*1.2f+p.y*p.y)-.11f-.045f*cosf(a*12),c2,.8f);m.d*=.8f;for(int i=0;i<4;i++)U(ell(at(P,-.45f+i*.30f,.78f+(i==1||i==2)*.18f,.70f-(i==1||i==2)*.02f),v(.10f,.13f,.10f)),hx(0xe9dcff),.9f);
  for(int i=0;i<7;i++){float b=i*.8976f;V q=P;float w=.13f*sinf(q.y*4.2f+i*1.3f);q=at(q,cosf(b)*.62f+w,0,sinf(b)*.55f);U(cap(q,v(0,.10f,0),v(0,-1.05f-.25f*(i%3==0),0),.095f,.03f)*.75f,i%2?c2:YEL,.6f);}}break;
 case 52:{V y=YEL;U(ell(at(P,0,-.12f,0),v(1.38f,.74f,.70f)),(P.y<-.38f)?org:y,.8f);B(puck(at(P,.02f,.68f,0),.42f,.32f,.30f,.28f,.12f),y,.8f,.10f);U(puck(at(P,.02f,.98f,0),.46f,.06f,.34f,.32f,.05f),red,.8f);U(cap(P,v(.14f,1.0f,0),v(.14f,1.42f,0),.06f,.06f),steel,.9f);U(cap(P,v(.14f,1.42f,0),v(-.14f,1.42f,0),.075f,.085f),steel,.9f);for(int i=0;i<3;i++){float x=-.72f+i*.62f,z=.70f*sqrtf(1-(x/1.38f)*(x/1.38f))-.02f,R=i==0?.24f:.21f;V q=ry(at(P,x,-.05f,z),i==0?.45f:i==2?-.10f:.12f);U(tor(q,R,.065f),DEEP,.8f);U(ell(q,v(R,R,.05f)),hx(0xa8e8ff),1);}
  U(cap(P,v(1.2f,-.12f,0),v(1.52f,-.12f,0),.12f,.08f),steel,.9f);for(int i=0;i<3;i++){V q=rx(at(P,1.50f,-.12f,0),i*2.094f+.4f);U(ell(at(q,0,.26f,0),v(.05f,.26f,.13f))*.8f,red,.7f);}U(ell(at(P,.86f,.42f,0),v(.26f,.36f,.06f)),red,.7f);}break;
 case 53:{V g=hx(0x56c98a),sh=hx(0x1f8f7a);p=rx(rz(P,.35f),.62f);float d=ell(at(p,0,0,0),v(.92f,1.06f,.52f));V q=p;float best=9,b2=9;static const float cx[]={0,0,0,.52f,-.52f,.52f,-.52f},cy[]={0,.62f,-.62f,.32f,.32f,-.32f,-.32f};for(int i=0;i<7;i++){float e=len(v(q.x-cx[i],q.y-cy[i],0));if(e<best){b2=best;best=e;}else if(e<b2)b2=e;}float ed=b2-best;V c=ed<.055f?hx(0xffe08a):sh;if(p.z>0)d+=ed<.055f?.02f:0;else c=hx(0xffe6b0);U(d*.9f,c,.7f);U(mx(ell(p,v(1.02f,1.16f,.20f)),-9),hx(0xffd23f),.5f);
  U(cap(p,v(0,1.0f,.05f),v(0,1.42f,.14f),.22f,.27f),g,.4f);for(int i=-1;i<2;i+=2){U(sph(at(p,i*.17f,1.50f,.34f),.065f),INK,1);V f=rz(at(p,i*1.12f,.58f,0),i*-.75f);U(ell(f,v(.24f,.62f,.10f))*.8f,g,.4f);f=rz(at(p,i*.72f,-1.02f,0),i*.65f);U(ell(f,v(.17f,.36f,.09f))*.8f,g,.4f);}U(cap(p,v(0,-1.0f,0),v(0,-1.32f,0),.12f,.03f),g,.4f);}break;
 case 54:{V g=hx(0xffc93a);p=rz(P,.14f);U(tor(at(p,0,1.22f,0),.24f,.085f),g,1);U(cap(p,v(0,1.0f,0),v(0,-.95f,0),.13f,.16f),g,1);U(cap(p,v(-.62f,.72f,0),v(.62f,.72f,0),.10f,.10f),g,1);U(sph(at(sx(p),.66f,.72f,0),.15f),g,1);V q=at(p,0,.06f,0);q.y=-q.y;U(arc(q,1.12f,1.05f,.14f),g,1);{V s=rz(at(sx(p),.98f,-.36f,0),-.42f);U(cone(at(s,.0f,-.05f,0),.46f,.30f,.02f,.02f),g,1);}for(int i=0;i<26;i++){float t=i/25.f,a=t*7.5f;V c=v(sinf(a)*.24f+.10f*sinf(t*3),.55f-t*1.35f,cosf(a)*.24f);U(sph(sub(p,c),.075f),i%2?WHITE:red,.3f);}}break;
 case 55:{V c=BLUE;float w=P.x+.06f*cosf(P.y*3);int st=(w>-.20f&&w<.16f);int ed=(w>-.27f&&w<.23f);U(ell(at(P,-.12f,0,0),v(1.08f,.80f,.46f)),st?YEL:ed?WHITE:c,.7f);p=at(P,1.22f,0,0);p.y=fabsf(p.y);U(ell(rz(at(p,.10f,.30f,0),-.72f),v(.48f,.26f,.09f))*.8f,c,.6f);U(ell(rz(at(P,.05f,.80f,0),.25f),v(.58f,.30f,.08f))*.8f,c,.6f);U(ell(rz(at(P,.10f,-.76f,0),-.45f),v(.32f,.22f,.08f))*.8f,c,.6f);{V f=ry(rz(at(P,.10f,-.16f,.48f),-.5f),-.5f);U(ell(f,v(.32f,.18f,.06f))*.8f,hx(0xffb02e),.6f);}p=at(P,-.80f,.16f,.33f);U(ell(p,v(.17f,.19f,.11f)),WHITE,.9f);U(ell(at(p,-.02f,0,.06f),v(.105f,.125f,.09f)),INK,1);E(sph(at(p,-.05f,.05f,.145f),.035f),WHITE);}break;
}}
static void scene(int k){
  m.d=1e9f;m.e=0;m.g=0;ck=-9;T=0;FY=0;AX=1;FX=.4f;SH=0;Y1=Y2=99;SA=SB=-9;CX=1;F=P;WAVE=(k==0||k==7||k==10||k==12||k==20||k==24||k==28||k==31||k==33||k==35);
  V o=hx(0xF58A3C),gr=hx(0x8f9fab),g=hx(0x55c26d),br=hx(0xa56b43),pu=hx(0x8a63e0),dk=hx(0x33424d),cr=hx(0xfff1da),rd=hx(0xe8505b),pk=hx(0xffa9c0);
  if(k>=40){sea(k);return;}switch(k){
  case 0: // splash: the blue one with a drop on top
    body(9,BLUE,BLUE,YEL);feet(BLUE);arms(BLUE);
    eyes(.34f,.08f,1.1f);openm(-.20f,1);cheeks(-.16f,PINK);break;
  case 1: // sunny
    body(1,YEL,YEL,BLUE);feet(YEL);arms(YEL);for(int i=0;i<7;i++){float a=-1.35f+i*.45f;V q=v(sinf(a),cosf(a),0);U(cap(P,add(mul(q,.98f),v(0,.10f,-.12f)),add(mul(q,1.24f),v(0,.10f,-.12f)),.085f,.065f),hx(0xffb02e),.3f);}
    happy(.34f,.03f);openm(-.18f,1.1f);cheeks(-.14f,hx(0xff9a62));break;
  case 2: // sleepy, with a night cap
    body(4,hx(0xb9c6ff),hx(0xb9c6ff),YEL);feet(hx(0xb9c6ff));arms(hx(0xb9c6ff));
    U(puck(at(P,0,T+.92f,0),.80f,.13f,.70f,.68f,.12f),WHITE,.1f);{V p=at(P,0,T+.96f,0);U(cap(p,v(0,.02f,0),v(.30f,.50f,0),.56f,.20f),hx(0x5a63d8),.2f);U(cap(p,v(.30f,.52f,0),v(.80f,.30f,.12f),.20f,.09f),hx(0x5a63d8),.2f);U(sph(at(p,.88f,.20f,.14f),.16f),WHITE,.1f);}
    sleepy(.34f,.04f);U(ell(at(F,0,-.20f,FZ),v(.055f,.065f,.04f)),INK,.5f);cheeks(-.14f,PINK);break;
  case 3: // cool, in sunglasses
    body(3,hx(0x2fbfae),hx(0x2fbfae),YEL);feet(hx(0x2fbfae));arms(hx(0x2fbfae));
    {V p=at(sx(F),.36f,.08f,FZ+.06f);U(box(p,v(.30f,.20f,.06f),.055f),INK,1);U(cap(F,v(-.12f,.17f,FZ+.07f),v(.12f,.17f,FZ+.07f),.045f,.045f),INK,1);U(cap(sx(F),v(.62f,.17f,FZ+.02f),v(1.0f,.17f,.25f),.04f,.04f),INK,1);}
    {V p=at(F,.05f,-.13f,FZ+.005f);p=rz(p,-.25f);p.y=-p.y;U(arc(p,.8f,.17f,.034f),INK,.5f);}cheeks(-.20f,PINK);
    for(int i=0;i<3;i++)B(cap(P,v(-.14f+i*.14f,T+.93f,0),v(-.20f+i*.24f,T+1.22f-.05f*abs(i-1),.05f),.12f,.03f),hx(0x2fbfae),.25f,.07f);break;
  case 4: // music, in headphones
    body(0,hx(0xff8fab),hx(0xff8fab),BLUE);feet(hx(0xff8fab));arms(hx(0xff8fab));
    {V p=at(P,0,.14f,-.02f);U(arc(p,1.55f,1.09f,.08f),INK,.6f);V q=at(sx(P),1.05f,.06f,.04f);U(puck(rz(q,1.5708f),.30f,.15f,.30f,.29f,.08f),YEL,.6f);U(puck(rz(at(q,-.12f,0,0),1.5708f),.24f,.10f,.24f,.23f,.06f),INK,.2f);}
    happy(.34f,.03f);smile(-.24f,.17f);cheeks(-.16f,hx(0xff5f86));break;
  case 5: // reader, in glasses
    body(2,hx(0x6cc7f2),hx(0x6cc7f2),WHITE);feet(hx(0x6cc7f2));arms(hx(0x6cc7f2));
    eyes(.34f,.06f,.95f);glasses(DEEP,.35f,.06f,.25f);smile(-.27f,.15f);cheeks(-.22f,PINK);
    {V p=rx(at(F,0,-.62f,.86f),-.35f);U(box(p,v(.44f,.26f,.05f),.03f),YEL,.3f);U(box(at(p,0,0,-.02f),v(.41f,.235f,.075f),.02f),WHITE,.1f);U(cap(sx(F),v(1.02f,-.3f,.35f),v(.50f,-.60f,.86f),.13f,.12f),hx(0x6cc7f2),.25f);}break;
  case 6: // bow
    body(7,hx(0xd7b8ff),hx(0xd7b8ff),hx(0xff8fab));feet(hx(0xd7b8ff));arms(hx(0xd7b8ff));
    {V p=rz(at(P,.10f,T+.88f,.36f),.14f);V q=sx(p);U(cap(v(q.x,q.y,q.z*1.5f),v(.10f,0,0),v(.31f,.05f,0),.07f,.18f),YEL,.4f);U(sph(p,.115f),hx(0xffb02e),.4f);}
    eyes(.34f,.07f,1.1f);U(cap(sx(F),v(.46f,.19f,FZ+.02f),v(.55f,.26f,FZ-.02f),.024f,.012f),INK,.5f);smile(-.23f,.14f);cheeks(-.15f,hx(0xff7fa5));break;
  case 7: // sprout
    body(8,hx(0x9bdc7c),hx(0x9bdc7c),hx(0xc98a5a));feet(hx(0x9bdc7c));arms(hx(0x9bdc7c));
    U(cap(P,v(0,T+.9f,0),v(.02f,T+1.18f,0),.045f,.04f),hx(0x3f9a4c),.3f);{V p=at(P,.02f,T+1.20f,0);U(ell(rz(at(p,.24f,.10f,0),-.45f),v(.26f,.13f,.07f)),hx(0x4fb95f),.5f);U(ell(rz(at(p,-.22f,.10f,0),.45f),v(.24f,.12f,.07f)),hx(0x6bd07a),.5f);}
    eyes(.34f,.07f,1.05f);smile(-.24f,.16f);cheeks(-.15f,hx(0xff9d8a));break;
  case 8: // fox
    body(5,o,o,cr);U(cap(P,v(.50f,-.88f,-.40f),v(1.14f,-.62f,-.34f),.16f,.30f),o,.2f);B(cap(P,v(1.14f,-.62f,-.34f),v(1.34f,-.16f,-.30f),.29f,.08f),cr,.2f,.05f);feet(hx(0x5a3424));arms(o);earsT(.48f,.86f,.42f,o,hx(0x5a3424));muzzle(-.24f,cr,1.25f);U(ell(at(sx(P),.72f,-.30f,.50f),v(.30f,.20f,.22f)),cr,.25f);nose(-.13f,INK);eyes(.36f,.13f,.95f);{V p=at(F,0,-.17f,FZ+.085f);p.y=-p.y;U(arc(p,.8f,.10f,.022f),INK,.5f);}cheeks(-.10f,hx(0xff6f52));break;
  case 9: // cat
    body(4,dk,dk,YEL);U(cap(P,v(1.0f,-.80f,-.30f),v(1.42f,-.56f,-.30f),.13f,.13f),dk,.25f);U(cap(P,v(1.42f,-.56f,-.30f),v(1.40f,.10f,-.30f),.13f,.12f),dk,.25f);U(sph(at(P,1.40f,.12f,-.30f),.135f),YEL,.25f);feet(dk);arms(dk);earsT(.48f,.86f,.36f,dk,pk);bigeyes(.35f,.10f,.95f,hx(0xffd23d));nose(-.14f,pk);U(ell(at(sx(F),.08f,-.24f,FZ-.02f),v(.13f,.09f,.08f)),hx(0xe9eef1),.25f);cat3(-.20f);for(int i=0;i<2;i++)U(cap(sx(F),v(.52f,-.18f-i*.11f,FZ),v(.88f,-.14f-i*.17f,FZ-.02f),.014f,.008f),WHITE,.2f);break;
  case 10: // rabbit
    body(8,WHITE,WHITE,hx(0xffb7c8));feet(WHITE);arms(WHITE);{V p=rz(at(sx(P),.30f,T+.95f,0),.14f);B(cap(v(p.x,p.y,p.z*1.3f),v(0,0,0),v(0,.62f,0),.17f,.15f),WHITE,.25f,.06f);U(cap(v(p.x,p.y,(p.z-.10f)*1.9f),v(0,.05f,0),v(0,.60f,0),.085f,.08f),pk,.25f);}
    eyes(.34f,.08f,1.05f);nose(-.10f,hx(0xff7f9d));cat3(-.18f);cheeks(-.14f,pk);U(box(at(F,0,-.285f,FZ),v(.055f,.06f,.03f),.02f),WHITE,.6f);break;
  case 11: // bear
    body(2,br,br,YEL);feet(br);arms(br);earsR(.60f,.98f,.27f,br,hx(0xe8bd95));muzzle(-.20f,hx(0xf0d0a8),1);nose(-.12f,hx(0x3a2418));{V p=at(F,0,-.17f,FZ+.085f);p.y=-p.y;U(arc(p,.8f,.10f,.022f),INK,.5f);}eyes(.36f,.13f,.9f);cheeks(-.10f,hx(0xf0785a));break;
  case 12: // panda
    body(1,WHITE,WHITE,dk);feet(dk);arms(dk);earsR(.60f,.98f,.26f,dk,hx(0x55656f));{V p=rz(at(sx(F),.37f,.08f,FZ-.045f),.45f);U(ell(p,v(.21f,.27f,.085f)),dk,.25f);}
    eyes(.35f,.09f,.85f);nose(-.13f,INK);cat3(-.20f);cheeks(-.20f,pk);break;
  case 13: // frog
    body(4,g,g,YEL);feet(g);arms(g);for(int i=-1;i<2;i+=2){V p=at(P,i*.42f,T+1.02f,.18f);B(sph(p,.29f),g,.25f,.08f);U(ell(at(p,0,.02f,.17f),v(.20f,.21f,.15f)),WHITE,.9f);U(ell(at(p,-i*.02f,.02f,.275f),v(.12f,.14f,.07f)),INK,1);E(sph(at(p,-.05f,.08f,.335f),.036f),WHITE);}
    {V p=at(F,0,.30f,FZ+.01f);p.y=-p.y;U(arc(p,.85f,.42f,.034f),hx(0x1e5b2e),.5f);}U(sph(at(sx(F),.06f,.17f,FZ+.01f),.022f),hx(0x1e5b2e),.3f);cheeks(.0f,hx(0xff9d8a));break;
  case 14: // penguin
    body(7,dk,dk,WHITE);feet(hx(0xffa52e));arms(dk);U(ell(at(sx(F),.27f,.02f,FZ-.07f),v(.36f,.40f,.10f)),WHITE,.25f);eyes(.32f,.10f,.95f);{V p=at(F,0,-.10f,FZ+.02f);U(ell(p,v(.15f,.085f,.17f)),hx(0xffa52e),.5f);}cheeks(-.16f,pk);
    U(hor(at(P,0,-.545f,0),.78f,.0f)-.075f,rd,.15f);U(box(rz(at(P,.42f,-.74f,.70f),.12f),v(.12f,.22f,.05f),.045f),rd,.15f);break;
  case 15: // koala
    body(8,gr,gr,hx(0x9bdc7c));feet(gr);arms(gr);earsR(.78f,.80f,.37f,gr,hx(0xf6cfd6));eyes(.38f,.10f,.92f);U(ell(at(F,0,-.02f,FZ+.02f),v(.13f,.20f,.11f)),INK,.9f);smile(-.34f,.11f);cheeks(-.16f,pk);break;
  case 16: // axolotl
    body(4,pk,pk,hx(0xff7fa5));feet(pk);arms(pk);for(int i=0;i<3;i++){float a=.75f-i*.42f;V q=v(cosf(a),sinf(a),0);V b=add(v(1.12f,-.02f,-.05f),v(0,.10f*(1-i),0));B(cap(sx(P),b,add(b,mul(q,.42f)),.085f,.055f),hx(0xff5f86),.25f,.04f);for(int j=1;j<4;j++){V c=add(b,mul(q,.10f+j*.10f));U(sph(sub(sx(P),add(c,v(-q.y*.075f,q.x*.075f,.02f))),.055f),hx(0xff5f86),.25f);U(sph(sub(sx(P),add(c,v(q.y*.075f,-q.x*.075f,.02f))),.055f),hx(0xff5f86),.25f);}}
    eyes(.44f,.08f,.85f);{V p=at(F,0,.16f,FZ+.005f);p.y=-p.y;U(arc(p,.70f,.34f,.030f),INK,.5f);}cheeks(-.12f,hx(0xff4f7c));break;
  case 17: // lion
    for(int i=0;i<13;i++){float a=i*6.2832f/13;U(ell(rz(at(P,sinf(a)*1.10f,.28f+cosf(a)*.90f,-.20f),a),v(.27f,.34f,.26f)),i%2?hx(0xc9641f):hx(0xdd7a2b),.2f);}
    body(5,hx(0xffc04a),hx(0xffc04a),hx(0xffc04a));U(cap(P,v(.40f,-.90f,-.30f),v(1.10f,-.80f,-.30f),.09f,.08f),hx(0xffc04a),.25f);U(sph(at(P,1.16f,-.72f,-.30f),.19f),hx(0xc9641f),.2f);feet(hx(0xffc04a));muzzle(-.20f,cr,1.05f);nose(-.11f,hx(0x7a3a18));{V p=at(F,0,-.16f,FZ+.085f);p.y=-p.y;U(arc(p,.8f,.10f,.022f),INK,.5f);}eyes(.34f,.13f,.95f);cheeks(-.10f,hx(0xff8a4a));break;
  case 18: // chick
    body(8,hx(0xffdd57),hx(0xffdd57),WHITE);feet(hx(0xff9a2e));{V p=rz(at(sx(P),1.0f,-.16f,.05f),.5f);B(ell(p,v(.13f,.30f,.26f)),hx(0xffcf33),.25f,.05f);}for(int i=-1;i<2;i++)B(cap(P,v(0,T+.92f,0),v(i*.16f,T+1.24f-.06f*abs(i),0),.07f,.05f),hx(0xffcf33),.25f,.05f);
    eyes(.34f,.09f,1.05f);U(ell(at(F,0,-.09f,FZ+.02f),v(.13f,.075f,.15f)),hx(0xff8a2c),.6f);cheeks(-.15f,hx(0xff9a62));
    for(int i=0;i<9;i++){float a=-1.5f+i*.375f;V q=v(sinf(a)*.735f,-.60f,cosf(a)*.68f);U(cap(P,v(q.x*.93f,-.86f,q.z*.93f),q,.15f,.03f),WHITE,.6f);}break;
  case 19: // owl
    body(2,hx(0x8b664e),hx(0x8b664e),YEL);feet(hx(0xffa52e));{V p=rz(at(sx(P),1.0f,-.16f,.02f),.25f);B(ell(p,v(.13f,.40f,.32f)),hx(0x6f4f3b),.25f,.05f);}B(cap(sx(P),v(.50f,T+.88f,.05f),v(.74f,T+1.20f,.05f),.18f,.04f),hx(0x6f4f3b),.25f,.06f);
    U(ell(at(sx(F),.33f,.08f,FZ-.06f),v(.36f,.36f,.10f)),cr,.25f);bigeyes(.31f,.09f,1.0f,hx(0xffb02e));U(ell(at(F,0,-.10f,FZ+.05f),v(.08f,.12f,.12f)),hx(0xff9a2e),.6f);break;
  case 20: // unicorn
    body(5,WHITE,WHITE,hx(0xd7b8ff));feet(hx(0xffb7c8));arms(WHITE);earsT(.52f,.84f,.22f,WHITE,pk);{V p=rx(at(P,0,T+.95f,.30f),.12f);float t=sinf((p.y*22+atan2f(p.x,p.z)));U(cone(p,.60f,.13f,.015f,.012f)-.007f*t,YEL,.7f);}
    {V c[4]={hx(0xff8fab),hx(0xffd84d),hx(0x7bd8f5),hx(0xb79bff)};for(int i=0;i<4;i++)U(sph(at(P,-.30f-.22f*i,T+1.02f-.22f*i*i*.42f,.14f-.03f*i),.215f),c[i],.25f);}
    eyes(.34f,.07f,1.08f);smile(-.23f,.14f);cheeks(-.15f,hx(0xff8fb0));break;
  case 21: // dino
    body(2,hx(0x3fb79a),hx(0x3fb79a),hx(0xd6f5df));U(cap(P,v(.60f,-.84f,-.40f),v(1.42f,-.96f,-.30f),.34f,.07f),hx(0x3fb79a),.25f);feet(hx(0x3fb79a));arms(hx(0x3fb79a));for(int i=0;i<3;i++){V p=rz(at(P,-.46f+i*.46f,T+.96f+(i==1?.06f:0),-.02f),.38f-i*.38f);U(cap(v(p.x,p.y,p.z*1.2f),v(0,-.05f,0),v(0,.26f,0),.17f,.05f),hx(0xff9152),.3f);}
    eyes(.40f,.13f,.95f);U(ell(at(sx(F),.09f,-.02f,FZ+.01f),v(.025f,.032f,.02f)),hx(0x17584a),.3f);{V p=at(F,0,.18f,FZ+.01f);p.y=-p.y;U(arc(p,.75f,.42f,.032f),hx(0x17584a),.5f);}U(cap(sx(F),v(.16f,-.235f,FZ+.01f),v(.16f,-.29f,FZ+.01f),.04f,.015f),WHITE,.6f);cheeks(-.10f,hx(0xff9d8a));break;
  case 22: // whale
    body(4,hx(0x3f8fe0),hx(0x3f8fe0),WHITE);U(cap(P,v(.90f,-.56f,-.10f),v(1.46f,-.10f,-.16f),.34f,.13f),hx(0x3f8fe0),.25f);B(ell(rz(at(P,1.36f,.10f,-.16f),-.7f),v(.30f,.12f,.16f)),hx(0x3f8fe0),.25f,.06f);B(ell(rz(at(P,1.64f,.04f,-.16f),.35f),v(.28f,.12f,.16f)),hx(0x3f8fe0),.25f,.06f);{V p=rz(at(sx(P),1.10f,-.30f,.10f),.9f);B(ell(p,v(.14f,.32f,.24f)),hx(0x3f8fe0),.25f,.05f);}
    U(cap(P,v(0,T+.95f,0),v(0,T+1.16f,0),.05f,.05f),hx(0xa9e7ff),.9f);{V p=at(sx(P),.17f,T+1.16f,0);U(arc(p,1.45f,.17f,.055f),hx(0xa9e7ff),.9f);U(sph(at(sx(P),.36f,T+1.12f,0),.085f),hx(0xa9e7ff),.9f);}
    eyes(.50f,.08f,.85f);{V p=at(F,0,.14f,FZ+.005f);p.y=-p.y;U(arc(p,.65f,.34f,.030f),INK,.5f);}cheeks(-.12f,pk);break;
  case 23: F=P; // octopus
    B(ell(at(P,0,.42f,0),v(.92f,.78f,.76f)),pu,.3f,.05f);U(puck(at(P,0,-.04f,0),1.0f,.50f,.74f,.69f,.26f),pu,.3f);U(puck(at(P,0,-.56f,0),.86f,.17f,.64f,.60f,.13f),YEL,.3f);for(int i=0;i<5;i++){float x=-.80f+i*.40f;B(cap(P,v(x*.8f,-.66f,.25f),v(x*1.18f,-1.05f,.42f),.17f,.14f),pu,.3f,.05f);U(sph(at(P,x*1.18f,-1.0f,.56f),.055f),hx(0xd9c6ff),.3f);}
    eyes(.36f,.10f,1.1f);openm(-.17f,.85f);cheeks(-.13f,hx(0xff9fd0));U(ell(at(P,-.36f,.86f,.50f),v(.12f,.09f,.05f)),hx(0xb79bff),.4f);U(ell(at(P,-.12f,1.02f,.44f),v(.07f,.05f,.05f)),hx(0xb79bff),.4f);break;
  case 24: F=P; // astronaut
    body(0,WHITE,WHITE,WHITE);feet(hx(0xd4dfe8));arms(WHITE);m.d=mx(m.d,-ell(at(P,0,.14f,.95f),v(.80f,.78f,.62f)));U(mx(sph(at(P,0,.16f,0),1.06f),-ell(at(P,0,.14f,.95f),v(.80f,.78f,.62f))),WHITE,.6f);U(tor(at(P,0,.14f,.68f),.80f,.085f),YEL,.6f);
    {V p=at(P,0,.10f,.30f);U(ell(p,v(.72f,.70f,.42f)),BLUE,.25f);}{float z=.70f;for(int i=-1;i<2;i+=2){V p=at(P,i*.30f,.18f,z-.02f);U(ell(p,v(.12f,.165f,.06f)),INK,1);E(sph(at(p,-.04f,.065f,.05f),.04f),WHITE);}V p=at(P,0,.10f,z+.01f);p.y=-p.y;U(arc(p,.75f,.15f,.03f),INK,.5f);}
    U(cap(sx(P),v(1.02f,.14f,0),v(1.12f,.14f,0),.20f,.17f),hx(0xd4dfe8),.4f);U(box(at(P,0,-.84f,.66f),v(.34f,.15f,.06f),.05f),hx(0xd4dfe8),.3f);U(sph(at(P,-.17f,-.82f,.74f),.055f),rd,.6f);U(sph(at(P,0,-.82f,.74f),.055f),YEL,.6f);U(sph(at(P,.17f,-.82f,.74f),.055f),BLUE,.6f);break;
  case 25: // wizard
    body(2,hx(0xffd9b8),hx(0xffd9b8),pu);feet(DEEP);arms(pu);U(puck(at(P,0,T+.80f,0),1.20f,.085f,.98f,.95f,.075f),hx(0x5a3fc0),.2f);{V p=at(P,0,T+.84f,0);U(cap(p,v(0,.05f,0),v(.10f,.50f,0),.52f,.24f),hx(0x5a3fc0),.2f);U(cap(p,v(.10f,.50f,0),v(.40f,.74f,.05f),.24f,.06f),hx(0x5a3fc0),.2f);U(hor(at(p,0,.12f,0),.53f,.065f),YEL,.5f);}
    B(ell(at(F,0,-.50f,FZ-.02f),v(.46f,.42f,.20f)),WHITE,.15f,.02f);U(ell(rz(at(sx(F),.17f,-.17f,FZ+.04f),-.25f),v(.22f,.085f,.09f)),WHITE,.15f);U(ell(at(F,0,-.06f,FZ+.04f),v(.10f,.085f,.09f)),hx(0xffb48f),.4f);eyes(.34f,.16f,.9f);cheeks(-.08f,hx(0xff8f7a));break;
  case 26: // ninja
    SA=-.14f;SB=-.44f;SC=hx(0xf2bd94);body(8,dk,dk,YEL);feet(dk);arms(dk);U(puck(at(P,0,-.05f,0),.80f,.10f,.74f,.70f,.08f),rd,.2f);{V p=at(P,.78f,-.05f,-.14f);U(cap(v(p.x,p.y,p.z*.6f),v(0,0,0),v(.40f,-.18f,0),.10f,.07f),rd,.2f);U(cap(v(p.x,p.y,p.z*.6f),v(0,0,0),v(.38f,.14f,0),.10f,.07f),rd,.2f);U(sph(p,.13f),rd,.2f);}
    eyes(.34f,.09f,.88f);U(cap(sx(F),v(.18f,.24f,FZ+.05f),v(.50f,.30f,FZ+.03f),.035f,.028f),INK,.4f);break;
  case 27: // chef
    body(2,hx(0xffc9a3),hx(0xffc9a3),WHITE);feet(dk);arms(WHITE);U(puck(at(P,0,T+.94f,0),.74f,.17f,.64f,.62f,.07f),WHITE,.15f);for(int i=0;i<6;i++){float a=i*1.0472f;B(sph(at(P,cosf(a)*.42f,T+1.22f,sinf(a)*.32f),.32f),WHITE,.15f,.08f);}
    U(ell(at(sx(F),.13f,-.17f,FZ+.03f),v(.17f,.07f,.07f)),hx(0x5a3424),.25f);eyes(.34f,.08f,1);cheeks(-.13f,hx(0xff8f7a));smile(-.33f,.10f);U(cap(sx(F),v(.05f,-.56f,FZ),v(.30f,-.62f,FZ-.04f),.07f,.13f),rd,.2f);break;
  case 28: // royal, crown on top
    body(3,hx(0xff7f8f),hx(0xff7f8f),DEEP);feet(hx(0xff7f8f));arms(hx(0xff7f8f));{V p=at(P,0,T+.98f,0);float q=sqrtf(p.x*p.x+p.z*p.z);U(mx(fabsf(q-.54f)-.055f,fabsf(p.y-.10f)-.13f)-.02f,hx(0xffc93a),1);for(int i=0;i<7;i++){float a=i*.8976f+.0f;V b=v(sinf(a)*.54f,.18f,cosf(a)*.54f);U(cap(p,b,add(b,v(sinf(a)*.05f,.27f,cosf(a)*.05f)),.115f,.035f),hx(0xffc93a),1);U(sph(sub(p,add(b,v(sinf(a)*.06f,.34f,cosf(a)*.06f))),.065f),i%2?BLUE:WHITE,1);U(sph(sub(p,v(sinf(a)*.60f,.09f,cosf(a)*.60f)),.06f),i%2?rd:BLUE,1);}}
    eyes(.34f,.07f,1.08f);smile(-.23f,.15f);cheeks(-.15f,hx(0xff4f6c));break;
  case 29: // diver
    SA=.42f;SB=.26f;SC=DEEP;body(5,YEL,YEL,BLUE);feet(BLUE);arms(YEL);{V p=at(F,0,.12f,FZ+.02f);float o2=box(p,v(.66f,.35f,.14f),.13f),in=box(at(p,0,0,.10f),v(.56f,.25f,.16f),.11f);U(mx(o2,-in),BLUE,.7f);U(box(at(p,0,0,-.02f),v(.60f,.29f,.05f),.04f),hx(0xbdefff),.9f);U(cap(P,v(.0f,.12f,-.0f),v(0,.12f,0),.001f,.001f),INK,0);}
    {float z=FZ+.06f;for(int i=-1;i<2;i+=2){V q=at(F,i*.28f,.12f,z);U(ell(q,v(.12f,.165f,.06f)),INK,1);E(sph(at(q,-.04f,.065f,.05f),.04f),WHITE);}}U(cap(P,v(1.08f,-.32f,.30f),v(1.12f,T+1.05f,.10f),.075f,.075f),rd,.6f);U(cap(F,v(.14f,-.34f,FZ+.06f),v(1.08f,-.32f,.30f),.07f,.075f),rd,.6f);U(ell(at(F,.05f,-.33f,FZ+.02f),v(.17f,.10f,.09f)),INK,.5f);break;
  case 30: // detective
    body(0,hx(0xe9b98c),hx(0xe9b98c),hx(0x8a6a4a));feet(hx(0x5a3f2a));arms(hx(0x8a6a4a));U(puck(at(P,0,T+.80f,.04f),1.18f,.07f,.92f,.90f,.06f),hx(0x7a5b3e),.2f);U(puck(at(P,0,T+1.04f,0),.76f,.30f,.64f,.60f,.18f),hx(0x7a5b3e),.2f);U(puck(at(P,0,T+.94f,0),.79f,.08f,.67f,.63f,.04f),INK,.3f);
    eyes(.34f,.14f,.95f);{V p=at(F,.36f,.12f,FZ+.24f);U(tor(p,.30f,.05f),YEL,.8f);U(cap(F,v(.58f,-.12f,FZ+.24f),v(.86f,-.46f,FZ+.12f),.055f,.075f),INK,.7f);}smile(-.24f,.14f);cheeks(-.13f,hx(0xff8f7a));break;
  case 31: // pirate
    body(1,hx(0x7bd8c4),hx(0x7bd8c4),rd);feet(dk);arms(hx(0x7bd8c4));{V p=at(P,0,T+.86f,0);U(mx(ell(p,v(1.0f,.50f,.86f)),-p.y-.16f),rd,.2f);for(int i=0;i<5;i++)U(sph(at(P,-.56f+i*.28f,T+1.02f+.12f*(1-(i-2)*(i-2)*.25f),.70f-.045f*(i-2)*(i-2)),.05f),WHITE,.3f);U(cap(P,v(.90f,T+.80f,-.05f),v(1.22f,.62f,.0f),.12f,.05f),rd,.2f);U(cap(P,v(.90f,T+.80f,-.05f),v(1.12f,.46f,.0f),.11f,.05f),rd,.2f);}
    {V q=at(F,-.34f,.10f,FZ);U(ell(q,v(.14f,.19f,.075f)),INK,1);E(sph(at(q,-.045f,.075f,.06f),.045f),WHITE);}U(ell(at(F,.34f,.10f,FZ),v(.22f,.21f,.07f)),INK,.3f);{V p=at(F,0,-.04f,FZ+.005f);p.y=-p.y;U(arc(p,.75f,.24f,.032f),INK,.5f);}U(box(at(F,.10f,-.265f,FZ+.02f),v(.045f,.045f,.03f),.015f),YEL,.8f);cheeks(-.18f,PINK);break;
  case 32: // robot
    body(6,hx(0xdfe9f0),hx(0xdfe9f0),YEL);feet(hx(0x8fb0c4));arms(hx(0x8fb0c4));U(box(at(F,0,0,FZ-.02f),v(.76f,.38f,.08f),.075f),hx(0x0d2a3a),.9f);for(int i=-1;i<2;i+=2)E(ell(at(F,i*.32f,.06f,FZ+.065f),v(.10f,.14f,.03f)),hx(0x35d8ff));{V p=at(F,0,-.05f,FZ+.07f);p.y=-p.y;float d=arc(p,.75f,.15f,.026f);E(d,hx(0x35d8ff));}
    U(cap(P,v(0,T+.9f,0),v(0,T+1.22f,0),.04f,.04f),hx(0x8fb0c4),.7f);U(sph(at(P,0,T+1.32f,0),.13f),YEL,.8f);U(cap(sx(P),v(1.0f,.02f,0),v(1.10f,.02f,0),.17f,.15f),hx(0x8fb0c4),.6f);break;
  case 33: // alien
    body(3,hx(0x9be86c),hx(0x9be86c),pu);feet(hx(0x9be86c));arms(hx(0x9be86c));U(cap(sx(P),v(.30f,T+.9f,0),v(.48f,T+1.24f,.04f),.045f,.04f),hx(0x6cc542),.3f);U(sph(at(sx(P),.50f,T+1.30f,.05f),.12f),YEL,.8f);{V p=at(F,0,.12f,FZ-.02f);U(ell(p,v(.36f,.36f,.17f)),WHITE,.9f);U(ell(at(p,0,0,.10f),v(.21f,.22f,.10f)),BLUE,1);U(ell(at(p,0,0,.145f),v(.125f,.14f,.08f)),INK,1);E(sph(at(p,-.07f,.09f,.205f),.055f),WHITE);}smile(-.36f,.14f);cheeks(-.20f,hx(0xffb46a));break;
  case 34: F=P; // ghost
    {V w=hx(0xf4f7ff);U(ell(at(P,0,.30f,0),v(.92f,.86f,.72f)),w,.3f);B(puck(at(P,0,-.28f,0),.92f,.62f,.70f,.66f,.10f),w,.3f,.10f);for(int i=0;i<5;i++)B(sph(at(P,-.72f+i*.36f,-.92f-(i%2?.02f:.10f),.10f*(2-abs(i-2))),.22f),w,.3f,.10f);U(cap(sx(P),v(.92f,-.12f,.10f),v(1.18f,.10f,.25f),.14f,.12f),w,.3f);
    U(puck(at(P,0,-.62f,0),.945f,.095f,.725f,.68f,.05f),YEL,.3f);}eyes(.32f,.22f,1.1f);U(ell(at(P,0,-.10f,FZ-.03f),v(.10f,.13f,.06f)),INK,.6f);cheeks(.0f,hx(0xb9c0ff));break;
  case 35: // monster
    body(6,pu,pu,hx(0x2fd0c0));feet(pu);arms(pu);{V p=sx(P);U(cap(p,v(.50f,.88f,0),v(.78f,1.12f,0),.15f,.09f),cr,.4f);U(cap(p,v(.78f,1.12f,0),v(.76f,1.34f,0),.09f,.03f),cr,.4f);}bigeyes(.33f,.13f,1.05f,hx(0xff9152));{V p=at(F,0,-.27f,FZ);float d=box(p,v(.32f,.10f,.05f),.045f);U(d,hx(0x3a1466),.4f);for(int i=0;i<3;i++)U(cap(p,v(-.18f+i*.18f,.075f,.045f),v(-.18f+i*.18f,.0f,.045f),.055f,.02f),WHITE,.7f);}for(int i=0;i<5;i++)B(cap(P,v(-.24f+i*.12f,T+.92f,0),v(-.34f+i*.17f,T+1.16f,.04f),.09f,.03f),pu,.25f,.06f);break;
  case 36: F=P; // pumpkin
    for(int i=-3;i<4;i++)B(ell(at(P,i*.26f,-.06f,-.02f*abs(i)),v(.36f,.86f-.05f*abs(i),.80f-.05f*abs(i))),hx(0xff8a2c),.4f,.05f);U(puck(at(P,0,-.98f,0),.70f,.14f,.55f,.52f,.10f),YEL,.3f);U(cap(P,v(0,.76f,0),v(.12f,1.10f,.02f),.12f,.08f),hx(0x4c8a3c),.3f);U(ell(rz(at(P,.36f,.92f,.10f),-.3f),v(.28f,.10f,.14f)),hx(0x6bbf55),.4f);
    {float z=FZ+.01f;(void)z;}for(int i=-1;i<2;i+=2){V p=at(P,i*.32f,.10f,FZ+.02f);U(ell(p,v(.14f,.19f,.08f)),INK,1);E(sph(at(p,-.045f,.075f,.065f),.046f),WHITE);}openm(-.24f,1.35f);ck=-.14f;CK=hx(0xff5a3a);break;
  case 37: F=P; // cactus
    U(puck(at(P,0,-.86f,0),.74f,.24f,.60f,.56f,.10f),hx(0xd9734a),.2f);U(puck(at(P,0,-.64f,0),.84f,.10f,.68f,.64f,.07f),hx(0xe98a5e),.2f);U(ell(at(P,0,.20f,0),v(.74f,.95f,.70f)),hx(0x4fb973),.3f);{V p=P;U(cap(p,v(-.70f,.02f,0),v(-1.02f,.06f,0),.16f,.17f),hx(0x4fb973),.3f);U(cap(p,v(-1.02f,.06f,0),v(-1.04f,.42f,0),.17f,.15f),hx(0x4fb973),.3f);U(cap(p,v(.70f,-.10f,0),v(1.0f,-.06f,0),.15f,.16f),hx(0x4fb973),.3f);U(cap(p,v(1.0f,-.06f,0),v(1.02f,.20f,0),.16f,.14f),hx(0x4fb973),.3f);}
    for(int i=0;i<6;i++){float a=i*1.0472f;U(sph(at(P,.18f+cosf(a)*.15f,1.18f+sinf(a)*.06f+.02f,.12f+sinf(a)*.13f),.105f),hx(0xff8fab),.3f);}U(sph(at(P,.18f,1.25f,.14f),.09f),YEL,.3f);
    {V q=P;P=at(P,0,.10f,-.05f);eyes(.28f,.08f,.95f);smile(-.20f,.13f);P=q;}ck=-.04f;CK=PINK;break;
  case 38: F=P; // coffee
    U(puck(at(P,0,-.12f,0),.92f,.86f,.78f,.76f,.22f),WHITE,.7f);U(puck(at(P,0,-.62f,0),.935f,.10f,.795f,.775f,.05f),YEL,.5f);U(puck(at(P,0,.44f,0),.935f,.10f,.795f,.775f,.05f),BLUE,.5f);U(tor(at(P,1.02f,-.10f,0),.34f,.11f),WHITE,.7f);{V p=at(P,0,.70f,0);float q=sqrtf(p.x*p.x*.72f+p.z*p.z);U(mx(q-.68f,fabsf(p.y)-.05f),hx(0x5a2f1c),.9f);}
    for(int i=0;i<3;i++){float x=-.36f+i*.36f;V p=at(P,x+.07f*sinf(P.y*9+i),1.10f,.0f);U(cap(p,v(0,-.18f,0),v(0,.20f,0),.055f,.03f),hx(0xe6f4fb),.1f);}eyes(.33f,.04f,1.05f);smile(-.28f,.15f);cheeks(-.18f,pk);break;
  case 39: F=P; // cloud
    {V w=hx(0xf2f8ff);U(ell(at(P,0,-.10f,0),v(1.02f,.66f,.72f)),w,.2f);B(sph(at(P,-.56f,.20f,0),.48f),w,.2f,.12f);B(sph(at(P,.02f,.50f,-.02f),.60f),w,.2f,.12f);B(sph(at(P,.60f,.18f,0),.46f),w,.2f,.12f);B(sph(at(P,-.78f,-.28f,.05f),.36f),w,.2f,.12f);B(sph(at(P,.80f,-.28f,.05f),.36f),w,.2f,.12f);
    V c[3]={BLUE,YEL,hx(0xff8fab)};for(int i=0;i<3;i++){V p=at(P,-.44f+i*.44f,-1.02f-(i==1?.10f:0),.10f);U(cap(p,v(0,-.02f,0),v(0,.17f,0),.115f,.02f),c[i],.8f);}}
    eyes(.33f,.06f,1.05f);openm(-.20f,.95f);cheeks(-.15f,PINK);break;
  }
  paint();
}
static float YAW=-.30f,ROLL=0;
static float mapd(V p,int k){P=rz(p,ROLL);scene(k);return m.d;}
static unsigned rs=1;static float rnd(){rs=rs*1664525u+1013904223u;return (rs>>8)/16777216.f;}
static V nor(V p,int k){float e=.0012f;V a=v(1,-1,-1),b=v(-1,-1,1),c=v(-1,1,-1),d=v(1,1,1);return nrm(add(add(mul(a,mapd(add(p,mul(a,e)),k)),mul(b,mapd(add(p,mul(b,e)),k))),add(mul(c,mapd(add(p,mul(c,e)),k)),mul(d,mapd(add(p,mul(d,e)),k)))));}
static float shadow(V o,V d,int k){float r=1,t=.05f;for(int i=0;i<34&&t<4;i++){float h=mapd(add(o,mul(d,t)),k)*.9f;r=mn(r,9*h/t);if(r<.004f)return 0;t+=cl(h,.03f,.25f);}return cl(r,0,1);}
static float ao(V p,V n,int k){float o=0,s=1;for(int i=1;i<6;i++){float h=.035f*i*i*.55f+.02f;o+=(h-mapd(add(p,mul(n,h)),k))*s;s*=.72f;}return cl(1-1.5f*o,.12f,1);}
static V env(V r){V top=v(.92f,.97f,1.05f),bot=v(.42f,.40f,.45f);V c=mix(bot,top,ss(-.6f,.8f,r.y));float bx=ss(.22f,.30f,r.y)*(1-ss(.78f,.88f,r.y))*ss(-.85f,-.75f,r.x)*(1-ss(-.22f,-.12f,r.x))*(r.z>0);c=add(c,mul(v(1,1,1),2.6f*bx));float b2=ss(.55f,.62f,r.x)*(1-ss(.80f,.88f,r.x))*ss(-.2f,-.1f,r.y)*(1-ss(.5f,.6f,r.y));return add(c,mul(v(.7f,.9f,1),.9f*b2));}
int main(int c,char**a){int k=atoi(a[1]),N=atoi(a[2]),S=atoi(a[3]);static const float yw[]={-.30f,.26f,-.20f,.34f,-.36f},rl[]={.05f,-.04f,0,-.06f,.04f,0,.07f};YAW=yw[k%5];ROLL=rl[k%7];if(k==30||k==29||k==9||k==22||k==27)YAW=-.30f;if(k>=40){YAW=k==55||k==52?-.18f:k==43?.1f:-.26f;ROLL=0;}INK=hx(0x141c24);WHITE=hx(0xfbfcfd);YEL=hx(0xffd23f);BLUE=hx(0x22b3f5);DEEP=hx(0x0f68a2);PINK=hx(0xff8fa8);
  unsigned char*o=malloc(N*N*4);V L=nrm(v(-.55f,.95f,.85f)),L2=nrm(v(.9f,.35f,-.45f));float cy=cosf(YAW),sy=sinf(YAW),pt=.13f;(void)cy;(void)sy;
  for(int y=0;y<N;y++)for(int x=0;x<N;x++){V col=v(0,0,0);float al=0;for(int s=0;s<S*S;s++){float jx=(s%S+.5f)/S,jy=(s/S+.5f)/S;float u=((x+jx)/N*2-1)*1.90f,w=(1-(y+jy)/N*2)*1.90f+.26f;
    V ro=v(u*.80f,w*.80f,9),tg=v(u,w,0);V rd=nrm(sub(tg,ro));ro=ry(rx(ro,pt),-YAW);rd=ry(rx(rd,pt),-YAW);float t=7;int hit=0;for(int i=0;i<90;i++){V p=add(ro,mul(rd,t));float d=mapd(p,k);if(d<.0012f){hit=1;break;}t+=d*.85f;if(t>12)break;}
    if(!hit)continue;al+=1;V p=add(ro,mul(rd,t));mapd(p,k);M h=m;V n=nor(p,k);V l=ry(rx(L,pt*.0f),-YAW),l2=ry(L2,-YAW);V r=sub(rd,mul(n,2*dot(rd,n)));V rv=ry(r,YAW);V nv=ry(n,YAW);
    if(h.e){col=add(col,mul(h.c,1.25f));continue;}
    float nl=dot(n,l),sh=nl>-.2f?shadow(add(p,mul(n,.02f)),l,k):0,oc=ao(p,n,k);float df=cl(nl*.82f+.18f,0,1);sh=.18f+.82f*sh;
    V sss=mv(h.c,add(h.c,v(.25f,.22f,.22f)));V amb=mix(v(.44f,.42f,.48f),v(.74f,.80f,.90f),nv.y*.5f+.5f);
    V q=add(mul(mv(h.c,v(1.0f,.965f,.90f)),1.02f*df*sh),mul(mv(h.c,amb),.62f*oc));q=add(q,mul(sss,.16f*cl(1-fabsf(nl),0,1)*oc));
    float fr=powf(cl(1+dot(rd,n),0,1),4);float rm=powf(cl(1+dot(rd,n),0,1),2.2f)*cl(dot(n,l2)+.35f,0,1);q=add(q,mul(v(.55f,.80f,1),.55f*rm*oc));
    V H=nrm(sub(l,rd));float nh=cl(dot(n,H),0,1);q=add(q,mul(v(1,1,1),sh*(.10f*powf(nh,14)+h.g*.45f*powf(nh,90))));
    q=add(q,mul(env(rv),(h.g*.10f+(.04f+h.g*.55f)*fr)*(.4f+.6f*oc)*(h.g>.85f?(h.c.x+h.c.y+h.c.z<.2f?.55f:1.3f):1)));col=add(col,q);}
    int i=(y*N+x)*4;float n=al>0?al:1;col=mul(col,1/n);float cc[3]={col.x,col.y,col.z};for(int j=0;j<3;j++){float z=cc[j]*1.02f;z=z<.75f?z:.75f+(1-expf(-(z-.75f)*2.2f))*.27f;o[i+j]=(unsigned char)(255*powf(cl(z,0,1),1/2.2f)+.5f);}o[i+3]=(unsigned char)(255*al/(S*S)+.5f);}
  fwrite(o,1,N*N*4,stdout);return 0;}
