package com.fittingo.wardrobe;

import com.fittingo.product.Size;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "fit_reviews")
public class FitReview {
    public enum Feedback { SMALL, TRUE_TO_SIZE, LARGE }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id")
    private Long userId;
    @Column(name = "product_id")
    private Long productId;
    @Enumerated(EnumType.STRING)
    @Column(name = "selected_size")
    private Size selectedSize;
    @Enumerated(EnumType.STRING)
    @Column(name = "fit_feedback")
    private Feedback fitFeedback;
    @Column(name = "updated_at")
    private Instant updatedAt = Instant.now();

    protected FitReview() {}

    FitReview(Long userId, Long productId, Size size) { this.userId = userId; this.productId = productId; this.selectedSize = size; }

    void setFeedback(Feedback f) { fitFeedback = f; updatedAt = Instant.now(); }

    public Long getProductId() { return productId; }
    public Size getSelectedSize() { return selectedSize; }
    public Feedback getFitFeedback() { return fitFeedback; }
}
