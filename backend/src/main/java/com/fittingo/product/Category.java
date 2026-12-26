package com.fittingo.product;

public enum Category {
    TSHIRT, LONG_SLEEVE, HOODIE, SHIRT, PANTS, OUTER;

    public boolean isBottom() { return this == PANTS; }
}
