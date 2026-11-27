-- Email verification, password reset, terms consent, in-app notifications.
alter table users add column email_verified boolean not null default false;
alter table users add column terms_accepted_at timestamptz;
-- Accounts that existed before verification was introduced are treated as verified.
update users set email_verified = true;

-- One-time tokens. Only a SHA-256 hash is stored, so a database leak can't be used to take over accounts.
create table account_tokens (
    token_hash  varchar(64) primary key,
    user_id     bigint      not null references users (id) on delete cascade,
    purpose     varchar(20) not null,          -- VERIFY_EMAIL | RESET_PASSWORD
    expires_at  timestamptz not null,
    used_at     timestamptz,
    created_at  timestamptz not null default now()
);
create index idx_account_tokens_user on account_tokens (user_id, purpose);
create index idx_account_tokens_expiry on account_tokens (expires_at);

create table notifications (
    id         bigserial primary key,
    user_id    bigint       not null references users (id) on delete cascade,
    kind       varchar(30)  not null,
    title      varchar(200) not null,
    body       varchar(500),
    link       varchar(300),
    read_at    timestamptz,
    created_at timestamptz  not null default now()
);
create index idx_notifications_user on notifications (user_id, created_at desc);
create index idx_notifications_unread on notifications (user_id) where read_at is null;

alter table orders add column if not exists expired_at timestamptz;
