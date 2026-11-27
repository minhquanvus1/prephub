# ---- build ----
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
# Copy the wrapper and build files first so dependency downloads are cached between builds.
COPY gradlew settings.gradle.kts build.gradle.kts ./
COPY gradle ./gradle
RUN chmod +x gradlew && ./gradlew --no-daemon dependencies > /dev/null
COPY src ./src
RUN ./gradlew --no-daemon bootJar -x test

# ---- run ----
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --uid 1001 app
COPY --from=build /app/build/libs/prephub-api-*.jar app.jar
USER 1001
EXPOSE 8080
# JAVA_OPTS lets each host size the JVM (render.yaml sets it for small instances).
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75"
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
