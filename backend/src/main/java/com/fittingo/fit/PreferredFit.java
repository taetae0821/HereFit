package com.fittingo.fit;

public enum PreferredFit {
    SLIM("슬림핏"), REGULAR("레귤러핏"), LOOSE("루즈핏"), OVERSIZED("오버핏");

    private final String label;

    PreferredFit(String label) { this.label = label; }

    public String label() { return label; }
}
