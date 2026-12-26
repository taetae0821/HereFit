create table users (
  id            bigint generated always as identity primary key,
  email         varchar(254) not null unique,
  password_hash varchar(100) not null,
  created_at    timestamptz  not null default now()
);

-- 신체 치수는 계정 테이블과 분리하고, 계정 삭제 시 함께 지운다.
create table avatars (
  id            bigint generated always as identity primary key,
  user_id       bigint not null unique references users (id) on delete cascade,
  height        numeric(5, 1) not null check (height between 140 and 210),
  shoulder      numeric(5, 1) not null check (shoulder between 30 and 60),
  chest         numeric(5, 1) not null check (chest between 70 and 140),
  waist         numeric(5, 1) not null check (waist between 54 and 130),
  hip           numeric(5, 1) not null check (hip between 74 and 140),
  arm           numeric(5, 1) not null check (arm between 42 and 75),
  inseam        numeric(5, 1) not null check (inseam between 58 and 100),
  preferred_fit varchar(12) not null,
  consented_at  timestamptz not null,
  updated_at    timestamptz not null
);

create table brands (
  id   bigint generated always as identity primary key,
  name varchar(80) not null unique
);

create table products (
  id             bigint generated always as identity primary key,
  brand_id       bigint not null references brands (id),
  name           varchar(120) not null,
  category       varchar(20)  not null,
  description    text         not null,
  price          integer      not null check (price >= 0),
  original_price integer check (original_price > price),
  image_url      varchar(300) not null,
  model_url      varchar(300),
  fit3d          boolean      not null default false,
  recommended    boolean      not null default false,
  popularity     integer      not null default 0,
  created_at     timestamptz  not null default now()
);
create index idx_products_category on products (category);

create table product_colors (
  id         bigint generated always as identity primary key,
  product_id bigint not null references products (id) on delete cascade,
  name       varchar(40)  not null,
  hex        char(7)      not null,
  image_url  varchar(300) not null,
  sort_order integer      not null default 0,
  unique (product_id, name)
);

-- 사이즈별 실측. *_flat 은 단면(둘레의 절반). 값이 없으면 null 로 두고 추천에서 불확실성으로 표시한다.
create table product_size_specs (
  id         bigint generated always as identity primary key,
  product_id bigint not null references products (id) on delete cascade,
  size       varchar(4) not null check (size in ('S', 'M', 'L', 'XL')),
  shoulder   numeric(5, 1),
  chest_flat numeric(5, 1),
  waist_flat numeric(5, 1),
  length     numeric(5, 1),
  sleeve     numeric(5, 1),
  hip_flat   numeric(5, 1),
  thigh_flat numeric(5, 1),
  rise       numeric(5, 1),
  inseam     numeric(5, 1),
  hem_flat   numeric(5, 1),
  unique (product_id, size)
);

create table product_variants (
  id         bigint generated always as identity primary key,
  product_id bigint not null references products (id) on delete cascade,
  color_id   bigint not null references product_colors (id) on delete cascade,
  size       varchar(4) not null,
  stock      integer not null check (stock >= 0),
  unique (color_id, size),
  foreign key (product_id, size) references product_size_specs (product_id, size)
);
create index idx_variants_product on product_variants (product_id);

create table wishlists (
  id         bigint generated always as identity primary key,
  user_id    bigint not null references users (id) on delete cascade,
  product_id bigint not null references products (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create table carts (
  id      bigint generated always as identity primary key,
  user_id bigint not null unique references users (id) on delete cascade
);
create table cart_items (
  id                 bigint generated always as identity primary key,
  cart_id            bigint not null references carts (id) on delete cascade,
  product_variant_id bigint not null references product_variants (id),
  quantity           integer not null check (quantity between 1 and 10),
  unique (cart_id, product_variant_id)
);

create table wardrobe_items (
  id                 bigint generated always as identity primary key,
  user_id            bigint not null references users (id) on delete cascade,
  product_variant_id bigint not null references product_variants (id),
  created_at         timestamptz not null default now(),
  unique (user_id, product_variant_id)
);

create table outfits (
  id                bigint generated always as identity primary key,
  user_id           bigint not null references users (id) on delete cascade,
  name              varchar(40) not null,
  top_variant_id    bigint not null references product_variants (id),
  bottom_variant_id bigint not null references product_variants (id),
  created_at        timestamptz not null default now()
);
create index idx_outfits_user on outfits (user_id);

create table fit_reviews (
  id            bigint generated always as identity primary key,
  user_id       bigint not null references users (id) on delete cascade,
  product_id    bigint not null references products (id) on delete cascade,
  selected_size varchar(4)  not null,
  fit_feedback  varchar(12) not null check (fit_feedback in ('SMALL', 'TRUE_TO_SIZE', 'LARGE')),
  updated_at    timestamptz not null default now(),
  unique (user_id, product_id, selected_size)
);
