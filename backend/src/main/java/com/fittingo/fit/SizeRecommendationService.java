package com.fittingo.fit;

import com.fittingo.fit.FitResults.*;
import com.fittingo.fit.FitStandards.Ease;
import com.fittingo.fit.FitStandards.Rule;
import com.fittingo.product.Category;
import com.fittingo.product.GarmentMeasurement;
import com.fittingo.product.Size;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.stereotype.Service;

/**
 * 신체 치수와 상품 실측의 차이(여유분)로 사이즈를 고른다. DB나 웹에 의존하지 않는 순수 계산이다.
 *
 * 측정 기준 맞추기
 * - 가슴·허리·엉덩이: 의류 단면 × 2 = 둘레로 환산한 뒤 몸 둘레와 비교
 * - 소매: 어깨선 위치가 옷마다 다르므로 "어깨너비/2 + 소매"(목 중심 기준)로 비교
 * - 상의 총장: 몸에 대응하는 치수를 입력받지 않으므로 키의 40%를 기준값으로 추정
 * - 하의 총장: 의류 안쪽 기장과 다리 안쪽 길이를 비교
 */
@Service
public class SizeRecommendationService {
    static final double TOP_LENGTH_RATIO = 0.40;
    /** 반팔 소매 끝의 기준 위치: 팔 길이의 36% 지점 */
    static final double SHORT_SLEEVE_RATIO = 0.36;
    /** 두 점수의 차이가 이보다 작으면 사실상 같은 수준으로 본다 */
    static final double CLOSE_CALL = 0.12;

    private final FitStandards standards;

    public SizeRecommendationService(FitStandards standards) { this.standards = standards; }

    public Recommendation recommend(Category category, Map<Size, GarmentMeasurement> specs, BodyMeasurements body, PreferredFit fit) {
        List<SizeResult> sizes = new ArrayList<>();
        for (Size s : Size.values()) if (specs.get(s) != null) sizes.add(assess(category, s, specs.get(s), body, fit));

        List<SizeResult> ranked = sizes.stream().filter(s -> s.score() != null).sorted(Comparator.comparingDouble(SizeResult::score)).toList();
        FitPart key = keyPart(category);
        if (ranked.isEmpty()) {
            return new Recommendation(null, fit, fit.label(), Confidence.LOW, List.of(),
                    List.of(key.label() + " 실측이 없어 사이즈를 추천할 수 없습니다."), sizes);
        }
        SizeResult best = ranked.get(0);

        List<String> notes = new ArrayList<>();
        Confidence confidence = Confidence.HIGH;
        List<String> missing = best.parts().stream().filter(p -> p.status() == EaseStatus.UNKNOWN).map(PartResult::label).toList();
        if (!missing.isEmpty()) {
            confidence = Confidence.MEDIUM;
            notes.add(String.join(", ", missing) + " 실측이 등록되지 않아 이 부위는 추천에 반영하지 못했습니다.");
        }
        if (ranked.size() > 1 && ranked.get(1).score() - best.score() < CLOSE_CALL) {
            confidence = Confidence.MEDIUM;
            notes.add(best.size() + "와 " + ranked.get(1).size() + "의 차이가 작습니다. 두 사이즈를 비교해 보세요.");
        }
        if (specs.size() < Size.values().length) notes.add("일부 사이즈의 실측이 없어 비교 대상에서 제외했습니다.");
        PartResult keyResult = part(best, key);
        if (keyResult.status() == EaseStatus.TIGHT || keyResult.status() == EaseStatus.ROOMY) {
            confidence = Confidence.LOW;
            boolean tight = keyResult.status() == EaseStatus.TIGHT;
            notes.add("판매 중인 사이즈 중에는 " + fit.label() + "에 맞는 " + key.label() + " 여유가 없습니다. 가장 가까운 사이즈도 "
                    + (tight ? "여유가 부족할" : "여유가 많을") + " 수 있습니다.");
        }
        if (keyResult.status() == EaseStatus.ADEQUATE && best.expectedFit() != fit) {
            if (confidence == Confidence.HIGH) confidence = Confidence.MEDIUM;
            notes.add(key.label() + " 여유가 " + fit.label() + " 범위의 " + (best.expectedFit().ordinal() < fit.ordinal() ? "작은" : "큰") + " 쪽이라 "
                    + best.expectedFitLabel() + "에 가깝게 보일 수 있습니다.");
        }
        if (!category.isBottom()) notes.add("총장은 키를 기준으로 추정한 값과 비교합니다.");

        SizeResult b = best;
        List<SizeResult> withDiff = sizes.stream().map(s -> new SizeResult(s.size(), s.score(), s.expectedFit(), s.expectedFitLabel(), s.parts(),
                s.size() == b.size() ? null : difference(b, s))).toList();
        return new Recommendation(best.size(), fit, fit.label(), confidence, reasons(best, fit), notes, withDiff);
    }

