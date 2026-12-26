package com.fittingo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** 실제 PostgreSQL 위에서 마이그레이션·보안·API 를 함께 검증한다. */
@SpringBootTest
@AutoConfigureMockMvc
class ApiIntegrationTest {
    static {
        var pg = LocalPostgres.temporary();
        // Supabase와 같은 조건: public에 새로 생기는 테이블은 Data API 역할(anon)에 자동으로 열린다
        try (var c = pg.getPostgresDatabase().getConnection(); var s = c.createStatement()) {
            s.execute("create role anon nologin");
            s.execute("grant usage on schema public to anon");
            s.execute("alter default privileges in schema public grant all on tables to anon");
        } catch (java.sql.SQLException e) { throw new IllegalStateException(e); }
        LocalPostgres.configure(pg);
    }

    private static final String BODY = "{\"height\":175,\"shoulder\":45,\"chest\":96,\"waist\":82,\"hip\":96,\"arm\":58,\"inseam\":78}";

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;

    private ResultActions call(MockHttpServletRequestBuilder r, MockHttpSession s, String body) throws Exception {
        if (s != null) r.session(s);
        if (body != null) r.contentType(MediaType.APPLICATION_JSON).content(body);
        return mvc.perform(r.with(csrf()));
    }

    private MockHttpSession signup(String email) throws Exception {
        return (MockHttpSession) call(post("/api/auth/signup"), null, "{\"email\":\"" + email + "\",\"password\":\"password-1\"}")
                .andExpect(status().isCreated()).andExpect(jsonPath("$.authenticated").value(true)).andReturn().getRequest().getSession(false);
    }

    private long productId(String name) { return jdbc.queryForObject("select id from products where name = ?", Long.class, name); }

    private long variant(String product, String size, boolean inStock) {
        return jdbc.queryForObject("select v.id from product_variants v join products p on p.id = v.product_id where p.name = ? and v.size = ? and "
                + (inStock ? "v.stock > 2" : "v.stock = 0") + " order by v.id limit 1", Long.class, product, size);
    }

    @Test
    void 테이블은_Supabase_Data_API에_노출되지_않는다() {
        assertThat(jdbc.queryForObject("select count(*) from pg_tables where schemaname = 'public'", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from pg_tables where schemaname = 'fittingo'", Integer.class)).isGreaterThan(5);
        assertThat(jdbc.queryForObject("select has_schema_privilege('anon', 'fittingo', 'usage')", Boolean.class)).isFalse();
        assertThat(jdbc.queryForObject("select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'fittingo' and c.relkind = 'r' and has_table_privilege('anon', c.oid, 'select')", Integer.class)).isZero();
    }

    @Test
    void 상품을_검색하고_필터링한다() throws Exception {
        mvc.perform(get("/api/products")).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(15)).andExpect(jsonPath("$.items[0].colors").isNotEmpty());
        mvc.perform(get("/api/products").param("category", "TSHIRT")).andExpect(jsonPath("$.items[*].category", everyItem(is("TSHIRT"))));
        mvc.perform(get("/api/products").param("q", "후드")).andExpect(jsonPath("$.total").value(2));
        mvc.perform(get("/api/products").param("q", "monan")).andExpect(jsonPath("$.total").value(4));
        mvc.perform(get("/api/products").param("q", "%")).andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/products").param("category", "HAT")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("BAD_REQUEST"));
        mvc.perform(get("/api/products/999999")).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
        mvc.perform(get("/api/products/" + productId("베이직 반팔 티셔츠") + "/variants")).andExpect(jsonPath("$", hasSize(16)));
    }

    @Test
    void 비로그인도_추천받을_수_있고_치수는_저장되지_않는다() throws Exception {
        long tee = productId("베이직 반팔 티셔츠");
        call(post("/api/fit/recommend"), null, "{\"productId\":" + tee + ",\"measurements\":" + BODY + ",\"preferredFit\":\"REGULAR\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.recommendedSize").value("M")).andExpect(jsonPath("$.sizes", hasSize(4)));
        call(post("/api/fit/recommend"), null, "{\"productId\":" + tee + "}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("MEASUREMENTS_REQUIRED"));
    }

    @Test
    void 브랜드가_달라도_비교하고_상하의는_비교하지_않는다() throws Exception {
        long a = productId("베이직 반팔 티셔츠"), b = productId("헤비 오버핏 티셔츠"), pants = productId("와이드 데님 팬츠");
        String tail = "],\"measurements\":" + BODY + ",\"preferredFit\":\"OVERSIZED\"}";
        call(post("/api/fit/compare"), null, "{\"items\":[{\"productId\":" + a + ",\"size\":\"M\"},{\"productId\":" + b + ",\"size\":\"M\"}" + tail)
                .andExpect(status().isOk()).andExpect(jsonPath("$.closer").value(1));
        call(post("/api/fit/compare"), null, "{\"items\":[{\"productId\":" + a + ",\"size\":\"M\"},{\"productId\":" + pants + ",\"size\":\"M\"}" + tail)
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("NOT_COMPARABLE"));
    }

