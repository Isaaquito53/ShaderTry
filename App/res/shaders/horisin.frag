#version 450


layout(location = 0) in vec2 fragCoord;
layout(location = 1) in vec2 iResolution;
layout(location = 2) in float iTime;
layout(location = 3) in vec2 iMouse;

layout(location = 0) out vec4 fragColor;

// Noise stuff -----------------------------------------------

// Random noise generation
float NoiseGeneration(vec2 p){
    return fract(sin(p.x*10120.+p.y*352.)*10000.);
}

void main() {
    vec2 uv = (fragCoord*iResolution.xy * 2. - iResolution.xy) / iResolution.y; 
    // Coloring
    vec3 col;
	float freq = 1.0;
	float fov = 0.1;
	if (uv.y < min(min(dot(sin(uv.x*iTime*100.0), sin(uv.x*freq)), +sin(uv.x*freq)), -sin(uv.x*freq))*fov)
		col = vec3(1.0);
	else
		col = vec3(0.0);
    fragColor = vec4(col, 1);
}