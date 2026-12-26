package com.fittingo.wardrobe;

import com.fittingo.auth.AuthUser;
import com.fittingo.common.ApiException;
import com.fittingo.product.ProductDtos.VariantView;
import com.fittingo.product.ProductVariant;
import com.fittingo.product.ProductVariantRepository;
import com.fittingo.product.Size;
import com.fittingo.wardrobe.FitReview.Feedback;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Transactional
public class WardrobeController {
    public record ItemRequest(@NotNull(message = "옵션을 선택해 주세요.") Long variantId) {}

    public record ReviewRequest(@NotNull(message = "핏을 선택해 주세요.") Feedback feedback) {}

    public record OutfitRequest(@NotBlank(message = "코디 이름을 입력해 주세요.") @jakarta.validation.constraints.Size(max = 40, message = "이름은 40자까지 쓸 수 있습니다.") String name,
                                @NotNull(message = "상의를 선택해 주세요.") Long topVariantId,
                                @NotNull(message = "하의를 선택해 주세요.") Long bottomVariantId) {}

    public record ItemDto(Long id, VariantView variant, Feedback feedback) {}

    public record OutfitDto(Long id, String name, VariantView top, VariantView bottom) {
        static OutfitDto of(Outfit o) { return new OutfitDto(o.getId(), o.getName(), VariantView.of(o.getTop()), VariantView.of(o.getBottom())); }
    }

    private final WardrobeItemRepository items;
    private final OutfitRepository outfits;
    private final FitReviewRepository reviews;
    private final ProductVariantRepository variants;

    public WardrobeController(WardrobeItemRepository items, OutfitRepository outfits, FitReviewRepository reviews, ProductVariantRepository variants) {
        this.items = items;
        this.outfits = outfits;
        this.reviews = reviews;
        this.variants = variants;
    }

    @GetMapping("/wardrobe/items")
    @Transactional(readOnly = true)
    public List<ItemDto> list(@AuthenticationPrincipal AuthUser user) {
        Map<String, Feedback> mine = reviews.findByUserId(user.id()).stream()
                .collect(Collectors.toMap(r -> r.getProductId() + ":" + r.getSelectedSize(), FitReview::getFitFeedback));
        return items.findByUserIdOrderByIdDesc(user.id()).stream().map(i -> {
            VariantView v = VariantView.of(i.getVariant());
            return new ItemDto(i.getId(), v, mine.get(v.productId() + ":" + v.size()));
        }).toList();
    }

    @PostMapping("/wardrobe/items")
    @ResponseStatus(HttpStatus.CREATED)
    public List<ItemDto> add(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody ItemRequest req) {
        ProductVariant v = variant(req.variantId());
        if (items.existsByUserIdAndVariantId(user.id(), v.getId())) throw ApiException.conflict("ALREADY_OWNED", "이미 옷장에 있는 옷입니다.");
        items.save(new WardrobeItem(user.id(), v));
        return list(user);
    }

    @DeleteMapping("/wardrobe/items/{id}")
    public List<ItemDto> remove(@AuthenticationPrincipal AuthUser user, @PathVariable Long id) {
        items.delete(own(user, id));
        return list(user);
    }

    /** 핏 후기는 옷장에 등록한 옷에만 남길 수 있다. */
    @PutMapping("/wardrobe/items/{id}/review")
    public List<ItemDto> review(@AuthenticationPrincipal AuthUser user, @PathVariable Long id, @Valid @RequestBody ReviewRequest req) {
        ProductVariant v = own(user, id).getVariant();
        FitReview r = reviews.findByUserIdAndProductIdAndSelectedSize(user.id(), v.getProduct().getId(), v.getSize())
                .orElseGet(() -> new FitReview(user.id(), v.getProduct().getId(), v.getSize()));
        r.setFeedback(req.feedback());
        reviews.save(r);
        return list(user);
    }

    /** 사이즈별 후기 개수. 작성자 정보는 내보내지 않는다. */
    @GetMapping("/products/{productId}/fit-reviews")
    @Transactional(readOnly = true)
    public Map<Size, Map<Feedback, Long>> summary(@PathVariable Long productId) {
        return reviews.findByProductId(productId).stream().collect(Collectors.groupingBy(FitReview::getSelectedSize, TreeMap::new,
                Collectors.groupingBy(FitReview::getFitFeedback, TreeMap::new, Collectors.counting())));
    }

    @GetMapping("/outfits")
    @Transactional(readOnly = true)
    public List<OutfitDto> outfits(@AuthenticationPrincipal AuthUser user) {
        return outfits.findByUserIdOrderByIdDesc(user.id()).stream().map(OutfitDto::of).toList();
    }

    @PostMapping("/outfits")
    @ResponseStatus(HttpStatus.CREATED)
    public List<OutfitDto> saveOutfit(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody OutfitRequest req) {
        ProductVariant top = variant(req.topVariantId()), bottom = variant(req.bottomVariantId());
        if (top.getProduct().getCategory().isBottom() || !bottom.getProduct().getCategory().isBottom())
            throw ApiException.badRequest("INVALID_OUTFIT", "상의 한 벌과 하의 한 벌을 골라 주세요.");
        if (outfits.countByUserId(user.id()) >= 50) throw ApiException.conflict("OUTFIT_LIMIT", "코디는 50개까지 저장할 수 있습니다.");
        outfits.save(new Outfit(user.id(), req.name().strip(), top, bottom));
        return outfits(user);
    }

    @DeleteMapping("/outfits/{id}")
    public List<OutfitDto> deleteOutfit(@AuthenticationPrincipal AuthUser user, @PathVariable Long id) {
        if (outfits.deleteByIdAndUserId(id, user.id()) == 0) throw ApiException.notFound("코디");
        return outfits(user);
    }

    private WardrobeItem own(AuthUser user, Long id) {
        return items.findByIdAndUserId(id, user.id()).orElseThrow(() -> ApiException.notFound("옷장 항목"));
    }

    private ProductVariant variant(Long id) { return variants.findDetailedById(id).orElseThrow(() -> ApiException.notFound("상품 옵션")); }
}
