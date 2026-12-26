package com.fittingo.wishlist;

import com.fittingo.auth.AuthUser;
import com.fittingo.common.ApiException;
import com.fittingo.product.ProductDtos.Summary;
import com.fittingo.product.ProductRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/wishlist")
@Transactional
public class WishlistController {
    public record AddRequest(@NotNull(message = "상품을 지정해 주세요.") Long productId) {}

    private final WishlistRepository wishlist;
    private final ProductRepository products;

    public WishlistController(WishlistRepository wishlist, ProductRepository products) {
        this.wishlist = wishlist;
        this.products = products;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<Summary> list(@AuthenticationPrincipal AuthUser user) {
        return wishlist.findByUserIdOrderByIdDesc(user.id()).stream().map(w -> Summary.of(w.getProduct())).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public List<Summary> add(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody AddRequest req) {
        var product = products.findById(req.productId()).orElseThrow(() -> ApiException.notFound("상품"));
        if (!wishlist.existsByUserIdAndProductId(user.id(), product.getId())) wishlist.save(new WishlistItem(user.id(), product));
        return list(user);
    }

    @DeleteMapping("/{productId}")
    public List<Summary> remove(@AuthenticationPrincipal AuthUser user, @PathVariable Long productId) {
        wishlist.deleteByUserIdAndProductId(user.id(), productId);
        return list(user);
    }
}
