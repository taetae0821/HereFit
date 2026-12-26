package com.fittingo.cart;

import com.fittingo.product.ProductVariant;
import jakarta.persistence.*;

@Entity
@Table(name = "cart_items")
public class CartItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cart_id")
    private Cart cart;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_variant_id")
    private ProductVariant variant;
    private int quantity;

    protected CartItem() {}

    CartItem(Cart cart, ProductVariant variant, int quantity) { this.cart = cart; this.variant = variant; this.quantity = quantity; }

    public Long getId() { return id; }
    public ProductVariant getVariant() { return variant; }
    public int getQuantity() { return quantity; }
    void setQuantity(int quantity) { this.quantity = quantity; }
}
