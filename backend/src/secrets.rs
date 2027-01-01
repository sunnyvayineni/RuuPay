//! Passwords, PINs, codes and tokens, and the pause after too many wrong ones

use crate::{AppError, Result, error::refused};
use argon2::{
    Argon2, PasswordHash, PasswordHasher, PasswordVerifier,
    password_hash::{SaltString, rand_core::OsRng},
};
use rand::Rng;
use sha2::{Digest, Sha256};
use sqlx::PgPool;
use tokio::sync::Semaphore;

const MAX_WRONG: i32 = 5;
const PAUSE_MINUTES: i32 = 15;

/// Hashing needs much memory and time, so only a few run at once. Each of them also keeps a database
/// connection busy, and the others stay free for everyone else.
static HASHING: Semaphore = Semaphore::const_new(4);

/// A hash that belongs to no account. Checking it makes unknown accounts take as long as known ones.
const NOBODY: &str = "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzb21lc2FsdA$Ksk+eg49sYbvBHL1dTqpCVYY7VmzjqTcNY7aSRnlEuY";

async fn blocking<T: Send + 'static>(work: impl FnOnce() -> T + Send + 'static) -> Result<T> {
    tokio::task::spawn_blocking(work).await.map_err(|e| AppError::Trouble(e.to_string()))
}

pub async fn hash(secret: String) -> Result<String> {
    let _permit = HASHING.acquire().await;
    blocking(move || {
        Argon2::default()
            .hash_password(secret.as_bytes(), &SaltString::generate(&mut OsRng))
            .map(|h| h.to_string())
    })
    .await?
    .map_err(|e| AppError::Trouble(e.to_string()))
}

fn matches(secret: &str, hash: &str) -> bool {
    PasswordHash::new(hash).is_ok_and(|hash| Argon2::default().verify_password(secret.as_bytes(), &hash).is_ok())
}

/// Checks a secret and counts wrong tries under `key`. Tries for the same key wait for each other, so guesses
/// sent at the same moment cannot slip past the limit, and right ones never use it up.
pub async fn check(db: &PgPool, key: &str, secret: String, hash: Option<String>, wrong: &str) -> Result<()> {
    let _permit = HASHING.acquire().await;
    let mut tx = db.begin().await?;
    let (count, minutes): (i32, i64) = sqlx::query_as(
        "INSERT INTO attempts AS a (key, wrong, until) VALUES ($1, 0, now() + make_interval(mins => $2))
         ON CONFLICT (key) DO UPDATE SET wrong = CASE WHEN a.until <= now() THEN 0 ELSE a.wrong END
         RETURNING wrong, ceil(extract(epoch FROM until - now()) / 60)::bigint",
    )
    .bind(key)
    .bind(PAUSE_MINUTES)
    .fetch_one(&mut *tx)
    .await?;
    if count >= MAX_WRONG {
        return Err(AppError::Paused(minutes.max(1)));
    }
    let known = hash.is_some();
    let hash = hash.unwrap_or_else(|| NOBODY.into());
    if blocking(move || matches(&secret, &hash)).await? && known {
        sqlx::query("DELETE FROM attempts WHERE key = $1").bind(key).execute(&mut *tx).await?;
        tx.commit().await?;
        return Ok(());
    }
    sqlx::query("UPDATE attempts SET wrong = wrong + 1, until = now() + make_interval(mins => $2) WHERE key = $1")
        .bind(key)
        .bind(PAUSE_MINUTES)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    refused(wrong)
}

pub fn sha256(text: &str) -> String {
    hex::encode(Sha256::digest(text.as_bytes()))
}

/// Random bytes as hex
pub fn random_hex<const BYTES: usize>() -> String {
    hex::encode(rand::rng().random::<[u8; BYTES]>())
}

/// Such as K7WM-2QXR-9TBN-4HVC, without characters that look alike
pub fn recovery_code() -> String {
    const LETTERS: &[u8] = b"23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    let mut random = rand::rng();
    let group = |random: &mut rand::rngs::ThreadRng| (0..4).map(|_| LETTERS[random.random_range(0..LETTERS.len())] as char).collect::<String>();
    (0..4).map(|_| group(&mut random)).collect::<Vec<_>>().join("-")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn only_the_right_secret_matches() {
        let hash = hash("4821".into()).await.unwrap();
        assert!(matches("4821", &hash));
        assert!(!matches("4822", &hash));
        assert!(!matches("!", "!")); // the companies
        assert!(PasswordHash::new(NOBODY).is_ok());
    }
}
