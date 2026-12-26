package com.fittingo.wardrobe;

import com.fittingo.product.Size;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FitReviewRepository extends JpaRepository<FitReview, Long> {
    List<FitReview> findByUserId(Long userId);
    List<FitReview> findByProductId(Long productId);
    Optional<FitReview> findByUserIdAndProductIdAndSelectedSize(Long userId, Long productId, Size size);
}
