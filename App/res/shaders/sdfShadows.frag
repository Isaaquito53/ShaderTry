/*
* Made by Isaaquito53.
* All the content has been obtained and used thanks to Inigo Quilez.
* Additionally I revised the Learn-OpenGL website to understand the 
* shadow function.
* ----------------------------------------------------------------------------
* SDF Shadows:
* This is a fragment shader that shows a figure made using the max function
* between a SDF sphere and a SDF box. It uses ray-marching and the Tetrahedron
* technique to obtain the normals of the SDFs and then use them to compute
* diffuse lightning and shadows. 
*/

#version 450

layout(location = 0) in vec2 fragCoord;
layout(location = 1) in vec2 iResolution;
layout(location = 2) in float iTime;
layout(location = 3) in vec2 iMouse;

layout(location = 0) out vec4 fragColor;

float SMOOTH_FACTOR = iMouse.y / iResolution.y;

// SDFs --------------------------------

// Sphere
float sdSphere( vec3 p, vec3 pSphere, float r )
{
  return length(p + pSphere) - r;
}

// Box
float sdBox( vec3 p, vec3 pBox, vec3 b )
{
  vec3 q = abs(p+ pBox) - b;
  return length(max(q,0.0)) + min(max(q.x,max(q.y,q.z)),0.0);
}

float sdPlane( vec3 p, vec3 n, float h )
{
  // n must be normalized
  return dot(p,n) + h;
}

float sdf(vec3 p)
{
  float sphere = sdSphere(p, vec3(0.0, 0.25, 0.0), 0.75);
  float box = sdBox(p, vec3(0.0, 0.0, 0.0), vec3(1.5, 0.5, 0.5));
  float plane = sdPlane(p, vec3(0,1.0,0), 0.5);
  
  return min(plane, max(-sphere, box));
}

// Shadows
float shadow( in vec3 ro, in vec3 rd, float mint, float maxt )
{
    float t = mint;
    for( int i=0; i<256 && t<maxt; i++ )
    {
        float h = sdf(ro + rd * t);
        if( h<0.001 )
            return 0.0;
        t += h;
    }
    return 1.0;
}

vec3 calcNormal( in vec3 pos )
{
    vec2 e = vec2(1.0,-1.0)*0.5773*0.0005;
    return normalize( e.xyy*sdf( pos + e.xyy ) + 
					  e.yyx*sdf( pos + e.yyx ) + 
					  e.yxy*sdf( pos + e.yxy ) + 
					  e.xxx*sdf( pos + e.xxx ) );
}

// Raycasting
float castRay( in vec3 ro, in vec3 rd, in int itrs )
{
    // Raymarching
	float t = 0.0;
    for (int i = 0; i < itrs; i++) {
        vec3 p = ro + rd * t;     // position along the ray
	
		float d = sdf(p);
		
        t += d;                   // "march" the ray
        
        if (d < .001) break;      // early stop if close enough
        if (t > 100.) break;      // early stop if too far
    }
	
	return t;
}

vec3 render( in vec3 ro, in vec3 rd)
{ 
    vec3  col = vec3(0.0);
    float t = castRay(ro, rd, 80);

    if( t>-0.5 )
    {
        vec3 pos = ro + t*rd;
        vec3 nor = calcNormal( pos );
        
        // material        
		vec3 mate = vec3(0.3);

        // key light
        vec3  lig = normalize( vec3(0.0, 0.15, 0.3) );
        vec3  hal = normalize( lig-rd );
        float dif = clamp( dot( nor, hal ), 0.0, 1.0 ) * 
                    shadow( pos, lig, 0.01, 300.0);

		col = mate * 4.0*dif*vec3(1.00,0.70,0.5);
        
        // fog
        col *= exp( -0.0005*t*t*t );
    }

	return col;
}

// 2D rotation
mat2 rot2D(float angle){
    float s = sin(angle);
    float c = cos(angle);
    return mat2(c,-s,s,c);
}

void main() {
    vec2 uv = (fragCoord*iResolution.xy * 2. - iResolution.xy) / iResolution.y;
	vec2 m = (iMouse.xy * 2. - iResolution.xy) / iResolution.y*2.;
    // Initialization
    vec3 ro = vec3(0.0, 3.0, -5.0); 	// ray origin
    vec3 rd = normalize(vec3(uv-vec2(0.0, 0.3), 1)); 	// ray direction
    vec3 col = vec3(0);               	// final pixel color
	
	ro.xz *= rot2D(-m.x);
    rd.xz *= rot2D(-m.x);
	
	// Coloring
    col = render(ro, rd);           // color based on distance
	
	
    fragColor = vec4(col, 1);
}