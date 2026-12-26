package com.fittingo;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.nio.file.Path;

/** Docker 없이 쓰는 내장 PostgreSQL. */
final class LocalPostgres {
    private LocalPostgres() {}

    /** 테스트용: 임의 포트, 종료하면 데이터 삭제 */
    static EmbeddedPostgres temporary() {
        try { return EmbeddedPostgres.builder().start(); } catch (IOException e) { throw new IllegalStateException(e); }
    }

    /** 개발용: 데이터를 backend/.pgdata 에 보존 */
    static EmbeddedPostgres persistent(int port) throws IOException {
        return EmbeddedPostgres.builder().setPort(port).setDataDirectory(Path.of(".pgdata")).setCleanDataDirectory(false).start();
    }

    static void configure(EmbeddedPostgres pg) {
        System.setProperty("spring.datasource.url", pg.getJdbcUrl("postgres", "postgres"));
        System.setProperty("spring.datasource.username", "postgres");
        System.setProperty("spring.datasource.password", "");
    }
}
