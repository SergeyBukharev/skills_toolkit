use std::{
    net::{IpAddr, SocketAddr},
    path::Path,
    time::Duration,
};

use axum::{
    Json, Router,
    body::{Body, to_bytes},
    extract::{ConnectInfo, Path as RoutePath, Request, State},
    http::{HeaderName, HeaderValue, StatusCode, header, uri::Authority},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{MethodRouter, any, get, post},
};
use futures_util::StreamExt;
use reqwest::Url;
use serde_json::json;
use tokio::sync::OwnedSemaphorePermit;
use tokio_util::io::ReaderStream;

use crate::Gateway;

const MAX_REQUEST_BYTES: usize = 320 * 1024;
const LOCAL_HEADER: HeaderName = HeaderName::from_static("x-toolkit-local");

pub(crate) fn routes(state: Gateway) -> Router<Gateway> {
    Router::new()
        .route("/", any(unknown))
        .route("/health", get(health))
        .route("/generate", post(generate))
        .route(
            "/installed-skills",
            get_file("installed-skills.json", "Локальный список не найден.", None),
        )
        .route(
            "/product-skills",
            get_file(
                "product-skills/catalog.json",
                "Локальный каталог ещё не собран.",
                None,
            ),
        )
        .route(
            "/product-skills/download",
            get_file(
                "product-skills/product-thinking-skills.zip",
                "Архив каталога не найден.",
                Some("attachment; filename=\"product-thinking-skills.zip\""),
            ),
        )
        .route(
            "/product-skills/mega-download",
            get_file(
                "product-skills/lean-agile-mindset-skill.zip",
                "Архив мегаскилла не найден.",
                Some("attachment; filename=\"lean-agile-mindset-skill.zip\""),
            ),
        )
        .route(
            "/product-skills/mega",
            get_file(
                "product-skills/mega-package.json",
                "Мегаскилл не найден.",
                None,
            ),
        )
        .route("/product-skills/{slug}", get(package))
        .fallback(unknown)
        .layer(middleware::from_fn_with_state(state, check_origin))
}

async fn check_origin(State(state): State<Gateway>, request: Request, next: Next) -> Response {
    let mut origins = request.headers().get_all(header::ORIGIN).iter();
    let mut response = match origins.next() {
        Some(origin) if origins.next().is_some() || !same_origin(&state, &request, origin) => {
            error(
                StatusCode::FORBIDDEN,
                "Запрос разрешён только из интерфейса приложения.",
            )
        }
        _ => next.run(request).await,
    };
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

fn same_origin(state: &Gateway, request: &Request, origin: &HeaderValue) -> bool {
    public_origin(state, request).is_some_and(|allowed| {
        origin.as_bytes() == allowed.origin().ascii_serialization().as_bytes()
    })
}

fn public_origin(state: &Gateway, request: &Request) -> Option<Url> {
    let site = &state.config.site_url;
    let authority = authority(request)?;
    let incoming = Url::parse(&format!("{}://{authority}", site.scheme())).ok()?;
    if !incoming.username().is_empty() || incoming.password().is_some() {
        return None;
    }
    let local_alias = site.host_str().is_some_and(is_local_hostname)
        && incoming.host_str().is_some_and(is_local_hostname)
        && incoming.port_or_known_default() == site.port_or_known_default();
    (incoming.origin() == site.origin() || local_alias).then_some(incoming)
}

fn authority(request: &Request) -> Option<Authority> {
    match request.headers().get(header::HOST) {
        Some(host) => host.to_str().ok()?.parse().ok(),
        None => request.uri().authority().cloned(),
    }
}

fn is_local_hostname(host: &str) -> bool {
    host.eq_ignore_ascii_case("localhost") || matches!(host, "127.0.0.1" | "[::1]" | "::1")
}

fn private_enabled(state: &Gateway, request: &Request) -> bool {
    let peer = request.extensions().get::<ConnectInfo<SocketAddr>>();
    state.config.local_features
        && state
            .config
            .site_url
            .host_str()
            .is_some_and(is_local_hostname)
        && peer.is_some_and(|peer| match peer.ip() {
            IpAddr::V4(ip) => ip.octets() == [127, 0, 0, 1],
            IpAddr::V6(ip) => {
                ip.is_loopback()
                    || ip
                        .to_ipv4_mapped()
                        .is_some_and(|mapped| mapped.octets() == [127, 0, 0, 1])
            }
        })
        && public_origin(state, request)
            .and_then(|origin| origin.host_str().map(is_local_hostname))
            .unwrap_or(false)
        && ![
            "forwarded",
            "x-forwarded-for",
            "x-forwarded-host",
            "x-forwarded-proto",
            "x-real-ip",
        ]
        .iter()
        .any(|name| request.headers().contains_key(*name))
}

fn private_request(state: &Gateway, request: &Request) -> bool {
    private_enabled(state, request)
        && request
            .headers()
            .get("sec-fetch-site")
            .is_some_and(|value| value == "same-origin")
}

async fn health(State(state): State<Gateway>, request: Request) -> Response {
    let local = if private_enabled(&state, &request) {
        "enabled"
    } else {
        "disabled"
    };
    let upstream = state
        .client
        .get(
            state
                .config
                .worker_url
                .join("api/health")
                .expect("valid worker URL"),
        )
        .timeout(Duration::from_secs(5))
        .send()
        .await;
    let mut response = forward(upstream, None);
    response
        .headers_mut()
        .insert(LOCAL_HEADER, HeaderValue::from_static(local));
    response
}

async fn generate(State(state): State<Gateway>, request: Request) -> Response {
    if public_origin(&state, &request).is_none() {
        return error(
            StatusCode::FORBIDDEN,
            "Откройте приложение по его настроенному адресу.",
        );
    }
    if !request
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.split(';').next())
        .is_some_and(|value| value.trim().eq_ignore_ascii_case("application/json"))
    {
        return error(
            StatusCode::BAD_REQUEST,
            "Отправьте параметры в формате JSON.",
        );
    }
    let permit = match state.capacity.clone().try_acquire_owned() {
        Ok(permit) => permit,
        Err(_) => {
            let mut response = error(
                StatusCode::TOO_MANY_REQUESTS,
                "Сервис занят. Повторите попытку через несколько секунд.",
            );
            response
                .headers_mut()
                .insert(header::RETRY_AFTER, HeaderValue::from_static("5"));
            return response;
        }
    };
    let (parts, body) = request.into_parts();
    let bytes = match tokio::time::timeout(
        Duration::from_secs(10),
        to_bytes(body, MAX_REQUEST_BYTES),
    )
    .await
    {
        Ok(Ok(bytes)) => bytes,
        Ok(Err(_)) => {
            return error(
                StatusCode::PAYLOAD_TOO_LARGE,
                "Запрос слишком большой или имеет неверный формат.",
            );
        }
        Err(_) => {
            return error(
                StatusCode::REQUEST_TIMEOUT,
                "Не удалось прочитать запрос вовремя. Повторите попытку.",
            );
        }
    };
    let mut upstream = state
        .client
        .post(
            state
                .config
                .worker_url
                .join("api/generate")
                .expect("valid worker URL"),
        )
        .header(header::CONTENT_TYPE, "application/json")
        .header(header::ACCEPT_ENCODING, "identity")
        .body(bytes);
    if let Some(accept) = parts.headers.get(header::ACCEPT) {
        upstream = upstream.header(header::ACCEPT, accept);
    }
    forward(upstream.send().await, Some(permit))
}

