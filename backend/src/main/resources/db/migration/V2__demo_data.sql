-- 데모 데이터. 브랜드·상품·가격은 모두 가상이며 실제로 판매되지 않는다.
insert into brands (name) values ('LOWTIDE'), ('MONAN STUDIO'), ('HALFSTEP'), ('DAMDAM');

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '베이직 반팔 티셔츠', 'TSHIRT', '20수 면 싱글 원단을 가정한 기본 반팔 티셔츠. 정사이즈에 가까운 레귤러 패턴입니다.', 29000, 39000, '/images/products/basic-tee-1.webp', 'procedural:tshirt', true, true, 98 from brands where name = 'LOWTIDE';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('화이트', '#f3f2ee', '/images/products/basic-tee-1.webp', 0), ('블랙', '#26272b', '/images/products/basic-tee-2.webp', 1), ('멜란지 그레이', '#a9aaac', '/images/products/basic-tee-3.webp', 2), ('네이비', '#2c3650', '/images/products/basic-tee-4.webp', 3)) as c(name, hex, img, ord) where p.name = '베이직 반팔 티셔츠';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', 45.0, 51.0, 50.0, 67.0, 21.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('M', 48.0, 54.0, 53.0, 70.0, 22.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('L', 51.0, 57.0, 56.0, 73.0, 23.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('XL', 54.0, 60.0, 59.0, 76.0, 24.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric)
) as s where p.name = '베이직 반팔 티셔츠';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '헤비 오버핏 티셔츠', 'TSHIRT', '어깨선을 크게 내린 오버핏 패턴. 도톰한 원단을 가정해 툭 떨어지는 실루엣입니다.', 42000, null, '/images/products/heavy-over-tee-1.webp', 'procedural:tshirt', true, true, 91 from brands where name = 'MONAN STUDIO';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('블랙', '#26272b', '/images/products/heavy-over-tee-1.webp', 0), ('오트밀', '#ddd5c4', '/images/products/heavy-over-tee-2.webp', 1), ('올리브', '#6f745c', '/images/products/heavy-over-tee-3.webp', 2)) as c(name, hex, img, ord) where p.name = '헤비 오버핏 티셔츠';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', 54.0, 58.5, 57.5, 71.0, 23.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('M', 56.0, 61.0, 60.0, 73.0, 24.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('L', 58.0, 63.5, 62.5, 75.0, 25.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('XL', 60.0, 66.0, 65.0, 77.0, 26.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric)
) as s where p.name = '헤비 오버핏 티셔츠';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '슬림 립 티셔츠', 'TSHIRT', '몸선을 따라 가볍게 붙는 슬림 패턴의 반팔 티셔츠입니다.', 25000, null, '/images/products/slim-tee-1.webp', 'procedural:tshirt', true, false, 63 from brands where name = 'HALFSTEP';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('화이트', '#f3f2ee', '/images/products/slim-tee-1.webp', 0), ('블랙', '#26272b', '/images/products/slim-tee-2.webp', 1), ('더스티 핑크', '#cfa9a2', '/images/products/slim-tee-3.webp', 2)) as c(name, hex, img, ord) where p.name = '슬림 립 티셔츠';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', 42.0, 46.0, 44.0, 64.0, 18.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('M', 43.5, 48.5, 46.5, 66.0, 19.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('L', 45.0, 51.0, 49.0, 68.0, 20.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('XL', 46.5, 53.5, 51.5, 70.0, 21.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric)
) as s where p.name = '슬림 립 티셔츠';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '가먼트 워싱 티셔츠', 'TSHIRT', '물 빠진 색감의 루즈핏 티셔츠. 허리 단면 실측이 등록되지 않은 데모 상품입니다.', 36000, 45000, '/images/products/washed-tee-1.webp', 'procedural:tshirt', true, true, 77 from brands where name = 'DAMDAM';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('워시드 블루', '#7f93a8', '/images/products/washed-tee-1.webp', 0), ('세이지', '#8f9c86', '/images/products/washed-tee-2.webp', 1), ('차콜', '#55565a', '/images/products/washed-tee-3.webp', 2)) as c(name, hex, img, ord) where p.name = '가먼트 워싱 티셔츠';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', 50.0, 55.0, null::numeric, 69.0, 22.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('M', 52.0, 57.5, null::numeric, 71.0, 23.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('L', 54.0, 60.0, null::numeric, 73.0, 24.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('XL', 56.0, 62.5, null::numeric, 75.0, 25.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric)
) as s where p.name = '가먼트 워싱 티셔츠';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '코튼 긴팔 티셔츠', 'LONG_SLEEVE', '단독으로도, 겹쳐 입기에도 좋은 레귤러핏 긴팔 티셔츠입니다.', 39000, null, '/images/products/long-tee-1.webp', 'procedural:long_sleeve', true, true, 72 from brands where name = 'LOWTIDE';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('아이보리', '#eae4d6', '/images/products/long-tee-1.webp', 0), ('블랙', '#26272b', '/images/products/long-tee-2.webp', 1), ('네이비', '#2c3650', '/images/products/long-tee-3.webp', 2)) as c(name, hex, img, ord) where p.name = '코튼 긴팔 티셔츠';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', 46.0, 52.5, 51.5, 68.0, 58.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('M', 48.0, 55.0, 54.0, 70.0, 59.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('L', 50.0, 57.5, 56.5, 72.0, 60.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('XL', 52.0, 60.0, 59.0, 74.0, 61.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric)
) as s where p.name = '코튼 긴팔 티셔츠';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '드롭숄더 롱슬리브', 'LONG_SLEEVE', '어깨가 내려오는 루즈한 긴팔. 소매 길이는 어깨너비를 감안해 짧게 설계했습니다.', 49000, null, '/images/products/drop-long-tee-1.webp', 'procedural:long_sleeve', true, false, 58 from brands where name = 'MONAN STUDIO';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('멜란지 그레이', '#a9aaac', '/images/products/drop-long-tee-1.webp', 0), ('모카', '#8a7362', '/images/products/drop-long-tee-2.webp', 1)) as c(name, hex, img, ord) where p.name = '드롭숄더 롱슬리브';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', 53.0, 58.5, 57.5, 70.0, 55.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('M', 55.0, 61.0, 60.0, 72.0, 56.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('L', 57.0, 63.5, 62.5, 74.0, 57.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('XL', 59.0, 66.0, 65.0, 76.0, 58.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric)
) as s where p.name = '드롭숄더 롱슬리브';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '플리스 후드', 'HOODIE', '기모 안감을 가정한 여유 있는 후드. 밑단과 소매에 시보리가 있습니다.', 69000, 85000, '/images/products/fleece-hoodie-1.webp', 'procedural:hoodie', true, true, 95 from brands where name = 'DAMDAM';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('멜란지 그레이', '#a9aaac', '/images/products/fleece-hoodie-1.webp', 0), ('블랙', '#26272b', '/images/products/fleece-hoodie-2.webp', 1), ('크림', '#e8e0cf', '/images/products/fleece-hoodie-3.webp', 2)) as c(name, hex, img, ord) where p.name = '플리스 후드';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', 55.0, 59.5, 57.5, 67.0, 55.0, null::numeric, null::numeric, null::numeric, null::numeric, 49.5),
  ('M', 57.0, 62.0, 60.0, 69.0, 56.0, null::numeric, null::numeric, null::numeric, null::numeric, 52.0),
  ('L', 59.0, 64.5, 62.5, 71.0, 57.0, null::numeric, null::numeric, null::numeric, null::numeric, 54.5),
  ('XL', 61.0, 67.0, 65.0, 73.0, 58.0, null::numeric, null::numeric, null::numeric, null::numeric, 57.0)
) as s where p.name = '플리스 후드';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '라이트 후드', 'HOODIE', '얇은 원단을 가정한 레귤러핏 후드입니다.', 59000, null, '/images/products/light-hoodie-1.webp', 'procedural:hoodie', true, false, 54 from brands where name = 'HALFSTEP';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('네이비', '#2c3650', '/images/products/light-hoodie-1.webp', 0), ('더스티 그린', '#7c8b7a', '/images/products/light-hoodie-2.webp', 1)) as c(name, hex, img, ord) where p.name = '라이트 후드';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', 48.0, 54.5, 53.0, 65.0, 58.0, null::numeric, null::numeric, null::numeric, null::numeric, 46.5),
  ('M', 50.0, 57.0, 55.5, 67.0, 59.0, null::numeric, null::numeric, null::numeric, null::numeric, 49.0),
  ('L', 52.0, 59.5, 58.0, 69.0, 60.0, null::numeric, null::numeric, null::numeric, null::numeric, 51.5),
  ('XL', 54.0, 62.0, 60.5, 71.0, 61.5, null::numeric, null::numeric, null::numeric, null::numeric, 54.0)
) as s where p.name = '라이트 후드';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '옥스포드 셔츠', 'SHIRT', '단정한 칼라와 가슴 주머니가 있는 레귤러핏 셔츠입니다.', 59000, null, '/images/products/oxford-shirt-1.webp', 'procedural:shirt', true, true, 83 from brands where name = 'LOWTIDE';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('스카이', '#c7d6e8', '/images/products/oxford-shirt-1.webp', 0), ('화이트', '#f3f2ee', '/images/products/oxford-shirt-2.webp', 1)) as c(name, hex, img, ord) where p.name = '옥스포드 셔츠';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', 45.5, 53.5, 52.0, 72.0, 59.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('M', 47.5, 56.0, 54.5, 74.0, 60.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('L', 49.5, 58.5, 57.0, 76.0, 61.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('XL', 51.0, 61.0, 59.5, 78.0, 62.5, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric)
) as s where p.name = '옥스포드 셔츠';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '와이드 셔츠', 'SHIRT', '품이 넉넉한 오버핏 셔츠. 아우터처럼 걸치기 좋습니다.', 72000, 89000, '/images/products/wide-shirt-1.webp', 'procedural:shirt', true, false, 61 from brands where name = 'MONAN STUDIO';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('스톤', '#cdc7ba', '/images/products/wide-shirt-1.webp', 0), ('블랙', '#26272b', '/images/products/wide-shirt-2.webp', 1)) as c(name, hex, img, ord) where p.name = '와이드 셔츠';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', 54.0, 61.5, 60.5, 74.0, 55.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('M', 56.0, 64.0, 63.0, 76.0, 56.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('L', 58.0, 66.5, 65.5, 78.0, 57.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric),
  ('XL', 60.0, 69.0, 68.0, 80.0, 58.0, null::numeric, null::numeric, null::numeric, null::numeric, null::numeric)
) as s where p.name = '와이드 셔츠';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '와이드 데님 팬츠', 'PANTS', '허벅지부터 밑단까지 여유 있는 와이드 데님입니다.', 79000, null, '/images/products/wide-denim-1.webp', 'procedural:pants', true, true, 90 from brands where name = 'DAMDAM';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('워시드 블랙', '#4a4d55', '/images/products/wide-denim-1.webp', 0), ('미드 블루', '#5b7597', '/images/products/wide-denim-2.webp', 1)) as c(name, hex, img, ord) where p.name = '와이드 데님 팬츠';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', null::numeric, null::numeric, 38.5, null::numeric, null::numeric, 52.5, 31.5, 29.5, 73.0, 24.5),
  ('M', null::numeric, null::numeric, 41.0, null::numeric, null::numeric, 55.0, 33.0, 30.0, 74.0, 25.0),
  ('L', null::numeric, null::numeric, 43.5, null::numeric, null::numeric, 57.5, 34.5, 30.5, 75.0, 25.5),
  ('XL', null::numeric, null::numeric, 46.0, null::numeric, null::numeric, 60.0, 35.5, 31.5, 76.0, 26.0)
) as s where p.name = '와이드 데님 팬츠';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '테이퍼드 치노', 'PANTS', '밑단으로 갈수록 좁아지는 레귤러핏 치노 팬츠입니다.', 65000, 75000, '/images/products/tapered-chino-1.webp', 'procedural:pants', true, false, 66 from brands where name = 'HALFSTEP';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('베이지', '#c2ae8e', '/images/products/tapered-chino-1.webp', 0), ('차콜', '#46474b', '/images/products/tapered-chino-2.webp', 1)) as c(name, hex, img, ord) where p.name = '테이퍼드 치노';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', null::numeric, null::numeric, 38.0, null::numeric, null::numeric, 49.5, 29.0, 27.5, 71.0, 18.0),
  ('M', null::numeric, null::numeric, 40.5, null::numeric, null::numeric, 52.0, 30.0, 28.0, 72.0, 18.5),
  ('L', null::numeric, null::numeric, 43.0, null::numeric, null::numeric, 54.5, 31.0, 28.5, 73.0, 19.0),
  ('XL', null::numeric, null::numeric, 45.5, null::numeric, null::numeric, 57.0, 32.5, 29.5, 74.0, 19.5)
) as s where p.name = '테이퍼드 치노';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '릴랙스 스웨트 팬츠', 'PANTS', '부드러운 원단을 가정한 루즈핏 팬츠. 허벅지 단면 실측이 없는 데모 상품입니다.', 49000, null, '/images/products/relaxed-sweat-1.webp', 'procedural:pants', true, false, 57 from brands where name = 'LOWTIDE';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('멜란지 그레이', '#a9aaac', '/images/products/relaxed-sweat-1.webp', 0), ('블랙', '#26272b', '/images/products/relaxed-sweat-2.webp', 1)) as c(name, hex, img, ord) where p.name = '릴랙스 스웨트 팬츠';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', null::numeric, null::numeric, 36.5, null::numeric, null::numeric, 53.5, null::numeric, 30.5, 70.0, 19.5),
  ('M', null::numeric, null::numeric, 39.0, null::numeric, null::numeric, 56.0, null::numeric, 31.0, 71.0, 20.0),
  ('L', null::numeric, null::numeric, 41.5, null::numeric, null::numeric, 58.5, null::numeric, 31.5, 72.0, 20.5),
  ('XL', null::numeric, null::numeric, 44.0, null::numeric, null::numeric, 61.0, null::numeric, 32.5, 73.0, 21.0)
) as s where p.name = '릴랙스 스웨트 팬츠';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '집업 블루종', 'OUTER', '스탠드 칼라와 시보리 밑단의 짧은 아우터입니다.', 129000, 159000, '/images/products/zip-blouson-1.webp', 'procedural:outer', true, true, 79 from brands where name = 'MONAN STUDIO';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('딥 올리브', '#4a5142', '/images/products/zip-blouson-1.webp', 0), ('블랙', '#26272b', '/images/products/zip-blouson-2.webp', 1)) as c(name, hex, img, ord) where p.name = '집업 블루종';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', 49.0, 58.5, 56.5, 65.0, 59.0, null::numeric, null::numeric, null::numeric, null::numeric, 49.5),
  ('M', 51.0, 61.0, 59.0, 67.0, 60.0, null::numeric, null::numeric, null::numeric, null::numeric, 52.0),
  ('L', 53.0, 63.5, 61.5, 69.0, 61.0, null::numeric, null::numeric, null::numeric, null::numeric, 54.5),
  ('XL', 55.0, 66.0, 64.0, 71.0, 62.5, null::numeric, null::numeric, null::numeric, null::numeric, 57.0)
) as s where p.name = '집업 블루종';

