package com.fittingo.avatar;

import com.fittingo.auth.AuthUser;
import com.fittingo.common.ApiException;
import com.fittingo.fit.BodyMeasurements;
import com.fittingo.fit.PreferredFit;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/avatars")
@Transactional
public class AvatarController {
    public record CreateRequest(@NotNull(message = "신체 치수를 입력해 주세요.") @Valid BodyMeasurements measurements,
                                @NotNull(message = "선호 핏을 선택해 주세요.") PreferredFit preferredFit,
                                boolean consent) {}

    public record UpdateRequest(@NotNull(message = "신체 치수를 입력해 주세요.") @Valid BodyMeasurements measurements,
                                @NotNull(message = "선호 핏을 선택해 주세요.") PreferredFit preferredFit) {}

    public record AvatarDto(BodyMeasurements measurements, PreferredFit preferredFit, Instant consentedAt, Instant updatedAt) {
        static AvatarDto of(Avatar a) { return new AvatarDto(a.getMeasurements(), a.getPreferredFit(), a.getConsentedAt(), a.getUpdatedAt()); }
    }

    private final AvatarRepository avatars;

    public AvatarController(AvatarRepository avatars) { this.avatars = avatars; }

    /** 아직 만들지 않은 상태는 오류가 아니므로 204로 답한다. */
    @GetMapping("/me")
    @Transactional(readOnly = true)
    public ResponseEntity<AvatarDto> get(@AuthenticationPrincipal AuthUser user) {
        return avatars.findByUserId(user.id()).map(a -> ResponseEntity.ok(AvatarDto.of(a))).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AvatarDto create(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody CreateRequest req) {
        if (!req.consent()) throw ApiException.badRequest("CONSENT_REQUIRED", "신체 치수를 저장하려면 이용 목적에 동의해 주세요.");
        if (avatars.existsByUserId(user.id())) throw ApiException.conflict("AVATAR_EXISTS", "이미 저장된 아바타가 있습니다.");
        return AvatarDto.of(avatars.save(new Avatar(user.id(), req.measurements(), req.preferredFit())));
    }

    @PutMapping("/me")
    public AvatarDto update(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody UpdateRequest req) {
        Avatar a = find(user);
        a.update(req.measurements(), req.preferredFit());
        return AvatarDto.of(a);
    }

    @DeleteMapping("/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthUser user) { avatars.deleteByUserId(user.id()); }

    private Avatar find(AuthUser user) {
        return avatars.findByUserId(user.id()).orElseThrow(() -> ApiException.notFound("아바타"));
    }
}
