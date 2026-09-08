#version 450


layout(location = 0) in vec2 fragCoord;
layout(location = 1) in vec2 iResolution;
layout(location = 2) in float iTime;
layout(location = 3) in vec2 iMouse;

layout(location = 0) out vec4 fragColor;

float SMOOTH_FACTOR = iMouse.y / iResolution.y;
float DISABLE_SHADOWS = 1.0;
float rotationTime = 1.0;
float rotationSpeed = 0.5;
float PI = 3.1416;
float sphereBounce = 0.2;

struct s_NOISE
{
	vec4 randomWave;	float randomSeed;
	vec4 colorThreshold; vec4 threshold;
	float octaves; float initAmplitude; float amplitude; float frequency;
};

s_NOISE SPHERE_NOISE = s_NOISE(
	vec4(131.0, 124.45, 687.124, 1.0),  4311758.14515,
	vec4(245./255, 86./255, 207./255, 1.0), vec4(0.5),
	6, 0.5, 0.5, 2.0
);

s_NOISE RING_NOISE = s_NOISE(
	vec4(131.0, 124.45, 687.124, 1.0),  1494.14515,
	vec4(184./255, 103./255, 164./255, 1.0), vec4(0.5),
	6, 0.5, 0.5, 2.0
);

// Geometric transformations ---------------------------------

// 3D rotations
mat3 rotX3D(float angle){
    float s = sin(angle);
    float c = cos(angle);
    return mat3(1,0,0,   0,c,-s,   0,s,c);
}

mat3 rotY3D(float angle){
    float s = sin(angle);
    float c = cos(angle);
    return mat3(c,0,s,   0,1,0,   -s,0,c);
}

mat3 rotZ3D(float angle){
    float s = sin(angle);
    float c = cos(angle);
    return mat3(c,-s,0,   s,c,0,   0,0,1);
}

vec3 geomTransform(vec3 p, vec3 pos, vec3 rot)
{
	vec3 t = p + pos;
	t *= rotX3D(rot.x);
	t *= rotY3D(rot.y);
	t *= rotZ3D(rot.z);
	return t;
}

// Noise stuff -----------------------------------------------

// Random noise generation
float RandomGenerationXY(vec2 p){
    return fract(sin(p.x*643.124+p.y*8567.2435)*12245.413);
}

float RandomGenerationXYZ(vec3 st, s_NOISE noise) {
    return fract(sin(dot(st.xyz,
                         noise.randomWave.xyz))*
        noise.randomSeed);
}

float NoiseXYZ(vec3 st, s_NOISE noise) {
    vec3 i = floor(st);
    vec3 fp = fract(st);

    // Inigo Quilez code
    float a = RandomGenerationXYZ( i+vec3(0,0,0), noise );
    float b = RandomGenerationXYZ( i+vec3(1,0,0), noise );
    float c = RandomGenerationXYZ( i+vec3(0,1,0), noise );
    float d = RandomGenerationXYZ( i+vec3(1,1,0), noise );
    float e = RandomGenerationXYZ( i+vec3(0,0,1), noise );
    float f = RandomGenerationXYZ( i+vec3(1,0,1), noise );
    float g = RandomGenerationXYZ( i+vec3(0,1,1), noise );
    float h = RandomGenerationXYZ( i+vec3(1,1,1), noise );

    float k0 =   a;
    float k1 =   b - a;
    float k2 =   c - a;
    float k3 =   e - a;
    float k4 =   a - b - c + d;
    float k5 =   a - c - e + g;
    float k6 =   a - b - e + f;
    float k7 = - a + b + c - d + e - f - g + h;

    vec3 u = fp * fp * (3.0 - 2.0 * fp);

    return k0 + k1*u.x + k2*u.y + k3*u.z + k4*u.x*u.y + k5*u.y*u.z + k6*u.z*u.x + k7*u.x*u.y*u.z;
}

float FractalNoiseXYZ(vec3 st, s_NOISE noise) {
    // Initial values
    float value = 0.0;
    float amplitude = noise.initAmplitude;
    float frequency = 0.;
    //
    // Loop of octaves
    for (int i = 0; i < noise.octaves; i++) {
        value += amplitude * NoiseXYZ(st*noise.frequency, noise);
        st *= noise.frequency;
        amplitude *= noise.amplitude;
    }
    return value;
}

