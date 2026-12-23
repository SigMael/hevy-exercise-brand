//! End-to-end tests of the API against a fake Hevy (wiremock). Titles are made up.

use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, Response, StatusCode, header};
use axum_extra::extract::cookie::Key;
use brand_api::{AppState, Config, MemoryStore, UserStore, router};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use tower::ServiceExt;
use wiremock::matchers::{body_string_contains, header as header_is, method, path, query_param};
use wiremock::{Mock, MockServer, ResponseTemplate};

const CLIENT_SECRET: &str = "client-secret";

struct TestApp {
    app: Router,
    store: Arc<MemoryStore>,
    hevy: MockServer,
    cookies: Vec<String>,
}

impl TestApp {
    async fn start() -> Self {
        let hevy = MockServer::start().await;
        let config = Config {
            client_id: "client-id".to_owned(),
            client_secret: CLIENT_SECRET.to_owned(),
            redirect_uri: "https://app.test/auth/callback".to_owned(),
            hevy_api_url: hevy.uri(),
            hevy_auth_url: hevy.uri(),
            cookie_key: Key::generate(),
            secure_cookies: false,
            origin_secret: None,
        };
        let store = Arc::new(MemoryStore::default());
        let app = router(AppState::new(config, store.clone()));
        Self {
            app,
            store,
            hevy,
            cookies: Vec::new(),
        }
    }

    /// Sends a request with the cookies received so far, and keeps the ones it sets.
    async fn send(&mut self, mut request: Request<Body>) -> Response<Body> {
        if !self.cookies.is_empty() {
            request
                .headers_mut()
                .insert(header::COOKIE, self.cookies.join("; ").parse().unwrap());
        }
        let response = self.app.clone().oneshot(request).await.unwrap();
        for set_cookie in response.headers().get_all(header::SET_COOKIE) {
            let pair = set_cookie
                .to_str()
                .unwrap()
                .split(';')
                .next()
                .unwrap()
                .to_owned();
            let name = pair.split('=').next().unwrap().to_owned();
            self.cookies.retain(|c| !c.starts_with(&format!("{name}=")));
            if !pair.ends_with('=') {
                self.cookies.push(pair);
            }
        }
        response
    }

    async fn get(&mut self, uri: &str) -> Response<Body> {
        self.send(Request::get(uri).body(Body::empty()).unwrap())
            .await
    }

    /// Goes through the whole OAuth flow; Hevy grants tokens valid `expires_in` seconds.
    async fn connect(&mut self, expires_in: i64) {
        Mock::given(method("POST"))
            .and(path("/api/token"))
            .and(body_string_contains("grant_type=authorization_code"))
            .and(body_string_contains("code=the-code"))
            .and(body_string_contains(format!(
                "client_secret={CLIENT_SECRET}"
            )))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "access_token": "access-1", "token_type": "Bearer", "expires_in": expires_in,
                "refresh_token": "refresh-1", "user_id": "user-1"
            })))
            .expect(1)
            .mount(&self.hevy)
            .await;
        let login = self.get("/auth/login").await;
        let state = state_param(&login);
        let callback = self
            .get(&format!("/auth/callback?code=the-code&state={state}"))
            .await;
        assert_eq!(callback.status(), StatusCode::SEE_OTHER);
        assert_eq!(callback.headers()[header::LOCATION], "/");
    }

    /// Two pages of exercises, as Hevy pages them.
    async fn mount_templates(&self, access_token: &str) {
        let pages = [
            json!([
                { "id": "7EB3F7C3", "title": "Chest Press (Machine)", "type": "weight_reps",
                  "primary_muscle_group": "chest", "secondary_muscle_groups": ["triceps"],
                  "equipment": "machine", "is_custom": false },
                { "id": "c-1", "title": "Chest Press (Nautilus)", "is_custom": true }
            ]),
            json!([
                { "id": "c-2", "title": "Leg Curl Technogym", "is_custom": true },
                { "id": "c-3", "title": "Leg Curl (Matrix)", "is_custom": true },
                { "id": "c-4", "title": "Cable Fly", "is_custom": true }
            ]),
        ];
        for (index, templates) in pages.into_iter().enumerate() {
            let page = index + 1;
            Mock::given(method("GET"))
                .and(path("/v1/exercise_templates"))
                .and(query_param("page", page.to_string()))
                .and(header_is(
                    "authorization",
                    format!("Bearer {access_token}").as_str(),
                ))
                .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                    "page": page, "page_count": 2, "exercise_templates": templates
                })))
                .expect(1)
                .mount(&self.hevy)
                .await;
        }
    }
}

