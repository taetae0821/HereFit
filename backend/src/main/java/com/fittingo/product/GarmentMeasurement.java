package com.fittingo.product;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

/**
 * 의류 실측(cm). *Flat 은 펼쳐 놓고 잰 단면이며 둘레가 아니다. 둘레와 비교할 때는 2배로 환산한다.
 * 측정값이 없는 항목은 null.
 */
@Embeddable
public record GarmentMeasurement(
        BigDecimal shoulder,
        @Column(name = "chest_flat") BigDecimal chestFlat,
        @Column(name = "waist_flat") BigDecimal waistFlat,
        BigDecimal length,
        BigDecimal sleeve,
        @Column(name = "hip_flat") BigDecimal hipFlat,
        @Column(name = "thigh_flat") BigDecimal thighFlat,
        BigDecimal rise,
        BigDecimal inseam,
        @Column(name = "hem_flat") BigDecimal hemFlat) {}