    @Test
    void 아바타는_동의가_필요하고_본인만_볼_수_있다() throws Exception {
        mvc.perform(get("/api/avatars/me")).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
        MockHttpSession kim = signup("avatar-a@example.com"), lee = signup("avatar-b@example.com");
        call(post("/api/avatars"), kim, "{\"measurements\":" + BODY + ",\"preferredFit\":\"LOOSE\",\"consent\":false}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("CONSENT_REQUIRED"));
        String ok = "{\"measurements\":" + BODY + ",\"preferredFit\":\"LOOSE\",\"consent\":true}";
        call(post("/api/avatars"), kim, ok).andExpect(status().isCreated());
        call(post("/api/avatars"), kim, ok).andExpect(status().isConflict());
        call(put("/api/avatars/me"), kim, "{\"measurements\":" + BODY.replace("96,\"waist", "101.5,\"waist") + ",\"preferredFit\":\"SLIM\"}").andExpect(status().isOk());
        mvc.perform(get("/api/avatars/me").session(kim)).andExpect(jsonPath("$.measurements.chest").value(101.5)).andExpect(jsonPath("$.preferredFit").value("SLIM"));
        mvc.perform(get("/api/avatars/me").session(lee)).andExpect(status().isNoContent());
        // 저장된 치수로 추천
        call(post("/api/fit/recommend"), kim, "{\"productId\":" + productId("베이직 반팔 티셔츠") + "}").andExpect(jsonPath("$.preferredFit").value("SLIM"));
        call(delete("/api/avatars/me"), kim, null).andExpect(status().isNoContent());
        mvc.perform(get("/api/avatars/me").session(kim)).andExpect(status().isNoContent());
    }

    @Test
    void 잘못된_치수는_값을_되돌려주지_않고_거절한다() throws Exception {
        MockHttpSession s = signup("invalid@example.com");
        String res = call(post("/api/avatars"), s, "{\"measurements\":" + BODY.replace("175", "987") + ",\"preferredFit\":\"SLIM\",\"consent\":true}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.fields[0].field").value("measurements.height")).andReturn().getResponse().getContentAsString();
        assertThat(res).doesNotContain("987");
    }