// Voronoi
float voronoiBubble(vec3 x, s_NOISE noise)
{
    ivec3 p = ivec3(floor( x.x ), floor(x.y), floor(x.z));
    vec3  f = fract( x );

    float res = 8.0;
	for( int k=-1; k<=1; k++ )
    for( int j=-1; j<=1; j++ )
		for( int i=-1; i<=1; i++ )
		{
			ivec3 b = ivec3( i, j, k );
			vec3  r = vec3( b ) - f + RandomGenerationXYZ( vec3(p + b), noise );
			float d = dot( r, r );
			res = min( res, d );
		}
    return sqrt( res );
}

float voronoiCobble( vec3 x, s_NOISE noise )
{
    ivec3 p = ivec3(floor( x.x ), floor(x.y), floor(x.z));
    vec3  f = fract( x );

    float res = 1.0;
	for( int k=-1; k<=1; k++ )
    for( int j=-1; j<=1; j++ )
		for( int i=-1; i<=1; i++ )
		{
			ivec3 b = ivec3( i, j, k );
			float ng = RandomGenerationXYZ( vec3(p + b), noise );
			vec3  r = vec3( b ) - f + ng;
			float d = dot( ng, ng );
			res = min( res, d );
		}
    return sqrt( res );
}

// SDFs --------------------------------

// Sphere
float sdSphere( vec3 p, float r )
{
  return length(p) - r;
}

// Box
float sdBox( vec3 p, vec3 b )
{
  vec3 q = abs(p) - b;
  return length(max(q,0.0)) + min(max(q.x,max(q.y,q.z)),0.0);
}

float sdPlane( vec3 p, vec3 n, float h )
{
  // n must be normalized
  return dot(p,n) + h;
}

float sdTorus( vec3 p, vec2 t )
{
  vec2 q = vec2(length(p.xz)-t.x,p.y);
  return length(q)-t.y;
}

float sdOctahedron( vec3 p, vec3 scale, float s )
{
  p = abs(p) / scale;
  float m = p.x+p.y+p.z-s;
  vec3 q;
       if( 3.0*p.x < m ) q = p.xyz;
  else if( 3.0*p.y < m ) q = p.yzx;
  else if( 3.0*p.z < m ) q = p.zxy;
  else return m*0.57735027;
    
  float k = clamp(0.5*(q.z-q.y+s),0.0,s); 
  return length(vec3(q.x,q.y-s+k,q.z-k)); 
}

// Repeat
float repeatedPilars( vec3 p, float s )
{
	vec3 id = round(p/s);	// Change 3D domain by tile
    vec3  o = sign(p-s*id); // neighbor offset direction
    
    float d = 1e20;
    for( int k=0; k<2; k++ )
	for( int j=0; j<2; j++ )
    for( int i=0; i<2; i++ )
    {
        vec3 rid = id + vec3(i,j,k)*o;
		rid.x += clamp(RandomGenerationXY(rid.xz + 2.0), 0.25, 0.5);
		rid.y = clamp(RandomGenerationXY(rid.xz + 3.0), -1.0, 1.0) * 10.0;
		rid.z += clamp(RandomGenerationXY(rid.zx + 2.0), 0.25, 0.5);
        vec3 r = p - s*rid;
		vec3 angles = vec3(RandomGenerationXY(rid.xz + 2.0)*PI/2,
		RandomGenerationXY(rid.xz + 2.0)*PI/2,
		RandomGenerationXY(rid.xz + 2.0)*PI/2
		);
		vec3 pBox = geomTransform(r, vec3(0.0), angles);
        d = min( d, sdBox(pBox, vec3(1.0, 2.0, 1.0)) );
    }
    return d;
}

