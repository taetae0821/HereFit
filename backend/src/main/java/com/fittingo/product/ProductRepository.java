package com.fittingo.product;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ProductRepository extends JpaRepository<Product, Long> {
    /** q 는 소문자로 바꾸고 LIKE 특수문자를 이스케이프한 값. 빈 문자열이면 전체. */
    @EntityGraph(attributePaths = "brand")
    @Query("""
            select p from Product p
            where p.category in :categories
              and (:fit3dOnly = false or p.fit3d = true)
              and (:recommendedOnly = false or p.recommended = true)
              and (lower(p.name) like concat('%', :q, '%') escape '\\' or lower(p.brand.name) like concat('%', :q, '%') escape '\\')
            """)
    Page<Product> search(List<Category> categories, boolean fit3dOnly, boolean recommendedOnly, String q, Pageable pageable);

    @EntityGraph(attributePaths = "brand")
    Optional<Product> findWithBrandById(Long id);
}
