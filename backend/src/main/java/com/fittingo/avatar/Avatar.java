package com.fittingo.avatar;

import com.fittingo.fit.BodyMeasurements;
import com.fittingo.fit.PreferredFit;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

/** 신체 치수. User 엔티티와 연관관계를 맺지 않아 계정 조회로 치수가 함께 읽히지 않는다. */
@Entity
@Table(name = "avatars")
public class Avatar {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;
    private BigDecimal height;
    private BigDecimal shoulder;
    private BigDecimal chest;
    private BigDecimal waist;
    private BigDecimal hip;
    private BigDecimal arm;
    private BigDecimal inseam;
    @Enumerated(EnumType.STRING)
    @Column(name = "preferred_fit")
    private PreferredFit preferredFit;
    @Column(name = "consented_at")
    private Instant consentedAt;
    @Column(name = "updated_at")
    private Instant updatedAt;

    protected Avatar() {}

    Avatar(Long userId, BodyMeasurements m, PreferredFit fit) {
        this.userId = userId;
        this.consentedAt = Instant.now();
        update(m, fit);
    }

    void update(BodyMeasurements m, PreferredFit fit) {
        height = m.height(); shoulder = m.shoulder(); chest = m.chest(); waist = m.waist();
        hip = m.hip(); arm = m.arm(); inseam = m.inseam();
        preferredFit = fit;
        updatedAt = Instant.now();
    }

    public BodyMeasurements getMeasurements() { return new BodyMeasurements(height, shoulder, chest, waist, hip, arm, inseam); }
    public PreferredFit getPreferredFit() { return preferredFit; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getConsentedAt() { return consentedAt; }
}
