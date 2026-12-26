package com.fittingo.fit;

public enum FitPart {
    SHOULDER("어깨"), CHEST("가슴둘레"), WAIST("허리둘레"), HIP("엉덩이둘레"), SLEEVE("소매"), LENGTH("총장");

    private final String label;

    FitPart(String label) { this.label = label; }

    public String label() { return label; }
}
