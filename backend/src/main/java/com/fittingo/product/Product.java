package com.fittingo.product;

import jakarta.persistence.*;
import java.util.Comparator;
import java.util.List;

@Entity
@Table(name = "products")
public class Product {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "brand_id")
    private Brand brand;
    private String name;
    @Enumerated(EnumType.STRING)
    private Category category;
    private String description;
    private int price;
    @Column(name = "original_price")
    private Integer originalPrice;
    @Column(name = "image_url")
    private String imageUrl;
    @Column(name = "model_url")
    private String modelUrl;
    private boolean fit3d;
    private boolean recommended;
    private int popularity;
    @OneToMany(mappedBy = "product")
    @OrderBy("sortOrder")
    private List<ProductColor> colors;
    @OneToMany(mappedBy = "product")
    private List<ProductSizeSpec> sizeSpecs;
    @OneToMany(mappedBy = "product")
    @OrderBy("id")
    private List<ProductVariant> variants;

    protected Product() {}

    public Long getId() { return id; }
    public Brand getBrand() { return brand; }
    public String getName() { return name; }
    public Category getCategory() { return category; }
    public String getDescription() { return description; }
    public int getPrice() { return price; }
    public Integer getOriginalPrice() { return originalPrice; }
    public String getImageUrl() { return imageUrl; }
    public String getModelUrl() { return modelUrl; }
    public boolean isFit3d() { return fit3d; }
    public boolean isRecommended() { return recommended; }
    public int getPopularity() { return popularity; }
    public List<ProductColor> getColors() { return colors; }
    public List<ProductVariant> getVariants() { return variants; }
    /** S → XL 순 */
    public List<ProductSizeSpec> getSizeSpecs() {
        return sizeSpecs.stream().sorted(Comparator.comparing(ProductSizeSpec::getSize)).toList();
    }
}
