package com.fittingo.product;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "product_colors")
public class ProductColor {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id")
    private Product product;
    private String name;
    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(length = 7)
    private String hex;
    @Column(name = "image_url")
    private String imageUrl;
    @Column(name = "sort_order")
    private int sortOrder;

    protected ProductColor() {}

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getHex() { return hex; }
    public String getImageUrl() { return imageUrl; }
}
