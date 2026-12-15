# Release builds run R8 (app/build.gradle, minifyEnabled). Capacitor plugins, AndroidX, Firebase and Play Billing /
# Review ship their own consumer rules; only what they miss belongs here.

# Cordova plugins (cordova-plugin-purchase, cordova-launch-review) are created by class name from res/xml/config.xml
# (Cordova's PluginManager: Class.forName + newInstance). Capacitor's consumer rules keep their public methods but not
# the no-arg constructor, which R8 full mode drops when nothing calls it directly.
-keep class * extends org.apache.cordova.CordovaPlugin { <init>(); public *; }

# Keep line numbers so Play and retrace can map crash stack traces back with mapping.txt.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
