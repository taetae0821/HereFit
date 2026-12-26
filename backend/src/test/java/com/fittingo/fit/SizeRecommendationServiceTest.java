package com.fittingo.fit;

import static org.assertj.core.api.Assertions.assertThat;

import com.fittingo.fit.FitResults.*;
import com.fittingo.product.Category;
import com.fittingo.product.GarmentMeasurement;
import com.fittingo.product.Size;
import java.math.BigDecimal;
import java.util.EnumMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

class SizeRecommendationServiceTest {
    private final SizeRecommendationService service = new SizeRecommendationService(new FitStandards());

    private static BigDecimal n(Double v) { return v == null ? null : BigDecimal.valueOf(v); }

    private static BodyMeasurements body(double height, double shoulder, double chest, double waist, double hip, double arm, double inseam) {
        return new BodyMeasurements(n(height), n(shoulder), n(chest), n(waist), n(hip), n(arm), n(inseam));
    }

    private static GarmentMeasurement top(Double shoulder, Double chest, Double waist, Double length, Double sleeve) {
        return new GarmentMeasurement(n(shoulder), n(chest), n(waist), n(length), n(sleeve), null, null, null, null, null);
    }

    /** 요구사항 예시의 M/L 을 포함한 베이직 반팔 티셔츠 */
    private static Map<Size, GarmentMeasurement> tee() {
        Map<Size, GarmentMeasurement> m = new EnumMap<>(Size.class);
        m.put(Size.S, top(45.0, 51.0, 50.0, 67.0, 21.0));
        m.put(Size.M, top(48.0, 54.0, 53.0, 70.0, 22.0));
        m.put(Size.L, top(51.0, 57.0, 56.0, 73.0, 23.0));
        m.put(Size.XL, top(54.0, 60.0, 59.0, 76.0, 24.0));
        return m;
    }

    private static final BodyMeasurements AVERAGE = body(175, 45, 96, 82, 96, 58, 78);

    private static PartResult part(Recommendation r, Size size, FitPart p) {
        return r.sizes().stream().filter(s -> s.size() == size).flatMap(s -> s.parts().stream()).filter(x -> x.part() == p).findFirst().orElseThrow();
    }

    @Test
    void 단면은_둘레로_환산해_비교한다() {
        PartResult chest = part(service.recommend(Category.TSHIRT, tee(), AVERAGE, PreferredFit.REGULAR), Size.M, FitPart.CHEST);
        assertThat(chest.garment()).isEqualTo(108.0);
        assertThat(chest.ease()).isEqualTo(12.0);
        assertThat(chest.status()).isEqualTo(EaseStatus.ADEQUATE);
    }

    @Test
    void 몸보다_작은_옷은_슬림핏이라고_하지_않는다() {
        Recommendation r = service.recommend(Category.TSHIRT, tee(), body(182, 49, 112, 98, 95, 56, 77), PreferredFit.REGULAR);
        assertThat(r.sizes().get(0).expectedFitLabel()).isEqualTo("슬림핏보다 작음");
    }

    @Test
    void 선호_핏_경계에_있으면_확실성을_낮추고_알린다() {
        Recommendation r = service.recommend(Category.TSHIRT, tee(), body(182, 49, 112, 98, 95, 56, 77), PreferredFit.REGULAR);
        assertThat(r.recommendedSize()).isEqualTo(Size.XL);
        assertThat(r.confidence()).isEqualTo(Confidence.MEDIUM);
        assertThat(r.uncertainties()).anyMatch(s -> s.contains("슬림핏에 가깝게"));
    }

    @Test
    void 레귤러핏이면_M을_추천하고_이유를_준다() {
        Recommendation r = service.recommend(Category.TSHIRT, tee(), AVERAGE, PreferredFit.REGULAR);
        assertThat(r.recommendedSize()).isEqualTo(Size.M);
        assertThat(r.reasons()).isNotEmpty().anyMatch(s -> s.contains("가슴둘레"));
        assertThat(r.sizes()).filteredOn(s -> s.size() == Size.L).singleElement()
                .satisfies(s -> assertThat(s.differenceFromRecommended()).contains("가슴둘레 +6cm").contains("총장 +3cm"));
    }