    @Test
    void CSRF_토큰이_없으면_거절한다() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
    }

    @Test
    void 로그인_실패는_가입_여부를_알려주지_않는다() throws Exception {
        signup("login@example.com");
        for (String email : new String[] {"login@example.com", "nobody@example.com"})
            call(post("/api/auth/login"), null, "{\"email\":\"" + email + "\",\"password\":\"wrong-password\"}")
                    .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("BAD_CREDENTIALS"));
        call(post("/api/auth/login"), null, "{\"email\":\"LOGIN@example.com\",\"password\":\"password-1\"}").andExpect(status().isOk());
        call(post("/api/auth/signup"), null, "{\"email\":\"login@example.com\",\"password\":\"password-1\"}").andExpect(status().isConflict());
    }

    @Test
    void 장바구니는_재고를_확인하고_본인_것만_바꿀_수_있다() throws Exception {
        MockHttpSession a = signup("cart-a@example.com"), b = signup("cart-b@example.com");
        long v = variant("베이직 반팔 티셔츠", "M", true);
        String res = call(post("/api/cart/items"), a, "{\"variantId\":" + v + ",\"quantity\":1}").andExpect(status().isCreated())
                .andExpect(jsonPath("$.totalPrice").value(29000)).andReturn().getResponse().getContentAsString();
        int item = JsonPath.read(res, "$.items[0].id");
        call(post("/api/cart/items"), a, "{\"variantId\":" + v + ",\"quantity\":1}").andExpect(jsonPath("$.items", hasSize(1))).andExpect(jsonPath("$.items[0].quantity").value(2));
        call(delete("/api/cart/items/" + item), b, null).andExpect(status().isNotFound());
        call(post("/api/cart/items"), b, "{\"variantId\":" + v + ",\"quantity\":1}").andExpect(status().isCreated());
        call(patch("/api/cart/items/" + item), b, "{\"quantity\":3}").andExpect(status().isNotFound());
        call(patch("/api/cart/items/" + item), a, "{\"quantity\":0}").andExpect(status().isBadRequest());
        call(delete("/api/cart/items/" + item), a, null).andExpect(status().isOk()).andExpect(jsonPath("$.items", hasSize(0)));
        mvc.perform(get("/api/cart").session(a)).andExpect(jsonPath("$.items", hasSize(0)));
        Long soldOut = jdbc.queryForObject("select id from product_variants where stock = 0 limit 1", Long.class);
        call(post("/api/cart/items"), a, "{\"variantId\":" + soldOut + ",\"quantity\":1}").andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("OUT_OF_STOCK"));
    }

    @Test
    void 관심상품_옷장_코디_후기() throws Exception {
        MockHttpSession a = signup("ward-a@example.com"), b = signup("ward-b@example.com");
        long tee = productId("베이직 반팔 티셔츠");
        call(post("/api/wishlist"), a, "{\"productId\":" + tee + "}").andExpect(status().isCreated());
        call(post("/api/wishlist"), a, "{\"productId\":" + tee + "}").andExpect(jsonPath("$", hasSize(1)));
        mvc.perform(get("/api/wishlist").session(b)).andExpect(jsonPath("$", hasSize(0)));
        call(delete("/api/wishlist/" + tee), a, null).andExpect(jsonPath("$", hasSize(0)));

        long top = variant("베이직 반팔 티셔츠", "M", true), bottom = variant("와이드 데님 팬츠", "M", true);
        String res = call(post("/api/wardrobe/items"), a, "{\"variantId\":" + top + "}").andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        int item = JsonPath.read(res, "$[0].id");
        call(post("/api/wardrobe/items"), a, "{\"variantId\":" + top + "}").andExpect(status().isConflict());
        call(put("/api/wardrobe/items/" + item + "/review"), b, "{\"feedback\":\"SMALL\"}").andExpect(status().isNotFound());
        call(put("/api/wardrobe/items/" + item + "/review"), a, "{\"feedback\":\"SMALL\"}").andExpect(status().isOk()).andExpect(jsonPath("$[0].feedback").value("SMALL"));
        mvc.perform(get("/api/products/" + tee + "/fit-reviews")).andExpect(jsonPath("$.M.SMALL").value(1));

        call(post("/api/outfits"), a, "{\"name\":\"x\",\"topVariantId\":" + bottom + ",\"bottomVariantId\":" + top + "}").andExpect(status().isBadRequest());
        String o = call(post("/api/outfits"), a, "{\"name\":\"주말\",\"topVariantId\":" + top + ",\"bottomVariantId\":" + bottom + "}").andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        int outfit = JsonPath.read(o, "$[0].id");
        call(delete("/api/outfits/" + outfit), b, null).andExpect(status().isNotFound());
        call(delete("/api/outfits/" + outfit), a, null).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void 탈퇴하면_치수까지_모두_지워진다() throws Exception {
        MockHttpSession s = signup("bye@example.com");
        call(post("/api/avatars"), s, "{\"measurements\":" + BODY + ",\"preferredFit\":\"LOOSE\",\"consent\":true}").andExpect(status().isCreated());
        Long id = jdbc.queryForObject("select id from users where email = 'bye@example.com'", Long.class);
        call(post("/api/auth/withdraw"), s, "{\"password\":\"nope-nope\"}").andExpect(status().isBadRequest());
        call(post("/api/auth/withdraw"), s, "{\"password\":\"password-1\"}").andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from avatars where user_id = ?", Integer.class, id)).isZero();
    }
}
