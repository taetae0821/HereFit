package com.fittingo.common;

import java.util.List;

/** 모든 API 오류의 공통 형식. */
public record ErrorResponse(String code, String message, List<FieldError> fields) {
    public record FieldError(String field, String message) {}

    public static ErrorResponse of(String code, String message) {
        return new ErrorResponse(code, message, List.of());
    }
}
