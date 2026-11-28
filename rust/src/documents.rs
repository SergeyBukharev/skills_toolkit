use std::{
    collections::{HashMap, hash_map::DefaultHasher},
    hash::{Hash, Hasher},
    io,
    path::Path,
};

use axum::{
    body::{Body, Bytes},
    extract::State,
    http::{HeaderMap, HeaderValue, StatusCode, Uri, header},
    response::{IntoResponse, Redirect, Response},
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
    templates: HashMap<String, Document>,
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
        let templates_path = config.dist_dir.join("templates");
        let (home, guide, not_found, templates) = tokio::try_join!(
            Document::load(&home_path, &origin_xml),
            Document::load(&guide_path, &origin_xml),
            Document::load(&not_found_path, &origin_xml),
            load_templates(&templates_path, &origin_xml),
        )?;
        let sitemap = match tokio::fs::read_to_string(config.dist_dir.join("sitemap.xml")).await {
            Ok(xml) => xml.replace("__SITE_URL__", &origin_xml),
            Err(error) if error.kind() == io::ErrorKind::NotFound => format!(
                "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n  <url><loc>{origin_xml}/</loc></url>\n  <url><loc>{origin_xml}/guide/</loc></url>\n</urlset>\n"
            ),
            Err(error) => return Err(error),
        };
        Ok(Self {
            home,
            guide,
            not_found,
            templates,
            sitemap: Bytes::from(sitemap),
            robots: Bytes::from(format!(
                "User-agent: *\nDisallow: /api/\nSitemap: {origin}/sitemap.xml\n"
            )),
        })
    }
}

async fn load_templates(path: &Path, site_url: &str) -> io::Result<HashMap<String, Document>> {
    let mut entries = match tokio::fs::read_dir(path).await {
        Ok(entries) => entries,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(HashMap::new()),
        Err(error) => return Err(error),
    };
    let mut templates = HashMap::from([(
        String::new(),
        Document::load(&path.join("index.html"), site_url).await?,
    )]);
    while let Some(entry) = entries.next_entry().await? {
        let slug = entry.file_name().to_string_lossy().into_owned();
        if entry.file_type().await?.is_dir()
            && slug
                .bytes()
                .all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit() || byte == b'-')
        {
            let document = Document::load(&entry.path().join("index.html"), site_url).await?;
            templates.insert(slug, document);
        }
    }
    Ok(templates)
}

pub(crate) async fn template(
    State(state): State<Gateway>,
    uri: Uri,
    headers: HeaderMap,
) -> Response {
    let path = uri.path();
    let slug = match path {
        "/templates" | "/templates/" | "/templates/index.html" => "",
        _ => {
            let route = path
                .strip_prefix("/templates/")
                .unwrap_or("")
                .trim_end_matches('/');
            route.strip_suffix("/index.html").unwrap_or(route)
        }
    };
    let Some(document) = state.documents.templates.get(slug) else {
        return state
            .documents
            .not_found
            .serve(&headers, StatusCode::NOT_FOUND);
    };
    if !path.ends_with('/') && !path.ends_with("/index.html") {
        return Redirect::permanent(&format!("{path}/")).into_response();
    }
    document.serve(&headers, StatusCode::OK)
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
