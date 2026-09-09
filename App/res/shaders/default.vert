#version 450

layout(binding = 0) uniform UniformBufferObject {
    mat4 model;
    mat4 view;
    mat4 proj;
    vec2 resolution;
    float time;
    vec2 mouse;
} ubo;

layout(location = 0) in vec3 inPosition;
layout(location = 1) in vec3 inColor;
layout(location = 2) in vec2 inTexCoord;

layout(location = 0) out vec2 fragCoord;
layout(location = 1) out vec2 iResolution;
layout(location = 2) out float iTime;
layout(location = 3) out vec2 iMouse;


void main() {
    gl_Position = ubo.proj * ubo.view * ubo.model * vec4(inPosition, 1.0);
    fragCoord = inTexCoord;
    iResolution = ubo.resolution;
    iTime = ubo.time;
    iMouse = ubo.mouse;
}