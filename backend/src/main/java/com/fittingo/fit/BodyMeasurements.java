package com.fittingo.fit;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

/** 신체 치수(cm). chest, waist, hip 은 둘레다. */
public record BodyMeasurements(
        @NotNull(message = "키를 입력해 주세요.") @DecimalMin(value = "140", message = "140cm 이상이어야 합니다.") @DecimalMax(value = "210", message = "210cm 이하여야 합니다.") BigDecimal height,
        @NotNull(message = "어깨너비를 입력해 주세요.") @DecimalMin(value = "30", message = "30cm 이상이어야 합니다.") @DecimalMax(value = "60", message = "60cm 이하여야 합니다.") BigDecimal shoulder,
        @NotNull(message = "가슴둘레를 입력해 주세요.") @DecimalMin(value = "70", message = "70cm 이상이어야 합니다.") @DecimalMax(value = "140", message = "140cm 이하여야 합니다.") BigDecimal chest,
        @NotNull(message = "허리둘레를 입력해 주세요.") @DecimalMin(value = "54", message = "54cm 이상이어야 합니다.") @DecimalMax(value = "130", message = "130cm 이하여야 합니다.") BigDecimal waist,
        @NotNull(message = "엉덩이둘레를 입력해 주세요.") @DecimalMin(value = "74", message = "74cm 이상이어야 합니다.") @DecimalMax(value = "140", message = "140cm 이하여야 합니다.") BigDecimal hip,
        @NotNull(message = "팔 길이를 입력해 주세요.") @DecimalMin(value = "42", message = "42cm 이상이어야 합니다.") @DecimalMax(value = "75", message = "75cm 이하여야 합니다.") BigDecimal arm,
        @NotNull(message = "다리 안쪽 길이를 입력해 주세요.") @DecimalMin(value = "58", message = "58cm 이상이어야 합니다.") @DecimalMax(value = "100", message = "100cm 이하여야 합니다.") BigDecimal inseam) {

    /** 실수로 로그에 찍혀도 치수가 드러나지 않게 한다. */
    @Override
    public String toString() { return "BodyMeasurements[***]"; }
}
