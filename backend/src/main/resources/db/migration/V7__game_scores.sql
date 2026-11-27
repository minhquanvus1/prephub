-- Kahoot-style quiz games: one row per finished game, for leaderboards.
create table game_scores (
    id         bigserial primary key,
    user_id    bigint      not null references users (id) on delete cascade,
    pack       varchar(80) not null,
    score      int         not null,
    correct    int         not null,
    total      int         not null,
    created_at timestamptz not null default now()
);
create index idx_game_scores_pack on game_scores (pack, score desc);
create index idx_game_scores_user on game_scores (user_id, created_at desc);
