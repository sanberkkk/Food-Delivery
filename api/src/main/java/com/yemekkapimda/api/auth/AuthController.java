package com.yemekkapimda.api.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** contracts/openapi.yaml → tag "auth" ve "admin". */
@RestController
@RequestMapping("/api/v1")
public class AuthController {

    public record RegisterBody(@NotNull @Size(max = 254) String email,
                               @NotNull @Size(max = AuthService.MAX_PASSWORD) String password,
                               @Size(max = 80) String displayName) {
    }

    public record LoginBody(@NotNull @Size(max = 254) String email,
                            @NotNull @Size(max = AuthService.MAX_PASSWORD) String password) {
    }

    private final AuthService auth;
    private final AccountRepository accounts;

    public AuthController(AuthService auth, AccountRepository accounts) {
        this.auth = auth;
        this.accounts = accounts;
    }

    @Access(open = true)
    @PostMapping("/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthService.TokenResponse register(@Valid @RequestBody RegisterBody body) {
        return auth.register(body.email(), body.password(), body.displayName());
    }

    @Access(open = true)
    @PostMapping("/auth/login")
    public AuthService.TokenResponse login(@Valid @RequestBody LoginBody body) {
        return auth.login(body.email(), body.password());
    }

    /** Belirteçteki kimlik; arayüz rol bazlı yönlendirme için kullanır. */
    @Access
    @GetMapping("/auth/me")
    public AuthUser me(@RequestAttribute(AuthInterceptor.ATTR) AuthUser me) {
        return me;
    }

    @Access(Role.ADMIN)
    @GetMapping("/admin/accounts")
    public List<AccountRepository.AccountView> accounts() {
        return accounts.list();
    }
}
