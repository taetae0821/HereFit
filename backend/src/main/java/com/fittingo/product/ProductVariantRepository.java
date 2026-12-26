package com.fittingo.product;

import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductVariantRepository extends JpaRepository<ProductVariant, Long> {
    @EntityGraph(attributePaths = {"product", "product.brand", "color"})
    Optional<ProductVariant> findDetailedById(Long id);
}