    /** 한 사이즈의 부위별 여유와 점수. */
    public SizeResult assess(Category category, Size size, GarmentMeasurement g, BodyMeasurements body, PreferredFit fit) {
        Map<FitPart, Rule> rules = standards.rules(category, fit);
        List<PartResult> parts = new ArrayList<>();
        double sum = 0, weight = 0;
        for (var entry : rules.entrySet()) {
            FitPart part = entry.getKey();
            Rule rule = entry.getValue();
            Double garment = garmentValue(category, part, g);
            double reference = bodyValue(category, part, body);
            boolean estimated = !category.isBottom() && (part == FitPart.LENGTH || (part == FitPart.SLEEVE && category == Category.TSHIRT));
            if (garment == null) {
                parts.add(new PartResult(part, part.label(), null, round(reference), null, EaseStatus.UNKNOWN, "상품 실측이 없어 비교할 수 없습니다.", estimated));
                continue;
            }
            double ease = garment - reference;
            EaseStatus status = ease < rule.ease().min() ? EaseStatus.TIGHT : ease > rule.ease().max() ? EaseStatus.ROOMY : EaseStatus.ADEQUATE;
            parts.add(new PartResult(part, part.label(), round(garment), round(reference), round(ease), status, describe(category, part, ease, status, fit), estimated));
            sum += penalty(ease, rule.ease()) * rule.weight();
            weight += rule.weight();
        }
        boolean hasKey = garmentValue(category, keyPart(category), g) != null;
        PreferredFit expected = hasKey ? classify(category, g, body) : null;
        return new SizeResult(size, hasKey ? Math.round(sum / weight * 1000) / 1000.0 : null, expected, expected == null ? null : expectedLabel(category, expected, g, body), parts, null);
    }

    public String compareSummary(SizeResult a, String nameA, SizeResult b, String nameB, PreferredFit fit) {
        if (a.score() == null || b.score() == null) return "핵심 치수가 없어 어느 쪽이 더 가까운지 판단할 수 없습니다.";
        if (Math.abs(a.score() - b.score()) < CLOSE_CALL) return "두 옵션이 " + fit.label() + "에 비슷하게 가깝습니다. 부위별 여유를 보고 고르세요.";
        return (a.score() < b.score() ? nameA : nameB) + " 쪽이 선호하는 " + fit.label() + "에 더 가깝습니다.";
    }

    /** 추천을 좌우하는 부위. 이 값이 없으면 추천하지 않는다. */
    static FitPart keyPart(Category c) { return c.isBottom() ? FitPart.HIP : FitPart.CHEST; }

    /** 이상적인 여유에서 벗어난 정도. 작은 쪽을 더 크게 벌점 처리한다. */
    private static double penalty(double ease, Ease e) {
        boolean small = ease < e.ideal();
        double x = (ease - e.ideal()) / (small ? e.ideal() - e.min() : e.max() - e.ideal());
        return x * x * (small ? 1.35 : 1.0);
    }

    static Double garmentValue(Category c, FitPart part, GarmentMeasurement g) {
        return switch (part) {
            case SHOULDER -> num(g.shoulder());
            case CHEST -> girth(g.chestFlat());
            case WAIST -> girth(g.waistFlat());
            case HIP -> girth(g.hipFlat());
            case SLEEVE -> g.sleeve() == null || g.shoulder() == null ? null : num(g.shoulder()) / 2 + num(g.sleeve());
            case LENGTH -> c.isBottom() ? num(g.inseam()) : num(g.length());
        };
    }

    static double bodyValue(Category c, FitPart part, BodyMeasurements b) {
        return switch (part) {
            case SHOULDER -> num(b.shoulder());
            case CHEST -> num(b.chest());
            case WAIST -> num(b.waist());
            case HIP -> num(b.hip());
            case SLEEVE -> num(b.shoulder()) / 2 + num(b.arm()) * (c == Category.TSHIRT ? SHORT_SLEEVE_RATIO : 1);
            case LENGTH -> c.isBottom() ? num(b.inseam()) : num(b.height()) * TOP_LENGTH_RATIO;
        };
    }

