package com.fittingo.auth;

import com.fittingo.common.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    public record Credentials(
            @NotBlank(message = "이메일을 입력해 주세요.") @Email(message = "이메일 형식이 올바르지 않습니다.") @Size(max = 254, message = "이메일이 너무 깁니다.") String email,
            @NotBlank(message = "비밀번호를 입력해 주세요.") @Size(min = 8, max = 72, message = "비밀번호는 8자 이상 72자 이하여야 합니다.") String password) {
        @Override
        public String toString() { return "Credentials[***]"; }
    }

    public record PasswordConfirm(@NotBlank(message = "비밀번호를 입력해 주세요.") String password) {
        @Override
        public String toString() { return "PasswordConfirm[***]"; }
    }

    /** 비로그인 상태도 정상 응답이다: authenticated=false */
    public record Me(boolean authenticated, String email, Instant createdAt) {}

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final SecurityContextRepository contexts;
    private final String dummyHash;

    public AuthController(UserRepository users, PasswordEncoder encoder, SecurityContextRepository contexts) {
        this.users = users;
        this.encoder = encoder;
        this.contexts = contexts;
        this.dummyHash = encoder.encode("no-such-user");
    }

    @PostMapping("/signup")
    @ResponseStatus(HttpStatus.CREATED)
    Me signup(@Valid @RequestBody Credentials c, HttpServletRequest req, HttpServletResponse res) {
        String email = normalize(c.email());
        if (c.password().getBytes(StandardCharsets.UTF_8).length > 72) throw ApiException.badRequest("PASSWORD_TOO_LONG", "비밀번호가 너무 깁니다.");
        if (users.existsByEmail(email)) throw ApiException.conflict("EMAIL_TAKEN", "이미 가입된 이메일입니다.");
        return signIn(users.saveAndFlush(new User(email, encoder.encode(c.password()))), req, res);
    }

    @PostMapping("/login")
    Me login(@Valid @RequestBody Credentials c, HttpServletRequest req, HttpServletResponse res) {
        User user = users.findByEmail(normalize(c.email())).orElse(null);
        // 가입 여부가 응답 시간으로 드러나지 않도록 항상 해시를 비교한다
        boolean ok = encoder.matches(c.password(), user == null ? dummyHash : user.getPasswordHash());
        if (user == null || !ok) throw new ApiException(HttpStatus.UNAUTHORIZED, "BAD_CREDENTIALS", "이메일 또는 비밀번호가 올바르지 않습니다.");
        return signIn(user, req, res);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest req) { endSession(req); }

    @GetMapping("/me")
    Me me(@AuthenticationPrincipal AuthUser auth) {
        if (auth == null) return new Me(false, null, null);
        return users.findById(auth.id()).map(AuthController::toMe).orElse(new Me(false, null, null));
    }

    /** 회원 탈퇴: 아바타를 포함한 모든 사용자 데이터가 함께 삭제된다(DB on delete cascade). */
    @PostMapping("/withdraw")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void withdraw(@AuthenticationPrincipal AuthUser auth, @Valid @RequestBody PasswordConfirm body, HttpServletRequest req) {
        User user = users.findById(auth.id()).orElseThrow(() -> ApiException.notFound("계정"));
        if (!encoder.matches(body.password(), user.getPasswordHash())) throw ApiException.badRequest("BAD_PASSWORD", "비밀번호가 올바르지 않습니다.");
        users.delete(user);
        endSession(req);
    }

    private Me signIn(User user, HttpServletRequest req, HttpServletResponse res) {
        // 세션 고정 공격 방지: 로그인할 때 세션 ID를 바꾼다
        if (req.getSession(false) != null) req.changeSessionId();
        SecurityContext ctx = SecurityContextHolder.createEmptyContext();
        ctx.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(new AuthUser(user.getId(), user.getEmail()), null, List.of()));
        SecurityContextHolder.setContext(ctx);
        contexts.saveContext(ctx, req, res);
        return toMe(user);
    }

    private static void endSession(HttpServletRequest req) {
        HttpSession s = req.getSession(false);
        if (s != null) s.invalidate();
        SecurityContextHolder.clearContext();
    }

    private static Me toMe(User u) { return new Me(true, u.getEmail(), u.getCreatedAt()); }

    private static String normalize(String email) { return email.strip().toLowerCase(Locale.ROOT); }
}
