package com.fittingo.product;

import jakarta.persistence.*;

@Entity
@Table(name = "product_size_specs")
public class ProductSizeSpec {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id")
    private Product product;
    @Enumerated(EnumType.STRING)
    private Size size;
    @Embedded
    private GarmentMeasurement measurement;

    protected ProductSizeSpec() {}

    public Size getSize() { return size; }
    public GarmentMeasurement getMeasurement() { return measurement; }
}
