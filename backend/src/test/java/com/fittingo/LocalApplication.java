package com.fittingo;

import java.io.IOException;

/** `./gradlew bootTestRun` : Docker 없이 내장 PostgreSQL과 함께 서버를 띄운다. 개발 전용. */
public class LocalApplication {
    public static void main(String[] args) throws IOException {
        int port = Integer.parseInt(System.getenv().getOrDefault("LOCAL_DB_PORT", "54329"));
        LocalPostgres.configure(LocalPostgres.persistent(port));
        FittingoApplication.main(args);
    }
}
