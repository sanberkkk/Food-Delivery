package com.yemekkapimda.api.auth;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** user_account tablosu (V100__core_auth.sql). Giriş bilgisi; profil ve adres app_user'da kalır. */
@Repository
public class AccountRepository {

    public record Account(String id, String email, String passwordHash, Role role, String displayName,
                          String userId, String hubId, OffsetDateTime createdAt, OffsetDateTime lastLoginAt) {
        public AuthUser toAuthUser() {
            return new AuthUser(id, email, role, userId, hubId);
        }
    }

    /** Admin listesi için: şifre özeti dışarı çıkmaz. */
    public record AccountView(String id, String email, Role role, String displayName, String userId, String hubId,
                              OffsetDateTime createdAt, OffsetDateTime lastLoginAt) {
    }

    private static final String COLUMNS = """
            id, email, password_hash, role, display_name, app_user_id, hub_id, created_at, last_login_at""";

    private final JdbcClient jdbc;

    public AccountRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Account> findByEmail(String email) {
        return jdbc.sql("select " + COLUMNS + " from user_account where email = :e")
                .param("e", email)
                .query((rs, i) -> map(rs))
                .optional();
    }

    public Optional<Account> findById(String id) {
        return jdbc.sql("select " + COLUMNS + " from user_account where id = :id")
                .param("id", id)
                .query((rs, i) -> map(rs))
                .optional();
    }

    public boolean emailExists(String email) {
        Long n = jdbc.sql("select count(*) from user_account where email = :e").param("e", email)
                .query(Long.class).single();
        return n != null && n > 0;
    }

    /** Yeni hesap; e-posta zaten varsa false (benzersizlik veritabanında da garanti). */
    public boolean insert(String email, String passwordHash, Role role, String displayName, String userId,
                          String hubId) {
        int n = jdbc.sql("""
                        insert into user_account (id, email, password_hash, role, display_name, app_user_id, hub_id)
                        values (:id, :email, :hash, :role, :name, :uid, :hub)
                        on conflict (email) do nothing""")
                .param("id", UUID.randomUUID().toString())
                .param("email", email).param("hash", passwordHash).param("role", role.name())
                .param("name", displayName).param("uid", userId).param("hub", hubId)
                .update();
        return n == 1;
    }

    /** Hesabı app_user kaydına bağlar (ilk adres girişinde). */
    public void linkUser(String accountId, String userId) {
        jdbc.sql("update user_account set app_user_id = :u where id = :id")
                .param("u", userId).param("id", accountId).update();
    }

    public void touchLogin(String id) {
        jdbc.sql("update user_account set last_login_at = now() where id = :id").param("id", id).update();
    }

    public long count() {
        Long n = jdbc.sql("select count(*) from user_account").query(Long.class).single();
        return n == null ? 0 : n;
    }

    public List<AccountView> list() {
        return jdbc.sql("select " + COLUMNS + " from user_account order by role, email")
                .query((rs, i) -> {
                    Account a = map(rs);
                    return new AccountView(a.id(), a.email(), a.role(), a.displayName(), a.userId(), a.hubId(),
                            a.createdAt(), a.lastLoginAt());
                })
                .list();
    }

    private static Account map(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new Account(rs.getString("id"), rs.getString("email"), rs.getString("password_hash"),
                Role.valueOf(rs.getString("role")), rs.getString("display_name"), rs.getString("app_user_id"),
                rs.getString("hub_id"), rs.getObject("created_at", OffsetDateTime.class),
                rs.getObject("last_login_at", OffsetDateTime.class));
    }
}
