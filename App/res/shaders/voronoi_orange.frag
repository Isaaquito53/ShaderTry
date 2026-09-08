#version 450


layout(location = 0) in vec2 fragCoord;
layout(location = 1) in vec2 iResolution;
layout(location = 2) in float iTime;
layout(location = 3) in vec2 iMouse;

layout(location = 0) out vec4 fragColor;

// Noise stuff -----------------------------------------------

// Random noise generation
float NoiseGeneration(vec2 p){
    return fract(sin(p.x*100.+p.y*352.)*10000.);
}

// Random noise patches
float NoisePatches(vec2 p){
    vec2 grid = smoothstep(0., 1.,fract(p));
    vec2 ind = floor(p);
    
    float bl = NoiseGeneration(ind);
    float br = NoiseGeneration(ind + vec2(1.,0.));
    float b = mix(bl, br, grid.x);
    
    float tl = NoiseGeneration(ind + vec2(0.,1.));
    float tr = NoiseGeneration(ind + vec2(1.,1.));
    float t = mix(tl, tr, grid.x);
    
    return mix(b, t, grid.y);
}

// Fractal noise
float FractalNoise(vec2 p, int it){
    float c = NoisePatches(p*4.);
    
    for (int i = 1; i < it; i++){
        c+= NoisePatches(p*pow(2.,float(2+i)))/pow(2.,float(i));
    }
    
    c /= 2.;
    
    return c;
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
			vec3  r = vec3( b ) - f + NoiseGeneration( vec3(p + b).xy );
			float d = dot( r, r );
			res = min( res, d );
		}
    return sqrt( res );
}

void main() {
    vec2 uv = (fragCoord*iResolution.xy * 2. - iResolution.xy) / iResolution.y;
	vec2 px = fragCoord*iResolution;
	float px_size = 100.0;
	px = vec2(int(px.x/px_size), int(px.y/px_size));
	
    // Coloring
    vec3 col = vec3(FractalNoise(uv*2.0+10.0, 6));	//vec3(1.0) - vec3(voronoi(vec3(uv*4.0,0.0))*1.0);
	//col *= vec3(2.0,0.7,0.0);
	//col = vec3(px.x/600);
    fragColor = vec4(col, 1);
}