insert into products (brand_id, name, category, description, price, original_price, image_url, model_url, fit3d, recommended, popularity)
select id, '트랙 재킷', 'OUTER', '가볍게 걸치는 레귤러핏 트랙 재킷입니다.', 89000, null, '/images/products/track-jacket-1.webp', 'procedural:outer', true, false, 52 from brands where name = 'DAMDAM';
insert into product_colors (product_id, name, hex, image_url, sort_order)
select p.id, c.name, c.hex, c.img, c.ord from products p, (values ('네이비', '#2c3650', '/images/products/track-jacket-1.webp', 0), ('버건디', '#6a3239', '/images/products/track-jacket-2.webp', 1)) as c(name, hex, img, ord) where p.name = '트랙 재킷';
insert into product_size_specs (product_id, size, shoulder, chest_flat, waist_flat, length, sleeve, hip_flat, thigh_flat, rise, inseam, hem_flat)
select p.id, s.* from products p, (values
  ('S', 46.5, 55.0, 53.5, 65.0, 60.0, null::numeric, null::numeric, null::numeric, null::numeric, 47.5),
  ('M', 48.5, 57.5, 56.0, 67.0, 61.0, null::numeric, null::numeric, null::numeric, null::numeric, 50.0),
  ('L', 50.5, 60.0, 58.5, 69.0, 62.0, null::numeric, null::numeric, null::numeric, null::numeric, 52.5),
  ('XL', 52.0, 62.5, 61.0, 71.0, 63.5, null::numeric, null::numeric, null::numeric, null::numeric, 55.0)
) as s where p.name = '트랙 재킷';

-- 재고: 색상 x 사이즈 전체. 일부는 품절 상태를 확인할 수 있도록 0으로 둔다.
insert into product_variants (product_id, color_id, size, stock)
select s.product_id, c.id, s.size,
       case when (c.id * 7 + ascii(s.size)) % 11 = 0 then 0 else 3 + (c.id * 5 + ascii(s.size)) % 17 end
from product_size_specs s join product_colors c on c.product_id = s.product_id
order by s.product_id, c.sort_order, s.id;
