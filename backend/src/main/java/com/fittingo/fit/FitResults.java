package com.fittingo.fit;

import com.fittingo.product.Size;
import java.util.List;

public final class FitResults {
    private FitResults() {}

    public enum EaseStatus { TIGHT, ADEQUATE, ROOMY, UNKNOWN }

    public enum Confidence { HIGH, MEDIUM, LOW }

    /**
     * @param garment 비교 기준으로 환산한 의류 치수(단면은 둘레로 환산)
     * @param body    같은 기준의 몸 치수. 총장·소매는 추정 기준값일 수 있다
     * @param ease    garment − body
     */
    public record PartResult(FitPart part, String label, Double garment, Double body, Double ease, EaseStatus status, String description, boolean estimated) {}

    /** score 는 낮을수록 선호 핏에 가깝다. 핵심 치수가 없으면 null. */
    public record SizeResult(Size size, Double score, PreferredFit expectedFit, String expectedFitLabel, List<PartResult> parts, String differenceFromRecommended) {}

    public record Recommendation(Size recommendedSize, PreferredFit preferredFit, String preferredFitLabel, Confidence confidence,
                                 List<String> reasons, List<String> uncertainties, List<SizeResult> sizes) {}

    public record ComparedItem(Long productId, String brand, String name, Size size, SizeResult result) {}

    /** closer: 선호 핏에 더 가까운 항목의 순번(0/1). 판단할 수 없거나 차이가 거의 없으면 null */
    public record Comparison(PreferredFit preferredFit, String preferredFitLabel, List<ComparedItem> items, Integer closer, String summary) {}
}
