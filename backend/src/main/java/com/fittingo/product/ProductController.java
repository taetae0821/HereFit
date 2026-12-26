package com.fittingo.product;

import com.fittingo.common.ApiException;
import com.fittingo.product.ProductDtos.*;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/products")
@Transactional(readOnly = true)
public class ProductController {
    public enum SortBy { RECOMMENDED, POPULAR, PRICE_ASC, PRICE_DESC }

    private final ProductRepository products;

    public ProductController(ProductRepository products) { this.products = products; }

    @GetMapping
    PageDto<Summary> list(@RequestParam(required = false) Category category,
                          @RequestParam(defaultValue = "") String q,
                          @RequestParam(defaultValue = "false") boolean fit3d,
                          @RequestParam(defaultValue = "false") boolean recommended,
                          @RequestParam(defaultValue = "RECOMMENDED") SortBy sort,
                          @RequestParam(defaultValue = "0") int page,
                          @RequestParam(defaultValue = "24") int size) {
        Sort order = switch (sort) {
            case RECOMMENDED -> Sort.by(Sort.Order.desc("recommended"), Sort.Order.asc("id"));
            case POPULAR -> Sort.by(Sort.Order.desc("popularity"), Sort.Order.asc("id"));
            case PRICE_ASC -> Sort.by("price", "id");
            case PRICE_DESC -> Sort.by(Sort.Order.desc("price"), Sort.Order.asc("id"));
        };
        String term = q.strip().toLowerCase(Locale.ROOT);
        if (term.length() > 50) term = term.substring(0, 50);
        term = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        var result = products.search(category == null ? List.of(Category.values()) : List.of(category), fit3d, recommended, term,
                PageRequest.of(Math.max(0, page), Math.max(1, Math.min(size, 60)), order));
        return new PageDto<>(result.map(Summary::of).getContent(), result.getNumber(), result.getSize(), result.getTotalElements());
    }

    @GetMapping("/{id}")
    Detail detail(@PathVariable Long id) { return Detail.of(find(id)); }

    @GetMapping("/{id}/variants")
    List<VariantDto> variants(@PathVariable Long id) { return ProductDtos.variants(find(id)); }

    private Product find(Long id) {
        return products.findWithBrandById(id).orElseThrow(() -> ApiException.notFound("상품"));
    }
}
