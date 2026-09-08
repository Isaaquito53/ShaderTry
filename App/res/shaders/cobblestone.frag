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

// Voronoi
float voronoi( in vec2 x )
{
    ivec2 p = ivec2(floor( x.x ), floor(x.y));
    vec2  f = fract( x );

    float res = 8.0;
    for( int j=-1; j<=1; j++ )
		for( int i=-1; i<=1; i++ )
		{
			ivec2 b = ivec2( i, j );
			float ng = NoiseGeneration( p + b );
			vec2  r = vec2( b ) - f + ng;
			float d = dot( ng, ng );
			res = min( res, d );
		}
    return sqrt( res );
}

void main() {
    vec2 uv = (fragCoord*iResolution.xy * 2. - iResolution.xy) / iResolution.y; 
    // Coloring
    vec3 col;
	col = vec3(voronoi(uv*40.0)*1.0);
	col += vec3(voronoi(uv*40.0 + 10.0) * 0.1, voronoi(uv*40.0 + 10.0), 0.0);
    fragColor = vec4(col, 1);
}