package com.fittingo.cart;

import com.fittingo.auth.AuthUser;
import com.fittingo.common.ApiException;
import com.fittingo.product.ProductDtos.VariantView;
import com.fittingo.product.ProductVariant;
import com.fittingo.product.ProductVariantRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/** 결제는 MVP 범위가 아니다. 담기·수량·삭제까지만 제공한다. */
@RestController
@RequestMapping("/api/cart")
@Transactional
public class CartController {
    private static final int MAX_QUANTITY = 10;

    public record AddRequest(@NotNull(message = "옵션을 선택해 주세요.") Long variantId,
                             @Min(value = 1, message = "1개 이상이어야 합니다.") @Max(value = MAX_QUANTITY, message = "10개까지 담을 수 있습니다.") int quantity) {}

    public record QuantityRequest(@Min(value = 1, message = "1개 이상이어야 합니다.") @Max(value = MAX_QUANTITY, message = "10개까지 담을 수 있습니다.") int quantity) {}

    public record ItemDto(Long id, int quantity, VariantView variant) {}

    public record CartDto(List<ItemDto> items, int totalQuantity, long totalPrice) {}

    private final CartRepository carts;
    private final ProductVariantRepository variants;

    public CartController(CartRepository carts, ProductVariantRepository variants) {
        this.carts = carts;
        this.variants = variants;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public CartDto get(@AuthenticationPrincipal AuthUser user) {
        return carts.findByUserId(user.id()).map(CartController::dto).orElse(new CartDto(List.of(), 0, 0));
    }

    @PostMapping("/items")
    @ResponseStatus(HttpStatus.CREATED)
    public CartDto add(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody AddRequest req) {
        ProductVariant v = variants.findDetailedById(req.variantId()).orElseThrow(() -> ApiException.notFound("상품 옵션"));
        Cart cart = carts.findByUserId(user.id()).orElseGet(() -> carts.save(new Cart(user.id())));
        CartItem same = cart.getItems().stream().filter(i -> i.getVariant().getId().equals(v.getId())).findFirst().orElse(null);
        int quantity = req.quantity() + (same == null ? 0 : same.getQuantity());
        check(v, quantity);
        if (same == null) cart.getItems().add(new CartItem(cart, v, quantity));
        else same.setQuantity(quantity);
        carts.saveAndFlush(cart);
        return dto(cart);
    }

    @PatchMapping("/items/{id}")
    public CartDto change(@AuthenticationPrincipal AuthUser user, @PathVariable Long id, @Valid @RequestBody QuantityRequest req) {
        Cart cart = own(user);
        CartItem item = item(cart, id);
        check(item.getVariant(), req.quantity());
        item.setQuantity(req.quantity());
        return dto(cart);
    }

    @DeleteMapping("/items/{id}")
    public CartDto remove(@AuthenticationPrincipal AuthUser user, @PathVariable Long id) {
        Cart cart = own(user);
        cart.getItems().remove(item(cart, id));
        return dto(cart);
    }

    /** 항목은 항상 본인 장바구니 안에서만 찾는다. */
    private static CartItem item(Cart cart, Long id) {
        return cart.getItems().stream().filter(i -> i.getId().equals(id)).findFirst().orElseThrow(() -> ApiException.notFound("장바구니 항목"));
    }

    private Cart own(AuthUser user) { return carts.findByUserId(user.id()).orElseThrow(() -> ApiException.notFound("장바구니 항목")); }

    private static void check(ProductVariant v, int quantity) {
        if (v.getStock() == 0) throw ApiException.conflict("OUT_OF_STOCK", "품절된 옵션입니다.");
        if (quantity > v.getStock()) throw ApiException.conflict("NOT_ENOUGH_STOCK", "재고가 " + v.getStock() + "개 남아 있습니다.");
        if (quantity > MAX_QUANTITY) throw ApiException.badRequest("QUANTITY_LIMIT", "한 옵션은 10개까지 담을 수 있습니다.");
    }

    private static CartDto dto(Cart cart) {
        List<ItemDto> items = cart.getItems().stream().map(i -> new ItemDto(i.getId(), i.getQuantity(), VariantView.of(i.getVariant()))).toList();
        return new CartDto(items, items.stream().mapToInt(ItemDto::quantity).sum(),
                items.stream().mapToLong(i -> (long) i.quantity() * i.variant().price()).sum());
    }
}
