package com.yemekkapimda.api.auth;

import com.yemekkapimda.api.common.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Authorization: Bearer &lt;JWT&gt; başlığını doğrular ve {@link Access} kuralını uygular.
 * Doğrulanan kullanıcı istek özniteliğine konur: controller'da {@code @RequestAttribute(ATTR) AuthUser me}.
 * Hatalar ApiException olarak fırlar; ErrorHandler bunları RFC 9457 problem+json'a çevirir.
 */
@Component
public class AuthInterceptor implements HandlerInterceptor {
    public static final String ATTR = "yk.auth";

    private final JwtService jwt;
    private final com.yemekkapimda.api.config.AppProperties props;

    public AuthInterceptor(JwtService jwt, com.yemekkapimda.api.config.AppProperties props) {
        this.jwt = jwt;
        this.props = props;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!(handler instanceof HandlerMethod hm) || "OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        Access rule = hm.getMethod().getAnnotation(Access.class);
        if (rule == null) {
            rule = hm.getBeanType().getAnnotation(Access.class);
        }
        AuthUser user = bearer(request).flatMap(jwt::verify).orElse(null);
        if (user != null) {
            request.setAttribute(ATTR, user);
        }
        switch (AccessPolicy.decide(rule, isApiV1(hm), props.demoMode(), user)) {
            case ALLOW:
                return true;
            case UNAUTHENTICATED:
                response.setHeader("WWW-Authenticate", "Bearer realm=\"yemekkapimda\"");
                throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED",
                        bearer(request).isPresent() ? "Oturum geçersiz veya süresi dolmuş; tekrar giriş yapın"
                                : "Bu işlem için giriş yapmalısınız");
            case FORBIDDEN:
                throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bu işlem için yetkiniz yok");
            default:
                throw new ApiException(HttpStatus.FORBIDDEN, "MISSING_ACCESS_RULE",
                        "Uç noktada erişim kuralı tanımlı değil");
        }
    }

    private static boolean isApiV1(HandlerMethod hm) {
        RequestMapping m = hm.getBeanType().getAnnotation(RequestMapping.class);
        if (m == null) {
            return false;
        }
        for (String p : m.value()) {
            if (p.startsWith("/api/v1")) {
                return true;
            }
        }
        return false;
    }

    private static java.util.Optional<String> bearer(HttpServletRequest request) {
        String h = request.getHeader("Authorization");
        if (h == null || !h.regionMatches(true, 0, "Bearer ", 0, 7)) {
            return java.util.Optional.empty();
        }
        String t = h.substring(7).trim();
        return t.isEmpty() ? java.util.Optional.empty() : java.util.Optional.of(t);
    }
}
