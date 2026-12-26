package com.fittingo.avatar;

import java.util.Optional;
import org.springframework.data.repository.Repository;

/** 조회는 반드시 소유자 ID로만 한다. 다른 사용자의 아바타를 찾는 방법을 제공하지 않는다. */
public interface AvatarRepository extends Repository<Avatar, Long> {
    Optional<Avatar> findByUserId(Long userId);
    boolean existsByUserId(Long userId);
    Avatar save(Avatar avatar);
    long deleteByUserId(Long userId);
}
