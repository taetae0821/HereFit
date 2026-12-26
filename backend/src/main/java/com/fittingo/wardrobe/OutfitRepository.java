package com.fittingo.wardrobe;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OutfitRepository extends JpaRepository<Outfit, Long> {
    List<Outfit> findByUserIdOrderByIdDesc(Long userId);
    long deleteByIdAndUserId(Long id, Long userId);
    long countByUserId(Long userId);
}
