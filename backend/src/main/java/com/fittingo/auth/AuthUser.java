package com.fittingo.auth;

import java.io.Serializable;
import java.security.Principal;

/** 세션에 보관하는 최소한의 사용자 정보. 신체 치수는 담지 않는다. */
public record AuthUser(Long id, String email) implements Principal, Serializable {
    @Override
    public String getName() { return String.valueOf(id); }
}
