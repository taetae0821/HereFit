package com.fittingo.fit;

import com.fittingo.auth.AuthUser;
import com.fittingo.avatar.AvatarRepository;
import com.fittingo.common.ApiException;
import com.fittingo.fit.FitResults.*;
import com.fittingo.product.*;
import com.fittingo.product.Size;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/** 비로그인 사용자가 보낸 치수는 계산에만 쓰고 저장하지 않는다. 로그인 사용자는 치수를 생략하면 저장된 아바타를 쓴다. */
@RestController
@RequestMapping("/api/fit")
@Transactional(readOnly = true)
public class FitController {
    public record RecommendRequest(@NotNull(message = "상품을 지정해 주세요.") Long productId, @Valid BodyMeasurements measurements, PreferredFit preferredFit) {}

    public record CompareItem(@NotNull(message = "상품을 지정해 주세요.") Long productId, @NotNull(message = "사이즈를 지정해 주세요.") Size size) {}

    public record CompareRequest(@NotNull(message = "비교할 항목이 필요합니다.") @jakarta.validation.constraints.Size(min = 2, max = 2, message = "두 항목을 비교할 수 있습니다.") List<@Valid @NotNull CompareItem> items,
                                 @Valid BodyMeasurements measurements, PreferredFit preferredFit) {}

    private record Subject(BodyMeasurements body, PreferredFit fit) {}

    private final ProductRepository products;
    private final AvatarRepository avatars;
    private final SizeRecommendationService service;

    public FitController(ProductRepository products, AvatarRepository avatars, SizeRecommendationService service) {
        this.products = products;
        this.avatars = avatars;
        this.service = service;
    }

    @PostMapping("/recommend")
    public Recommendation recommend(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody RecommendRequest req) {
        Product p = product(req.productId());
        Subject s = subject(user, req.measurements(), req.preferredFit());
        Map<Size, GarmentMeasurement> specs = new EnumMap<>(Size.class);
        p.getSizeSpecs().forEach(x -> { if (x.getMeasurement() != null) specs.put(x.getSize(), x.getMeasurement()); });
        return service.recommend(p.getCategory(), specs, s.body(), s.fit());
    }

    @PostMapping("/compare")
    public Comparison compare(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody CompareRequest req) {
        Subject s = subject(user, req.measurements(), req.preferredFit());
        List<Product> ps = req.items().stream().map(i -> product(i.productId())).toList();
        if (ps.get(0).getCategory().isBottom() != ps.get(1).getCategory().isBottom())
            throw ApiException.badRequest("NOT_COMPARABLE", "상의와 하의는 서로 비교할 수 없습니다.");
        List<ComparedItem> items = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            Product p = ps.get(i);
            Size size = req.items().get(i).size();
            GarmentMeasurement g = p.getSizeSpecs().stream().filter(x -> x.getSize() == size).findFirst()
                    .map(ProductSizeSpec::getMeasurement).orElseThrow(() -> ApiException.notFound("해당 사이즈의 실측"));
            items.add(new ComparedItem(p.getId(), p.getBrand().getName(), p.getName(), size, service.assess(p.getCategory(), size, g, s.body(), s.fit())));
        }
        SizeResult a = items.get(0).result(), b = items.get(1).result();
        boolean same = items.get(0).productId().equals(items.get(1).productId());
        Integer closer = a.score() == null || b.score() == null || Math.abs(a.score() - b.score()) < SizeRecommendationService.CLOSE_CALL
                ? null : a.score() < b.score() ? 0 : 1;
        return new Comparison(s.fit(), s.fit().label(), items, closer,
                service.compareSummary(a, label(items.get(0), same), b, label(items.get(1), same), s.fit()));
    }

    private static String label(ComparedItem i, boolean sameProduct) { return sameProduct ? i.size() + " 사이즈" : i.name() + " " + i.size(); }

    private Product product(Long id) { return products.findWithBrandById(id).orElseThrow(() -> ApiException.notFound("상품")); }

    private Subject subject(AuthUser user, BodyMeasurements given, PreferredFit fit) {
        if (given != null) return new Subject(given, fit == null ? PreferredFit.REGULAR : fit);
        var avatar = user == null ? Optional.<com.fittingo.avatar.Avatar>empty() : avatars.findByUserId(user.id());
        return avatar.map(a -> new Subject(a.getMeasurements(), fit == null ? a.getPreferredFit() : fit))
                .orElseThrow(() -> ApiException.badRequest("MEASUREMENTS_REQUIRED", "사이즈를 추천하려면 신체 치수가 필요합니다."));
    }
}