float repeatedOctah( vec3 p, float s )
{
	vec3 id = round(p/s);	// Change 3D domain by tile
    vec3  o = sign(p-s*id); // neighbor offset direction
    
    float d = 1e20;
    for( int k=0; k<2; k++ )
	for( int j=0; j<2; j++ )
    for( int i=0; i<2; i++ )
    {
        vec3 rid = id + vec3(i,j,k)*o;
		rid.x += clamp(RandomGenerationXY(rid.xz + 2.0), 0.25, 0.5);
		rid.y = clamp(RandomGenerationXY(rid.xz + 3.0), -1.0, 1.0) * 10.0;
		rid.z += clamp(RandomGenerationXY(rid.zx + 2.0), 0.25, 0.5);
        vec3 r = p - s*rid;
		vec3 angles = vec3(RandomGenerationXY(rid.xz + 2.0)*PI/2,
		RandomGenerationXY(rid.xz + 2.0)*PI/2,
		RandomGenerationXY(rid.xz + 2.0)*PI/2
		);
		vec3 pBox = geomTransform(r, vec3(0.0), angles);
        d = min( d, sdOctahedron(pBox, vec3(1.0, 2.0, 1.0), 0.25) );
    }
    return d;
}

float repeatedTorus( vec3 p, float s )
{
	vec3 id = round(p/s);	// Change 3D domain by tile
    vec3  o = sign(p-s*id); // neighbor offset direction
    
    float d = 1e20;
    for( int k=0; k<2; k++ )
	for( int j=0; j<2; j++ )
    for( int i=0; i<2; i++ )
    {
        vec3 rid = id + vec3(i,j,k)*o;
		rid.x += clamp(RandomGenerationXY(rid.xz + 1.0), 0.25, 0.5);
		rid.y = clamp(RandomGenerationXY(rid.xz + 2.0), -1.0, 1.0) * 10.0;
		rid.z += clamp(RandomGenerationXY(rid.zx + 1.0), 0.25, 0.5);
        vec3 r = p - s*rid;
		vec3 angles = vec3(RandomGenerationXY(rid.xz + 2.0)*PI/2,
		RandomGenerationXY(rid.xz + 1.0)*PI/2,
		RandomGenerationXY(rid.xz + 3.0)*PI/2
		);
		vec3 pBox = geomTransform(r, vec3(0.0), angles);
        d = min( d, sdTorus(pBox, vec2(2.0, 0.2)) );
    }
    return d;
}

// corrected limited/finite repetition
float limited_repeatedOcta( vec3 p, float s )
{
	vec3 size = vec3(2.0,1.0,2.0);

    vec3 id = round(p/s);
    vec3  o = sign(p-s*id);
    float d = 1e20;
	for( int k=0; k<2; k++ )
    for( int j=0; j<2; j++ )
    for( int i=0; i<2; i++ )
    {
		
		vec3 rid = id + vec3(i,j,k)*o;
		// limited repetition
		vec3 minClamp = vec3(1.0);
		vec3 modSize = size/2.0;
		if (fract(modSize.x) == 0.0)
			minClamp.x += modSize.x;
		if (fract(modSize.y) == 0.0)
			minClamp.y += modSize.y;
		if (fract(modSize.z) == 0.0)
			minClamp.z += modSize.z;
		
		rid = clamp(rid,-(size-minClamp)*0.5,(size-1.0)*0.5);
		vec3 r = p - s*rid;
		vec3 pOcta = geomTransform(r, (minClamp-1.5), 
			vec3((0.5 - 2.0*rid.z) *0.75, 0.0, (-0.5 + 2.0*rid.x) *0.75 ));
		d = min( d, sdOctahedron(pOcta, vec3(1.0, 2.0, 1.0), 0.25) );
    }
    return d;
}

vec2 drawFigure(vec3 p)
{
	// Sphere (1)
	vec3 pSphere = geomTransform(p, vec3(0.0, -30.0+sin(PI*iTime*rotationSpeed*2.0)*sphereBounce, 0.0), vec3(0.0));
	float sphere = sdSphere(pSphere, 1.0);
	
	// Choose material from the closest sdf
	float matID = 1.0;
	
	return vec2(sphere, matID);
}

vec2 drawPilars(vec3 p)
{
	//float pil = repeatedPilars(p, 12.0);
	float tor = repeatedTorus(p, 10.0);
	
	return vec2(tor, 2.0);
}

