package com.fittingo.product;

import jakarta.persistence.*;

@Entity
@Table(name = "brands")
public class Brand {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private String name;

    protected Brand() {}

    public Long getId() { return id; }
    public String getName() { return name; }
}