fn state_param(login: &Response<Body>) -> String {
    let location = login.headers()[header::LOCATION].to_str().unwrap();
    location.split("state=").nth(1).unwrap().to_owned()
}

async fn json_body(response: Response<Body>) -> Value {
    serde_json::from_slice(&response.into_body().collect().await.unwrap().to_bytes()).unwrap()
}

#[tokio::test]
async fn login_sends_the_user_to_hevy_with_a_state_to_check() {
    let mut test = TestApp::start().await;

    let login = test.get("/auth/login").await;

    assert_eq!(login.status(), StatusCode::SEE_OTHER);
    let location = login.headers()[header::LOCATION].to_str().unwrap();
    assert!(location.starts_with(&format!("{}/oauth/authorize?", test.hevy.uri())));
    assert!(location.contains("client_id=client-id"));
    assert!(!state_param(&login).is_empty());
}

#[tokio::test]
async fn callback_refuses_a_state_it_did_not_issue() {
    let mut test = TestApp::start().await;
    test.get("/auth/login").await;

    let callback = test.get("/auth/callback?code=c&state=forged").await;

    assert_eq!(callback.status(), StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn duplicates_need_a_connected_account() {
    let mut test = TestApp::start().await;

    let response = test.get("/api/duplicates").await;

    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    assert_eq!(json_body(response).await["error"], "not_connected");
}

#[tokio::test]
async fn lists_brand_duplicates_from_every_page() {
    let mut test = TestApp::start().await;
    test.connect(3600).await;
    test.mount_templates("access-1").await;

    let response = test.get("/api/duplicates").await;

    assert_eq!(response.status(), StatusCode::OK);
    let body = json_body(response).await;
    assert_eq!(body["custom_exercises"], 4);
    assert_eq!(body["branded_exercises"], 3);
    let groups = body["groups"].as_array().unwrap();
    assert_eq!(groups.len(), 2);
    let chest = groups.iter().find(|g| g["key"] == "chest press").unwrap();
    assert_eq!(chest["standard"]["template_id"], "7EB3F7C3");
    assert_eq!(
        chest["variants"][0]["brand"]["brand_name"],
        json!("Nautilus")
    );
}

#[tokio::test]
async fn refreshes_an_expiring_token_before_reading() {
    let mut test = TestApp::start().await;
    test.connect(30).await;
    Mock::given(method("POST"))
        .and(path("/api/token"))
        .and(body_string_contains("grant_type=refresh_token"))
        .and(body_string_contains("refresh_token=refresh-1"))
        .respond_with(ResponseTemplate::new(200).set_body_json(json!({
            "access_token": "access-2", "expires_in": 3600, "refresh_token": "refresh-2"
        })))
        .expect(1)
        .mount(&test.hevy)
        .await;
    test.mount_templates("access-2").await;

    let response = test.get("/api/duplicates").await;

    assert_eq!(response.status(), StatusCode::OK);
    let tokens = test.store.tokens("user-1").await.unwrap().unwrap();
    assert_eq!(tokens.refresh_token, "refresh-2");
    assert_eq!(tokens.version, 1);
}

#[tokio::test]
async fn forgetting_the_user_deletes_their_tokens() {
    let mut test = TestApp::start().await;
    test.connect(3600).await;

    let response = test
        .send(Request::delete("/api/me").body(Body::empty()).unwrap())
        .await;

    assert_eq!(response.status(), StatusCode::NO_CONTENT);
    assert!(test.store.tokens("user-1").await.unwrap().is_none());
    assert_eq!(
        test.get("/api/duplicates").await.status(),
        StatusCode::UNAUTHORIZED
    );
}

#[tokio::test]
async fn refuses_requests_that_bypass_cloudfront() {
    let hevy = MockServer::start().await;
    let config = Config {
        client_id: "client-id".to_owned(),
        client_secret: CLIENT_SECRET.to_owned(),
        redirect_uri: "https://app.test/auth/callback".to_owned(),
        hevy_api_url: hevy.uri(),
        hevy_auth_url: hevy.uri(),
        cookie_key: Key::generate(),
        secure_cookies: true,
        origin_secret: Some("from-cloudfront".to_owned()),
    };
    let app = router(AppState::new(config, Arc::new(MemoryStore::default())));

    let direct = app
        .clone()
        .oneshot(Request::get("/auth/login").body(Body::empty()).unwrap())
        .await
        .unwrap();
    let through_cloudfront = app
        .oneshot(
            Request::get("/auth/login")
                .header("x-origin-verify", "from-cloudfront")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(direct.status(), StatusCode::FORBIDDEN);
    assert_eq!(through_cloudfront.status(), StatusCode::SEE_OTHER);
}

#[tokio::test]
async fn gives_the_history_of_a_movement_machine_by_machine() {
    let mut test = TestApp::start().await;
    test.connect(3600).await;
    test.mount_templates("access-1").await;
    let history = |template: &str, sets: Value| {
        Mock::given(method("GET"))
            .and(path(format!("/v1/exercise_history/{template}")))
            .respond_with(
                ResponseTemplate::new(200).set_body_json(json!({ "exercise_history": sets })),
            )
            .expect(1)
    };
    history(
        "c-1",
        json!([
            { "workout_id": "w2", "workout_title": "Push", "workout_start_time": "2026-11-10T18:00:00Z",
              "exercise_template_id": "c-1", "weight_kg": 60.0, "reps": 10, "set_type": "normal" },
            { "workout_id": "w2", "workout_title": "Push", "workout_start_time": "2026-11-10T18:00:00Z",
              "exercise_template_id": "c-1", "weight_kg": 30.0, "reps": 12, "set_type": "warmup" }
        ]),
    )
    .mount(&test.hevy)
    .await;
    history(
        "7EB3F7C3",
        json!([
            { "workout_id": "w1", "workout_title": "Push", "workout_start_time": "2026-11-03T18:00:00Z",
              "exercise_template_id": "7EB3F7C3", "weight_kg": 70.0, "reps": 8, "set_type": "normal" }
        ]),
    )
    .mount(&test.hevy)
    .await;

    let sides = test
        .send_json(
            "PUT",
            "/api/sessions/w2/c-1/sides",
            json!({ "sides": ["left", "both"] }),
        )
        .await;
    assert_eq!(sides.status(), StatusCode::NO_CONTENT);
    let setup = test
        .send_json(
            "PUT",
            "/api/exercises/c-1/setup",
            json!({ "fields": [{ "label": "Seat", "value": "4" }] }),
        )
        .await;
    assert_eq!(setup.status(), StatusCode::NO_CONTENT);

    let response = test.get("/api/groups/chest%20press/history").await;

    assert_eq!(response.status(), StatusCode::OK);
    let body = json_body(response).await;
    assert_eq!(body["base"], "Chest Press");
    assert_eq!(body["setups"]["c-1"][0]["value"], "4");
    let last = body["sessions"].as_array().unwrap().last().unwrap().clone();
    assert_eq!(last["sets"][0]["side"], "left");
    assert_eq!(last["sets"][1]["side"], "both");
    let machines = body["machines"].as_array().unwrap();
    assert_eq!(machines.len(), 2);
    assert_eq!(machines[0]["template_id"], "c-1");
    assert_eq!(machines[0]["brand"]["brand_name"], "Nautilus");
    assert_eq!(machines[0]["last"]["top_set"]["weight_kg"], 60.0);
    assert_eq!(machines[1]["built_in"], true);
    let sessions: Vec<&str> = body["sessions"]
        .as_array()
        .unwrap()
        .iter()
        .map(|s| s["workout_id"].as_str().unwrap())
        .collect();
    assert_eq!(sessions, ["w1", "w2"]);
    assert!(
        !body.to_string().contains("Push"),
        "workout titles stay private"
    );
}

#[tokio::test]
async fn an_unknown_movement_is_not_found() {
    let mut test = TestApp::start().await;
    test.connect(3600).await;
    test.mount_templates("access-1").await;

    let response = test.get("/api/groups/nothing%20here/history").await;

    assert_eq!(response.status(), StatusCode::NOT_FOUND);
}

impl TestApp {
    async fn send_json(&mut self, method: &str, uri: &str, body: Value) -> Response<Body> {
        let request = Request::builder()
            .method(method)
            .uri(uri)
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(body.to_string()))
            .unwrap();
        self.send(request).await
    }

    /// One page of exercises, read as often as asked.
    async fn mount_one_page(&self, templates: Value) {
        Mock::given(method("GET"))
            .and(path("/v1/exercise_templates"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "page": 1, "page_count": 1, "exercise_templates": templates
            })))
            .mount(&self.hevy)
            .await;
    }
}

