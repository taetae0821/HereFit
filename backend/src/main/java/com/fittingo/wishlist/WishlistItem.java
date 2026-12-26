package com.fittingo.wishlist;

import com.fittingo.product.Product;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "wishlists")
public class WishlistItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id")
    private Long userId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id")
    private Product product;
    @Column(name = "created_at")
    private Instant createdAt = Instant.now();

    protected WishlistItem() {}

    WishlistItem(Long userId, Product product) { this.userId = userId; this.product = product; }

    public Product getProduct() { return product; }
}
