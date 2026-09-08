#version 450


layout(location = 0) in vec2 fragCoord;
layout(location = 1) in vec2 iResolution;
layout(location = 2) in float iTime;
layout(location = 3) in vec2 iMouse;

layout(location = 0) out vec4 fragColor;

// Noise stuff -----------------------------------------------

// Random noise generation
float NoiseGenerationX(vec2 p){
    return fract(sin(p.x*18648.124)*98952.413);
}

// Random noise patches
float NoisePatches(vec2 p){
    vec2 grid = smoothstep(0., 1.,fract(p));
    vec2 ind = floor(p);
    
    float bl = NoiseGenerationX(ind);
    float br = NoiseGenerationX(ind + vec2(1.,0.));
    float b = mix(bl, br, grid.x);
    
    float tl = NoiseGenerationX(ind + vec2(0.,1.));
    float tr = NoiseGenerationX(ind + vec2(1.,1.));
    float t = mix(tl, tr, grid.x);
    
    return mix(b, t, grid.y);
}

void main() {
    vec2 uv = (fragCoord*iResolution.xy * 2. - iResolution.xy) / iResolution.y; 
    // Coloring
    vec3 col;
	float fov = iMouse.y/iResolution.y*10.;
	float zoom = 4.0*fov;
	float amp = 0.5/fov;
	float timeStep = iMouse.x/iResolution.x;
	if (uv.y < NoisePatches(uv*zoom+1.0*iTime*timeStep)*amp)
		col = vec3(1.0);
	else
		col = vec3(0.0);
    fragColor = vec4(col, 1);
}