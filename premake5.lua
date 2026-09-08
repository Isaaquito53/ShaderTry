workspace "ShaderTry"
	architecture "x64"
	
	configurations
	{
		"Debug",
		"Release",
		"Dist"
	}
	
	flags
	{
		"MultiProcessorCompile"
	}
	
outputdir = "%{cfg.buildcfg}-%{cfg.system}-%{cfg.architecture}"

project "ShaderTry"
	location "."
	kind "ConsoleApp"
	language "C++"
	
	targetdir ("./")
	objdir ("bin-int/" .. outputdir .. "/%{prj.name}")
	
	files
	{
		"App/src/**.h",
		"App/src/**.cpp",
		"App/vendor/imgui/**.h",
		"App/vendor/imgui/**.cpp"
	}
	
	includedirs
	{
		"App/src",
		"App/vendor",
		"App/include",
		"C:/VulkanSDK/1.4.304.1/Include"
	}
	
	libdirs
	{
		"App/lib"
	}
	
	links
	{
		"vulkan-1.lib",
		"glfw3.lib"
	}
	
	filter "system:windows"
		cppdialect "C++17"
		staticruntime "Off"
		systemversion "latest"

	filter "configurations:Debug"
		defines "_DEBUG"
		symbols "On"

	filter "configurations:Release"
		defines "_RELEASE"
		optimize "On"

	filter "configurations:Dist"
		defines "_DIST"
		optimize "On"