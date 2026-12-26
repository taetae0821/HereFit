package com.fittingo.auth;

import com.fittingo.common.ErrorResponse;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import tools.jackson.databind.ObjectMapper;

@Configuration
public class SecurityConfig {
    @Bean
    SecurityFilterChain api(HttpSecurity http, SecurityContextRepository contexts, ObjectMapper json) throws Exception {
        return http
                .authorizeHttpRequests(a -> a
                        .requestMatchers(HttpMethod.GET, "/api/products/**", "/api/auth/me").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/signup", "/api/auth/login", "/api/fit/recommend", "/api/fit/compare").permitAll()
                        .requestMatchers("/actuator/health", "/error").permitAll()
                        .anyRequest().authenticated())
                // 세션 쿠키 방식이므로 CSRF 토큰(XSRF-TOKEN 쿠키 → X-XSRF-TOKEN 헤더)을 요구한다
                .csrf(c -> c.spa())
                .securityContext(c -> c.securityContextRepository(contexts))
                .formLogin(f -> f.disable())
                .httpBasic(b -> b.disable())
                .logout(l -> l.disable())
                .requestCache(r -> r.disable())
                .exceptionHandling(e -> e
                        .authenticationEntryPoint((req, res, ex) -> write(res, json, 401, ErrorResponse.of("UNAUTHENTICATED", "로그인이 필요합니다.")))
                        .accessDeniedHandler((req, res, ex) -> write(res, json, 403, ErrorResponse.of("FORBIDDEN", "요청 권한이 없습니다. 새로고침 후 다시 시도해 주세요."))))
                .build();
    }

    @Bean
    SecurityContextRepository securityContextRepository() { return new HttpSessionSecurityContextRepository(); }

    @Bean
    PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(); }

    /** 로그인은 AuthController 가 처리한다. 기본 사용자가 자동 생성되지 않도록 비워 둔다. */
    @Bean
    UserDetailsService noDefaultUser() {
        return name -> { throw new UsernameNotFoundException(name); };
    }

    private static void write(HttpServletResponse res, ObjectMapper json, int status, ErrorResponse body) throws IOException {
        res.setStatus(status);
        res.setContentType("application/json;charset=UTF-8");
        res.getOutputStream().write(json.writeValueAsBytes(body));
    }
}
