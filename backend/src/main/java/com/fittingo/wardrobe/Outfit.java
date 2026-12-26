package com.fittingo.wardrobe;

import com.fittingo.product.ProductVariant;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "outfits")
public class Outfit {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id")
    private Long userId;
    private String name;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "top_variant_id")
    private ProductVariant top;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "bottom_variant_id")
    private ProductVariant bottom;
    @Column(name = "created_at")
    private Instant createdAt = Instant.now();

    protected Outfit() {}

    Outfit(Long userId, String name, ProductVariant top, ProductVariant bottom) {
        this.userId = userId; this.name = name; this.top = top; this.bottom = bottom;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public ProductVariant getTop() { return top; }
    public ProductVariant getBottom() { return bottom; }
    public Instant getCreatedAt() { return createdAt; }
}
