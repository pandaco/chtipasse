// Browser composition root: the chti command of the Kotlin core, exported as an ES module for the
// Even Realities G2 glasses app (apps/even), which runs it in a Web Worker (see ADR 0003).
plugins {
    kotlin("multiplatform") // version provided by buildSrc
}

kotlin {
    js {
        // Node environment on purpose: it only drives Gradle's run and test tasks, while the emitted ES
        // modules are the same, and it spares webpack and Karma. apps/even bundles them with Vite.
        nodejs()
        useEsModules()
        binaries.library()
        generateTypeScriptDefinitions()
    }
    sourceSets {
        jsMain.dependencies {
            implementation(project(":presentation"))
            implementation(project(":adapters"))
        }
    }
}

// The machine's Node and npm (already required by Nx and apps/mcp) rather than a downloaded copy
plugins.withType<org.jetbrains.kotlin.gradle.targets.js.nodejs.NodeJsPlugin> {
    the<org.jetbrains.kotlin.gradle.targets.js.nodejs.NodeJsEnvSpec>().download = false
}
