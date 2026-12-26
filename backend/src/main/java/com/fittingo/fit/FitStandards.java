package com.fittingo.fit;

import com.fittingo.product.Category;
import java.util.EnumMap;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * 상품 종류와 선호 핏별 "여유분(의류 − 몸)" 기준. 추천 알고리즘과 분리되어 있어 값만 바꿔 조정할 수 있다.
 * 초기값은 일반적인 의류 여유분을 참고해 정한 가정이며, 핏 후기가 쌓이면 보정해야 한다.
 */
@Component
public class FitStandards {
    /** 여유분 허용 범위(cm)와 가장 이상적인 값 */
    public record Ease(double min, double ideal, double max) {
        Ease shift(double by) { return new Ease(min + by, ideal + by, max + by); }
    }

    public record Rule(Ease ease, double weight) {}

    public Map<FitPart, Rule> rules(Category category, PreferredFit fit) {
        Map<FitPart, Rule> r = new EnumMap<>(FitPart.class);
        if (category.isBottom()) {
            r.put(FitPart.WAIST, new Rule(pick(fit, e(-2, 1, 4), e(-1, 2, 5), e(0, 3, 7), e(1, 4, 9)), 1.0));
            r.put(FitPart.HIP, new Rule(pick(fit, e(2, 5, 9), e(6, 10, 16), e(12, 18, 26), e(20, 28, 40)), 0.9));
            r.put(FitPart.LENGTH, new Rule(pick(fit, e(-5, -2, 1), e(-5, -1.5, 2), e(-4, -1, 3), e(-4, 0, 4)), 0.35));
            return r;
        }
        double layer = switch (category) { case HOODIE -> 4; case OUTER -> 6; case SHIRT -> 2; default -> 0; };
        double shoulderLayer = switch (category) { case HOODIE, OUTER -> 1; default -> 0; };
        double lengthLayer = switch (category) { case SHIRT -> 3; case HOODIE, OUTER -> -2; default -> 0; };
        r.put(FitPart.SHOULDER, new Rule(pick(fit, e(-1, 0.5, 2.5), e(0, 2.5, 5), e(2.5, 6, 10), e(6, 10.5, 17)).shift(shoulderLayer), 0.8));
        r.put(FitPart.CHEST, new Rule(pick(fit, e(3, 7, 12), e(8, 14, 20), e(16, 22, 30), e(24, 32, 44)).shift(layer), 1.0));
        r.put(FitPart.WAIST, new Rule(pick(fit, e(4, 14, 24), e(10, 24, 38), e(18, 32, 48), e(26, 42, 62)).shift(layer), 0.25));
        r.put(FitPart.LENGTH, new Rule(pick(fit, e(-4, -1, 3), e(-3, 0.5, 4.5), e(-2, 2, 7), e(0, 4, 11)).shift(lengthLayer), 0.45));
        r.put(FitPart.SLEEVE, new Rule(category == Category.TSHIRT
                ? pick(fit, e(-6, -1, 3), e(-4, 2, 6), e(0, 5, 11), e(4, 10, 18))
                : pick(fit, e(-1.5, 1, 3), e(-1.5, 2, 5), e(0, 3.5, 8), e(1, 5, 11)), 0.35));
        return r;
    }

    private static Ease e(double min, double ideal, double max) { return new Ease(min, ideal, max); }

    private static Ease pick(PreferredFit fit, Ease slim, Ease regular, Ease loose, Ease over) {
        return switch (fit) { case SLIM -> slim; case REGULAR -> regular; case LOOSE -> loose; case OVERSIZED -> over; };
    }
}