fn forward(
    upstream: Result<reqwest::Response, reqwest::Error>,
    permit: Option<OwnedSemaphorePermit>,
) -> Response {
    let response = match upstream {
        Ok(response) => response,
        Err(timeout) if timeout.is_timeout() => {
            return error(
                StatusCode::GATEWAY_TIMEOUT,
                "Сборка заняла слишком много времени. Повторите запрос или вставьте текст страницы.",
            );
        }
        Err(_) => {
            return error(
                StatusCode::BAD_GATEWAY,
                "Сервис сборки недоступен. Повторите попытку.",
            );
        }
    };
    let mut builder = Response::builder().status(response.status());
    for name in [header::CONTENT_TYPE, header::VARY, header::RETRY_AFTER] {
        if let Some(value) = response.headers().get(&name) {
            builder = builder.header(name, value);
        }
    }
    let stream = async_stream::stream! {
        let _permit = permit;
        let stream = response.bytes_stream();
        futures_util::pin_mut!(stream);
        while let Some(result) = stream.next().await {
            let failed = result.is_err();
            yield result;
            if failed {
                break;
            }
        }
    };
    builder
        .body(Body::from_stream(stream))
        .expect("worker status and safe headers are valid")
}

fn get_file(
    path: &'static str,
    missing: &'static str,
    download: Option<&'static str>,
) -> MethodRouter<Gateway> {
    get(
        move |State(state): State<Gateway>, request: Request| async move {
            if !private_request(&state, &request) {
                return StatusCode::FORBIDDEN.into_response();
            }
            local_file(&state.config.local_dir.join(path), missing, download).await
        },
    )
}

async fn package(
    State(state): State<Gateway>,
    RoutePath(slug): RoutePath<String>,
    request: Request,
) -> Response {
    if !private_request(&state, &request) {
        return StatusCode::FORBIDDEN.into_response();
    }
    if slug.len() > 64
        || !slug.split('-').all(|part| {
            !part.is_empty()
                && part
                    .bytes()
                    .all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit())
        })
    {
        return StatusCode::NOT_FOUND.into_response();
    }
    local_file(
        &state
            .config
            .local_dir
            .join("product-skills/packages")
            .join(format!("{slug}.json")),
        "Шаблон не найден.",
        None,
    )
    .await
}

async fn local_file(
    path: &Path,
    missing: &'static str,
    download: Option<&'static str>,
) -> Response {
    let file = match tokio::fs::File::open(path).await {
        Ok(file) => file,
        Err(_) => return error(StatusCode::NOT_FOUND, missing),
    };
    let metadata = match file.metadata().await {
        Ok(metadata) if metadata.is_file() => metadata,
        _ => return error(StatusCode::NOT_FOUND, missing),
    };
    let mut builder = Response::builder()
        .header(
            header::CONTENT_TYPE,
            if download.is_some() {
                "application/zip"
            } else {
                "application/json; charset=utf-8"
            },
        )
        .header(header::CONTENT_LENGTH, metadata.len().to_string());
    if let Some(download) = download {
        builder = builder.header(header::CONTENT_DISPOSITION, download);
    }
    builder
        .body(Body::from_stream(ReaderStream::new(file)))
        .expect("valid file headers")
}

async fn unknown() -> Response {
    error(StatusCode::NOT_FOUND, "API endpoint не найден.")
}

fn error(status: StatusCode, message: &'static str) -> Response {
    (status, Json(json!({ "error": message }))).into_response()
}
