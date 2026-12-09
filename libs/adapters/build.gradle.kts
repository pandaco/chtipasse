// Adaptateurs sortants : GTFS statique, GTFS-RT, V'Lille (GBFS), favoris. Tout est commun aux
// cibles sauf l'accès au système (Platform.kt) : java.io / java.net / java.util.zip pour la JVM et
// Android dans le source set jvmShared ; pour JS, Node ou navigateur selon l'environnement d'exécution.
import org.jetbrains.kotlin.gradle.ExperimentalKotlinGradlePluginApi
import org.jetbrains.kotlin.gradle.plugin.KotlinPlatformType

plugins {
    id("chtipasse.kmp-library")
}

kotlin {
    // Hiérarchie de source sets encore expérimentale dans le plugin Kotlin : acceptée explicitement
    @OptIn(ExperimentalKotlinGradlePluginApi::class)
    applyDefaultHierarchyTemplate {
        common {
            group("jvmShared") {
                withJvm()
                withCompilations { it.platformType == KotlinPlatformType.androidJvm }
            }
        }
    }
    sourceSets {
        commonMain.dependencies {
            api(project(":application"))
            implementation(libs.kotlinx.serialization.json)
        }
        jsMain.dependencies {
            // Décompression du GTFS dans le navigateur, où node:zlib n'existe pas
            implementation(npm("fflate", libs.versions.fflate.get()))
        }
    }
}