vec2 drawSongs(vec3 p)
{
	vec3 pB0 = geomTransform(p, vec3(-7.0*sin(iTime), -30.0+sin(iTime)*cos(iTime), -7.0*cos(iTime)), vec3(0.0));
	float octah0 = sdSphere(pB0, 0.25);
	
	float octah1 = 1000000.0;
	vec3 pB1 = geomTransform(p, vec3(-7.0*sin(iTime+0.75), -30.0+sin(iTime+0.75)*cos(iTime), -7.0*cos(iTime+0.75)), vec3(0.0));
	if (iTime >= 8.0)
		octah1 = sdSphere(pB1, 0.25);
	
	float octah2 = 1000000.0;
	vec3 pB2 = geomTransform(p, vec3(-7.0*sin(iTime+1.5), -30.0+sin(iTime+1.5)*cos(iTime), -7.0*cos(iTime+1.5)), vec3(0.0));
	if (iTime >= 16.0)
		octah2 = sdSphere(pB2, 0.25);
	
	float octah3 = 1000000.0;
	vec3 pB3 = geomTransform(p, vec3(-7.0*sin(iTime+2.250), -30.0+sin(iTime+2.250)*cos(iTime), -7.0*cos(iTime+2.250)), vec3(0.0));
	if (iTime >= 24.0)
		octah3 = sdSphere(pB3, 0.25);
	
	float octah4 = 1000000.0;
	vec3 pB4 = geomTransform(p, vec3(-7.0*sin(iTime+3.0), -30.0+sin(iTime+3.0)*cos(iTime), -7.0*cos(iTime+3.0)), vec3(0.0));
	if (iTime >= 32.0)
		octah4 = sdSphere(pB4, 0.25);
	
	float octah5 = 1000000.0;
	vec3 pB5 = geomTransform(p, vec3(-7.0*sin(iTime+3.750), -30.0+sin(iTime+3.750)*cos(iTime), -7.0*cos(iTime+3.750)), vec3(0.0));
	if (iTime >= 40.0)
		octah5 = sdSphere(pB5, 0.25);
	
	float octah6 = 1000000.0;
	vec3 pB6 = geomTransform(p, vec3(-7.0*sin(iTime+4.5), -30.0+sin(iTime+4.5)*cos(iTime), -7.0*cos(iTime+4.5)), vec3(0.0));
	if (iTime >= 48.0)
		octah6 = sdSphere(pB6, 0.25);
	
	float octah7 = 1000000.0;
	vec3 pB7 = geomTransform(p, vec3(-7.0*sin(iTime+5.250), -30.0+sin(iTime+5.250)*cos(iTime), -7.0*cos(iTime+5.250)), vec3(0.0));
	if (iTime >= 56.0)
		octah7 = sdSphere(pB7, 0.25);
	
	float matID = 3.0;
	
	return vec2( min( octah0, min( octah1, min( octah2, min( octah3, min( octah4, min( octah5, min(octah6, octah7) ) ) ) ) ) ) , matID);
}

vec2 sdf(vec3 p)
{
	// Figure (sphere: 1)
	vec2 figure = drawFigure(p);
	// Butterflies
	vec2 songs = drawSongs(p);
	
	// Choose material from the closest sdf
	float matID = 2.0;
	
	if (figure.x < songs.x)
	{
		matID = figure.y;
	}
	
	return vec2(min(songs.x, figure.x), matID);
}

// Shadows
float shadow( in vec3 ro, in vec3 rd, float mint, float maxt )
{
    float t = mint;
    for( int i=0; i<256 && t<maxt; i++ )
    {
        float h = sdf(ro + rd * t).x;
        if( h<0.001 )
            return DISABLE_SHADOWS;
        t += h;
    }
    return 1.0;
}

vec3 calcNormal( in vec3 pos )
{
	// Obtain the normal of SDFs with the gradient, using Tetrahedron technique
    vec2 e = vec2(1.0,-1.0)*0.5773*0.0005;
    return normalize( e.xyy*sdf( pos + e.xyy ).x + 
					  e.yyx*sdf( pos + e.yyx ).x + 
					  e.yxy*sdf( pos + e.yxy ).x + 
					  e.xxx*sdf( pos + e.xxx ).x );
}

