package com.yemekkapimda.api.config;

import com.yemekkapimda.api.auth.AuthInterceptor;
import net.javacrumbs.shedlock.core.LockProvider;
import net.javacrumbs.shedlock.provider.jdbctemplate.JdbcTemplateLockProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.web.client.RestClient;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import javax.sql.DataSource;
import java.time.Clock;
import java.time.ZoneId;

@Configuration
public class InfraConfig {

    @Bean
    public LockProvider lockProvider(DataSource dataSource) {
        return new JdbcTemplateLockProvider(
                JdbcTemplateLockProvider.Configuration.builder()
                        .withJdbcTemplate(new JdbcTemplate(dataSource))
                        .usingDbTime()
                        .build());
    }

    /** Optimizer çağrıları: çözüm süresi + pay kadar okuma zaman aşımı. */
    @Bean
    public RestClient optimizerRestClient(AppProperties props) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3_000);
        factory.setReadTimeout((int) (props.optimizerTimeLimitSec() * 1000) + 30_000);
        return RestClient.builder()
                .baseUrl(props.optimizerUrl())
                .requestFactory(factory)
                .build();
    }

    /** Hub optimizasyon işlerini paralel çalıştıran havuz (iş kuyruğu tüketicisi). */
    @Bean(name = "jobExecutor")
    public ThreadPoolTaskExecutor jobExecutor(AppProperties props) {
        ThreadPoolTaskExecutor ex = new ThreadPoolTaskExecutor();
        ex.setCorePoolSize(props.jobConcurrency());
        ex.setMaxPoolSize(props.jobConcurrency());
        ex.setQueueCapacity(0);
        ex.setThreadNamePrefix("opt-job-");
        ex.setWaitForTasksToCompleteOnShutdown(true);
        ex.setAwaitTerminationSeconds(30);
        ex.initialize();
        return ex;
    }

    /**
     * Tüm zaman kuralları (JWT süresi; ileride cut-off ve demo saati) bu saatten okunur.
     * Plan: "Clock soyutlaması" — testte ve demoda sabit/ileri alınmış saat verilebilir.
     */
    @Bean
    public Clock clock(AppProperties props) {
        return Clock.system(ZoneId.of(props.zone()));
    }

    @Bean
    public WebMvcConfigurer webConfigurer(AppProperties props, AuthInterceptor auth) {
        return new WebMvcConfigurer() {
            @Override
            public void addCorsMappings(CorsRegistry registry) {
                registry.addMapping("/api/**")
                        .allowedOrigins(props.corsOrigins().split(","))
                        .allowedMethods("GET", "POST", "PUT", "DELETE")
                        .exposedHeaders("WWW-Authenticate");
            }

            @Override
            public void addInterceptors(InterceptorRegistry registry) {
                // Kural yola değil uç noktanın @Access ek açıklamasına bakar; tüm API'ye uygulanır.
                registry.addInterceptor(auth).addPathPatterns("/api/**");
            }
        };
    }
}
