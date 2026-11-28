use std::{net::SocketAddr, path::Path, time::Duration};

use axum::{
    Router,
    body::{Body, Bytes, to_bytes},
    extract::ConnectInfo,
    http::{Request, StatusCode, header},
    response::Response,
    routing::{get, post},
};
use reqwest::Url;
use skills_toolkit_gateway::{Config, router};
use tower::ServiceExt;

fn settings(path: &Path) -> Config {
    let dist_dir = path.join("dist");
    std::fs::create_dir_all(dist_dir.join("guide")).unwrap();
    std::fs::create_dir_all(dist_dir.join("assets")).unwrap();
    std::fs::write(
        dist_dir.join("index.html"),
        "<title>Skills Toolkit</title><link href=\"__SITE_URL__/\">",
    )
    .unwrap();
    std::fs::write(dist_dir.join("guide/index.html"), "<title>Guide</title>").unwrap();
    std::fs::write(
        dist_dir.join("404.html"),
        "<title>Not found</title><meta name=\"robots\" content=\"noindex\">",
    )
    .unwrap();
    std::fs::write(dist_dir.join("assets/app-hash.js"), "console.log('ok')").unwrap();
    let local_dir = path.join(".local");
    std::fs::create_dir_all(&local_dir).unwrap();
    std::fs::write(local_dir.join("installed-skills.json"), r#"{"skills":[]}"#).unwrap();
    Config {
        bind: "127.0.0.1:4310".parse().unwrap(),
        site_url: Url::parse("http://localhost:4310/").unwrap(),
        dist_dir,
        local_dir,
        worker_url: Url::parse("http://127.0.0.1:4311/").unwrap(),
        max_in_flight: 1,
        worker_timeout: Duration::from_secs(10),
        local_features: true,
    }
}

fn request(path: &str) -> Request<Body> {
    Request::builder()
        .uri(path)
        .header(header::HOST, "localhost:4310")
        .body(Body::empty())
        .unwrap()
}

#[tokio::test]
async fn serves_documents_and_caches_built_assets() {
    let dir = tempfile::tempdir().unwrap();
    let app = router(settings(dir.path())).await.unwrap();
    let home = app.clone().oneshot(request("/")).await.unwrap();
    assert_eq!(home.status(), StatusCode::OK);
    assert_eq!(home.headers()[header::CACHE_CONTROL], "no-cache");
    assert_eq!(home.headers()[header::X_CONTENT_TYPE_OPTIONS], "nosniff");
    assert_eq!(
        to_bytes(home.into_body(), 1024).await.unwrap(),
        "<title>Skills Toolkit</title><link href=\"http://localhost:4310/\">"
    );
    let guide = app.clone().oneshot(request("/guide")).await.unwrap();
    assert_eq!(guide.status(), StatusCode::PERMANENT_REDIRECT);
    assert_eq!(guide.headers()[header::LOCATION], "/guide/");
    let asset = app
        .clone()
        .oneshot(request("/assets/app-hash.js"))
        .await
        .unwrap();
    assert_eq!(asset.status(), StatusCode::OK);
    assert_eq!(
        asset.headers()[header::CACHE_CONTROL],
        "public, max-age=31536000, immutable"
    );
    let missing = app.oneshot(request("/invalid")).await.unwrap();
    assert_eq!(missing.status(), StatusCode::NOT_FOUND);
    assert!(
        String::from_utf8_lossy(&to_bytes(missing.into_body(), 1024).await.unwrap())
            .contains("noindex")
    );
}

#[tokio::test]
async fn local_inventory_requires_a_local_same_origin_browser() {
    let dir = tempfile::tempdir().unwrap();
    let app = router(settings(dir.path())).await.unwrap();
    let browser_request = |peer: &str| {
        let mut req = request("/api/installed-skills");
        req.headers_mut()
            .insert("sec-fetch-site", "same-origin".parse().unwrap());
        req.extensions_mut()
            .insert(ConnectInfo(peer.parse::<SocketAddr>().unwrap()));
        req
    };
    let allowed = app
        .clone()
        .oneshot(browser_request("127.0.0.1:2345"))
        .await
        .unwrap();
    assert_eq!(allowed.status(), StatusCode::OK);
    assert_eq!(allowed.headers()[header::CACHE_CONTROL], "no-store");
    let external = app
        .clone()
        .oneshot(browser_request("192.0.2.4:2345"))
        .await
        .unwrap();
    assert_eq!(external.status(), StatusCode::FORBIDDEN);
    let mut proxied = browser_request("127.0.0.1:2345");
    proxied
        .headers_mut()
        .insert("x-forwarded-for", "192.0.2.4".parse().unwrap());
    assert_eq!(
        app.clone().oneshot(proxied).await.unwrap().status(),
        StatusCode::FORBIDDEN
    );
    let mut cross_origin = browser_request("127.0.0.1:2345");
    cross_origin
        .headers_mut()
        .insert(header::ORIGIN, "https://example.com".parse().unwrap());
    assert_eq!(
        app.oneshot(cross_origin).await.unwrap().status(),
        StatusCode::FORBIDDEN
    );
}

#[tokio::test]
async fn mega_skill_routes_require_payment_even_when_bundle_files_exist() {
    let dir = tempfile::tempdir().unwrap();
    let config = settings(dir.path());
    let catalog = config.local_dir.join("product-skills");
    std::fs::create_dir_all(catalog.join("packages")).unwrap();
    for path in [
        "mega-package.json",
        "lean-agile-mindset-skill.zip",
        "packages/ultra-mega-skill.json",
        "packages/lean-agile-mindset.json",
    ] {
        std::fs::write(catalog.join(path), "premium fixture").unwrap();
    }
    std::fs::write(catalog.join("product-thinking-skills.zip"), "free archive").unwrap();
    let app = router(config).await.unwrap();
    let same_origin = |path: &str| {
        let mut req = request(path);
        req.headers_mut()
            .insert("sec-fetch-site", "same-origin".parse().unwrap());
        req.extensions_mut()
            .insert(ConnectInfo("127.0.0.1:2345".parse::<SocketAddr>().unwrap()));
        req
    };

    for path in [
        "mega",
        "mega-download",
        "%6dega",
        "ultra-mega-skill",
        "lean-agile-mindset",
    ] {
        let response = app
            .clone()
            .oneshot(same_origin(&format!("/api/product-skills/{path}")))
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::PAYMENT_REQUIRED, "{path}");
        assert_eq!(response.headers()[header::CACHE_CONTROL], "no-store");
        assert!(!response.headers().contains_key(header::CONTENT_DISPOSITION));
        let data = to_bytes(response.into_body(), 512).await.unwrap();
        let body: serde_json::Value = serde_json::from_slice(&data).unwrap();
        assert_eq!(body["error"], "Мегаскилл доступен с Pro.");
    }

    let free_archive = app
        .clone()
        .oneshot(same_origin("/api/product-skills/download"))
        .await
        .unwrap();
    assert_eq!(free_archive.status(), StatusCode::OK);
    assert_eq!(
        to_bytes(free_archive.into_body(), 512).await.unwrap(),
        "free archive"
    );
    let direct = app
        .oneshot(request("/api/product-skills/mega-download"))
        .await
        .unwrap();
    assert_eq!(direct.status(), StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn health_preserves_worker_mode_and_exposes_local_capability() {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let dir = tempfile::tempdir().unwrap();
    let mut config = settings(dir.path());
    config.worker_url = Url::parse(&format!("http://{}/", listener.local_addr().unwrap())).unwrap();
    let worker = tokio::spawn(async move {
        let mock = Router::new().route(
            "/api/health",
            get(|| async { axum::Json(serde_json::json!({ "ok": true, "mode": "structured" })) }),
        );
        axum::serve(listener, mock).await.unwrap();
    });
    let app = router(config.clone()).await.unwrap();
    let local_request = || {
        let mut request = request("/api/health");
        request
            .extensions_mut()
            .insert(ConnectInfo("127.0.0.1:2345".parse::<SocketAddr>().unwrap()));
        request
    };
    let local = app.clone().oneshot(local_request()).await.unwrap();
    assert_eq!(local.status(), StatusCode::OK);
    assert_eq!(local.headers()["x-toolkit-local"], "enabled");
    assert_eq!(local.headers()[header::CACHE_CONTROL], "no-store");
    let payload: serde_json::Value =
        serde_json::from_slice(&to_bytes(local.into_body(), 1024).await.unwrap()).unwrap();
    assert_eq!(payload["mode"], "structured");
    let remote = app.oneshot(request("/api/health")).await.unwrap();
    assert_eq!(remote.headers()["x-toolkit-local"], "disabled");
    config.local_features = false;
    let disabled = router(config)
        .await
        .unwrap()
        .oneshot(local_request())
        .await
        .unwrap();
    assert_eq!(disabled.headers()["x-toolkit-local"], "disabled");
    worker.abort();
}

#[tokio::test]
async fn rejects_oversized_generation_before_forwarding() {
    let dir = tempfile::tempdir().unwrap();
    let app = router(settings(dir.path())).await.unwrap();
    let too_large = Request::builder()
        .method("POST")
        .uri("/api/generate")
        .header(header::HOST, "localhost:4310")
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(vec![b'x'; 320 * 1024 + 1]))
        .unwrap();
    let response = app.oneshot(too_large).await.unwrap();
    assert_eq!(response.status(), StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(response.headers()[header::CACHE_CONTROL], "no-store");
}

#[tokio::test]
async fn generation_requires_the_configured_authority() {
    let dir = tempfile::tempdir().unwrap();
    let app = router(settings(dir.path())).await.unwrap();
    let unknown_host = Request::builder()
        .method("POST")
        .uri("/api/generate")
        .header(header::HOST, "unconfigured.example:4310")
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from("{}"))
        .unwrap();
    let response = app.oneshot(unknown_host).await.unwrap();
    assert_eq!(response.status(), StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn generation_preserves_streaming_and_holds_capacity_until_drop() {
    let dir = tempfile::tempdir().unwrap();
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let mut config = settings(dir.path());
    config.worker_url = Url::parse(&format!("http://{}/", listener.local_addr().unwrap())).unwrap();
    let worker =
        tokio::spawn(async move {
            let mock = Router::new().route("/api/generate", post(|| async {
            let body = Body::from_stream(async_stream::stream! {
                yield Ok::<_, std::io::Error>(Bytes::from_static(b"{\"stage\":\"reading\"}\n"));
                std::future::pending::<()>().await;
            });
            Response::builder()
                .header(header::CONTENT_TYPE, "application/x-ndjson")
                .header(header::VARY, "Accept")
                .body(body)
                .unwrap()
        }));
            axum::serve(listener, mock).await.unwrap();
        });
    let app = router(config).await.unwrap();
    let generate = || {
        Request::builder()
            .method("POST")
            .uri("/api/generate")
            .header(header::HOST, "localhost:4310")
            .header(header::CONTENT_TYPE, "application/json")
            .header(header::ACCEPT, "application/x-ndjson")
            .body(Body::from("{}"))
            .unwrap()
    };
    let opened = app.clone().oneshot(generate()).await.unwrap();
    assert_eq!(opened.status(), StatusCode::OK);
    assert_eq!(
        opened.headers()[header::CONTENT_TYPE],
        "application/x-ndjson"
    );
    assert_eq!(opened.headers()[header::VARY], "Accept");
    let full = app.clone().oneshot(generate()).await.unwrap();
    assert_eq!(full.status(), StatusCode::TOO_MANY_REQUESTS);
    drop(opened);
    let available = app.oneshot(generate()).await.unwrap();
    assert_eq!(available.status(), StatusCode::OK);
    worker.abort();
}

#[tokio::test]
async fn serves_public_template_documents_and_the_generated_sitemap() {
    let dir = tempfile::tempdir().unwrap();
    let config = settings(dir.path());
    let templates = config.dist_dir.join("templates");
    std::fs::create_dir_all(templates.join("kanban")).unwrap();
    std::fs::write(templates.join("index.html"), "<h1>Templates</h1>").unwrap();
    std::fs::write(
        templates.join("kanban/index.html"),
        "<link rel=\"canonical\" href=\"__SITE_URL__/templates/kanban/\"><h1>Kanban</h1>",
    )
    .unwrap();
    std::fs::write(
        config.dist_dir.join("sitemap.xml"),
        "<urlset><url><loc>__SITE_URL__/templates/kanban/</loc></url></urlset>",
    )
    .unwrap();

    let app = router(config).await.unwrap();
    let catalog = app.clone().oneshot(request("/templates/")).await.unwrap();
    assert_eq!(catalog.status(), StatusCode::OK);
    let redirect = app
        .clone()
        .oneshot(request("/templates/kanban"))
        .await
        .unwrap();
    assert_eq!(redirect.status(), StatusCode::PERMANENT_REDIRECT);
    assert_eq!(redirect.headers()[header::LOCATION], "/templates/kanban/");
    let detail = app
        .clone()
        .oneshot(request("/templates/kanban/"))
        .await
        .unwrap();
    assert_eq!(detail.status(), StatusCode::OK);
    assert!(
        String::from_utf8_lossy(&to_bytes(detail.into_body(), 1024).await.unwrap())
            .contains("http://localhost:4310/templates/kanban/")
    );
    let sitemap = app.clone().oneshot(request("/sitemap.xml")).await.unwrap();
    assert!(
        String::from_utf8_lossy(&to_bytes(sitemap.into_body(), 1024).await.unwrap())
            .contains("<loc>http://localhost:4310/templates/kanban/</loc>")
    );
    let missing = app.oneshot(request("/templates/unknown/")).await.unwrap();
    assert_eq!(missing.status(), StatusCode::NOT_FOUND);
}
