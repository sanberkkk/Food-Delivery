package com.yemekkapimda.api.auth;

import com.yemekkapimda.api.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Demo modunda örnek hesaplar: 1 ADMIN, her hub için 1 KITCHEN, yk.auth.demo-users listesindeki kullanıcılar için USER.
 * Varsa dokunmaz (e-posta benzersiz). Gerçek ortamda YK_DEMO_MODE=false iken hiç çalışmaz.
 */
@Component
public class DemoAccounts {
    private static final Logger log = LoggerFactory.getLogger(DemoAccounts.class);
    public static final String DOMAIN = "yemekkapimda.test";

    private final JdbcClient jdbc;
    private final AccountRepository accounts;
    private final AppProperties app;
    private final AuthProperties auth;

    public DemoAccounts(JdbcClient jdbc, AccountRepository accounts, AppProperties app, AuthProperties auth) {
        this.jdbc = jdbc;
        this.accounts = accounts;
        this.app = app;
        this.auth = auth;
    }

    /** application.yml → yk.auth.demo-users (YK_DEMO_USERS); seed'de olmayan kimlikler atlanır. */
    private List<String> featuredUsers() {
        List<String> ids = auth.demoUsers();
        return ids == null || ids.isEmpty() ? List.of("__none__") : ids;
    }

    public void ensure() {
        if (!app.demoMode() || auth.demoPassword() == null || auth.demoPassword().isBlank()) {
            return;
        }
        // Aynı özet tüm demo hesaplarında kullanılır: açılışta 600k iterasyonu bir kez hesaplamak yeterli.
        String hash = PasswordHasher.hash(auth.demoPassword());
        int created = 0;
        if (accounts.insert("admin@" + DOMAIN, hash, Role.ADMIN, "Operasyon", null, null)) {
            created++;
        }
        for (var hub : jdbc.sql("select id, name from hub order by id").query((rs, i) ->
                new String[]{rs.getString("id"), rs.getString("name")}).list()) {
            String slug = hub[0].startsWith("hub-") ? hub[0].substring(4) : hub[0];
            if (accounts.insert("mutfak." + slug + "@" + DOMAIN, hash, Role.KITCHEN, hub[1] + " mutfağı", null, hub[0])) {
                created++;
            }
        }
        for (var u : jdbc.sql("select id, display_name from app_user where id in (:ids) order by id")
                .param("ids", featuredUsers())
                .query((rs, i) -> new String[]{rs.getString("id"), rs.getString("display_name")}).list()) {
            String slug = u[0].startsWith("user-") ? u[0].substring(5) : u[0];
            if (accounts.insert(slug + "@" + DOMAIN, hash, Role.USER, u[1], u[0], null)) {
                created++;
            }
        }
        if (created > 0) {
            log.info("Demo hesapları oluşturuldu: {} (alan adı {})", created, DOMAIN);
        }
    }
}
