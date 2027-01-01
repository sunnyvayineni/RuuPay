use serde::{Deserialize, Deserializer, Serialize, Serializer, de::Error};
use std::fmt;

/// An amount in whole paise. In JSON it is a number of rupees, such as 150.75.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, sqlx::Type)]
#[sqlx(transparent)]
pub struct Money(pub i64);

impl Money {
    pub const fn rupees(rupees: i64) -> Self {
        Money(rupees * 100)
    }
}

impl Serialize for Money {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_f64(self.0 as f64 / 100.0)
    }
}

/// Accepts only amounts that can be paid: more than zero, with at most two decimals
impl<'de> Deserialize<'de> for Money {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let rupees = f64::deserialize(deserializer)?;
        let paise = (rupees * 100.0).round();
        if !(1.0..=1e13).contains(&paise) || (rupees * 100.0 - paise).abs() > 1e-4 {
            return Err(D::Error::custom("not an amount"));
        }
        Ok(Money(paise as i64))
    }
}

/// ₹1,00,000.50
impl fmt::Display for Money {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let rupees = (self.0 / 100).to_string();
        let (head, tail) = rupees.split_at(rupees.len().saturating_sub(3));
        let mut text = String::new();
        for (place, digit) in head.chars().enumerate() {
            text.push(digit);
            if (head.len() - place) % 2 == 1 {
                text.push(',');
            }
        }
        write!(f, "₹{text}{tail}")?;
        if self.0 % 100 != 0 {
            write!(f, ".{:02}", self.0 % 100)?;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::Money;

    fn read(json: &str) -> Option<i64> {
        serde_json::from_str::<Money>(json).ok().map(|money| money.0)
    }

    #[test]
    fn reads_exact_paise() {
        assert_eq!(read("150.75"), Some(15075));
        assert_eq!(read("0.01"), Some(1));
        assert_eq!(read("1.1"), Some(110));
        assert_eq!(read("99999.99"), Some(9_999_999));
        for paise in 1..200_000 {
            let text = serde_json::to_string(&Money(paise)).unwrap();
            assert_eq!(read(&text), Some(paise));
        }
    }

    #[test]
    fn refuses_what_cannot_be_paid() {
        for bad in ["0", "-5", "0.001", "10.005", "1e300", "null", "\"5\""] {
            assert_eq!(read(bad), None, "{bad}");
        }
    }

    #[test]
    fn groups_digits_like_in_india() {
        assert_eq!(Money::rupees(5).to_string(), "₹5");
        assert_eq!(Money::rupees(1_000).to_string(), "₹1,000");
        assert_eq!(Money::rupees(25_000).to_string(), "₹25,000");
        assert_eq!(Money(10_000_050).to_string(), "₹1,00,000.50");
        assert_eq!(Money::rupees(12_345_678).to_string(), "₹1,23,45,678");
    }
}
