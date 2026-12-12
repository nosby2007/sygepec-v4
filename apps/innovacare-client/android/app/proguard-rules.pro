# Release builds run R8 (shrink + obfuscate), which Google Play asks for.
# Capacitor's own rules (kept plugin classes and @PluginMethod methods) come in through
# the capacitor-android library; Firebase and AndroidX bring theirs the same way.
# The WebView @JavascriptInterface bridge is kept by proguard-android-optimize.txt.

# Readable crash stack traces in Play Console (upload mapping.txt from the build artifacts).
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Plugin option/result classes read by reflection in some Capacitor plugins.
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
