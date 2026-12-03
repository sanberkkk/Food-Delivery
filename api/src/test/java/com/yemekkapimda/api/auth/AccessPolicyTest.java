package com.yemekkapimda.api.auth;

import org.junit.jupiter.api.Test;

import static com.yemekkapimda.api.auth.AccessPolicy.Decision.ALLOW;
import static com.yemekkapimda.api.auth.AccessPolicy.Decision.FORBIDDEN;
import static com.yemekkapimda.api.auth.AccessPolicy.Decision.MISSING_RULE;
import static com.yemekkapimda.api.auth.AccessPolicy.Decision.UNAUTHENTICATED;
import static org.assertj.core.api.Assertions.assertThat;

class AccessPolicyTest {
    @SuppressWarnings("unused")
    static class Rules {
        @Access(open = true) void open() { }
        @Access void anyone() { }
        @Access(Role.ADMIN) void admin() { }
        @Access({Role.KITCHEN, Role.ADMIN}) void kitchen() { }
    }

    private static Access rule(String method) throws NoSuchMethodException {
        return Rules.class.getDeclaredMethod(method).getAnnotation(Access.class);
    }

    private static final AuthUser USER = new AuthUser("a", "u@x", Role.USER, "user-1", null);
    private static final AuthUser KITCHEN = new AuthUser("b", "k@x", Role.KITCHEN, null, "hub-1");
    private static final AuthUser ADMIN = new AuthUser("c", "a@x", Role.ADMIN, null, null);

    @Test
    void openEndpointsNeedNoToken() throws Exception {
        assertThat(AccessPolicy.decide(rule("open"), true, true, null)).isEqualTo(ALLOW);
    }

    @Test
    void protectedEndpointsNeedAToken() throws Exception {
        assertThat(AccessPolicy.decide(rule("anyone"), true, true, null)).isEqualTo(UNAUTHENTICATED);
        assertThat(AccessPolicy.decide(rule("anyone"), true, true, USER)).isEqualTo(ALLOW);
    }

    @Test
    void rolesAreEnforced() throws Exception {
        assertThat(AccessPolicy.decide(rule("admin"), true, true, USER)).isEqualTo(FORBIDDEN);
        assertThat(AccessPolicy.decide(rule("admin"), true, true, KITCHEN)).isEqualTo(FORBIDDEN);
        assertThat(AccessPolicy.decide(rule("admin"), true, true, ADMIN)).isEqualTo(ALLOW);
        assertThat(AccessPolicy.decide(rule("kitchen"), true, true, KITCHEN)).isEqualTo(ALLOW);
        assertThat(AccessPolicy.decide(rule("kitchen"), true, true, ADMIN)).isEqualTo(ALLOW);
        assertThat(AccessPolicy.decide(rule("kitchen"), true, true, USER)).isEqualTo(FORBIDDEN);
    }

    @Test
    void v1EndpointWithoutRuleIsClosedButLegacyDemoStaysOpen() {
        assertThat(AccessPolicy.decide(null, true, true, ADMIN)).isEqualTo(MISSING_RULE);
        assertThat(AccessPolicy.decide(null, false, true, null)).isEqualTo(ALLOW);
        assertThat(AccessPolicy.decide(null, false, false, null)).isEqualTo(MISSING_RULE);
        assertThat(AccessPolicy.decide(null, false, false, ADMIN)).isEqualTo(MISSING_RULE);
        assertThat(AccessPolicy.decide(null, true, false, ADMIN)).isEqualTo(MISSING_RULE);
    }
}