// Raycasting
vec2 castRay( in vec3 ro, in vec3 rd, in int itrs )
{
    // Raymarching
	float t = 0.0;
	float matID;
    for (int i = 0; i < itrs; i++) {
        vec3 p = ro + rd * t;     // position along the ray
		
		vec2 d_mat = sdf(p);
		if (d_mat.y == 1.0)
			d_mat.x *= 0.08	;
		
        t += d_mat.x;                   // "march" the ray
		matID = d_mat.y;				// Decide material
        
        if (d_mat.x < .001) break;      // early stop if close enough
        if (t > 100.) break;      // early stop if too far
    }
	
	return vec2(t, matID);
}

float cartoonDiffuse(float dif)
{
	if (dif < 0.01)
		dif = 0.01;
	else if (dif < 0.25)
		dif = 0.25;
	else if (dif < 0.5)
		dif = 0.5;
	else if (dif < 0.75)
		dif = 0.75;
	else
		dif = 1.0;
	return dif;
}

vec3 getMaterial(vec3 pos, float matID)
{
	// material       		
	vec3 mate = vec3(38./255, 51./255, 36./255) / 0.75;
	
	if (matID == 0.0)
	{
		vec3 voroPos = pos * 10.0 + vec3(iTime*10.0, 0.0, 0.0);
		mate *= vec3(77./255, 75./255, 63./255)
			- voronoiCobble(voroPos, RING_NOISE) * 2.0;
	}
	if (matID == 1.0)
	{
		vec3 voroPos = vec3(pos.x+iTime/2.0, pos.y, pos.z);
		float voroNoise = voronoiBubble(voroPos, SPHERE_NOISE);
		mate = SPHERE_NOISE.colorThreshold.xyz - 1.0+voroNoise;
	}
	if (matID == 2.0 || matID == 3.0)
	{
		vec3 noisePos = vec3(pos.x+iTime/2.0, pos.y, pos.z);
		float fracNoise = FractalNoiseXYZ(noisePos, RING_NOISE);
		if (matID == 2.0)
			mate *= vec3(245./255, 86./255, 207./255) * 1.5 - fracNoise;
		if (matID == 3.0)
			mate *= vec3(177./255, 46./255, 217./255) - fracNoise;
	}
	if (matID == 4.0)
	{
		vec3 voroPos = vec3(pos.x * 2.0, pos.y * 10.0, pos.z* 2.0);
		mate *= vec3(0.5)
			- voronoiCobble(voroPos, RING_NOISE) * 2.0;
	}
	
	return mate;
}

vec3 render( in vec3 ro, in vec3 rd)
{ 
    vec3  col = vec3(0.0);
    vec2 t_mat = castRay(ro, rd, 80);
	float t = t_mat.x;
	float matID = t_mat.y;

    if( t>-0.1 && t < 100.0 )
    {
        vec3 pos = ro + t*rd;
        
        vec3 mate = getMaterial(pos, matID);

        // key light
		// diffuse light (same logic as Learn-OpenGL)

		col += mate * 4.0;//*vec3(3.0*iTime/200.*sin(iTime*PI/13.5));
        
        // fog
        col *= exp( -0.0005*t*t*t );
    }
	else
		col = vec3(0.01);

	return col;
}

void main() {
    vec2 uv = (fragCoord*iResolution.xy * 2. - iResolution.xy) / iResolution.y;
	vec2 m = (iMouse.xy * 2. - iResolution.xy) / iResolution.y*2.;
    // Initialization
    vec3 ro = vec3(0.0, 32.0, -12.0); 	// ray origin
    vec3 rd = normalize(vec3(uv-vec2(0.0, 0.3), 1)); 	// ray direction
    vec3 col = vec3(0);               	// final pixel color
	
	//ro.xzy *= rotX3D(-m.y) * rotZ3D(-m.x);
	//rd.xzy *= rotX3D(-m.y) * rotZ3D(-m.x);
	
	// Coloring
    col = render(ro, rd);
	
	
    fragColor = vec4(col, 1.0);
}