#[tokio::test]
async fn brands_get_a_colour_each_and_keep_it() {
    let mut test = TestApp::start().await;
    test.connect(3600).await;
    test.mount_one_page(json!([
        { "id": "c-1", "title": "Leg Curl (Matrix)", "is_custom": true },
        { "id": "c-2", "title": "Leg Curl (Matrix V2)", "is_custom": true },
        { "id": "c-3", "title": "Leg Curl Technogym", "is_custom": true }
    ]))
    .await;

    let first = json_body(test.get("/api/duplicates").await).await;
    assert_eq!(first["colors"], json!({ "matrix": 0, "technogym": 1 }));

    let recolour = test
        .send_json("PATCH", "/api/brands/technogym", json!({ "color": 4 }))
        .await;
    assert_eq!(recolour.status(), StatusCode::NO_CONTENT);
    let again = json_body(test.get("/api/duplicates").await).await;
    assert_eq!(again["colors"], json!({ "matrix": 0, "technogym": 4 }));
}

#[tokio::test]
async fn the_user_creates_brands_and_gives_them_to_exercises() {
    let mut test = TestApp::start().await;
    test.connect(3600).await;
    test.mount_one_page(json!([
        { "id": "c-1", "title": "Leg Press (Eleiko)", "is_custom": true },
        { "id": "c-2", "title": "Hack Squat eleiko", "is_custom": true },
        { "id": "c-3", "title": "Leg Press", "is_custom": true },
        { "id": "c-4", "title": "Leg Press (Matrix)", "is_custom": true }
    ]))
    .await;

    let brands = json_body(test.get("/api/brands").await).await;
    assert_eq!(brands["suggestions"][0]["name"], "Eleiko");
    let ignored = test
        .send_json(
            "POST",
            "/api/suggestions/ignored",
            json!({ "name": "Eleiko" }),
        )
        .await;
    assert_eq!(ignored.status(), StatusCode::NO_CONTENT);
    let brands = json_body(test.get("/api/brands").await).await;
    assert!(brands["suggestions"].as_array().unwrap().is_empty());

    let created = test
        .send_json(
            "POST",
            "/api/brands",
            json!({ "name": "Eleiko", "template_ids": ["c-3"] }),
        )
        .await;
    assert_eq!(created.status(), StatusCode::CREATED);
    assert_eq!(json_body(created).await["id"], "u-eleiko");
    let twice = test
        .send_json("POST", "/api/brands", json!({ "name": "eleiko" }))
        .await;
    assert_eq!(twice.status(), StatusCode::CONFLICT);

    let brands = json_body(test.get("/api/brands").await).await;
    let eleiko = brands["brands"]
        .as_array()
        .unwrap()
        .iter()
        .find(|b| b["id"] == "u-eleiko")
        .unwrap();
    assert_eq!(eleiko["exercises"].as_array().unwrap().len(), 3);
    assert!(brands["suggestions"].as_array().unwrap().is_empty());

    let duplicates = json_body(test.get("/api/duplicates").await).await;
    let press = &duplicates["groups"][0];
    assert_eq!(press["key"], "leg press");
    assert_eq!(press["variants"].as_array().unwrap().len(), 3);

    let none = test
        .send_json(
            "PUT",
            "/api/exercises/c-4/brand",
            json!({ "brand_id": null }),
        )
        .await;
    assert_eq!(none.status(), StatusCode::NO_CONTENT);
    let unknown = test
        .send_json(
            "PUT",
            "/api/exercises/c-4/brand",
            json!({ "brand_id": "nope" }),
        )
        .await;
    assert_eq!(unknown.status(), StatusCode::NOT_FOUND);
    let duplicates = json_body(test.get("/api/duplicates").await).await;
    assert_eq!(
        duplicates["groups"][0]["variants"]
            .as_array()
            .unwrap()
            .len(),
        2
    );

    test.send(Request::delete("/api/me").body(Body::empty()).unwrap())
        .await;
    let settings = test.store.settings("user-1").await.unwrap();
    assert_eq!(settings.version, None);
}
