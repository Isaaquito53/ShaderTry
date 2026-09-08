#version 450


layout(location = 0) in vec2 fragCoord;
layout(location = 1) in vec2 iResolution;
layout(location = 2) in float iTime;
layout(location = 3) in vec2 iMouse;

layout(location = 0) out vec4 fragColor;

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

// Noise stuff -----------------------------------------------

// Random noise generation
float NoiseGeneration(vec2 p){
    return fract(sin(p.x*100.+p.y*352.)*100.);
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
float FractalNoise(vec2 st, int it) {
    // Initial values
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 0.;
    //
    // Loop of octaves
    for (int i = 0; i < it; i++) {
        value += amplitude * NoisePatches(st*2.0);
        st *= 2.0;
        amplitude *= 0.5;
    }
    return value;
}

// SDF stuff -------------------------------------------------

// Sphere SDF
float sdSphere(vec3 p, float s){
    return length(p) - s;
}

// Box SDF
float sdBox(vec3 p, vec3 b){
    vec3 q = abs(p) -b;
    return length(max(q,0.0)) + min(max(q.x,max(q.y,q.z)),0.0);
}

float sdPlane( vec3 p, vec3 n, float h )
{
  // n must be normalized
  return dot(p,n) + h;
}

// 2D rotation
mat2 rot2D(float angle){
    float s = sin(angle);
    float c = cos(angle);
    return mat2(c,-s,s,c);
}

// Smooth union
float sUnion(float d1, float d2, float k){
    float h = clamp(0.5 + 0.5 * (d2-d1)/k, 0.0, 1.0);
    return mix(d2,d1,h) - k*h*(1.0-h);
}

// Scene distance
float map(vec3 p) {
    vec3 planePos = vec3(0,clamp(2.*FractalNoise(p.xz, 4), 0.0, 1.0),0);
    
    float plane = sdPlane(p-planePos, vec3(0,1,0), 2.);
    
    return plane;
}

void main() {
    vec2 uv = (fragCoord*iResolution.xy * 2. - iResolution.xy) / iResolution.y;
    vec2 m = (iMouse.xy * 2. - iResolution.xy) / iResolution.y*2.;

    // Initialization
    vec3 ro = vec3(0.0, 3.0, -5.0); 	// ray origin
    vec3 rd = normalize(vec3(uv-vec2(0.0, 0.3), 1)); 	// ray direction
	
	ro.xzy *= rotX3D(-m.y) * rotZ3D(-m.x);
	rd.xzy *= rotX3D(-m.y) * rotZ3D(-m.x);
	
    vec3 col = vec3(0);               // final pixel color

    float t = 0.; // total distance travelled
    
    //vec2 roxz = ro.xz, rdxz = rd.xz;
    //ro.xz *= rot2D(-m.x*0.1);
    //rd.xz *= rot2D(-m.x*0.1);
    
    //ro.yz *= rot2D(-m.y*0.2);
    //rd.yz *= rot2D(-m.y*0.2);
    
    //ro.xz = roxz;
    //rd.xz = rdxz;
    
    vec3 p;
    int i = 0;
    float d = 0.;
    // Raymarching
    for (i = 0; i < 100; i++) {
        p = ro + rd * t;     // position along the ray

        d = map(p);         // current distance to the scene

        t += d;                   // "march" the ray
        
        // Transparency (near value)
        if (d < .001) break;      // early stop if close enough
        if (d > 100.) break;      // early stop if too far

    }
    // Coloring
    vec3 sky = vec3(0.1,0.2,1.);
    if (t > 25.)
    {
        float c = 2.*FractalNoise(rd.xy, 8);
        col = vec3(0.2*c, 0.2*c, 0.3*c);
    }
    else if (p.y < -1.5)
        col = vec3(0.2,0.5,0.8);
    else if (p.y > -0.5)
        col = vec3(0.5, 0.5, 0.5);
    else
        col = vec3(NoisePatches(p.xz)*0.5,0.27,0.1);           // color based on distance
    fragColor = vec4(col, 1);
}