    @Test
    void 선호_핏이_클수록_추천_사이즈가_작아지지_않는다() {
        int last = -1;
        for (PreferredFit fit : PreferredFit.values()) {
            int now = service.recommend(Category.TSHIRT, tee(), AVERAGE, fit).recommendedSize().ordinal();
            assertThat(now).isGreaterThanOrEqualTo(last);
            last = now;
        }
        assertThat(service.recommend(Category.TSHIRT, tee(), AVERAGE, PreferredFit.SLIM).recommendedSize()).isEqualTo(Size.S);
        assertThat(service.recommend(Category.TSHIRT, tee(), AVERAGE, PreferredFit.OVERSIZED).recommendedSize()).isEqualTo(Size.XL);
    }

    @Test
    void 몸이_커지면_추천_사이즈가_작아지지_않는다() {
        int last = -1;
        for (int i = 0; i <= 10; i++) {
            int now = service.recommend(Category.TSHIRT, tee(), body(165 + i * 2, 41 + i, 84 + i * 3, 72 + i * 3, 90 + i * 2, 55 + i * .6, 75 + i), PreferredFit.REGULAR)
                    .recommendedSize().ordinal();
            assertThat(now).isGreaterThanOrEqualTo(last);
            last = now;
        }
        assertThat(last).isEqualTo(Size.XL.ordinal());
    }

    @Test
    void 일부_실측이_없으면_불확실성을_알린다() {
        Map<Size, GarmentMeasurement> specs = tee();
        specs.replaceAll((s, g) -> new GarmentMeasurement(g.shoulder(), g.chestFlat(), null, g.length(), g.sleeve(), null, null, null, null, null));
        Recommendation r = service.recommend(Category.TSHIRT, specs, AVERAGE, PreferredFit.REGULAR);
        assertThat(r.recommendedSize()).isEqualTo(Size.M);
        assertThat(r.confidence()).isNotEqualTo(Confidence.HIGH);
        assertThat(r.uncertainties()).anyMatch(s -> s.contains("허리둘레 실측이 등록되지 않아"));
        assertThat(part(r, Size.M, FitPart.WAIST).status()).isEqualTo(EaseStatus.UNKNOWN);
    }

    @Test
    void 가슴_실측이_없으면_추천하지_않는다() {
        Map<Size, GarmentMeasurement> specs = new EnumMap<>(Map.of(Size.M, top(48.0, null, null, 70.0, 22.0)));
        Recommendation r = service.recommend(Category.TSHIRT, specs, AVERAGE, PreferredFit.REGULAR);
        assertThat(r.recommendedSize()).isNull();
        assertThat(r.confidence()).isEqualTo(Confidence.LOW);
    }

    @Test
    void 가장_큰_사이즈도_작으면_낮은_확신으로_알린다() {
        Recommendation r = service.recommend(Category.TSHIRT, tee(), body(180, 50, 130, 118, 122, 60, 78), PreferredFit.REGULAR);
        assertThat(r.recommendedSize()).isEqualTo(Size.XL);
        assertThat(r.confidence()).isEqualTo(Confidence.LOW);
        assertThat(r.uncertainties()).anyMatch(s -> s.contains("여유가 부족할"));
    }

    @Test
    void 바지는_허리_엉덩이_기장으로_비교한다() {
        GarmentMeasurement g = new GarmentMeasurement(null, null, n(42.0), null, null, n(53.0), n(31.0), n(29.0), n(76.0), n(20.0));
        SizeResult r = service.assess(Category.PANTS, Size.M, g, AVERAGE, PreferredFit.REGULAR);
        assertThat(r.parts()).extracting(PartResult::part).containsExactly(FitPart.WAIST, FitPart.HIP, FitPart.LENGTH);
        assertThat(r.parts()).extracting(PartResult::ease).containsExactly(2.0, 10.0, -2.0);
    }

    @ParameterizedTest
    @EnumSource(Category.class)
    void 모든_분류와_핏에_기준이_있고_범위가_올바르다(Category c) {
        for (PreferredFit f : PreferredFit.values())
            new FitStandards().rules(c, f).values().forEach(r -> assertThat(r.ease().min()).isLessThan(r.ease().ideal()).isLessThan(r.ease().max()));
    }
}
