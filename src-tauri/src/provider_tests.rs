use super::*;
use Provider::*;

const FAKE: &str = "pf-only-synthetic-test-credential";
#[test]
fn fixed_hosts_metadata_only() {
    assert_eq!(OpenAI.host(), "api.openai.com");
    assert_eq!(OpenRouter.host(), "openrouter.ai");
    assert_eq!(Anthropic.host(), "api.anthropic.com");
    assert!(serde_json::from_str::<Request>(
        r#"{"kind":"check","provider":"openai","url":"other"}"#
    )
    .is_err());
    for key in ["", "abc", "longenough\r\nheader", "space in credential"] {
        assert_eq!(validate(OpenAI, key), Err("format"))
    }
    let paths = std::cell::RefCell::new(Vec::new());
    for p in [OpenRouter, OpenAI, Anthropic] {
        let results=metadata(p,FAKE,|_,path,key|{
 paths.borrow_mut().push(path.to_owned());
 if path=="/api/v1/key"{return Ok(br#"{"data":{"label":"ignored"}}"#.to_vec())}
 Ok(json!({"data":[{"id":"chat-test"},{"id":"chat-test"},{"id":key},{"id":"with spaces"}]}).to_string().into_bytes())
 }).unwrap();
        assert_eq!(results, ["chat-test"]);
    }
    assert_eq!(
        *paths.borrow(),
        [
            "/api/v1/key",
            "/api/v1/models",
            "/v1/models",
            "/v1/models?limit=1000"
        ]
    );
    assert_eq!(
        metadata(OpenRouter, FAKE, |_, _, _| Err("invalid")),
        Err("invalid")
    );
    assert_eq!(
        metadata(Anthropic, FAKE, |_, _, _| Ok(b"{}".to_vec())),
        Err("response")
    );
}

#[test]
fn v9_catalog_upgrade() {
    let dir = std::env::temp_dir().join(format!("pf-v9-{}", std::process::id()));
    std::fs::create_dir(&dir).unwrap();
    let file = dir.join("office.db");
    let db = Connection::open(&file).unwrap();
    db.execute_batch(include_str!("schema.sql")).unwrap();
    db.execute_batch(include_str!("chat.sql")).unwrap();
    db.execute_batch(include_str!("runtime.sql")).unwrap();
    db.execute_batch("INSERT INTO provider_connections(alias,provider) VALUES('openai','openai');INSERT INTO model_profiles(connection_id,model) VALUES(1,'example');").unwrap();
    drop(db);
    let db = crate::store::open(&file).unwrap();
    assert_eq!(
        db.query_row("SELECT model FROM model_profiles", [], |r| r
            .get::<_, String>(0))
            .unwrap(),
        "example"
    );
    assert_eq!(
        db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        13
    );
    drop(db);
    for entry in std::fs::read_dir(&dir).unwrap() {
        std::fs::remove_file(entry.unwrap().path()).unwrap();
    }
    std::fs::remove_dir(dir).unwrap();
}

#[test]
#[cfg(windows)]
fn windows_vault_and_late_check() {
    let store = Arc::new(Mutex::new(
        crate::store::open(std::path::Path::new(":memory:")).unwrap(),
    ));
    let old = {
        let mut db = store.lock().unwrap();
        change(&mut db, OpenAI, Some(FAKE)).unwrap();
        let id = reference(&db, OpenAI).unwrap().unwrap();
        assert_eq!(platform::read(OpenAI, &id).unwrap(), FAKE);
        assert_eq!(platform::read(Anthropic, &id), Err("missing"));
        assert!(!list(&db).unwrap().to_string().contains(FAKE));
        assert_eq!(set_default(&mut db, OpenAI, "chat-test"), Err("model"));
        id
    };
    assert_eq!(
        check_and_save(&store, OpenAI, "replacement-test-only", |_, _, _| Err(
            "invalid"
        )),
        Err("invalid")
    );
    assert_eq!(
        reference(&store.lock().unwrap(), OpenAI).unwrap(),
        Some(old.clone())
    );
    let verified = check(&store, OpenAI, |_, _, _| {
        Ok(br#"{"data":[{"id":"chat-test"}]}"#.to_vec())
    })
    .unwrap();
    assert_eq!(verified["connections"][1]["health"], "verified");
    set_default(&mut store.lock().unwrap(), OpenAI, "chat-test").unwrap();
    let late = check(&store, OpenAI, |_, _, _| {
        change(
            &mut store.lock().unwrap(),
            OpenAI,
            Some("replacement-test-only"),
        )
        .unwrap();
        Ok(br#"{"data":[{"id":"wrong"}]}"#.to_vec())
    });
    assert_eq!(late, Err("stale"));
    assert_eq!(platform::read(OpenAI, &old), Err("missing"));
    let denied = check(&store, OpenAI, |_, _, _| Err("invalid")).unwrap();
    assert_eq!(denied["connections"][1]["health"], "invalid");
    let mut db = store.lock().unwrap();
    let id = reference(&db, OpenAI).unwrap().unwrap();
    change(&mut db, OpenAI, None).unwrap();
    assert_eq!(platform::read(OpenAI, &id), Err("missing"));
    let final_state = list(&db).unwrap();
    assert_eq!(final_state["connections"][1]["health"], "disconnected");
    assert_eq!(final_state["defaultModel"]["model"], "chat-test");
    assert_eq!(
        db.query_row("SELECT count(*) FROM api_attempts", [], |r| r
            .get::<_, i64>(0))
            .unwrap(),
        0
    );
}

#[test]
fn jev_is_not_a_chat_default() {
    let mut db = Connection::open_in_memory().unwrap();
    assert_eq!(
        set_default(&mut db, OpenRouter, "typesafe/jev"),
        Err("model")
    );
}

#[test]
fn expanded_catalogs() {
    for (provider, host, path, id) in [
        (
            Google,
            "generativelanguage.googleapis.com",
            "/v1beta/models?pageSize=1000",
            "gemini-test",
        ),
        (Typesafe, "api.typesafe.ai", "/v1/models", "jev-test"),
        (Meta, "api.meta.ai", "/v1/models", "muse-test"),
        (Xai, "api.x.ai", "/v1/models", "grok-test"),
    ] {
        assert_eq!(provider.host(), host);
        let models = metadata(provider, FAKE, |_, url, _| {
            assert_eq!(url, path);
            Ok(match provider {
                Google => json!({"models":[{"name":"models/gemini-test"}]}),
                Typesafe => json!({"models":[{"name":id}]}),
                _ => json!({"data":[{"id":id}]}),
            }
            .to_string()
            .into_bytes())
        })
        .unwrap();
        assert_eq!(models, [id]);
    }
    let mut db = Connection::open_in_memory().unwrap();
    assert_eq!(set_default(&mut db, Typesafe, "jev-test"), Err("model"));
}

#[test]
#[cfg(windows)]
fn checked_paste_only_commits_after_matching_metadata() {
    let store = Arc::new(Mutex::new(
        crate::store::open(std::path::Path::new(":memory:")).unwrap(),
    ));
    for wrong in [
        "sk-ant-synthetic-only",
        "OPENROUTER_API_KEY=test",
        "fake\nsecond-secret",
    ] {
        assert_eq!(
            check_and_save(&store, OpenRouter, wrong, |_, _, _| panic!(
                "invalid input dispatched"
            )),
            Err("format")
        );
    }
    let saved = check_and_save(&store, OpenRouter, FAKE, |provider, path, key| {
        assert_eq!(provider, OpenRouter);
        assert_eq!(key, FAKE);
        match path {
            "/api/v1/key" => Ok(br#"{"data":{"limit":null}}"#.to_vec()),
            "/api/v1/models" => Ok(br#"{"data":[{"id":"example/model","pricing":{"prompt":"0.0000025","completion":"0.00001","request":"0","other":"never-store"}},{"id":"free","pricing":{"prompt":"0","completion":"-1"}}]}"#.to_vec()),
            _ => panic!("unexpected endpoint"),
        }
    })
    .unwrap();
    assert!(!saved.to_string().contains(FAKE));
    let mut db = store.lock().unwrap();
    assert_eq!(saved["connections"][0]["health"], "verified");
    assert_eq!(saved["connections"][0]["models"][0], "example/model");
    let prices = &saved["connections"][0]["prices"];
    assert_eq!(prices["example/model"]["input"], 0.0000025);
    assert_eq!(prices["example/model"]["output"], 0.00001);
    assert_eq!(prices["free"]["input"], 0.0);
    assert!(prices["free"]["output"].is_null());
    assert!(!saved.to_string().contains("never-store"));
    set_default(&mut db, OpenRouter, "example/model").unwrap();
    let id = reference(&db, OpenRouter).unwrap().unwrap();
    assert_eq!(platform::read(OpenRouter, &id).unwrap(), FAKE);
    change(&mut db, OpenRouter, None).unwrap();
}

#[test]
fn lifecycle_uses_provider_and_exact_model_ids() {
    assert!(model_status::deprecated(OpenAI, "gpt-4o"));
    assert!(model_status::deprecated(
        OpenRouter,
        "google/gemini-3.7-flash:free"
    ));
    assert!(model_status::flagged(
        &json!({"state":"MODEL_STATE_DEPRECATED"})
    ));
    assert!(model_status::flagged(
        &json!({"deprecationDate":"2027-01-01"})
    ));
    assert!(model_status::deprecated(OpenRouter, "openai/gpt-4.1:batch"));
    assert!(model_status::deprecated(
        Anthropic,
        "claude-opus-4-5-20251101"
    ));
    assert!(model_status::deprecated(Google, "gemini-2.5-flash"));
    assert!(!model_status::deprecated(Google, "gemini-2.5-flash-lite"));
    assert!(!model_status::deprecated(OpenRouter, "other/gpt-4o"));
    let items=metadata(OpenRouter,FAKE,|_,path,_|Ok(if path=="/api/v1/key" {json!({"data":{}})}else{json!({"data":[{"id":"one","expiration_date":"2027-04-01"},{"id":"two","deprecated":true},{"id":"three","expiration_date":null}]})}.to_string().into_bytes())).unwrap();
    assert_eq!(items[0]["deprecated"], true);
    assert!(items.contains(&json!({"id":"two","deprecated":true})));
    assert!(items.contains(&json!("three")));
}

#[cfg(windows)]
#[test]
fn reconnect_and_maximum() {
    let mut db = crate::store::open_with_defaults(std::path::Path::new(":memory:"), true).unwrap();
    change(&mut db, OpenAI, Some(FAKE)).unwrap();
    let id = reference(&db, OpenAI).unwrap().unwrap();
    let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        db.execute(
            "UPDATE provider_connections SET enabled=1,health='verified',catalog=?",
            [json!([{"id":"demo","maxOutput":65536}]).to_string()],
        )
        .unwrap();
        set_default(&mut db, OpenAI, "demo").unwrap();
        let office = crate::store::run(
            &mut db,
            crate::store::Action::Employee {
                name: "Demo".into(),
                role: "Engineer".into(),
                look: 0,
                team: 1,
                assignment: None,
            },
        )
        .unwrap();
        assert_eq!(office["people"][0]["assignment"]["connected"], true);
        let send = || crate::chat::Request::Send {
            recipient: "person:1".into(),
            body: "fixture".into(),
            files: vec![],
        };
        crate::chat::run(&mut db, send()).unwrap();
        crate::runtime::run(
            &mut db,
            crate::runtime::Request::Draft {
                employee: 1,
                objective: "fixture".into(),
            },
        )
        .unwrap();
        db.execute("UPDATE provider_connections SET catalog='[]'", [])
            .unwrap();
        assert_eq!(crate::chat::run(&mut db, send()), Err("notConnected"));
        assert_eq!(
            crate::store::run(&mut db, crate::store::Action::Load).unwrap()["people"][0]
                ["assignment"]["connected"],
            false
        );
        db.execute(
            "UPDATE provider_connections SET catalog=?",
            [json!(["demo"]).to_string()],
        )
        .unwrap();
        crate::chat::run(&mut db, send()).unwrap();
        println!("PASS connected -> model removed -> reconnected, manual send only");
    }));
    platform::remove(OpenAI, &id).unwrap();
    result.unwrap();
}

#[test]
fn catalog_output_limits() {
    for (p, reply) in [
        (
            Google,
            json!({"models":[{"name":"models/demo","outputTokenLimit":65536}]}),
        ),
        (
            Anthropic,
            json!({"data":[{"id":"demo","max_tokens":65536}]}),
        ),
        (
            OpenRouter,
            json!({"data":[{"id":"vendor/demo","top_provider":{"max_completion_tokens":65536}}]}),
        ),
    ] {
        let entries = metadata(p, FAKE, |_, path, _| {
            Ok(if path.ends_with("/key") {
                json!({"data":{}})
            } else {
                reply.clone()
            }
            .to_string()
            .into_bytes())
        })
        .unwrap();
        assert_eq!(entries[0]["maxOutput"], 65536);
    }
    let entries = metadata(OpenAI, FAKE, |_, _, _| {
        Ok(json!({"data":[{"id":"demo","context_length":1000000}]})
            .to_string()
            .into_bytes())
    })
    .unwrap();
    assert_eq!(entries[0], "demo");
    println!("PASS 65536 output maximum, unknown limits never inferred from context length");
}
