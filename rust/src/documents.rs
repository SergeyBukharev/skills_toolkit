use std::{
    collections::hash_map::DefaultHasher,
    hash::{Hash, Hasher},
    io,
    path::Path,
};

use axum::{
    body::{Body, Bytes},
    extract::State,
    http::{HeaderMap, HeaderValue, StatusCode, header},
    response::Response,
};

use crate::{Config, Gateway};

struct Document {
    content: Bytes,
    etag: HeaderValue,
}

impl Document {
    async fn load(path: &Path, site_url: &str) -> io::Result<Self> {
        let html = tokio::fs::read_to_string(path)
            .await
            .map_err(|error| {
                io::Error::new(
                    error.kind(),
                    format!(
                        "{}: {error}. Build the web app with npm run build first.",
                        path.display()
                    ),
                )
            })?
            .replace("__SITE_URL__", site_url);
        let mut hash = DefaultHasher::new();
        html.hash(&mut hash);
        Ok(Self {
            content: Bytes::from(html),
            etag: HeaderValue::from_str(&format!("\"{:016x}\"", hash.finish()))
                .expect("a quoted hexadecimal ETag is a valid header"),
        })
    }

    fn serve(&self, headers: &HeaderMap, status: StatusCode) -> Response {
        let unmodified = status == StatusCode::OK
            && headers
                .get(header::IF_NONE_MATCH)
                .and_then(|value| value.to_str().ok())
                .is_some_and(|tags| {
                    let etag = self.etag.to_str().expect("ETag contains ASCII");
                    tags.split(',').any(|tag| {
                        let tag = tag.trim();
                        tag == "*" || tag.strip_prefix("W/").unwrap_or(tag) == etag
                    })
                });
        let mut response = if unmodified {
            plain(
                StatusCode::NOT_MODIFIED,
                "text/html; charset=utf-8",
                Body::empty(),
            )
        } else {
            plain(
                status,
                "text/html; charset=utf-8",
                Body::from(self.content.clone()),
            )
        };
        response
            .headers_mut()
            .insert(header::ETAG, self.etag.clone());
        response
    }
}

pub(crate) struct Documents {
    home: Document,
    guide: Document,
    not_found: Document,
    sitemap: Bytes,
    robots: Bytes,
}

impl Documents {
    pub(crate) async fn load(config: &Config) -> io::Result<Self> {
        let origin = config.site_url.as_str().trim_end_matches('/');
        let origin_xml = escape_xml(origin);
        let home_path = config.dist_dir.join("index.html");
        let guide_path = config.dist_dir.join("guide/index.html");
        let not_found_path = config.dist_dir.join("404.html");
        let (home, guide, not_found) = tokio::try_join!(
            Document::load(&home_path, &origin_xml),
            Document::load(&guide_path, &origin_xml),
            Document::load(&not_found_path, &origin_xml),
        )?;
        Ok(Self {
            home,
            guide,
            not_found,
            sitemap: Bytes::from(format!(
                "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n  <url><loc>{origin_xml}/</loc></url>\n  <url><loc>{origin_xml}/guide/</loc></url>\n</urlset>\n"
            )),
            robots: Bytes::from(format!(
                "User-agent: *\nDisallow: /api/\nSitemap: {origin}/sitemap.xml\n"
            )),
        })
    }
}

pub(crate) async fn home(State(state): State<Gateway>, headers: HeaderMap) -> Response {
    state.documents.home.serve(&headers, StatusCode::OK)
}

pub(crate) async fn guide(State(state): State<Gateway>, headers: HeaderMap) -> Response {
    state.documents.guide.serve(&headers, StatusCode::OK)
}

pub(crate) async fn not_found(State(state): State<Gateway>, headers: HeaderMap) -> Response {
    state
        .documents
        .not_found
        .serve(&headers, StatusCode::NOT_FOUND)
}

pub(crate) async fn sitemap(State(state): State<Gateway>) -> Response {
    plain(
        StatusCode::OK,
        "application/xml; charset=utf-8",
        Body::from(state.documents.sitemap.clone()),
    )
}

pub(crate) async fn robots(State(state): State<Gateway>) -> Response {
    plain(
        StatusCode::OK,
        "text/plain; charset=utf-8",
        Body::from(state.documents.robots.clone()),
    )
}

fn plain(status: StatusCode, content_type: &'static str, body: Body) -> Response {
    Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, content_type)
        .header(header::CACHE_CONTROL, "no-cache")
        .body(body)
        .expect("static MIME and cache headers are valid")
}

fn escape_xml(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('"', "&quot;")
}