    /** 선호와 무관하게, 핵심 부위 여유가 어떤 핏의 이상값에 가장 가까운지. */
    private PreferredFit classify(Category c, GarmentMeasurement g, BodyMeasurements b) {
        FitPart key = keyPart(c);
        double ease = garmentValue(c, key, g) - bodyValue(c, key, b);
        return Arrays.stream(PreferredFit.values())
                .min(Comparator.comparingDouble(f -> Math.abs(ease - standards.rules(c, f).get(key).ease().ideal()))).orElseThrow();
    }

    /** 슬림핏의 최소 여유에도 못 미치면 슬림핏이 아니라 작은 옷이다. */
    private String expectedLabel(Category c, PreferredFit expected, GarmentMeasurement g, BodyMeasurements b) {
        FitPart key = keyPart(c);
        double ease = garmentValue(c, key, g) - bodyValue(c, key, b);
        return ease < standards.rules(c, PreferredFit.SLIM).get(key).ease().min() ? "슬림핏보다 작음" : expected.label();
    }

    private static List<String> reasons(SizeResult best, PreferredFit fit) {
        List<String> out = new ArrayList<>();
        for (PartResult p : best.parts()) if (p.status() == EaseStatus.ADEQUATE && out.size() < 3)
            out.add(p.label() + ": " + p.description());
        if (out.isEmpty()) out.add("모든 부위가 " + fit.label() + " 기준을 벗어나지만, 그중 가장 가까운 사이즈입니다.");
        return out;
    }

    private static String describe(Category c, FitPart part, double ease, EaseStatus status, PreferredFit fit) {
        String amount = cm(Math.abs(ease));
        String base = switch (part) {
            case LENGTH -> c.isBottom()
                    ? (Math.abs(ease) < 0.5 ? "다리 안쪽 길이와 거의 같습니다" : "다리 안쪽 길이보다 " + amount + (ease > 0 ? " 깁니다" : " 짧습니다"))
                    : (Math.abs(ease) < 0.5 ? "키 기준 총장과 거의 같습니다" : "키 기준 총장보다 " + amount + (ease > 0 ? " 깁니다" : " 짧습니다"));
            case SLEEVE -> c == Category.TSHIRT
                    ? (Math.abs(ease) < 0.5 ? "일반적인 반팔 위치입니다" : "일반적인 반팔 위치보다 " + amount + (ease > 0 ? " 내려옵니다" : " 올라갑니다"))
                    : (Math.abs(ease) < 0.5 ? "손목 위치와 거의 같습니다" : "손목보다 " + amount + (ease > 0 ? " 길게 내려옵니다" : " 짧습니다"));
            case SHOULDER -> Math.abs(ease) < 0.5 ? "어깨너비와 거의 같습니다" : "어깨너비보다 " + amount + (ease > 0 ? " 넓습니다" : " 좁습니다");
            default -> Math.abs(ease) < 0.5 ? "몸 둘레와 거의 같습니다" : "몸 둘레보다 " + amount + (ease > 0 ? " 큽니다" : " 작습니다");
        };
        return base + switch (status) {
            case TIGHT -> ". " + fit.label() + " 기준으로 여유가 부족합니다.";
            case ROOMY -> ". " + fit.label() + " 기준으로 여유가 많습니다.";
            default -> ". " + fit.label() + "에 적절한 여유입니다.";
        };
    }

    private static String difference(SizeResult base, SizeResult other) {
        List<String> d = new ArrayList<>();
        for (PartResult p : other.parts()) {
            PartResult q = part(base, p.part());
            if (p.garment() == null || q.garment() == null) continue;
            double v = p.garment() - q.garment();
            if (Math.abs(v) >= 0.05) d.add(p.label() + " " + (v > 0 ? "+" : "−") + cm(Math.abs(v)));
        }
        return d.isEmpty() ? base.size() + "와 실측이 같습니다." : base.size() + " 대비 " + String.join(", ", d);
    }

    private static PartResult part(SizeResult r, FitPart part) {
        return r.parts().stream().filter(p -> p.part() == part).findFirst().orElseThrow();
    }

    private static Double num(BigDecimal v) { return v == null ? null : v.doubleValue(); }

    /** 단면 → 둘레 */
    private static Double girth(BigDecimal flat) { return flat == null ? null : flat.doubleValue() * 2; }

    private static double round(double v) { return Math.round(v * 10) / 10.0; }

    private static String cm(double v) {
        double r = round(v);
        return (r == Math.rint(r) ? String.valueOf((long) r) : String.valueOf(r)) + "cm";
    }
}
