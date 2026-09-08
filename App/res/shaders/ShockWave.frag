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
float planeEffect = 1.0;

float tileSize = 20.0;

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

// Random noise patches
float NoiseXY(vec2 p){
    vec2 grid = smoothstep(0., 1.,fract(p));
    vec2 ind = floor(p);
    
    float bl = RandomGenerationXY(ind);
    float br = RandomGenerationXY(ind + vec2(50.,0.));
    float b = mix(bl, br, grid.x);
    
    float tl = RandomGenerationXY(ind + vec2(0.,50.));
    float tr = RandomGenerationXY(ind + vec2(50.,50.));
    float t = mix(tl, tr, grid.x);
    
    return mix(b, t, grid.y);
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

// Fractal noise
float FractalNoiseXY(vec2 p, int it){
    float c = NoiseXY(p*4.);
    
    for (int i = 1; i < it; i++){
        c+= NoiseXY(p*pow(2.,float(2+i)))/pow(2.,float(i));
    }
    
    c /= 2.;
    
    return c;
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

// Voronoi
float voronoi( in vec3 x )
{
    ivec3 p = ivec3(floor( x.x ), floor(x.y), floor(x.z));
    vec3  f = fract( x );

    float res = 8.0;
	for( int k=-1; k<=1; k++ )
    for( int j=-1; j<=1; j++ )
		for( int i=-1; i<=1; i++ )
		{
			ivec3 b = ivec3( i, j, k );
			vec3  r = vec3( b ) - f + RandomGenerationXYZ( vec3(p + b), RING_NOISE );
			float d = dot( r, r );
			res = min( res, d );
		}
    return sqrt( res );
}

// Smooth -------------

// sMin
float sMin(float a, float b)
{
  float x = b - a;
  return 0.5 * (a+b - sqrt(x*x+SMOOTH_FACTOR));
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
		rid.y = 0.0;
		rid.z += clamp(RandomGenerationXY(rid.zx + 2.0), 0.25, 0.5);
        vec3 r = p - s*rid;
		vec3 pBox = geomTransform(r, vec3(0.0), vec3(0.0));
        d = min( d, sdBox(pBox, vec3(1.0, 20.0, 1.0)) );
    }
    return d;
}

// rectangular repetition - ONLY WORKS FOR SYMMETRIC SHAPES
vec2 repeat_rectangular_ONLY_SYMMETRIC_SDFS( vec2 p,  vec2 size, float s )
{
    p = abs(p/s) - (vec2(size)*0.5-0.5);
    p.xy = (p.x<p.y) ? p.yx : p.xy;
    p.y -= min(0.0, round(p.y));
    return p*s;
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
	vec3 pSphere = geomTransform(p, vec3(0.0, -2.0+sin(PI*iTime*rotationSpeed*2.0)*sphereBounce, iTime-10.0), vec3(0.0));
	float sphere = sdSphere(pSphere, 1.0);
	/*
	// Ring (2)
	vec3 pTorus = geomTransform(p, vec3(0.0, -1.0, 0.0), vec3(cos(PI*iTime*rotationTime*rotationSpeed)*0.2,0.0,sin(PI*iTime*rotationTime*rotationSpeed)*0.2));
	float torus = sdTorus(pTorus, vec2(1.25, 0.1));
	
	// Octahedrons (3)
	vec3 pOcta = geomTransform(p, vec3(0.0), vec3(0.0, PI*iTime*rotationTime*rotationSpeed, 0.0));
	float octahedron = limited_repeatedOcta(pOcta, 2.0);
	
	// Choose material from the closest sdf
	float matID = 1.0;
	
	if (torus < sphere)
	{
		matID = 2.0;
		if (octahedron < torus)
			matID = 3.0;
	}
	
	if (octahedron < sphere)
	{
		matID = 3.0;
		if (torus < octahedron)
			matID = 2.0;
	}
	
	return vec2(min(octahedron, min(torus, sphere)), matID);
	*/
	return vec2(sphere, 1.0);
}

vec2 drawPilars(vec3 p)
{
	float d = repeatedPilars(p, 10.0);
	
	return vec2(d, 4.0);
}

vec2 drawWalls(vec3 p)
{
	vec3 leftPos = vec3(-3.0, 0.0, iTime);
	vec3 pLeft = geomTransform(p, leftPos, vec3(0.0));
    float leftWall = sdBox(pLeft, vec3(1.0, 20.0, 100.0));
	
	vec3 rightPos = vec3(3.0, 0.0, iTime);
	vec3 pRight = geomTransform(p, rightPos, vec3(0.0));
	float rightWall = sdBox(pRight, vec3(1.0, 20.0, 100.0));
	
	return vec2(min(leftWall, rightWall), 4.0);
}

vec2 sdf(vec3 p)
{
	//vec3 pSphere = geomTransform(p, vec3(0.0, -2.0+sin(iTime*0.75)*0.2, 0.0), vec3(0.0));
	//float sphere = sdSphere(pSphere, 1.0);
	//vec3 pBox = geomTransform(p, vec3(0.0), vec3(0.0));
	//float box = sdBox(pBox, vec3(1.5, 0.5, 0.5));
	
	//vec3 pTorus = geomTransform(p, vec3(0.0, -1.0, 0.0), vec3(cos(iTime*0.75)*0.2,0.0,sin(iTime*0.5)*0.2));
	//float torus = sdTorus(pTorus, vec2(1.25, 0.1));
	//vec3 pRep = geomTransform(p, vec3(0.0, -0.5, 0.0), vec3(0.0, iTime, 0.0));
	//vec2 rep = repeat_rectangular_ONLY_SYMMETRIC_SDFS(pRep.xz, vec2(2.0, 2.0), 1.0);
	//vec3 pOcta = geomTransform(vec3(rep.x, pRep.y, rep.y), vec3(0.0), vec3(0.0, 0.0, 0.5));
	//float octahedron = sdOctahedron(pOcta, vec3(1.0, 2.0, 1.0), 0.25);
	
	//vec3 pOcta = geomTransform(p, vec3(0.0), vec3(0.0, iTime, 0.0));
	//float octahedron = limited_repeatedOcta(pOcta, 2.0);
	
	// Plane (0)
	float plane = sdPlane(p, vec3(0,1.0,0), NoiseXYZ(p+iTime*0.35, SPHERE_NOISE)*planeEffect);
	// Figure (sphere: 1 | ring: 2 | octahedrons: 3)
	vec2 figure = drawFigure(p);
	// Pilars (4)
	vec2 pilars = drawWalls(p);
	
	// Choose material from the closest sdf
	float matID = 0.0;
	
	if (figure.x < plane)
	{
		matID = figure.y;
		if (pilars.x < figure.x)
			matID = pilars.y;
	}
	
	if (pilars.x < plane)
	{
		matID = pilars.y;
		if (figure.x < pilars.x)
			matID = figure.y;
	}
	
	return vec2(min(plane, min(figure.x, pilars.x)), matID);
}

vec2 sdf2(vec3 p)
{
	RING_NOISE.octaves = 1;
	// Plane (0)
	float planePos = 1.+FractalNoiseXYZ(p+ vec3(iTime*0.01, 0.0, iTime*-0.025), RING_NOISE) * 0.5;
	planePos += NoiseXYZ(p, RING_NOISE) * sin(iTime) * 0.05;
	float plane = sdPlane(p, vec3(0,planePos,0), 1.0);
	
	return vec2(plane, 0.0);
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

// fast space repetition by mirroring every other instance
float repeated_mirrored( vec3 p, float s )
{
    vec3 id = round(p/s);
    vec3  r = p - s*id;
    vec3 m = vec3( ((int(id.x)&1)==0) ? r.x : -r.x,
                   ((int(id.y)&1)==0) ? r.y : -r.y,
				   ((int(id.z)&1)==0) ? r.z : -r.z);
    return sdf( m ).x;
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
			d_mat.x *= 0.14	;
		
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
		vec3 voroPos = pos * 10.0;
		mate *= vec3(77./255, 75./255, 63./255)
			- voronoiCobble(voroPos, RING_NOISE) * 2.0;
	}
	if (matID == 1.0)
	{
		vec3 voroPos = vec3(pos.x+iTime/2.0, pos.y, pos.z);
		float voroNoise = voronoiBubble(voroPos, SPHERE_NOISE);
		mate *= vec3(53./255, 181./255, 27./255) - voroNoise;
		if (distance(vec3(voroNoise), vec3(1.0)) < SPHERE_NOISE.threshold.x)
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

    if( t>-0.5 && t < 100.0 )
    {
        vec3 pos = ro + t*rd;
        vec3 nor = calcNormal( pos );
        
        vec3 mate = getMaterial(pos, matID);

        // key light
        vec3  lig = normalize( vec3(0.0, 0.1, 0.0) );
		// diffuse light (same logic as Learn-OpenGL)
        float dif = clamp( dot( nor, lig ), 0.0, 1.0 ) * 
                    shadow( pos, lig, 0.01, 300.0);
		
		dif = cartoonDiffuse(dif);

		col += mate * 4.0*dif/*vec3(3.0*iTime/200.*sin(iTime*PI/13.5))*/;
        
        // fog
        col *= exp( -0.0005*t*t*t );
    }
	else
		col = vec3(0.0001 * t);

	return col;
}

void main() {
	if (iTime >= 62.0)
		sphereBounce = 0.7;
	if (iTime >= 78.0)
		planeEffect = 3.0;
	if (iTime >= 155)
		planeEffect = 1.0;
		
    vec2 uv = (fragCoord*iResolution.xy * 2. - iResolution.xy) / iResolution.y;
	vec2 m = (iMouse.xy * 2. - iResolution.xy) / iResolution.y*2.;
    // Initialization
    vec3 ro = vec3(0.0, 3.0, -iTime); 	// ray origin
    vec3 rd = normalize(vec3(uv-vec2(0.0, 0.3), 1)); 	// ray direction
    vec3 col = vec3(0);               	// final pixel color
	
	//ro.xzy *= rotX3D(-m.y) * rotZ3D(-m.x);
	//rd.xzy *= rotX3D(-m.y) * rotZ3D(-m.x);
	
	// Coloring
    col = render(ro, rd);
	
	
    fragColor = vec4(col, 1.0);
}