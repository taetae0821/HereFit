package com.fittingo.product;

import jakarta.persistence.*;

@Entity
@Table(name = "product_variants")
public class ProductVariant {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id")
    private Product product;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "color_id")
    private ProductColor color;
    @Enumerated(EnumType.STRING)
    private Size size;
    private int stock;

    protected ProductVariant() {}

    public Long getId() { return id; }
    public Product getProduct() { return product; }
    public ProductColor getColor() { return color; }
    public Size getSize() { return size; }
    public int getStock() { return stock; }
}
