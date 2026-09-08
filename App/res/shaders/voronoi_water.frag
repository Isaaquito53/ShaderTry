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
	
    // Coloring
    vec3 col;
	
	float voro = voronoi(vec3(uv*7.0+vec2(iTime*0.5, iTime*0.75) ,0.0));
	
	col = vec3(voro);
	col += clamp(vec3(1.0-voro), 0.5, 1.0) * vec3(0.0, 0.4, 0.8);
	
    fragColor = vec4(col, 1);
}