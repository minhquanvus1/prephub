plugins {
    // Lets Gradle download the JDK 21 toolchain automatically if it isn't installed
    id("org.gradle.toolchains.foojay-resolver-convention") version "0.8.0"
}

rootProject.name = "prephub-api"
