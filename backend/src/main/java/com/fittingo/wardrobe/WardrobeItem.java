package com.fittingo.wardrobe;

import com.fittingo.product.ProductVariant;
import jakarta.persistence.*;
import java.time.Instant;

/** 사용자가 직접 등록한 보유 의류. */
@Entity
@Table(name = "wardrobe_items")
public class WardrobeItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id")
    private Long userId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_variant_id")
    private ProductVariant variant;
    @Column(name = "created_at")
    private Instant createdAt = Instant.now();

    protected WardrobeItem() {}

    WardrobeItem(Long userId, ProductVariant variant) { this.userId = userId; this.variant = variant; }

    public Long getId() { return id; }
    public ProductVariant getVariant() { return variant; }
}
