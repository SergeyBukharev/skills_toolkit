mod api;
mod config;
mod documents;

use std::{error::Error, sync::Arc, time::Duration};

use axum::{
    Router,
    extract::Request,
    http::{HeaderValue, StatusCode, header},
    middleware::{self, Next},
    response::{IntoResponse, Redirect, Response},
    routing::get,
};
use tokio::sync::Semaphore;
use tower_http::services::{ServeDir, ServeFile};

pub use config::Config;
use documents::Documents;

type StartupError = Box<dyn Error + Send + Sync>;

#[derive(Clone)]
struct Gateway {
    config: Arc<Config>,
    client: reqwest::Client,
    capacity: Arc<Semaphore>,
    documents: Arc<Documents>,
}

pub async fn router(config: Config) -> Result<Router, StartupError> {
    let state = Gateway {
        client: reqwest::Client::builder()
            .no_proxy()
            .redirect(reqwest::redirect::Policy::none())
            .connect_timeout(Duration::from_secs(5))
            .timeout(config.worker_timeout)
            .build()?,
        capacity: Arc::new(Semaphore::new(config.max_in_flight)),
        documents: Arc::new(Documents::load(&config).await?),
        config: Arc::new(config),
    };
    let mut app = Router::new()
        .route("/", get(documents::home))
        .route("/index.html", get(documents::home))
        .route("/guide", get(|| async { Redirect::permanent("/guide/") }))
        .route("/guide/", get(documents::guide))
        .route("/guide/index.html", get(documents::guide))
        .route("/templates", get(documents::template))
        .route("/templates/", get(documents::template))
        .route("/templates/index.html", get(documents::template))
        .route("/templates/{slug}", get(documents::template))
        .route("/templates/{slug}/", get(documents::template))
        .route("/templates/{slug}/index.html", get(documents::template))
        .route("/robots.txt", get(documents::robots))
        .route("/sitemap.xml", get(documents::sitemap))
        .nest("/api", api::routes(state.clone()))
        .nest_service(
            "/assets",
            ServeDir::new(state.config.dist_dir.join("assets"))
                .append_index_html_on_directories(false),
        )
        .fallback(documents::not_found);
    for file in [
        "logo.svg",
        "og.svg",
        "og.png",
        "site-info.css",
        "extension-privacy.html",
    ] {
        app = app.route_service(
            &format!("/{file}"),
            ServeFile::new(state.config.dist_dir.join(file)),
        );
    }
    Ok(app
        .layer(middleware::from_fn(response_headers))
        .with_state(state))
}

async fn response_headers(request: Request, next: Next) -> impl IntoResponse {
    let asset = request.uri().path().starts_with("/assets/");
    let mut response: Response = next.run(request).await;
    if asset && (response.status().is_success() || response.status() == StatusCode::NOT_MODIFIED) {
        response.headers_mut().insert(
            header::CACHE_CONTROL,
            HeaderValue::from_static("public, max-age=31536000, immutable"),
        );
    }
    response.headers_mut().insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    response.headers_mut().insert(
        header::REFERRER_POLICY,
        HeaderValue::from_static("strict-origin-when-cross-origin"),
    );
    response
}
