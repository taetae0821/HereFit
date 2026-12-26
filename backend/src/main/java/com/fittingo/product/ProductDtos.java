package com.fittingo.product;

import java.util.List;

public final class ProductDtos {
    private ProductDtos() {}

    public record ColorDto(Long id, String name, String hex, String imageUrl) {
        static ColorDto of(ProductColor c) { return new ColorDto(c.getId(), c.getName(), c.getHex(), c.getImageUrl()); }
    }

    public record Summary(Long id, String brand, String name, Category category, int price, Integer originalPrice,
                          String imageUrl, boolean fit3d, List<ColorDto> colors) {
        public static Summary of(Product p) {
            return new Summary(p.getId(), p.getBrand().getName(), p.getName(), p.getCategory(), p.getPrice(), p.getOriginalPrice(),
                    p.getImageUrl(), p.isFit3d(), p.getColors().stream().map(ColorDto::of).toList());
        }
    }

    public record SizeSpecDto(Size size, GarmentMeasurement measurement) {}

    public record VariantDto(Long id, Size size, Long colorId, String color, int stock, GarmentMeasurement measurement) {}

    public record Detail(Long id, String brand, String name, Category category, String description, int price, Integer originalPrice,
                         String imageUrl, String modelUrl, boolean fit3d, List<ColorDto> colors, List<SizeSpecDto> sizes,
                         List<VariantDto> variants) {
        static Detail of(Product p) {
            return new Detail(p.getId(), p.getBrand().getName(), p.getName(), p.getCategory(), p.getDescription(), p.getPrice(),
                    p.getOriginalPrice(), p.getImageUrl(), p.getModelUrl(), p.isFit3d(),
                    p.getColors().stream().map(ColorDto::of).toList(),
                    p.getSizeSpecs().stream().map(s -> new SizeSpecDto(s.getSize(), s.getMeasurement())).toList(),
                    ProductDtos.variants(p));
        }
    }

    static List<VariantDto> variants(Product p) {
        var specs = p.getSizeSpecs();
        return p.getVariants().stream().map(v -> new VariantDto(v.getId(), v.getSize(), v.getColor().getId(), v.getColor().getName(), v.getStock(),
                specs.stream().filter(s -> s.getSize() == v.getSize()).findFirst().map(ProductSizeSpec::getMeasurement).orElse(null))).toList();
    }

    /** 장바구니·옷장·코디에서 공통으로 쓰는 "색상과 사이즈가 정해진 상품" */
    public record VariantView(Long variantId, Long productId, String brand, String name, Category category, int price,
                              Size size, String color, String hex, String imageUrl, int stock, GarmentMeasurement measurement) {
        public static VariantView of(ProductVariant v) {
            Product p = v.getProduct();
            GarmentMeasurement m = p.getSizeSpecs().stream().filter(s -> s.getSize() == v.getSize()).findFirst()
                    .map(ProductSizeSpec::getMeasurement).orElse(null);
            return new VariantView(v.getId(), p.getId(), p.getBrand().getName(), p.getName(), p.getCategory(), p.getPrice(),
                    v.getSize(), v.getColor().getName(), v.getColor().getHex(), v.getColor().getImageUrl(), v.getStock(), m);
        }
    }

    public record PageDto<T>(List<T> items, int page, int size, long total) {}
}
