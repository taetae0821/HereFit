package com.fittingo.wardrobe;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WardrobeItemRepository extends JpaRepository<WardrobeItem, Long> {
    List<WardrobeItem> findByUserIdOrderByIdDesc(Long userId);
    Optional<WardrobeItem> findByIdAndUserId(Long id, Long userId);
    boolean existsByUserIdAndVariantId(Long userId, Long variantId);
}
