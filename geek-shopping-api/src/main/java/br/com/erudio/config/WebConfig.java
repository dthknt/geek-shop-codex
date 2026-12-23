package br.com.erudio.config;

import java.util.Arrays;
import java.util.List;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.http.server.RequestPath;
import org.springframework.web.servlet.config.annotation.ContentNegotiationConfigurer;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.util.pattern.PathPattern;
import org.springframework.web.util.pattern.PathPatternParser;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    private static final PathPattern PRODUCT_IMAGE_ROUTE = PathPatternParser.defaultInstance.parse(
            ProductRoutes.ROOT + ProductRoutes.IMAGE);

    private final String[] allowedOrigins;

    public WebConfig(@Value("${cors.originPatterns}") String origins) {
        allowedOrigins = Arrays.stream(origins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toArray(String[]::new);
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**")
                .allowedOrigins(allowedOrigins)
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowCredentials(true);
    }

    @Override
    public void configureContentNegotiation(ContentNegotiationConfigurer configurer) {
        configurer.favorParameter(false)
                .ignoreAcceptHeader(false)
                .useRegisteredExtensionsOnly(false)
                .defaultContentTypeStrategy(request -> {
                    var servletRequest = request.getNativeRequest(HttpServletRequest.class);
                    if (servletRequest != null) {
                        var path = RequestPath.parse(servletRequest.getRequestURI(), servletRequest.getContextPath());
                        if (PRODUCT_IMAGE_ROUTE.matches(path.pathWithinApplication())) {
                            return List.of(MediaType.ALL);
                        }
                    }
                    return List.of(MediaType.APPLICATION_JSON);
                })
                .mediaType("json", MediaType.APPLICATION_JSON);
    }
}
