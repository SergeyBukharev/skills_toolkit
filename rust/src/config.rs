use std::{
    env, io,
    net::{IpAddr, SocketAddr},
    path::PathBuf,
    time::Duration,
};

use reqwest::Url;

#[derive(Debug, Clone)]
pub struct Config {
    pub bind: SocketAddr,
    pub site_url: Url,
    pub dist_dir: PathBuf,
    pub local_dir: PathBuf,
    pub worker_url: Url,
    pub max_in_flight: usize,
    pub worker_timeout: Duration,
    pub local_features: bool,
}

impl Config {
    pub fn from_env() -> io::Result<Self> {
        let ip = if value("HOST", "127.0.0.1") == "localhost" {
            IpAddr::from([127, 0, 0, 1])
        } else {
            parse("HOST", "127.0.0.1")?
        };
        let port: u16 = parse("PORT", "4310")?;
        let max_in_flight = parse("MAX_IN_FLIGHT", "2")?;
        let timeout = parse("WORKER_TIMEOUT_SECS", "120")?;
        if port == 0 || !(1..=4096).contains(&max_in_flight) || timeout == 0 {
            return Err(invalid(
                "PORT, MAX_IN_FLIGHT and WORKER_TIMEOUT_SECS must be positive; MAX_IN_FLIGHT is capped at 4096",
            ));
        }
        let worker_url = endpoint("WORKER_URL", "http://127.0.0.1:4311")?;
        if worker_url.scheme() != "http" {
            return Err(invalid(
                "WORKER_URL must use HTTP inside the private worker network",
            ));
        }
        Ok(Self {
            bind: SocketAddr::new(ip, port),
            site_url: endpoint("SITE_URL", &format!("http://localhost:{port}"))?,
            dist_dir: PathBuf::from(value("DIST_DIR", "dist")),
            local_dir: PathBuf::from(value("LOCAL_DIR", ".local")),
            worker_url,
            max_in_flight,
            worker_timeout: Duration::from_secs(timeout),
            local_features: parse("LOCAL_FEATURES", "true")?,
        })
    }
}

fn value(name: &str, fallback: &str) -> String {
    env::var(name).unwrap_or_else(|_| fallback.to_string())
}

fn parse<T: std::str::FromStr>(name: &str, fallback: &str) -> io::Result<T> {
    value(name, fallback)
        .parse()
        .map_err(|_| invalid(format!("{name} has an invalid value")))
}

fn endpoint(name: &str, fallback: &str) -> io::Result<Url> {
    let endpoint = parse::<Url>(name, fallback)?;
    if !matches!(endpoint.scheme(), "http" | "https")
        || endpoint.host().is_none()
        || endpoint.path() != "/"
        || endpoint.query().is_some()
        || endpoint.fragment().is_some()
        || !endpoint.username().is_empty()
        || endpoint.password().is_some()
    {
        return Err(invalid(format!(
            "{name} must be an HTTP(S) origin without credentials or a path"
        )));
    }
    Ok(endpoint)
}

fn invalid(message: impl Into<String>) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, message.into())
}
